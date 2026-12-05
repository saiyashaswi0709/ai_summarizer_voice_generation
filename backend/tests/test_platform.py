import io
import json
from unittest.mock import AsyncMock, patch

import fitz
import pytest
from docx import Document as DocxDocument
from fastapi.testclient import TestClient

from app.core.security import validate_safe_url
from app.db.database import init_db
from app.main import app
from app.schemas.documents import (
    ExtractionPayload,
    FlashcardsPayload,
    MindMapPayload,
    QuizPayload,
    SummaryPayload,
)
from app.services.ai.comparator import ComparisonLLMOutput
from app.services.ai.qa_service import QAStructuredResponse

init_db()
client = TestClient(app)


def _make_sample_pdf_bytes() -> bytes:
    doc = fitz.open()
    page1 = doc.new_page()
    page1.insert_text((72, 72), "Distributed Consensus Protocols\n\nRaft is a consensus algorithm designed to be easy to understand. It separates leader election, log replication, and safety.")
    page2 = doc.new_page()
    page2.insert_text((72, 72), "Leader Election\n\nServers transition from follower to candidate when election timeouts expire without heartbeats.")
    buf = doc.tobytes()
    doc.close()
    return buf


def _make_sample_docx_bytes() -> bytes:
    doc = DocxDocument()
    doc.add_heading("Zero Trust Architecture", level=1)
    doc.add_paragraph("Never trust, always verify. Every request is authenticated and authorized dynamically.")
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_health_and_settings():
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"]["connected"] is True
    assert "OPENROUTER_API_KEY" not in json.dumps(body)

    pref_res = client.put(
        "/api/settings",
        json={
            "theme": "light",
            "default_summary_style": "quick",
            "default_flashcard_count": 5,
            "default_quiz_count": 5,
            "tts_rate": 1.25,
            "tts_voice": "",
            "tts_provider": "browser_speech_synthesis",
        },
    )
    assert pref_res.status_code == 200
    assert pref_res.json()["theme"] == "light"


def test_ssrf_blocks_private_addresses():
    from fastapi import HTTPException

    for bad_url in ["http://127.0.0.1:8000/secret", "http://localhost/admin", "ftp://example.com/file"]:
        with pytest.raises(HTTPException):
            validate_safe_url(bad_url)


