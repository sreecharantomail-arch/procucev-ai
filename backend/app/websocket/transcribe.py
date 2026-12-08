import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.config import get_settings
from app.services.speech_service import speech_service

ws_router = APIRouter()

SAMPLE_RATE = 16000
BYTES_PER_SAMPLE = 2  # PCM16
MIN_STEP_BYTES = SAMPLE_RATE * BYTES_PER_SAMPLE * 2  # ~2 seconds of new audio
LIVE_WINDOW_BYTES = SAMPLE_RATE * BYTES_PER_SAMPLE * 10  # Last 10 seconds for fast live updates


@ws_router.websocket("/ws/transcribe")
async def websocket_transcribe(websocket: WebSocket) -> None:
    """
    Real-time audio streaming WebSocket endpoint.

    Protocol:
    - Client sends JSON control messages:
      - {"type": "config", "language": "auto" | "en" | "hi"}
      - {"type": "stop"}
      - {"type": "reset"}
    - Client sends binary frames containing 16kHz mono PCM16 audio.
    - Server sends JSON messages:
      - {"type": "status", "status": "connected" | "processing" | "finalized"}
      - {"type": "transcript", "finalized": str, "provisional": str, "language": str, "duration_seconds": float, "is_final": bool}
      - {"type": "error", "message": str}
    """
    await websocket.accept()
    settings = get_settings()

    language = "auto"
    audio_buffer = bytearray()
    last_processed_len = 0
    is_processing = False

    await websocket.send_json({"type": "status", "status": "connected"})

    try:
        while True:
            message = await websocket.receive()

            if message["type"] == "websocket.disconnect":
                break

            if "text" in message and message["text"] is not None:
                try:
                    data = json.loads(message["text"])
                except json.JSONDecodeError:
                    await websocket.send_json({"type": "error", "message": "Invalid JSON control message."})
                    continue

                msg_type = data.get("type")
                if msg_type == "config":
                    requested_lang = data.get("language", "auto")
                    if requested_lang in {"auto", "en", "hi"}:
                        language = requested_lang
                    else:
                        await websocket.send_json({"type": "error", "message": f"Unsupported language: {requested_lang}"})
                elif msg_type == "reset":
                    audio_buffer.clear()
                    last_processed_len = 0
                    await websocket.send_json({"type": "status", "status": "reset"})
                elif msg_type == "stop":
                    if audio_buffer:
                        await websocket.send_json({"type": "status", "status": "processing"})
                        try:
                            result = await speech_service.transcribe_pcm16(
                                bytes(audio_buffer),
                                language=language,
                                is_final=True,
                            )
                            await websocket.send_json(
                                {
                                    "type": "transcript",
                                    "finalized": result.finalized_text,
                                    "provisional": "",
                                    "language": result.detected_language,
                                    "duration_seconds": result.duration_seconds,
                                    "is_final": True,
                                }
                            )
                        except Exception as exc:
                            await websocket.send_json({"type": "error", "message": str(exc)})
                    await websocket.send_json({"type": "status", "status": "finalized"})
                    audio_buffer.clear()
                    last_processed_len = 0

            elif "bytes" in message and message["bytes"] is not None:
                chunk = message["bytes"]
                if len(chunk) > settings.max_audio_chunk_bytes:
                    await websocket.send_json(
                        {
                            "type": "error",
                            "message": f"Audio chunk exceeds maximum size of {settings.max_audio_chunk_bytes} bytes.",
                        }
                    )
                    continue

                audio_buffer.extend(chunk)

                if not is_processing and (len(audio_buffer) - last_processed_len) >= MIN_STEP_BYTES:
                    is_processing = True
                    last_processed_len = len(audio_buffer)
                    await websocket.send_json({"type": "status", "status": "processing"})
                    try:
                        window_bytes = bytes(audio_buffer[-LIVE_WINDOW_BYTES:])
                        result = await speech_service.transcribe_pcm16(
                            window_bytes,
                            language=language,
                            is_final=False,
                        )
                        await websocket.send_json(
                            {
                                "type": "transcript",
                                "finalized": result.finalized_text,
                                "provisional": result.provisional_text,
                                "language": result.detected_language,
                                "duration_seconds": result.duration_seconds,
                                "is_final": False,
                            }
                        )
                    except Exception as exc:
                        await websocket.send_json({"type": "error", "message": str(exc)})
                    finally:
                        is_processing = False

    except WebSocketDisconnect:
        pass
    except Exception as exc:
        try:
            await websocket.send_json({"type": "error", "message": f"WebSocket error: {exc}"})
        except Exception:
            pass

