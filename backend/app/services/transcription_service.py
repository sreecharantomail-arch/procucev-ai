from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.transcription import Transcription
from app.schemas.transcription import (
    DashboardStatsResponse,
    TranscriptionCreate,
    TranscriptionUpdate,
)


def create_transcription(db: Session, payload: TranscriptionCreate) -> Transcription:
    record = Transcription(
        title=payload.title.strip(),
        transcript_text=payload.transcript_text.strip(),
        detected_language=payload.detected_language.strip(),
        duration_seconds=payload.duration_seconds,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def get_transcription(db: Session, transcription_id: str) -> Optional[Transcription]:
    return db.get(Transcription, transcription_id)


def list_transcriptions(
    db: Session,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[Transcription], int]:
    query = select(Transcription)
    count_query = select(func.count()).select_from(Transcription)

    if search and search.strip():
        term = f"%{search.strip()}%"
        condition = or_(
            Transcription.title.ilike(term),
            Transcription.transcript_text.ilike(term),
            Transcription.detected_language.ilike(term),
        )
        query = query.where(condition)
        count_query = count_query.where(condition)

    total = db.scalar(count_query) or 0
    offset = (page - 1) * page_size
    items = list(
        db.scalars(
            query.order_by(Transcription.created_at.desc()).offset(offset).limit(page_size)
        ).all()
    )
    return items, total


def update_transcription(
    db: Session,
    record: Transcription,
    payload: TranscriptionUpdate,
) -> Transcription:
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(record, field, value)

    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def delete_transcription(db: Session, record: Transcription) -> None:
    db.delete(record)
    db.commit()


def get_dashboard_stats(db: Session) -> DashboardStatsResponse:
    total_transcriptions = db.scalar(select(func.count()).select_from(Transcription)) or 0
    seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)
    recent_count = (
        db.scalar(
            select(func.count())
            .select_from(Transcription)
            .where(Transcription.created_at >= seven_days_ago)
        )
        or 0
    )
    total_duration = (
        db.scalar(select(func.coalesce(func.sum(Transcription.duration_seconds), 0.0)))
        or 0.0
    )
    recent_items = list(
        db.scalars(
            select(Transcription).order_by(Transcription.created_at.desc()).limit(5)
        ).all()
    )

    return DashboardStatsResponse(
        total_transcriptions=total_transcriptions,
        recent_transcriptions_count=recent_count,
        total_duration_seconds=float(total_duration),
        recent_transcriptions=recent_items,
    )

