from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response


class SupabaseAuthContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        authorization = request.headers.get("authorization", "")
        request.state.supabase_bearer_token = None
        if authorization.lower().startswith("bearer "):
            request.state.supabase_bearer_token = authorization[7:].strip()
        return await call_next(request)

