"""Pydantic v2 schemas for authentication, registration, and session state."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.security import validate_email_format, validate_password_strength
from app.schemas.student import StudentProfileRead


class AuthRegisterRequest(BaseModel):
    """Input payload for POST /api/auth/register."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    full_name: str = Field(min_length=2, max_length=160)
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def check_and_normalize_email(cls, value: str) -> str:
        return validate_email_format(value)

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def check_password_confirmation(self) -> "AuthRegisterRequest":
        if self.confirm_password is not None and self.confirm_password != self.password:
            raise ValueError("Passwords do not match.")
        return self


class AuthLoginRequest(BaseModel):
    """Input payload for POST /api/auth/login."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_login_email(cls, value: str) -> str:
        return validate_email_format(value)


class UserRead(BaseModel):
    """Public user representation (never exposes password hashes or tokens)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    is_active: bool
    is_demo: bool
    created_at: datetime
    updated_at: datetime


class AuthSessionResponse(BaseModel):
    """Authenticated session metadata returned after auth operations."""

    model_config = ConfigDict(extra="forbid")

    authenticated: bool = True
    user: UserRead
    student: StudentProfileRead
    csrf_token: str


class LogoutResponse(BaseModel):
    """Confirmation payload after revoking a refresh session and clearing cookies."""

    model_config = ConfigDict(extra="forbid")

    authenticated: bool = False
    message: str
