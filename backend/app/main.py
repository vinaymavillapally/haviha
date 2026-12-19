"""FastAPI application entry point for the HAVIHA backend."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, select

from app.api.router import api_router
from app.core.config import get_settings
from app.core.database import SessionLocal, engine, init_db
from app.models.student import StudentProfile
from app.services.auth_service import DEMO_STUDENT_FULL_NAME, ensure_demo_account_seeded

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Initialize SQLite storage on startup and dispose the engine on shutdown."""
    init_db()
    with SessionLocal() as db:
        has_legacy_demo = db.scalars(
            select(StudentProfile.id).where(
                StudentProfile.user_id.is_(None),
                func.lower(StudentProfile.full_name) == DEMO_STUDENT_FULL_NAME.lower(),
            )
        ).first()
        if has_legacy_demo is not None:
            ensure_demo_account_seeded(db)
    yield
    engine.dispose()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(HTTPException)
    async def http_exception_handler(
        _request: Request, exc: HTTPException
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.detail,
                "service": settings.service_name,
            },
            headers=exc.headers,
        )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={
                "detail": "Request validation failed",
                "errors": jsonable_encoder(exc.errors()),
                "service": settings.service_name,
            },
        )

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled error in %s: %s", settings.service_name, exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "detail": "Internal server error",
                "service": settings.service_name,
            },
        )

    application.include_router(api_router, prefix=settings.api_prefix)
    return application


app = create_app()
