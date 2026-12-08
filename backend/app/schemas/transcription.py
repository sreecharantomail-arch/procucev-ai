from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class TranscriptionBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    transcript_text: str = Field(..., min_length=1)
    detected_language: str = Field(default="auto", min_length=1, max_length=64)
    duration_seconds: float = Field(default=0.0, ge=0.0)


class TranscriptionCreate(TranscriptionBase):
    pass


class TranscriptionUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    transcript_text: Optional[str] = Field(default=None, min_length=1)
    detected_language: Optional[str] = Field(default=None, min_length=1, max_length=64)
    duration_seconds: Optional[float] = Field(default=None, ge=0.0)


class TranscriptionResponse(TranscriptionBase):
    id: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TranscriptionListResponse(BaseModel):
    items: List[TranscriptionResponse]
    total: int
    page: int
    page_size: int


class DashboardStatsResponse(BaseModel):
    total_transcriptions: int
    recent_transcriptions_count: int
    total_duration_seconds: float
    recent_transcriptions: List[TranscriptionResponse]


class HealthResponse(BaseModel):
    status: str
    app_name: str
    database: str
    whisper_model: str
    whisper_loaded: bool

