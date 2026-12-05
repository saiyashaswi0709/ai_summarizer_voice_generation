import json
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.security import validate_uploaded_file
from app.db.database import get_db
from app.db.models import Document, DocumentChunk, GeneratedArtifact
from app.schemas.documents import (
    DocumentDetailOut,
    DocumentOut,
    DocumentPage,
    TextUploadRequest,
    UrlUploadRequest,
)
from app.services.chunker import chunk_pages
from app.services.document_processor import (
    ExtractedDocument,
    extract_docx,
    extract_pasted_text,
    extract_pdf,
    extract_txt,
    extract_url,
)

router = APIRouter(prefix="/api/documents", tags=["Documents"])


def _persist_document(
    db: Session,
    extracted: ExtractedDocument,
    source_type: str,
    source_name: Optional[str],
) -> Document:
    pages_dicts = [
        {
            "page_number": p.page_number,
            "section_title": p.section_title,
            "text": p.text,
        }
        for p in extracted.pages
    ]
    preview = extracted.full_text[:400].replace("\n", " ").strip()
    if len(extracted.full_text) > 400:
        preview += "..."

    doc = Document(
        title=extracted.title,
        source_type=source_type,
        source_name=source_name,
        status="ready",
        error_message="; ".join(extracted.warnings) if extracted.warnings else None,
        page_count=len(extracted.pages),
        word_count=extracted.word_count,
        char_count=extracted.char_count,
        ocr_used=extracted.ocr_used,
        pages_json=json.dumps(pages_dicts),
        preview_text=preview,
    )
    db.add(doc)
    db.flush()

    chunks = chunk_pages(extracted.pages)
    for ch in chunks:
        db.add(
            DocumentChunk(
                document_id=doc.id,
                chunk_index=ch.chunk_index,
                page_number=ch.page_number,
                section_title=ch.section_title,
                content=ch.content,
                token_estimate=ch.token_estimate,
            )
        )

    db.commit()
    db.refresh(doc)
    return doc


def _to_doc_out(doc: Document) -> DocumentOut:
    return DocumentOut(
        id=doc.id,
        title=doc.title,
        source_type=doc.source_type,
        source_name=doc.source_name,
        status=doc.status,
        error_message=doc.error_message,
        page_count=doc.page_count,
        word_count=doc.word_count,
        char_count=doc.char_count,
        ocr_used=doc.ocr_used,
        preview_text=doc.preview_text,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


def _to_detail_out(db: Session, doc: Document) -> DocumentDetailOut:
    raw_pages = json.loads(doc.pages_json or "[]")
    pages = [DocumentPage(**p) for p in raw_pages]
    artifacts = (
        db.query(GeneratedArtifact.artifact_type, GeneratedArtifact.variant)
        .filter(GeneratedArtifact.document_id == doc.id)
        .all()
    )
    available = sorted({f"{a[0]}:{a[1]}" for a in artifacts})
    base = _to_doc_out(doc).model_dump()
    return DocumentDetailOut(**base, pages=pages, available_artifacts=available)


@router.post("/upload", response_model=DocumentDetailOut, status_code=status.HTTP_201_CREATED)
async def upload_document_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    content = await file.read()
    ext = validate_uploaded_file(file.filename or "", content)

    if ext == ".pdf":
        extracted = extract_pdf(content, file.filename or "document.pdf")
        source_type = "pdf"
    elif ext == ".docx":
        extracted = extract_docx(content, file.filename or "document.docx")
        source_type = "docx"
    else:
        extracted = extract_txt(content, file.filename or "document.txt")
        source_type = "txt"

    doc = _persist_document(db, extracted, source_type=source_type, source_name=file.filename)
    return _to_detail_out(db, doc)


@router.post("/url", response_model=DocumentDetailOut, status_code=status.HTTP_201_CREATED)
async def upload_document_url(
    payload: UrlUploadRequest,
    db: Session = Depends(get_db),
):
    extracted = await extract_url(payload.url, custom_title=payload.title)
    doc = _persist_document(db, extracted, source_type="url", source_name=payload.url)
    return _to_detail_out(db, doc)


@router.post("/text", response_model=DocumentDetailOut, status_code=status.HTTP_201_CREATED)
def upload_pasted_text(
    payload: TextUploadRequest,
    db: Session = Depends(get_db),
):
    extracted = extract_pasted_text(payload.text, payload.title)
    doc = _persist_document(db, extracted, source_type="text", source_name="Pasted Text")
    return _to_detail_out(db, doc)


@router.get("", response_model=List[DocumentOut])
def list_documents(
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Document).order_by(Document.created_at.desc())
    docs = query.all()
    if search:
        q = search.strip().lower()
        docs = [
            d
            for d in docs
            if q in d.title.lower() or (d.source_name and q in d.source_name.lower())
        ]
    return [_to_doc_out(d) for d in docs]


@router.get("/{doc_id}", response_model=DocumentDetailOut)
def get_document(doc_id: str, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    return _to_detail_out(db, doc)


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(doc_id: str, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    db.delete(doc)
    db.commit()
    return None
