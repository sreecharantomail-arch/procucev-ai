# Voxora AI — Real-Time Multilingual Speech-to-Text Platform

**Tagline:** *"Speak Naturally. See Every Word."*

Voxora AI is a production-ready, full-stack real-time multilingual speech-to-text web application built for the Procucev AI Tech Hiring Assignment. It supports **English**, **Hindi**, and **Hindi-English code-switching (Hinglish)** using **Faster-Whisper** over **WebSockets**, with persistent **PostgreSQL** storage and a modern dark SaaS dashboard.

---

## 1. Features

- **Real-Time Multilingual Transcription:** Stream microphone audio over WebSockets and receive incremental provisional + finalized text.
- **Hinglish & Code-Switching Support:** Automatic language detection (`auto`) handles mixed Hindi and English speech without forcing a single-language mode.
- **Live Audio Visualizer:** Real-time frequency bar visualizer with Pause/Resume, timer, copy, clear, and save controls.
- **Dashboard & Analytics:** Total transcriptions, recent 7-day count, total transcribed duration, and quick-start recording.
- **Searchable History & Editor:** Paginated history with search, metadata, inline editing, copy, and delete.
- **Production-Grade Reliability:** Non-blocking single-worker inference executor, chunk size limits, CORS, and SQLAlchemy persistence.

## 2. Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Lucide React
- **Backend:** Python, FastAPI, WebSockets, Pydantic v2
- **Database:** PostgreSQL (SQLAlchemy 2.0 ORM, Psycopg 3) — SQLite supported for local dev/testing
- **AI Engine:** Faster-Whisper (`base` / `small` / `tiny`, CPU `int8` inference)
- **Testing:** Pytest, HTTPX, TypeScript + Vite production build

## 3. Architecture Diagram

```
+-------------------+        WebSocket (/ws/transcribe)        +-----------------------+
|   React + Vite    |  <==== 16kHz PCM16 Audio / JSON ====>    |   FastAPI Backend     |
|   (Tailwind UI)   |                                          |                       |
|                   |        REST API (/api/*)                 |  +-----------------+  |
|  - Dashboard      |  <====================================>  |  | Faster-Whisper  |  |
|  - Live Recorder  |                                          |  | (ThreadPool)    |  |
|  - History/Editor |                                          |  +-----------------+  |
+-------------------+                                          |          |            |
                                                               |  +-----------------+  |
                                                               |  |   PostgreSQL    |  |
                                                               |  | (SQLAlchemy)    |  |
                                                               |  +-----------------+  |
                                                               +-----------------------+
```

## 4. Folder Structure

```
procucev ai/
├── backend/
│   ├── app/
│   │   ├── api/routes.py
│   │   ├── core/config.py
│   │   ├── database/session.py
│   │   ├── models/transcription.py
│   │   ├── schemas/transcription.py
│   │   ├── services/
│   │   │   ├── speech_service.py
│   │   │   └── transcription_service.py
│   │   ├── websocket/transcribe.py
│   │   └── main.py
│   ├── tests/test_api.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/api.ts
│   │   ├── types/transcription.ts
│   │   └── utils/format.ts
│   ├── package.json
│   └── vercel.json
├── .env.example
├── .gitignore
├── render.yaml
└── README.md
```

## 5. Prerequisites

- **Python** 3.11+
- **Node.js** 18+ and npm
- **PostgreSQL** 14+ (for production; SQLite works out of the box for local dev)

## 6. Installation & Running Locally

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## 7. PostgreSQL & Environment Configuration

Set `DATABASE_URL` in `.env`:
```env
DATABASE_URL=postgresql+psycopg://username:password@localhost:5432/voxora_db
```
Faster-Whisper downloads the configured model (`WHISPER_MODEL_SIZE=base`) automatically on first transcription request.

## 8. API Documentation

- `GET /api/health` — Service, database, and model status
- `GET /api/config` — Active AI & upload configuration
- `GET /api/dashboard/stats` — Aggregate counts, duration, and recent items
- `GET /api/transcriptions?search=&page=1&page_size=10` — Paginated list & search
- `GET /api/transcriptions/{id}` — Retrieve single transcription
- `POST /api/transcriptions` — Create transcription
- `PUT /api/transcriptions/{id}` — Update transcription
- `DELETE /api/transcriptions/{id}` — Delete transcription

Interactive Swagger UI is available at `http://localhost:8000/docs`.

## 9. WebSocket Protocol (`/ws/transcribe`)

- **Client → Server (JSON):**
  - `{"type": "config", "language": "auto" | "en" | "hi"}`
  - `{"type": "stop"}`
  - `{"type": "reset"}`
- **Client → Server (Binary):** 16kHz mono PCM16 audio frames.
- **Server → Client (JSON):**
  - `{"type": "status", "status": "connected" | "processing" | "finalized" | "reset"}`
  - `{"type": "transcript", "finalized": "...", "provisional": "...", "language": "hi", "duration_seconds": 4.2, "is_final": false}`
  - `{"type": "error", "message": "..."}`

## 10. Testing

### Automated Backend Tests
```bash
cd backend
pytest -v
```

### Manual Integration Testing Checklist
- [ ] Microphone permission prompt & denial handling
- [ ] English live transcription
- [ ] Hindi live transcription
- [ ] Hinglish code-switched live transcription
- [ ] Provisional vs finalized text updates
- [ ] Stop recording & save to database
- [ ] Edit, copy, search, and delete saved records
- [ ] Refresh browser and verify PostgreSQL persistence

## 11. Deployment

- **Frontend (Vercel):** Connect `frontend/` root directory, set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL`.
- **Backend + PostgreSQL (Render):** Use `render.yaml` Blueprint or deploy `backend/` with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

## 12. Known Limitations & Future Improvements

- **Cloud Memory Limits:** Free-tier cloud instances (512MB RAM) may struggle with `base` or `small` Whisper models; use `tiny` or a 2GB+ RAM instance for production.
- **Future Improvements:** Speaker diarization, export to `.srt`/`.txt`/`.pdf`, and user authentication.

