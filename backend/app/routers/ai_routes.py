import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import ChatMessage, Document, DocumentChunk, GeneratedArtifact
from app.schemas.documents import (
    ArtifactResponse,
    ChatMessageOut,
    ChatRequest,
    CitationOut,
    ExtractionRequest,
    FlashcardRequest,
    MindMapRequest,
    QuizRequest,
    SummaryRequest,
)
from app.services.ai import extractor, flashcards, mindmap, qa_service, quiz, summarizer

router = APIRouter(prefix="/api/documents/{doc_id}", tags=["AI Workspace"])


def _get_doc_or_404(db: Session, doc_id: str) -> Document:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    return doc


def _get_cached_artifact(
    db: Session,
    doc_id: str,
    artifact_type: str,
    variant: str,
) -> GeneratedArtifact | None:
    return (
        db.query(GeneratedArtifact)
        .filter(
            GeneratedArtifact.document_id == doc_id,
            GeneratedArtifact.artifact_type == artifact_type,
            GeneratedArtifact.variant == variant,
        )
        .order_by(GeneratedArtifact.created_at.desc())
        .first()
    )


def _save_artifact(
    db: Session,
    doc_id: str,
    artifact_type: str,
    variant: str,
    payload_dict: dict,
    model_used: str,
) -> None:
    existing = (
        db.query(GeneratedArtifact)
        .filter(
            GeneratedArtifact.document_id == doc_id,
            GeneratedArtifact.artifact_type == artifact_type,
            GeneratedArtifact.variant == variant,
        )
        .all()
    )
    for row in existing:
        db.delete(row)

    db.add(
        GeneratedArtifact(
            document_id=doc_id,
            artifact_type=artifact_type,
            variant=variant,
            payload_json=json.dumps(payload_dict),
            model_used=model_used,
        )
    )
    db.commit()


@router.post("/summarize", response_model=ArtifactResponse)
async def summarize_document(
    doc_id: str,
    req: SummaryRequest,
    db: Session = Depends(get_db),
):
    doc = _get_doc_or_404(db, doc_id)
    if not req.force_regenerate:
        cached = _get_cached_artifact(db, doc_id, "summary", req.style)
        if cached:
            return ArtifactResponse(
                artifact_type="summary",
                variant=req.style,
                cached=True,
                model_used=cached.model_used,
                data=json.loads(cached.payload_json),
            )

    payload, used_model = await summarizer.generate_summary(doc.title, doc.pages_json, req.style)
    data = payload.model_dump()
    _save_artifact(db, doc_id, "summary", req.style, data, used_model)
    return ArtifactResponse(
        artifact_type="summary",
        variant=req.style,
        cached=False,
        model_used=used_model,
        data=data,
    )


@router.post("/flashcards", response_model=ArtifactResponse)
async def create_flashcards(
    doc_id: str,
    req: FlashcardRequest,
    db: Session = Depends(get_db),
):
    doc = _get_doc_or_404(db, doc_id)
    variant = str(req.count)
    if not req.force_regenerate:
        cached = _get_cached_artifact(db, doc_id, "flashcards", variant)
        if cached:
            return ArtifactResponse(
                artifact_type="flashcards",
                variant=variant,
                cached=True,
                model_used=cached.model_used,
                data=json.loads(cached.payload_json),
            )

    payload, used_model = await flashcards.generate_flashcards(doc.title, doc.pages_json, req.count)
    data = payload.model_dump()
    _save_artifact(db, doc_id, "flashcards", variant, data, used_model)
    return ArtifactResponse(
        artifact_type="flashcards",
        variant=variant,
        cached=False,
        model_used=used_model,
        data=data,
    )


@router.post("/mindmap", response_model=ArtifactResponse)
async def create_mindmap(
    doc_id: str,
    req: MindMapRequest,
    db: Session = Depends(get_db),
):
    doc = _get_doc_or_404(db, doc_id)
    if not req.force_regenerate:
        cached = _get_cached_artifact(db, doc_id, "mindmap", "default")
        if cached:
            return ArtifactResponse(
                artifact_type="mindmap",
                variant="default",
                cached=True,
                model_used=cached.model_used,
                data=json.loads(cached.payload_json),
            )

    payload, used_model = await mindmap.generate_mindmap(doc.title, doc.pages_json)
    data = payload.model_dump()
    _save_artifact(db, doc_id, "mindmap", "default", data, used_model)
    return ArtifactResponse(
        artifact_type="mindmap",
        variant="default",
        cached=False,
        model_used=used_model,
        data=data,
    )


