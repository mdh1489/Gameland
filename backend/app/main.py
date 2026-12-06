"""Nearby starter REST API. All distance calculations use PostGIS geography (meters)."""
import os
from uuid import UUID
import httpx
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from psycopg import errors
from psycopg.rows import dict_row
from app.auth import check_password, get_user_id, hash_password, make_token
from app.db import lifespan, pool
from app.schemas import (
    ChatDecision, ChatRequest, LocationUpdate, Login, MessageCreate,
    PushToken, ReportCreate, SettingsPatch, Signup,
)

app = FastAPI(title="Nearby MVP API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:8081").split(",") if x.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


def uid(value: str) -> str:
    try:
        return str(UUID(value))
    except ValueError as exc:
        raise HTTPException(422, "Invalid user ID") from exc


def ensure_not_blocked(conn, a: str, b: str):
    blocked = conn.execute(
        "SELECT 1 FROM user_blocks WHERE (blocker_id=%s AND blocked_id=%s) OR (blocker_id=%s AND blocked_id=%s)",
        (a, b, b, a),
    ).fetchone()
    if blocked:
        raise HTTPException(403, "User unavailable")


def current_user(conn, user_id):
    row = conn.execute(
        "SELECT id, email, display_name, sharing_enabled, proximity_alerts_enabled, "
        "alert_radius_m, allow_chat_requests FROM users WHERE id=%s", (user_id,)
    ).fetchone()
    if not row:
        raise HTTPException(401, "Account not found")
    row["id"] = str(row["id"])
    return row


def get_conversation(conn, chat_id: str, user_id: str, require_accepted=False):
    try:
        chat = conn.execute(
            "SELECT * FROM conversations WHERE id=%s AND (user_a=%s OR user_b=%s)",
            (uid(chat_id), user_id, user_id),
        ).fetchone()
    except errors.InvalidTextRepresentation as exc:
        raise HTTPException(404, "Conversation not found") from exc
    if not chat:
        raise HTTPException(404, "Conversation not found")
    other = str(chat["user_b"] if str(chat["user_a"]) == user_id else chat["user_a"])
    ensure_not_blocked(conn, user_id, other)
    if require_accepted and chat["status"] != "accepted":
        raise HTTPException(403, "Conversation not accepted")
    return chat


@app.get("/health")
def health():
    with pool.connection() as conn:
        conn.execute("SELECT 1")
    return {"status": "ok"}


@app.post("/auth/register", status_code=201)
def register(body: Signup):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        try:
            row = conn.execute(
                "INSERT INTO users(email, display_name, password_hash) VALUES (%s,%s,%s) RETURNING id",
                (str(body.email).lower(), body.display_name.strip(), hash_password(body.password)),
            ).fetchone()
            conn.commit()
        except errors.UniqueViolation as exc:
            conn.rollback()
            raise HTTPException(409, "Email already registered") from exc
    return {"access_token": make_token(str(row["id"])), "token_type": "bearer"}


@app.post("/auth/login")
def login(body: Login):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        record = conn.execute(
            "SELECT id, password_hash FROM users WHERE email=%s", (str(body.email).lower(),)
        ).fetchone()
    if not record or not check_password(record["password_hash"], body.password):
        raise HTTPException(401, "Invalid credentials")
    return {"access_token": make_token(str(record["id"])), "token_type": "bearer"}


