import os
from datetime import datetime, timedelta, timezone
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from fastapi import Header, HTTPException

ISSUER = "nearby-starter"
PASSWORDS = PasswordHasher()


def secret() -> str:
    value = os.getenv("JWT_SECRET", "")
    if len(value) < 32:
        raise RuntimeError("Set JWT_SECRET to a random string of at least 32 characters")
    return value


def hash_password(password: str) -> str:
    return PASSWORDS.hash(password)


def check_password(password_hash: str, supplied: str) -> bool:
    try:
        return PASSWORDS.verify(password_hash, supplied)
    except (VerifyMismatchError, VerificationError):
        return False


def make_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": user_id, "iss": ISSUER, "iat": now, "exp": now + timedelta(hours=12)},
        secret(), algorithm="HS256"
    )


def get_user_id(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing bearer token")
    try:
        payload = jwt.decode(
            authorization[7:], secret(), algorithms=["HS256"], issuer=ISSUER,
            options={"require": ["sub", "exp", "iat", "iss"]}
        )
        return str(payload["sub"])
    except (jwt.InvalidTokenError, KeyError) as exc:
        raise HTTPException(401, "Invalid or expired token") from exc
