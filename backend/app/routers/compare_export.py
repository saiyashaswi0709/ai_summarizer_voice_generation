import json
from pathlib import Path
from typing import List, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import safe_filename
from app.db.database import get_db
from app.db.models import ComparisonReport, Document, ExportHistory, GeneratedArtifact
from app.schemas.documents import (
    CompareRequest,
    ComparisonPayload,
    ExportHistoryOut,
    PdfExportRequest,
)
from app.services.ai import comparator, extractor, flashcards, quiz, summarizer
from app.services.pdf_generator import build_pdf_report

router = APIRouter(prefix="/api", tags=["Comparison & Exports"])


@router.post("/compare", response_model=ComparisonPayload)
async def compare_two_documents(req: CompareRequest, db: Session = Depends(get_db)):
    if req.doc_a_id == req.doc_b_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Select two different documents to compare.",
        )

    doc_a = db.query(Document).filter(Document.id == req.doc_a_id).first()
    doc_b = db.query(Document).filter(Document.id == req.doc_b_id).first()
    if not doc_a or not doc_b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or both documents were not found.")

    payload, used_model = await comparator.compare_documents(
        doc_a_id=doc_a.id,
        doc_a_title=doc_a.title,
        doc_a_pages_json=doc_a.pages_json,
        doc_b_id=doc_b.id,
        doc_b_title=doc_b.title,
        doc_b_pages_json=doc_b.pages_json,
    )

    row = ComparisonReport(
        doc_a_id=doc_a.id,
        doc_b_id=doc_b.id,
        doc_a_title=doc_a.title,
        doc_b_title=doc_b.title,
        payload_json=payload.model_dump_json(),
        model_used=used_model,
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    payload.id = row.id
    payload.created_at = row.created_at
    return payload


@router.get("/compare/history", response_model=List[ComparisonPayload])
def list_comparisons(db: Session = Depends(get_db)):
    rows = db.query(ComparisonReport).order_by(ComparisonReport.created_at.desc()).limit(20).all()
    results: List[ComparisonPayload] = []
    for r in rows:
        data = json.loads(r.payload_json)
        data["id"] = r.id
        data["created_at"] = r.created_at
        results.append(ComparisonPayload(**data))
    return results


def _latest_artifact(db: Session, doc_id: str, artifact_type: str, variant: Optional[str] = None) -> Optional[dict]:
    q = db.query(GeneratedArtifact).filter(
        GeneratedArtifact.document_id == doc_id,
        GeneratedArtifact.artifact_type == artifact_type,
    )
    if variant:
        q = q.filter(GeneratedArtifact.variant == variant)
    row = q.order_by(GeneratedArtifact.created_at.desc()).first()
    return json.loads(row.payload_json) if row else None


@router.post("/exports/pdf", response_model=ExportHistoryOut, status_code=status.HTTP_201_CREATED)
async def create_pdf_export(req: PdfExportRequest, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == req.document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    selected = set(req.sections)
    summary_data = _latest_artifact(db, doc.id, "summary", "quick") or _latest_artifact(db, doc.id, "summary")
    detailed_summary_data = _latest_artifact(db, doc.id, "summary", "detailed") or _latest_artifact(db, doc.id, "summary")
    extraction_data = _latest_artifact(db, doc.id, "extraction")
    quiz_data = _latest_artifact(db, doc.id, "quiz")
    flashcards_data = _latest_artifact(db, doc.id, "flashcards")

    # Auto-generate missing AI sections if AI key is configured
    if settings.is_ai_configured():
        if (selected & {"executive_summary", "detailed_summary", "key_points"}) and not detailed_summary_data:
            p, m = await summarizer.generate_summary(doc.title, doc.pages_json, "detailed")
            detailed_summary_data = p.model_dump()
            summary_data = summary_data or detailed_summary_data
            db.add(GeneratedArtifact(document_id=doc.id, artifact_type="summary", variant="detailed", payload_json=json.dumps(detailed_summary_data), model_used=m))

        if (selected & {"definitions", "extracted_info"}) and not extraction_data:
            p, m = await extractor.extract_important_info(doc.title, doc.pages_json)
            extraction_data = p.model_dump()
            db.add(GeneratedArtifact(document_id=doc.id, artifact_type="extraction", variant="default", payload_json=json.dumps(extraction_data), model_used=m))

        if "quiz" in selected and not quiz_data:
            p, m = await quiz.generate_quiz(doc.title, doc.pages_json, num_questions=6)
            quiz_data = p.model_dump()
            db.add(GeneratedArtifact(document_id=doc.id, artifact_type="quiz", variant="6_mixed", payload_json=json.dumps(quiz_data), model_used=m))

        if "flashcards" in selected and not flashcards_data:
            p, m = await flashcards.generate_flashcards(doc.title, doc.pages_json, count=10)
            flashcards_data = p.model_dump()
            db.add(GeneratedArtifact(document_id=doc.id, artifact_type="flashcards", variant="10", payload_json=json.dumps(flashcards_data), model_used=m))

        db.commit()

    export_id = str(uuid4())
    clean_name = safe_filename(doc.title)
    filename = f"{clean_name}_report_{export_id[:8]}.pdf"
    output_path = settings.exports_dir / filename

    pages = json.loads(doc.pages_json or "[]")
    build_pdf_report(
        output_path=output_path,
        document_meta={
            "title": doc.title,
            "source_type": doc.source_type,
            "source_name": doc.source_name,
            "page_count": doc.page_count,
            "word_count": doc.word_count,
            "ocr_used": doc.ocr_used,
        },
        pages=pages,
        sections_to_include=list(req.sections),
        summary_data=summary_data,
        detailed_summary_data=detailed_summary_data,
        extraction_data=extraction_data,
        quiz_data=quiz_data,
        flashcards_data=flashcards_data,
    )

    size_bytes = output_path.stat().st_size if output_path.exists() else 0
    record = ExportHistory(
        id=export_id,
        document_id=doc.id,
        document_title=doc.title,
        filename=filename,
        file_path=str(output_path),
        sections_json=json.dumps(list(req.sections)),
        file_size_bytes=size_bytes,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return ExportHistoryOut(
        id=record.id,
        document_id=record.document_id,
        document_title=record.document_title,
        filename=record.filename,
        sections=list(req.sections),
        file_size_bytes=record.file_size_bytes,
        created_at=record.created_at,
    )


@router.get("/exports/history", response_model=List[ExportHistoryOut])
def get_export_history(db: Session = Depends(get_db)):
    rows = db.query(ExportHistory).order_by(ExportHistory.created_at.desc()).limit(50).all()
    return [
        ExportHistoryOut(
            id=r.id,
            document_id=r.document_id,
            document_title=r.document_title,
            filename=r.filename,
            sections=json.loads(r.sections_json or "[]"),
            file_size_bytes=r.file_size_bytes,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.get("/exports/{export_id}/download")
def download_export(export_id: str, db: Session = Depends(get_db)):
    row = db.query(ExportHistory).filter(ExportHistory.id == export_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export record not found.")
    file_path = Path(row.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PDF file no longer exists on disk.")
    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=row.filename,
    )


@router.delete("/exports/{export_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_export(export_id: str, db: Session = Depends(get_db)):
    row = db.query(ExportHistory).filter(ExportHistory.id == export_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export record not found.")
    file_path = Path(row.file_path)
    if file_path.exists():
        try:
            file_path.unlink()
        except OSError:
            pass
    db.delete(row)
    db.commit()
    return None
