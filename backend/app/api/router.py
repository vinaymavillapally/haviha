"""Modular API route registration for the HAVIHA backend."""

from fastapi import APIRouter

from app.api.routes.applications import router as applications_router
from app.api.routes.application_health import router as application_health_router
from app.api.routes.auth import router as auth_router
from app.api.routes.documents import router as documents_router
from app.api.routes.eligibility import router as eligibility_router
from app.api.routes.health import router as health_router
from app.api.routes.rescue import router as rescue_router
from app.api.routes.scholarships import router as scholarships_router
from app.api.routes.students import router as students_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(students_router)
api_router.include_router(scholarships_router)
api_router.include_router(applications_router)
api_router.include_router(eligibility_router)
api_router.include_router(documents_router)
api_router.include_router(application_health_router)
api_router.include_router(rescue_router)
