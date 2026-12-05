import json
from typing import Tuple
from pydantic import BaseModel, Field

from app.schemas.documents import ComparisonPayload, ComparisonPoint
from app.services.ai_client import ai_client, prepare_document_context


class ComparisonLLMOutput(BaseModel):
    executive_overview: str
    similarities: list[ComparisonPoint] = Field(default_factory=list)
    differences: list[ComparisonPoint] = Field(default_factory=list)
    missing_in_a: list[str] = Field(default_factory=list)
    missing_in_b: list[str] = Field(default_factory=list)
    important_changes: list[str] = Field(default_factory=list)
    synthesis_report: str


SYSTEM_PROMPT = """You are FolioMind AI, an analytical document comparison engine.
Compare Document A and Document B thoroughly and objectively. Ground every observation in the actual contents of the two documents.

Return ONLY valid JSON matching this schema:
{
  "executive_overview": "High-level 2-4 sentence synthesis of how Document A and Document B relate.",
  "similarities": [
    {"topic": "Shared theme", "detail": "How both documents agree or overlap", "doc_a_reference": "Page/section in A", "doc_b_reference": "Page/section in B"}
  ],
  "differences": [
    {"topic": "Point of divergence", "detail": "Specific contrast between A and B", "doc_a_reference": "Position in A", "doc_b_reference": "Position in B"}
  ],
  "missing_in_a": ["Important topic or clause present in B but missing in A"],
  "missing_in_b": ["Important topic or clause present in A but missing in B"],
  "important_changes": ["Key shift in policy, numbers, scope, or conclusions between A and B"],
  "synthesis_report": "Structured multi-paragraph analytical comparison report."
}"""


async def compare_documents(
    doc_a_id: str,
    doc_a_title: str,
    doc_a_pages_json: str,
    doc_b_id: str,
    doc_b_title: str,
    doc_b_pages_json: str,
) -> Tuple[ComparisonPayload, str]:
    pages_a = json.loads(doc_a_pages_json or "[]")
    pages_b = json.loads(doc_b_pages_json or "[]")
    context_a = prepare_document_context(pages_a, max_chars=22000)
    context_b = prepare_document_context(pages_b, max_chars=22000)

    user_prompt = (
        f"=== DOCUMENT A: {doc_a_title} ===\n{context_a}\n\n"
        f"=== DOCUMENT B: {doc_b_title} ===\n{context_b}\n\n"
        "Provide a detailed structured comparison between Document A and Document B."
    )

    llm_out, used_model = await ai_client.structured_completion(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=ComparisonLLMOutput,
        temperature=0.15,
        max_tokens=4096,
    )

    payload = ComparisonPayload(
        doc_a_id=doc_a_id,
        doc_b_id=doc_b_id,
        doc_a_title=doc_a_title,
        doc_b_title=doc_b_title,
        executive_overview=llm_out.executive_overview,
        similarities=llm_out.similarities,
        differences=llm_out.differences,
        missing_in_a=llm_out.missing_in_a,
        missing_in_b=llm_out.missing_in_b,
        important_changes=llm_out.important_changes,
        synthesis_report=llm_out.synthesis_report,
    )
    return payload, used_model
