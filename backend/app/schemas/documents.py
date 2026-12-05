from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class DocumentPage(BaseModel):
    page_number: int
    section_title: Optional[str] = None
    text: str


class DocumentOut(BaseModel):
    id: str
    title: str
    source_type: str
    source_name: Optional[str] = None
    status: str
    error_message: Optional[str] = None
    page_count: int
    word_count: int
    char_count: int
    ocr_used: bool
    preview_text: str
    created_at: datetime
    updated_at: datetime


class DocumentDetailOut(DocumentOut):
    pages: List[DocumentPage] = Field(default_factory=list)
    available_artifacts: List[str] = Field(default_factory=list)


class UrlUploadRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=2000)
    title: Optional[str] = Field(default=None, max_length=300)


class TextUploadRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    text: str = Field(..., min_length=30, max_length=1_500_000)


# --- Summarization ---
SummaryStyle = Literal["quick", "detailed", "comprehensive", "chapter_wise", "bullet_point"]


class SummaryRequest(BaseModel):
    style: SummaryStyle = "detailed"
    force_regenerate: bool = False


class SummarySection(BaseModel):
    heading: str
    subheading: Optional[str] = None
    content: str
    bullet_points: List[str] = Field(default_factory=list)
    page_references: List[int] = Field(default_factory=list)


class TerminologyItem(BaseModel):
    term: str
    definition: str


class SummaryPayload(BaseModel):
    style: str
    title: str
    overview: str
    sections: List[SummarySection] = Field(default_factory=list)
    key_takeaways: List[str] = Field(default_factory=list)
    important_terminology: List[TerminologyItem] = Field(default_factory=list)
    reading_time_minutes: int = 2
    tts_script: str = ""


# --- Chat (RAG) ---
class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=4000)
    page_focus: Optional[int] = None
    mode: Literal["qa", "explain"] = "qa"


class CitationOut(BaseModel):
    page_number: int
    section_title: Optional[str] = None
    excerpt: str


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    id: str
    role: str
    content: str
    citations: List[CitationOut] = Field(default_factory=list)
    grounded: bool = True
    follow_up_questions: List[str] = Field(default_factory=list)
    model_used: Optional[str] = None
    created_at: datetime


# --- Flashcards ---
class FlashcardRequest(BaseModel):
    count: Literal[5, 10, 15, 20] = 10
    force_regenerate: bool = False


class FlashcardItem(BaseModel):
    id: str
    question: str
    answer: str
    topic: Optional[str] = None
    page_reference: Optional[int] = None


class FlashcardsPayload(BaseModel):
    count: int
    cards: List[FlashcardItem] = Field(default_factory=list)


# --- Mind Map ---
class MindMapRequest(BaseModel):
    force_regenerate: bool = False


class MindMapNodeData(BaseModel):
    id: str
    label: str
    description: Optional[str] = None
    page_reference: Optional[int] = None
    children: List["MindMapNodeData"] = Field(default_factory=list)


MindMapNodeData.model_rebuild()


class MindMapPayload(BaseModel):
    central_topic: str
    summary: Optional[str] = None
    root: MindMapNodeData


# --- Quiz ---
class QuizRequest(BaseModel):
    num_questions: int = Field(default=8, ge=3, le=20)
    difficulty: Literal["easy", "medium", "hard", "mixed"] = "mixed"
    force_regenerate: bool = False


class QuizQuestion(BaseModel):
    id: str
    question: str
    options: List[str] = Field(..., min_length=4, max_length=4)
    correct_index: int = Field(..., ge=0, le=3)
    explanation: str
    topic: Optional[str] = None
    page_reference: Optional[int] = None


class QuizPayload(BaseModel):
    title: str
    questions: List[QuizQuestion] = Field(default_factory=list)


# --- Important Information Extraction ---
class ExtractionRequest(BaseModel):
    force_regenerate: bool = False


class DefinitionEntry(BaseModel):
    term: str
    definition: str
    page_reference: Optional[int] = None


class EntityEntry(BaseModel):
    name: str
    type: str
    context: Optional[str] = None


class DateEntry(BaseModel):
    date_or_deadline: str
    event: str
    page_reference: Optional[int] = None


class StatEntry(BaseModel):
    metric: str
    value: str
    context: Optional[str] = None


class FormulaEntry(BaseModel):
    name: str
    expression: str
    explanation: Optional[str] = None


class ExtractionPayload(BaseModel):
    definitions: List[DefinitionEntry] = Field(default_factory=list)
    key_terminology: List[str] = Field(default_factory=list)
    names_and_organizations: List[EntityEntry] = Field(default_factory=list)
    dates_and_deadlines: List[DateEntry] = Field(default_factory=list)
    important_statistics: List[StatEntry] = Field(default_factory=list)
    formulas: List[FormulaEntry] = Field(default_factory=list)
    advantages: List[str] = Field(default_factory=list)
    disadvantages: List[str] = Field(default_factory=list)
    action_items: List[str] = Field(default_factory=list)


# --- Document Comparison ---
class CompareRequest(BaseModel):
    doc_a_id: str
    doc_b_id: str


class ComparisonPoint(BaseModel):
    topic: str
    detail: str
    doc_a_reference: Optional[str] = None
    doc_b_reference: Optional[str] = None


class ComparisonPayload(BaseModel):
    id: Optional[str] = None
    doc_a_id: str
    doc_b_id: str
    doc_a_title: str
    doc_b_title: str
    executive_overview: str
    similarities: List[ComparisonPoint] = Field(default_factory=list)
    differences: List[ComparisonPoint] = Field(default_factory=list)
    missing_in_a: List[str] = Field(default_factory=list)
    missing_in_b: List[str] = Field(default_factory=list)
    important_changes: List[str] = Field(default_factory=list)
    synthesis_report: str
    created_at: Optional[datetime] = None


# --- PDF Export ---
ExportSection = Literal[
    "title",
    "executive_summary",
    "detailed_summary",
    "key_points",
    "definitions",
    "extracted_info",
    "quiz",
    "flashcards",
    "source_references",
]


class PdfExportRequest(BaseModel):
    document_id: str
    sections: List[ExportSection] = Field(
        default_factory=lambda: [
            "title",
            "executive_summary",
            "detailed_summary",
            "key_points",
            "definitions",
            "extracted_info",
            "quiz",
            "flashcards",
            "source_references",
        ]
    )


class ExportHistoryOut(BaseModel):
    id: str
    document_id: str
    document_title: str
    filename: str
    sections: List[str]
    file_size_bytes: int
    created_at: datetime


# --- Settings ---
class PreferencesPayload(BaseModel):
    theme: Literal["dark", "light", "system"] = "dark"
    default_summary_style: SummaryStyle = "detailed"
    default_flashcard_count: Literal[5, 10, 15, 20] = 10
    default_quiz_count: int = Field(default=8, ge=3, le=20)
    tts_rate: float = Field(default=1.0, ge=0.5, le=2.0)
    tts_voice: str = ""
    tts_provider: str = "browser_speech_synthesis"


class ArtifactResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    artifact_type: str
    variant: str
    cached: bool
    model_used: Optional[str] = None
    data: Dict[str, Any]
