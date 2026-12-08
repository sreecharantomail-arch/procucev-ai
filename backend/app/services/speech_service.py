import asyncio
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
import threading
from typing import Optional

import numpy as np

from app.core.config import get_settings


@dataclass
class TranscriptionResult:
    finalized_text: str
    provisional_text: str
    detected_language: str
    duration_seconds: float


class SpeechService:
    """Thread-safe Faster-Whisper service with non-blocking executor inference."""

    def __init__(self) -> None:
        self._model = None
        self._lock = threading.Lock()
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="whisper-worker")
        self._load_error: Optional[str] = None

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def load_error(self) -> Optional[str]:
        return self._load_error

    def _ensure_model(self):
        if self._model is not None:
            return self._model

        with self._lock:
            if self._model is not None:
                return self._model

            settings = get_settings()
            try:
                from faster_whisper import WhisperModel

                self._model = WhisperModel(
                    settings.whisper_model_size,
                    device=settings.whisper_device,
                    compute_type=settings.whisper_compute_type,
                )
                self._load_error = None
                return self._model
            except Exception as exc:  # pragma: no cover - depends on runtime model/network
                self._load_error = f"Failed to load Faster-Whisper model: {exc}"
                raise RuntimeError(self._load_error) from exc

    def _transcribe_sync(
        self,
        audio_float32: np.ndarray,
        language: Optional[str],
        is_final: bool,
    ) -> TranscriptionResult:
        model = self._ensure_model()
        settings = get_settings()

        lang_arg = None if (not language or language == "auto") else language
        duration_seconds = float(len(audio_float32) / 16000.0)

        if duration_seconds < 0.25:
            return TranscriptionResult(
                finalized_text="",
                provisional_text="",
                detected_language=language or "auto",
                duration_seconds=duration_seconds,
            )

        segments, info = model.transcribe(
            audio_float32,
            language=lang_arg,
            beam_size=settings.whisper_beam_size,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 400},
            condition_on_previous_text=True,
        )

        finalized_parts: list[str] = []
        provisional_parts: list[str] = []
        # Keep a 0.8s safety margin before the end of the buffer for provisional speech
        cutoff = duration_seconds if is_final else max(0.0, duration_seconds - 0.8)

        for seg in segments:
            text = seg.text.strip()
            if not text:
                continue
            if is_final or seg.end <= cutoff:
                finalized_parts.append(text)
            else:
                provisional_parts.append(text)

        detected = getattr(info, "language", None) or (language or "auto")
        return TranscriptionResult(
            finalized_text=" ".join(finalized_parts).strip(),
            provisional_text=" ".join(provisional_parts).strip(),
            detected_language=detected,
            duration_seconds=duration_seconds,
        )

    async def transcribe_pcm16(
        self,
        pcm16_bytes: bytes,
        language: Optional[str] = "auto",
        is_final: bool = False,
    ) -> TranscriptionResult:
        """Convert 16kHz mono PCM16 bytes to float32 and run inference off the event loop."""
        if not pcm16_bytes:
            return TranscriptionResult("", "", language or "auto", 0.0)

        audio_int16 = np.frombuffer(pcm16_bytes, dtype=np.int16)
        audio_float32 = audio_int16.astype(np.float32) / 32768.0

        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(
            self._executor,
            self._transcribe_sync,
            audio_float32,
            language,
            is_final,
        )


speech_service = SpeechService()

