"""Private server-side file validation and storage operations."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
import uuid

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

_ALLOWED_EXTENSIONS: dict[str, str] = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".pdf": "application/pdf",
}

_ALLOWED_MIME_TYPES: frozenset[str] = frozenset(
    {"image/jpeg", "image/png", "application/pdf"}
)

_SAFE_KEY_PATTERN = re.compile(r"^[a-f0-9]{32}\.(?:jpg|jpeg|png|pdf)$")


@dataclass(frozen=True)
class StoredFileInfo:
    """Metadata returned after safely persisting an uploaded file."""

    storage_ref: str
    sanitized_filename: str
    mime_type: str
    file_size_bytes: int
    content: bytes


def sanitize_filename(raw_name: str | None) -> str:
    """Sanitize a client-supplied filename against path traversal and control bytes."""
    if not raw_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid filename is required.",
        )

    # Normalize Windows or POSIX separators before extracting basename.
    normalized = raw_name.replace("\\", "/")
    base_name = Path(normalized).name.strip()
    base_name = re.sub(r"[\x00-\x1f\x7f]", "", base_name)
    base_name = re.sub(r"[^A-Za-z0-9._ -]", "_", base_name).strip(". ")

    if not base_name or base_name in {".", ".."}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename provided.",
        )

    if len(base_name) > 180:
        stem = Path(base_name).stem[:140]
        suffix = Path(base_name).suffix[:20]
        base_name = f"{stem}{suffix}"

    return base_name


def detect_magic_mime(payload: bytes) -> str | None:
    """Inspect magic-byte headers to determine actual file format."""
    if payload.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if payload.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if payload.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def _resolve_private_path(storage_ref: str) -> Path:
    if not _SAFE_KEY_PATTERN.fullmatch(storage_ref):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid storage reference.",
        )

    base_dir = get_settings().resolved_upload_dir.resolve()
    candidate = (base_dir / storage_ref).resolve()
    if not candidate.is_relative_to(base_dir):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid storage path.",
        )
    return candidate


async def validate_and_store_upload(upload: UploadFile) -> StoredFileInfo:
    """Validate extension, MIME, size limit, and magic bytes before saving privately."""
    settings = get_settings()
    sanitized_name = sanitize_filename(upload.filename)
    extension = Path(sanitized_name).suffix.lower()

    if extension not in _ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file extension. Allowed formats: JPEG, PNG, PDF.",
        )

    declared_mime = (upload.content_type or "").split(";")[0].strip().lower()
    if declared_mime and declared_mime not in _ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported MIME type. Allowed types: image/jpeg, image/png, application/pdf.",
        )

    expected_mime = _ALLOWED_EXTENSIONS[extension]
    if declared_mime and declared_mime != expected_mime:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Declared MIME type does not match file extension.",
        )

    max_bytes = settings.max_upload_size_bytes
    chunks: list[bytes] = []
    total_size = 0
    while True:
        chunk = await upload.read(65536)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
            )
        chunks.append(chunk)

    payload = b"".join(chunks)
    if total_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    detected_mime = detect_magic_mime(payload)
    if detected_mime is None or detected_mime != expected_mime:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File signature does not match an allowed JPEG, PNG, or PDF document.",
        )

    storage_dir = settings.resolved_upload_dir.resolve()
    storage_dir.mkdir(parents=True, exist_ok=True)

    storage_ref = f"{uuid.uuid4().hex}{extension}"
    destination = _resolve_private_path(storage_ref)

    with open(destination, "xb") as file_handle:
        file_handle.write(payload)

    return StoredFileInfo(
        storage_ref=storage_ref,
        sanitized_filename=sanitized_name,
        mime_type=detected_mime,
        file_size_bytes=total_size,
        content=payload,
    )


def read_private_file(storage_ref: str | None) -> bytes:
    """Read bytes from an existing private storage reference."""
    if not storage_ref:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This document record has no uploaded file attached.",
        )

    target = _resolve_private_path(storage_ref)
    if not target.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored document file could not be found.",
        )
    return target.read_bytes()


def delete_private_file(storage_ref: str | None) -> None:
    """Safely remove a stored private file if present."""
    if not storage_ref:
        return
    try:
        target = _resolve_private_path(storage_ref)
    except HTTPException:
        return
    if target.is_file():
        target.unlink()
