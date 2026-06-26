from fastapi import APIRouter

from app.api.routes import (
    boq,
    clients,
    companies,
    company_members,
    health,
    measurements,
    project_documents,
    projects,
    quotations,
    rooms,
)
from app.core.config import get_settings

settings = get_settings()

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(companies.router, prefix=settings.api_v1_prefix)
api_router.include_router(company_members.router, prefix=settings.api_v1_prefix)
api_router.include_router(clients.router, prefix=settings.api_v1_prefix)
api_router.include_router(projects.router, prefix=settings.api_v1_prefix)
api_router.include_router(rooms.router, prefix=settings.api_v1_prefix)
api_router.include_router(project_documents.router, prefix=settings.api_v1_prefix)
api_router.include_router(measurements.router, prefix=settings.api_v1_prefix)
api_router.include_router(boq.router, prefix=settings.api_v1_prefix)
api_router.include_router(quotations.router, prefix=settings.api_v1_prefix)