@app.get("/me")
def me(user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        return current_user(conn, user_id)


@app.patch("/me/settings")
def update_settings(body: SettingsPatch, user_id: str = Depends(get_user_id)):
    changes = body.model_dump(exclude_none=True)
    if not changes:
        return me(user_id)
    assignments = ", ".join(f"{key}=%s" for key in changes)
    with pool.connection() as conn:
        conn.row_factory = dict_row
        conn.execute(f"UPDATE users SET {assignments} WHERE id=%s", (*changes.values(), user_id))
        if changes.get("sharing_enabled") is False:
            conn.execute("DELETE FROM user_locations WHERE user_id=%s", (user_id,))
        conn.commit()
        return current_user(conn, user_id)


def alert_targets(conn, actor_id: str):
    """Alert recipients in either direction; deduped in cooldown table.

    Incoming actor movement may alert recipients whose thresholds include actor,
    and may alert actor when someone is inside actor's configured threshold.
    """
    recipients = conn.execute("""
        SELECT u.id AS recipient_id, %s::uuid AS other_id
        FROM users u
        JOIN user_locations l ON l.user_id=u.id
        JOIN user_locations actor_loc ON actor_loc.user_id=%s
        WHERE u.id<>%s
          AND u.sharing_enabled AND u.proximity_alerts_enabled
          AND l.updated_at > now()-interval '120 seconds'
          AND ST_DWithin(l.position, actor_loc.position, u.alert_radius_m)
          AND NOT EXISTS (
            SELECT 1 FROM user_blocks b
            WHERE (b.blocker_id=u.id AND b.blocked_id=%s)
               OR (b.blocker_id=%s AND b.blocked_id=u.id))
    """, (actor_id, actor_id, actor_id, actor_id, actor_id)).fetchall()
    actor = conn.execute("SELECT sharing_enabled, proximity_alerts_enabled, alert_radius_m FROM users WHERE id=%s", (actor_id,)).fetchone()
    if actor["sharing_enabled"] and actor["proximity_alerts_enabled"]:
        recipients += conn.execute("""
            SELECT %s::uuid AS recipient_id, u.id AS other_id
            FROM users u
            JOIN user_locations l ON l.user_id=u.id
            JOIN user_locations actor_loc ON actor_loc.user_id=%s
            WHERE u.id<>%s AND u.sharing_enabled
              AND l.updated_at > now()-interval '120 seconds'
              AND ST_DWithin(l.position, actor_loc.position, %s)
              AND NOT EXISTS (
                SELECT 1 FROM user_blocks b
                WHERE (b.blocker_id=u.id AND b.blocked_id=%s)
                   OR (b.blocker_id=%s AND b.blocked_id=u.id))
        """, (actor_id, actor_id, actor_id, actor["alert_radius_m"], actor_id, actor_id)).fetchall()
    return recipients


def create_alerts(conn, actor_id: str):
    queued_tokens = []
    for pair in alert_targets(conn, actor_id):
        recipient, other = pair["recipient_id"], pair["other_id"]
        triggered = conn.execute("""
            INSERT INTO proximity_cooldowns(recipient_id, other_user_id, last_notified_at)
            VALUES (%s,%s,now())
            ON CONFLICT(recipient_id,other_user_id) DO UPDATE
              SET last_notified_at=now()
              WHERE proximity_cooldowns.last_notified_at < now()-interval '30 minutes'
            RETURNING recipient_id
        """, (recipient, other)).fetchone()
        if triggered:
            conn.execute(
                "INSERT INTO alerts(recipient_id,other_user_id) VALUES (%s,%s)", (recipient, other)
            )
            queued_tokens += [r["token"] for r in conn.execute(
                "SELECT token FROM device_push_tokens WHERE user_id=%s", (recipient,)
            ).fetchall()]
    return queued_tokens


def send_push(tokens):
    if os.getenv("ENABLE_EXPO_PUSH", "false").lower() != "true" or not tokens:
        return
    try:
        with httpx.Client(timeout=4) as client:
            response = client.post("https://exp.host/--/api/v2/push/send", json=[
                {"to": token, "title": "Someone nearby", "body": "An opted-in user is near you.", "data": {"type": "proximity"}}
                for token in tokens
            ])
            response.raise_for_status()
    except httpx.HTTPError:
        # TODO: production: enqueue and retry with Expo receipts / invalid-token cleanup.
        pass


@app.put("/me/location")
def update_location(body: LocationUpdate, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        actor = current_user(conn, user_id)
        if not actor["sharing_enabled"]:
            raise HTTPException(403, "Enable location sharing first")
        conn.execute("""
            INSERT INTO user_locations(user_id,position,accuracy_m,updated_at)
            VALUES(%s, ST_SetSRID(ST_MakePoint(%s,%s),4326)::geography,%s,now())
            ON CONFLICT(user_id) DO UPDATE SET
               position=EXCLUDED.position, accuracy_m=EXCLUDED.accuracy_m, updated_at=now()
        """, (user_id, body.longitude, body.latitude, body.accuracy_m))
        tokens = create_alerts(conn, user_id)
        conn.commit()
    send_push(tokens)
    return {"ok": True}


@app.delete("/me/location", status_code=204)
def remove_location(user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.execute("DELETE FROM user_locations WHERE user_id=%s", (user_id,))
        conn.commit()


@app.get("/users/nearby")
def nearby(radius_m: int = Query(default=2000, ge=50, le=5000), user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        if not current_user(conn, user_id)["sharing_enabled"]:
            raise HTTPException(403, "Location sharing must be enabled to view other users")
        viewer = conn.execute("SELECT 1 FROM user_locations WHERE user_id=%s AND updated_at>now()-interval '120 seconds'", (user_id,)).fetchone()
        if not viewer:
            return {"users": [], "note": "Your current location is stale or unavailable"}
        rows = conn.execute("""
            SELECT u.id, u.display_name,
              ST_Y(l.position::geometry) AS latitude,
              ST_X(l.position::geometry) AS longitude,
              round(ST_Distance(l.position, self.position)::numeric) AS distance_m,
              l.updated_at
            FROM users u
            JOIN user_locations l ON l.user_id=u.id
            JOIN user_locations self ON self.user_id=%s
            WHERE u.id<>%s AND u.sharing_enabled
              AND l.updated_at>now()-interval '120 seconds'
              AND ST_DWithin(l.position, self.position, %s)
              AND NOT EXISTS (
                SELECT 1 FROM user_blocks b
                WHERE (b.blocker_id=u.id AND b.blocked_id=%s)
                   OR (b.blocker_id=%s AND b.blocked_id=u.id))
            ORDER BY ST_Distance(l.position,self.position)
            LIMIT 100
        """, (user_id, user_id, radius_m, user_id, user_id)).fetchall()
        return {"users": [{**row, "id": str(row["id"]), "distance_m": float(row["distance_m"]), "updated_at": row["updated_at"].isoformat()} for row in rows]}


@app.get("/alerts")
def list_alerts(user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        rows = conn.execute("""
            SELECT a.id,a.kind,a.created_at,a.read_at,a.other_user_id,
                u.display_name AS other_name
            FROM alerts a JOIN users u ON u.id=a.other_user_id
            WHERE a.recipient_id=%s
              AND NOT EXISTS (SELECT 1 FROM user_blocks b
                WHERE (b.blocker_id=a.recipient_id AND b.blocked_id=a.other_user_id)
                OR (b.blocker_id=a.other_user_id AND b.blocked_id=a.recipient_id))
            ORDER BY a.created_at DESC LIMIT 50
        """, (user_id,)).fetchall()
        return [{**r,"other_user_id":str(r["other_user_id"]),"created_at":r["created_at"].isoformat(),"read_at":r["read_at"].isoformat() if r["read_at"] else None} for r in rows]


@app.post("/chats/request", status_code=201)
def chat_request(body: ChatRequest, user_id: str = Depends(get_user_id)):
    other = uid(body.other_user_id)
    if other == user_id:
        raise HTTPException(400, "Cannot message yourself")
    with pool.connection() as conn:
        conn.row_factory = dict_row
        ensure_not_blocked(conn, user_id, other)
        # Server-side proximity check: the requester's own alert radius is the gate.
        eligible = conn.execute("""
            SELECT 1 FROM users requester JOIN users other ON other.id=%s
            JOIN user_locations lr ON lr.user_id=requester.id
            JOIN user_locations lo ON lo.user_id=other.id
            WHERE requester.id=%s AND requester.sharing_enabled
              AND other.sharing_enabled AND other.allow_chat_requests
              AND lr.updated_at>now()-interval '120 seconds'
              AND lo.updated_at>now()-interval '120 seconds'
              AND ST_DWithin(lr.position,lo.position,requester.alert_radius_m)
        """, (other, user_id)).fetchone()
        if not eligible:
            raise HTTPException(403, "User is not eligible for a nearby chat request")
        existing = conn.execute("""
            SELECT id,status FROM conversations WHERE
             (user_a=%s AND user_b=%s) OR (user_a=%s AND user_b=%s)
        """, (user_id,other,other,user_id)).fetchone()
        if existing:
            return {"id": str(existing["id"]), "status": existing["status"]}
        row = conn.execute("""
            INSERT INTO conversations(user_a,user_b,requested_by)
            VALUES(%s,%s,%s) RETURNING id,status
        """, (user_id,other,user_id)).fetchone()
        conn.commit()
        return {"id": str(row["id"]), "status": row["status"]}


@app.get("/chats")
def list_chats(user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        rows = conn.execute("""
          SELECT c.id,c.status,c.requested_by,c.created_at,
            CASE WHEN c.user_a=%s THEN c.user_b ELSE c.user_a END AS other_user_id,
            u.display_name AS other_name
          FROM conversations c
          JOIN users u ON u.id=CASE WHEN c.user_a=%s THEN c.user_b ELSE c.user_a END
          WHERE (c.user_a=%s OR c.user_b=%s)
          AND NOT EXISTS(SELECT 1 FROM user_blocks b
             WHERE (b.blocker_id=c.user_a AND b.blocked_id=c.user_b)
                OR (b.blocker_id=c.user_b AND b.blocked_id=c.user_a))
          ORDER BY c.created_at DESC
        """, (user_id,user_id,user_id,user_id)).fetchall()
        return [{**r, "id":str(r["id"]),"requested_by":str(r["requested_by"]),"other_user_id":str(r["other_user_id"]),"created_at":r["created_at"].isoformat()} for r in rows]


@app.post("/chats/{chat_id}/decision")
def decide_chat(chat_id: str, body: ChatDecision, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        chat = get_conversation(conn, chat_id, user_id)
        if str(chat["requested_by"]) == user_id:
            raise HTTPException(403, "Only the recipient can decide")
        if chat["status"] != "pending":
            raise HTTPException(409, "Request already decided")
        status = "accepted" if body.action == "accept" else "declined"
        conn.execute("UPDATE conversations SET status=%s WHERE id=%s", (status, chat["id"]))
        conn.commit()
        return {"status": status}


@app.get("/chats/{chat_id}/messages")
def messages(chat_id: str, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        chat = get_conversation(conn, chat_id, user_id, require_accepted=True)
        rows = conn.execute("""
          SELECT id,sender_id,body,created_at FROM messages
          WHERE conversation_id=%s ORDER BY created_at DESC LIMIT 100
        """, (chat["id"],)).fetchall()
        return [{**r,"sender_id":str(r["sender_id"]),"created_at":r["created_at"].isoformat()} for r in reversed(rows)]


@app.post("/chats/{chat_id}/messages", status_code=201)
def send_message(chat_id: str, body: MessageCreate, user_id: str = Depends(get_user_id)):
    if not body.body.strip():
        raise HTTPException(422, "Message is empty")
    with pool.connection() as conn:
        conn.row_factory = dict_row
        chat = get_conversation(conn, chat_id, user_id, require_accepted=True)
        row = conn.execute("""
          INSERT INTO messages(conversation_id,sender_id,body) VALUES(%s,%s,%s)
          RETURNING id,sender_id,body,created_at
        """, (chat["id"],user_id,body.body.strip())).fetchone()
        conn.commit()
        return {**row,"sender_id":str(row["sender_id"]),"created_at":row["created_at"].isoformat()}


@app.post("/users/{other_id}/block", status_code=204)
def block_user(other_id: str, user_id: str = Depends(get_user_id)):
    other = uid(other_id)
    if user_id == other:
        raise HTTPException(400, "Cannot block yourself")
    with pool.connection() as conn:
        try:
            conn.execute("INSERT INTO user_blocks(blocker_id,blocked_id) VALUES(%s,%s) ON CONFLICT DO NOTHING", (user_id,other))
            conn.commit()
        except errors.ForeignKeyViolation as exc:
            raise HTTPException(404, "User not found") from exc


@app.post("/users/{other_id}/report", status_code=201)
def report_user(other_id: str, body: ReportCreate, user_id: str = Depends(get_user_id)):
    other = uid(other_id)
    if other == user_id:
        raise HTTPException(400, "Cannot report yourself")
    with pool.connection() as conn:
        try:
            conn.execute("INSERT INTO user_reports(reporter_id,reported_id,reason) VALUES(%s,%s,%s)", (user_id,other,body.reason))
            conn.commit()
        except errors.ForeignKeyViolation as exc:
            raise HTTPException(404, "User not found") from exc
    return {"submitted": True}


@app.post("/devices/push-token", status_code=204)
def register_push_token(body: PushToken, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.execute("""
          INSERT INTO device_push_tokens(token,user_id) VALUES(%s,%s)
          ON CONFLICT(token) DO UPDATE SET user_id=EXCLUDED.user_id,updated_at=now()
        """, (body.token,user_id))
        conn.commit()


@app.delete("/devices/push-token", status_code=204)
def unregister_push_token(body: PushToken, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.execute("DELETE FROM device_push_tokens WHERE token=%s AND user_id=%s", (body.token,user_id))
        conn.commit()

from app.hunts import router as hunts_router
app.include_router(hunts_router)
