from collections.abc import AsyncGenerator

from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.db.session import get_async_session


bearer_scheme = HTTPBearer(auto_error=False)


class AuthenticatedUser(BaseModel):
    id: str
    email: str | None = None
    claims: dict


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async for session in get_async_session():
        yield session


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Security(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    if credentials is None:
        if settings.dev_auth_enabled and settings.dev_auth_user_id:
            return AuthenticatedUser(
                id=str(settings.dev_auth_user_id),
                email=settings.dev_auth_email,
                claims={"sub": str(settings.dev_auth_user_id), "email": settings.dev_auth_email},
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "not_authenticated", "message": "Missing bearer token."},
        )

    token = credentials.credentials
    try:
        if settings.auth_require_verified_jwt:
            if not settings.supabase_jwt_secret:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail={
                        "code": "auth_not_configured",
                        "message": "SUPABASE_JWT_SECRET is required for verified JWT auth.",
                    },
                )
            claims = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=[settings.supabase_jwt_algorithm],
                audience=settings.supabase_jwt_audience,
            )
        else:
            claims = jwt.get_unverified_claims(token)
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_token", "message": "Invalid bearer token."},
        ) from exc

    user_id = claims.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_token", "message": "Token does not include a subject."},
        )

    return AuthenticatedUser(id=str(user_id), email=claims.get("email"), claims=claims)