def test_upload_pdf_docx_text_and_pdf_export():
    # 1. Upload PDF
    pdf_bytes = _make_sample_pdf_bytes()
    res = client.post(
        "/api/documents/upload",
        files={"file": ("consensus.pdf", pdf_bytes, "application/pdf")},
    )
    assert res.status_code == 201, res.text
    pdf_doc = res.json()
    assert pdf_doc["page_count"] == 2
    assert "Raft" in pdf_doc["pages"][0]["text"]

    # 2. Upload DOCX
    docx_bytes = _make_sample_docx_bytes()
    res_docx = client.post(
        "/api/documents/upload",
        files={"file": ("zerotrust.docx", docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert res_docx.status_code == 201, res_docx.text

    # 3. Upload Pasted Text
    res_txt = client.post(
        "/api/documents/text",
        json={
            "title": "System Notes",
            "text": "Caching improves read throughput significantly. Redis uses in-memory data structures for low-latency lookups.",
        },
    )
    assert res_txt.status_code == 201

    # 4. Reject invalid file extension
    bad_upload = client.post(
        "/api/documents/upload",
        files={"file": ("script.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_upload.status_code == 400

    # 5. Export ReportLab PDF
    export_res = client.post(
        "/api/exports/pdf",
        json={"document_id": pdf_doc["id"], "sections": ["title", "source_references"]},
    )
    assert export_res.status_code == 201, export_res.text
    export_id = export_res.json()["id"]
    dl = client.get(f"/api/exports/{export_id}/download")
    assert dl.status_code == 200
    assert dl.content.startswith(b"%PDF-")

    # Cleanup
    client.delete(f"/api/exports/{export_id}")
    client.delete(f"/api/documents/{pdf_doc['id']}")
    client.delete(f"/api/documents/{res_docx.json()['id']}")
    client.delete(f"/api/documents/{res_txt.json()['id']}")


def test_ai_endpoints_with_validated_structured_output():
    res = client.post(
        "/api/documents/text",
        json={
            "title": "Raft Consensus Paper",
            "text": "Raft achieves consensus via an elected leader. Heartbeats maintain leadership. Log entries are replicated to followers before commitment.",
        },
    )
    assert res.status_code == 201
    doc_id = res.json()["id"]

    mock_summary = SummaryPayload(
        style="detailed",
        title="Raft Consensus Summary",
        overview="Raft decomposes consensus into leader election and log replication.",
        sections=[],
        key_takeaways=["Leader election precedes replication."],
        important_terminology=[],
        reading_time_minutes=1,
        tts_script="Raft decomposes consensus into leader election and log replication.",
    )
    mock_cards = FlashcardsPayload(
        count=1,
        cards=[{"id": "fc-1", "question": "What maintains leadership in Raft?", "answer": "Periodic heartbeats.", "topic": "Election", "page_reference": 1}],
    )
    mock_map = MindMapPayload(
        central_topic="Raft",
        root={"id": "root", "label": "Raft Consensus", "description": "Core protocol", "page_reference": 1, "children": []},
    )
    mock_quiz = QuizPayload(
        title="Raft Quiz",
        questions=[
            {
                "id": "q-1",
                "question": "How does Raft maintain leadership?",
                "options": ["Heartbeats", "Gossip", "Proof of Work", "Broadcast Storms"],
                "correct_index": 0,
                "explanation": "Leaders send periodic heartbeats.",
                "topic": "Leader Election",
                "page_reference": 1,
            }
        ],
    )
    mock_extract = ExtractionPayload(key_terminology=["Raft", "Heartbeat"], action_items=["Monitor election timeout"])
    mock_qa = QAStructuredResponse(
        answer="Leaders send heartbeats to maintain leadership [Page 1].",
        grounded=True,
        cited_pages=[1],
        follow_up_questions=["How are log entries committed?"],
    )

    mock_compare = ComparisonLLMOutput(
        executive_overview="Both discuss distributed systems.",
        similarities=[{"topic": "Consensus", "detail": "Both address fault tolerance."}],
        differences=[],
        missing_in_a=[],
        missing_in_b=[],
        important_changes=[],
        synthesis_report="Detailed comparison.",
    )

    with patch("app.services.ai_client.ai_client.structured_completion", new=AsyncMock(side_effect=[
        (mock_summary, "nvidia/nemotron-3-ultra-550b-a55b:free"),
        (mock_cards, "nvidia/nemotron-3-ultra-550b-a55b:free"),
        (mock_map, "nvidia/nemotron-3-ultra-550b-a55b:free"),
        (mock_quiz, "nvidia/nemotron-3-ultra-550b-a55b:free"),
        (mock_extract, "nvidia/nemotron-3-ultra-550b-a55b:free"),
        (mock_qa, "nvidia/nemotron-3-ultra-550b-a55b:free"),
        (mock_compare, "nvidia/nemotron-3-ultra-550b-a55b:free"),
    ])):
        s_res = client.post(f"/api/documents/{doc_id}/summarize", json={"style": "detailed"})
        assert s_res.status_code == 200
        assert s_res.json()["data"]["title"] == "Raft Consensus Summary"

        f_res = client.post(f"/api/documents/{doc_id}/flashcards", json={"count": 5})
        assert f_res.status_code == 200
        assert len(f_res.json()["data"]["cards"]) == 1

        m_res = client.post(f"/api/documents/{doc_id}/mindmap", json={})
        assert m_res.status_code == 200
        assert m_res.json()["data"]["central_topic"] == "Raft"

        q_res = client.post(f"/api/documents/{doc_id}/quiz", json={"num_questions": 5, "difficulty": "mixed"})
        assert q_res.status_code == 200
        assert q_res.json()["data"]["questions"][0]["correct_index"] == 0

        e_res = client.post(f"/api/documents/{doc_id}/extract", json={})
        assert e_res.status_code == 200
        assert "Raft" in e_res.json()["data"]["key_terminology"]

        c_res = client.post(f"/api/documents/{doc_id}/chat", json={"question": "How is leadership maintained?"})
        assert c_res.status_code == 200
        assert c_res.json()["grounded"] is True
        assert c_res.json()["citations"][0]["page_number"] == 1

        # Create second doc for comparison
        res_b = client.post(
            "/api/documents/text",
            json={
                "title": "Paxos Paper",
                "text": "Paxos achieves consensus through proposers, acceptors, and learners across asynchronous networks.",
            },
        )
        assert res_b.status_code == 201
        doc_b_id = res_b.json()["id"]

        cmp_res = client.post("/api/compare", json={"doc_a_id": doc_id, "doc_b_id": doc_b_id})
        assert cmp_res.status_code == 200
        assert cmp_res.json()["executive_overview"] == "Both discuss distributed systems."
        client.delete(f"/api/documents/{doc_b_id}")

    client.delete(f"/api/documents/{doc_id}")