@router.post("/quiz", response_model=ArtifactResponse)
async def create_quiz(
    doc_id: str,
    req: QuizRequest,
    db: Session = Depends(get_db),
):
    doc = _get_doc_or_404(db, doc_id)
    variant = f"{req.num_questions}_{req.difficulty}"
    if not req.force_regenerate:
        cached = _get_cached_artifact(db, doc_id, "quiz", variant)
        if cached:
            return ArtifactResponse(
                artifact_type="quiz",
                variant=variant,
                cached=True,
                model_used=cached.model_used,
                data=json.loads(cached.payload_json),
            )

    payload, used_model = await quiz.generate_quiz(
        doc.title,
        doc.pages_json,
        num_questions=req.num_questions,
        difficulty=req.difficulty,
    )
    data = payload.model_dump()
    _save_artifact(db, doc_id, "quiz", variant, data, used_model)
    return ArtifactResponse(
        artifact_type="quiz",
        variant=variant,
        cached=False,
        model_used=used_model,
        data=data,
    )


@router.post("/extract", response_model=ArtifactResponse)
async def extract_information(
    doc_id: str,
    req: ExtractionRequest,
    db: Session = Depends(get_db),
):
    doc = _get_doc_or_404(db, doc_id)
    if not req.force_regenerate:
        cached = _get_cached_artifact(db, doc_id, "extraction", "default")
        if cached:
            return ArtifactResponse(
                artifact_type="extraction",
                variant="default",
                cached=True,
                model_used=cached.model_used,
                data=json.loads(cached.payload_json),
            )

    payload, used_model = await extractor.extract_important_info(doc.title, doc.pages_json)
    data = payload.model_dump()
    _save_artifact(db, doc_id, "extraction", "default", data, used_model)
    return ArtifactResponse(
        artifact_type="extraction",
        variant="default",
        cached=False,
        model_used=used_model,
        data=data,
    )


@router.get("/chat", response_model=List[ChatMessageOut])
def get_chat_history(doc_id: str, db: Session = Depends(get_db)):
    _get_doc_or_404(db, doc_id)
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.document_id == doc_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    out: List[ChatMessageOut] = []
    for m in messages:
        raw_cit = json.loads(m.citations_json or "[]")
        citations = [CitationOut(**c) for c in raw_cit]
        out.append(
            ChatMessageOut(
                id=m.id,
                role=m.role,
                content=m.content,
                citations=citations,
                grounded=m.grounded,
                follow_up_questions=[],
                model_used=m.model_used,
                created_at=m.created_at,
            )
        )
    return out


@router.post("/chat", response_model=ChatMessageOut)
async def ask_document_chat(
    doc_id: str,
    req: ChatRequest,
    db: Session = Depends(get_db),
):
    doc = _get_doc_or_404(db, doc_id)
    chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == doc_id)
        .order_by(DocumentChunk.chunk_index.asc())
        .all()
    )
    history = (
        db.query(ChatMessage)
        .filter(ChatMessage.document_id == doc_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )

    user_msg = ChatMessage(
        document_id=doc_id,
        role="user",
        content=req.question.strip(),
        citations_json="[]",
        grounded=True,
    )
    db.add(user_msg)
    db.flush()

    result, citations, used_model = await qa_service.answer_document_question(
        doc_title=doc.title,
        chunks=chunks,
        history=history,
        question=req.question.strip(),
        page_focus=req.page_focus,
        mode=req.mode,
    )

    assistant_msg = ChatMessage(
        document_id=doc_id,
        role="assistant",
        content=result.answer,
        citations_json=json.dumps([c.model_dump() for c in citations]),
        grounded=result.grounded,
        model_used=used_model,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return ChatMessageOut(
        id=assistant_msg.id,
        role="assistant",
        content=assistant_msg.content,
        citations=citations,
        grounded=assistant_msg.grounded,
        follow_up_questions=result.follow_up_questions,
        model_used=used_model,
        created_at=assistant_msg.created_at,
    )


@router.delete("/chat", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat_history(doc_id: str, db: Session = Depends(get_db)):
    _get_doc_or_404(db, doc_id)
    db.query(ChatMessage).filter(ChatMessage.document_id == doc_id).delete()
    db.commit()
    return None
