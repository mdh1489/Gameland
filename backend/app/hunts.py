"""Private Hunt Journal API for the Gameland+ PostgreSQL/PostGIS schema.

Drop-in router: uses the existing JWT dependency and psycopg connection pool.
All hunt and waypoint reads/writes are scoped to the authenticated user.
"""
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from psycopg import errors
from psycopg.rows import dict_row

from app.auth import get_user_id
from app.db import pool
from app.hunt_schemas import HuntStart, HuntEnd, TrackBatch, WaypointIn

router = APIRouter(prefix="/hunts", tags=["Hunt Journal"])

# Flatten PostGIS geography into WGS84 coordinates for the mobile app.
HUNT_COLUMNS = """
    h.id, h.title, h.status, h.started_at, h.ended_at,
    h.notes, h.is_demo, h.created_at,
    ST_Y(h.start_position::geometry) AS start_latitude,
    ST_X(h.start_position::geometry) AS start_longitude,
    ST_Y(h.end_position::geometry) AS end_latitude,
    ST_X(h.end_position::geometry) AS end_longitude
"""
WAYPOINT_COLUMNS = """
    w.id, w.hunt_id, w.kind, w.label, w.notes, w.visibility,
    w.is_demo, w.created_at,
    ST_Y(w.position::geometry) AS latitude,
    ST_X(w.position::geometry) AS longitude
"""


