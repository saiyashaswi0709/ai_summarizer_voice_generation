import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


def utcnow():
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Document(Base):
    __tablename__ = "documents"

    id = Column(String(36), primary_key=True, default=new_uuid)
    title = Column(String(300), nullable=False)
    source_type = Column(String(32), nullable=False)  # pdf, docx, txt, url, text
    source_name = Column(String(500), nullable=True)  # original filename or URL
    status = Column(String(32), nullable=False, default="ready")  # processing, ready, failed
    error_message = Column(Text, nullable=True)

    page_count = Column(Integer, nullable=False, default=1)
    word_count = Column(Integer, nullable=False, default=0)
    char_count = Column(Integer, nullable=False, default=0)
    ocr_used = Column(Boolean, nullable=False, default=False)
    language = Column(String(32), nullable=True, default="en")

    # Structured page content: JSON list of {page_number, section_title, text}
    pages_json = Column(Text, nullable=False, default="[]")
    # Brief preview excerpt (not full sensitive dump in listings)
    preview_text = Column(Text, nullable=False, default="")

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")
    artifacts = relationship("GeneratedArtifact", back_populates="document", cascade="all, delete-orphan")
    chat_messages = relationship("ChatMessage", back_populates="document", cascade="all, delete-orphan")
    exports = relationship("ExportHistory", back_populates="document", cascade="all, delete-orphan")


class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    id = Column(String(36), primary_key=True, default=new_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    chunk_index = Column(Integer, nullable=False)
    page_number = Column(Integer, nullable=False, default=1)
    section_title = Column(String(300), nullable=True)
    content = Column(Text, nullable=False)
    token_estimate = Column(Integer, nullable=False, default=0)

    document = relationship("Document", back_populates="chunks")


class GeneratedArtifact(Base):
    __tablename__ = "generated_artifacts"

    id = Column(String(36), primary_key=True, default=new_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    artifact_type = Column(String(40), nullable=False, index=True)  # summary, flashcards, mindmap, quiz, extraction
    variant = Column(String(64), nullable=False, default="default")  # e.g., quick, detailed, 10, etc.
    payload_json = Column(Text, nullable=False)
    model_used = Column(String(120), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    document = relationship("Document", back_populates="artifacts")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(String(36), primary_key=True, default=new_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user, assistant
    content = Column(Text, nullable=False)
    citations_json = Column(Text, nullable=False, default="[]")
    grounded = Column(Boolean, nullable=False, default=True)
    model_used = Column(String(120), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    document = relationship("Document", back_populates="chat_messages")


class ComparisonReport(Base):
    __tablename__ = "comparison_reports"

    id = Column(String(36), primary_key=True, default=new_uuid)
    doc_a_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    doc_b_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    doc_a_title = Column(String(300), nullable=False)
    doc_b_title = Column(String(300), nullable=False)
    payload_json = Column(Text, nullable=False)
    model_used = Column(String(120), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class ExportHistory(Base):
    __tablename__ = "export_history"

    id = Column(String(36), primary_key=True, default=new_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    document_title = Column(String(300), nullable=False)
    filename = Column(String(300), nullable=False)
    file_path = Column(String(500), nullable=False)
    sections_json = Column(Text, nullable=False, default="[]")
    file_size_bytes = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    document = relationship("Document", back_populates="exports")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id = Column(String(36), primary_key=True, default="default")
    preferences_json = Column(Text, nullable=False, default="{}")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
