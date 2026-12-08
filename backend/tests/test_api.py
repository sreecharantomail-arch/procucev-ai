from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.session import Base, get_db
from app.main import create_app


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    app = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


def test_health_check(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"


def test_crud_transcription_lifecycle(client: TestClient):
    # Create
    create_payload = {
        "title": "Hinglish Intro",
        "transcript_text": "Hello, mera naam Charan hai.",
        "detected_language": "hi",
        "duration_seconds": 4.5,
    }
    res = client.post("/api/transcriptions", json=create_payload)
    assert res.status_code == 201
    created = res.json()
    tid = created["id"]
    assert created["title"] == "Hinglish Intro"

    # Retrieve
    res = client.get(f"/api/transcriptions/{tid}")
    assert res.status_code == 200
    assert res.json()["transcript_text"] == "Hello, mera naam Charan hai."

    # List + Search
    res = client.get("/api/transcriptions?search=Charan&page=1&page_size=10")
    assert res.status_code == 200
    listed = res.json()
    assert listed["total"] == 1
    assert listed["items"][0]["id"] == tid

    # Update
    res = client.put(
        f"/api/transcriptions/{tid}",
        json={"title": "Updated Intro", "transcript_text": "Hello, mera naam Charan hai!"},
    )
    assert res.status_code == 200
    assert res.json()["title"] == "Updated Intro"

    # Dashboard stats
    res = client.get("/api/dashboard/stats")
    assert res.status_code == 200
    stats = res.json()
    assert stats["total_transcriptions"] == 1
    assert stats["total_duration_seconds"] == pytest.approx(4.5)

    # Delete
    res = client.delete(f"/api/transcriptions/{tid}")
    assert res.status_code == 204

    # Verify deleted
    res = client.get(f"/api/transcriptions/{tid}")
    assert res.status_code == 404


def test_invalid_transcription_id(client: TestClient):
    res = client.get("/api/transcriptions/non-existent-id")
    assert res.status_code == 404


def test_websocket_connection_and_error_handling(client: TestClient):
    with client.websocket_connect("/ws/transcribe") as ws:
        msg = ws.receive_json()
        assert msg == {"type": "status", "status": "connected"}

        # Valid config
        ws.send_text('{"type": "config", "language": "auto"}')

        # Invalid JSON
        ws.send_text("{bad-json")
        err = ws.receive_json()
        assert err["type"] == "error"

        # Oversized chunk (> 1MB)
        ws.send_bytes(b"\x00" * (1_048_576 + 10))
        err2 = ws.receive_json()
        assert err2["type"] == "error"
        assert "exceeds maximum size" in err2["message"]

        # Stop with empty buffer
        ws.send_text('{"type": "stop"}')
        final_status = ws.receive_json()
        assert final_status == {"type": "status", "status": "finalized"}

