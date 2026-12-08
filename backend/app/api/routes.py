from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.schemas.transcription import (
    DashboardStatsResponse,
    HealthResponse,
    TranscriptionCreate,
    TranscriptionListResponse,
    TranscriptionResponse,
    TranscriptionUpdate,
)
from app.services import transcription_service
from app.services.speech_service import speech_service

router = APIRouter(prefix="/api", tags=["Voxora API"])


@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    settings = get_settings()
    db_status = "connected"
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {exc}",
        ) from exc

    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        database=db_status,
        whisper_model=settings.whisper_model_size,
        whisper_loaded=speech_service.is_loaded,
    )


@router.get("/config")
def get_app_config() -> dict:
    settings = get_settings()
    return {
        "app_name": settings.app_name,
        "whisper_model_size": settings.whisper_model_size,
        "whisper_device": settings.whisper_device,
        "whisper_compute_type": settings.whisper_compute_type,
        "max_audio_chunk_bytes": settings.max_audio_chunk_bytes,
        "supported_languages": ["auto", "en", "hi"],
    }


@router.get("/dashboard/stats", response_model=DashboardStatsResponse)
def dashboard_stats(db: Session = Depends(get_db)) -> DashboardStatsResponse:
    try:
        return transcription_service.get_dashboard_stats(db)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve dashboard statistics.",
        ) from exc


@router.get("/transcriptions", response_model=TranscriptionListResponse)
def list_transcriptions(
    search: Optional[str] = Query(default=None, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
) -> TranscriptionListResponse:
    items, total = transcription_service.list_transcriptions(
        db=db,
        search=search,
        page=page,
        page_size=page_size,
    )
    return TranscriptionListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/transcriptions/{transcription_id}", response_model=TranscriptionResponse)
def get_transcription(
    transcription_id: str,
    db: Session = Depends(get_db),
) -> TranscriptionResponse:
    record = transcription_service.get_transcription(db, transcription_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription not found.",
        )
    return record


@router.post(
    "/transcriptions",
    response_model=TranscriptionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_transcription(
    payload: TranscriptionCreate,
    db: Session = Depends(get_db),
) -> TranscriptionResponse:
    try:
        return transcription_service.create_transcription(db, payload)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save transcription.",
        ) from exc


@router.put("/transcriptions/{transcription_id}", response_model=TranscriptionResponse)
def update_transcription(
    transcription_id: str,
    payload: TranscriptionUpdate,
    db: Session = Depends(get_db),
) -> TranscriptionResponse:
    record = transcription_service.get_transcription(db, transcription_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription not found.",
        )
    try:
        return transcription_service.update_transcription(db, record, payload)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update transcription.",
        ) from exc


@router.delete(
    "/transcriptions/{transcription_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_transcription(
    transcription_id: str,
    db: Session = Depends(get_db),
) -> None:
    record = transcription_service.get_transcription(db, transcription_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription not found.",
        )
    try:
        transcription_service.delete_transcription(db, record)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete transcription.",
        ) from exc