def owned_hunt(conn, hunt_id: UUID, user_id: str):
    """A nonexistent hunt and another user's hunt produce the same 404."""
    row = conn.execute(
        f"SELECT {HUNT_COLUMNS} FROM hunt_sessions h WHERE h.id=%s AND h.user_id=%s",
        (hunt_id, user_id),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Hunt not found")
    return row


def hunt_waypoints(conn, hunt_id: UUID, user_id: str):
    return conn.execute(
        f"""SELECT {WAYPOINT_COLUMNS} FROM hunt_waypoints w
            WHERE w.hunt_id=%s AND w.user_id=%s ORDER BY w.created_at, w.id""",
        (hunt_id, user_id),
    ).fetchall()


@router.get("")
def list_hunts(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user_id: str = Depends(get_user_id),
):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        rows = conn.execute(
            f"""SELECT {HUNT_COLUMNS},
              (SELECT count(*) FROM hunt_track_points t WHERE t.hunt_id=h.id) AS point_count,
              (SELECT count(*) FROM hunt_waypoints w WHERE w.hunt_id=h.id AND w.user_id=h.user_id) AS waypoint_count
            FROM hunt_sessions h WHERE h.user_id=%s
            ORDER BY h.started_at DESC, h.id LIMIT %s OFFSET %s""",
            (user_id, limit, offset),
        ).fetchall()
        return {"hunts": rows, "limit": limit, "offset": offset}


@router.post("", status_code=201)
def start_hunt(body: HuntStart, user_id: str = Depends(get_user_id)):
    # Client-generated UUID makes an offline retry idempotent.
    with pool.connection() as conn:
        conn.row_factory = dict_row
        try:
            row = conn.execute(
                """INSERT INTO hunt_sessions
                   (id,user_id,title,status,started_at,start_position,notes)
                   VALUES (%s,%s,%s,'active',%s,
                     ST_SetSRID(ST_MakePoint(%s,%s),4326)::geography,%s)
                   ON CONFLICT(id) DO NOTHING RETURNING id""",
                (body.id, user_id, body.title, body.started_at,
                 body.start_longitude, body.start_latitude, body.notes),
            ).fetchone()
        except errors.UniqueViolation as exc:
            # Most commonly one active hunt already exists for this user.
            raise HTTPException(409, "An active hunt already exists") from exc

        if row is None:
            existing = conn.execute(
                f"SELECT {HUNT_COLUMNS} FROM hunt_sessions h WHERE h.id=%s AND h.user_id=%s",
                (body.id, user_id),
            ).fetchone()
            if not existing:
                raise HTTPException(409, "Hunt ID conflicts with an existing record")
            same_request = (
                existing["title"] == body.title
                and existing["started_at"] == body.started_at
                and existing["notes"] == body.notes
                and abs(existing["start_latitude"] - body.start_latitude) < 1e-7
                and abs(existing["start_longitude"] - body.start_longitude) < 1e-7
            )
            if not same_request:
                raise HTTPException(409, "Hunt ID was already used with different data")
            return {"hunt": existing, "already_exists": True}

        created = owned_hunt(conn, body.id, user_id)
        conn.commit()
        return {"hunt": created, "already_exists": False}


@router.get("/{hunt_id}")
def get_hunt(hunt_id: UUID, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        hunt = owned_hunt(conn, hunt_id, user_id)
        waypoints = hunt_waypoints(conn, hunt_id, user_id)
        count = conn.execute(
            "SELECT count(*) AS n FROM hunt_track_points WHERE hunt_id=%s", (hunt_id,)
        ).fetchone()["n"]
        return {"hunt": hunt, "waypoints": waypoints, "point_count": count}


@router.get("/{hunt_id}/waypoints")
def list_waypoints(hunt_id: UUID, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        owned_hunt(conn, hunt_id, user_id)
        return {"waypoints": hunt_waypoints(conn, hunt_id, user_id)}


@router.post("/{hunt_id}/waypoints", status_code=201)
def add_waypoint(hunt_id: UUID, body: WaypointIn, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        owned_hunt(conn, hunt_id, user_id)
        row = conn.execute(
            """INSERT INTO hunt_waypoints
               (id,user_id,hunt_id,kind,label,position,notes,visibility)
               VALUES (%s,%s,%s,%s,%s,
                 ST_SetSRID(ST_MakePoint(%s,%s),4326)::geography,%s,'private')
               ON CONFLICT(id) DO NOTHING RETURNING id""",
            (body.id, user_id, hunt_id, body.kind, body.label,
             body.longitude, body.latitude, body.notes),
        ).fetchone()
        existing = conn.execute(
            f"SELECT {WAYPOINT_COLUMNS} FROM hunt_waypoints w WHERE w.id=%s AND w.user_id=%s AND w.hunt_id=%s",
            (body.id, user_id, hunt_id),
        ).fetchone()
        if not existing:
            raise HTTPException(409, "Waypoint ID conflicts with an existing record")
        if row is None:
            if (existing["kind"] != body.kind or existing["label"] != body.label
                or existing["notes"] != body.notes
                or abs(existing["latitude"] - body.latitude) >= 1e-7
                or abs(existing["longitude"] - body.longitude) >= 1e-7):
                raise HTTPException(409, "Waypoint ID was already used with different data")
        conn.commit()
        return {"waypoint": existing, "already_exists": row is None}


@router.post("/{hunt_id}/track-points")
def add_track_points(hunt_id: UUID, body: TrackBatch, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        owned_hunt(conn, hunt_id, user_id)
        inserted = 0
        for point in body.points:
            try:
                row = conn.execute(
                    """INSERT INTO hunt_track_points
                       (id,hunt_id,seq,position,accuracy_m,recorded_at)
                       VALUES (%s,%s,%s,
                         ST_SetSRID(ST_MakePoint(%s,%s),4326)::geography,%s,%s)
                       ON CONFLICT(hunt_id,seq) DO NOTHING RETURNING id""",
                    (point.id, hunt_id, point.seq, point.longitude, point.latitude,
                     point.accuracy_m, point.recorded_at),
                ).fetchone()
            except errors.UniqueViolation as exc:
                raise HTTPException(409, "Track-point ID already belongs to another record") from exc
            if row:
                inserted += 1
                continue
            # A retry must match the previous record; do not silently overwrite GPS history.
            existing = conn.execute(
                """SELECT id, recorded_at, accuracy_m,
                    ST_Y(position::geometry) AS latitude,
                    ST_X(position::geometry) AS longitude
                   FROM hunt_track_points WHERE hunt_id=%s AND seq=%s""",
                (hunt_id, point.seq),
            ).fetchone()
            if (not existing or existing["id"] != point.id
                or existing["recorded_at"] != point.recorded_at
                or ((existing["accuracy_m"] is None) != (point.accuracy_m is None))
                or (existing["accuracy_m"] is not None and point.accuracy_m is not None
                    and abs(existing["accuracy_m"] - point.accuracy_m) >= 0.001)
                or abs(existing["latitude"] - point.latitude) >= 1e-7
                or abs(existing["longitude"] - point.longitude) >= 1e-7):
                raise HTTPException(409, "Track-point sequence already used with different data")
        conn.commit()
        return {"received": len(body.points), "inserted": inserted,
                "already_exists": len(body.points) - inserted}


@router.get("/{hunt_id}/route")
def get_route(hunt_id: UUID, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        owned_hunt(conn, hunt_id, user_id)
        points = conn.execute(
            """SELECT ST_X(position::geometry) AS longitude,
                      ST_Y(position::geometry) AS latitude
               FROM hunt_track_points WHERE hunt_id=%s ORDER BY seq""",
            (hunt_id,),
        ).fetchall()
        coordinates = [[p["longitude"], p["latitude"]] for p in points]
        # A GeoJSON LineString needs two or more coordinates. Null geometry otherwise.
        return {"type": "Feature", "id": str(hunt_id),
                "geometry": {"type": "LineString", "coordinates": coordinates}
                if len(coordinates) >= 2 else None,
                "properties": {"hunt_id": str(hunt_id), "point_count": len(coordinates)}}


@router.patch("/{hunt_id}/end")
def end_hunt(hunt_id: UUID, body: HuntEnd, user_id: str = Depends(get_user_id)):
    with pool.connection() as conn:
        conn.row_factory = dict_row
        hunt = owned_hunt(conn, hunt_id, user_id)
        if body.ended_at < hunt["started_at"]:
            raise HTTPException(422, "End time cannot precede start time")
        if hunt["status"] == "completed":
            if hunt["ended_at"] == body.ended_at:
                return {"hunt": hunt, "already_completed": True}
            raise HTTPException(409, "Hunt is already completed with a different end time")
        cursor = conn.execute(
            """UPDATE hunt_sessions h SET status='completed', ended_at=%s,
                   end_position=CASE WHEN %s::double precision IS NULL THEN NULL
                     ELSE ST_SetSRID(ST_MakePoint(%s,%s),4326)::geography END,
                   notes=COALESCE(%s,notes)
               WHERE h.id=%s AND h.user_id=%s AND h.status='active'""",
            (body.ended_at, body.end_longitude, body.end_longitude,
             body.end_latitude, body.notes, hunt_id, user_id),
        )
        if cursor.rowcount != 1:
            raise HTTPException(409, "Hunt status changed; reload and retry")
        updated = owned_hunt(conn, hunt_id, user_id)
        conn.commit()
        return {"hunt": updated, "already_completed": False}
