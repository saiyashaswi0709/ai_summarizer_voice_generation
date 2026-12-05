import json
from typing import Tuple

from app.schemas.documents import ExtractionPayload
from app.services.ai_client import ai_client, prepare_document_context

SYSTEM_PROMPT = """You are FolioMind AI, a precision information extraction engine.
Extract structured intelligence from the document. Only include items explicitly supported by the text. If a category (e.g., formulas or deadlines) has no items in the document, return an empty list [] for that field.

Return ONLY valid JSON matching this exact schema:
{
  "definitions": [{"term": "Term", "definition": "Definition", "page_reference": 1}],
  "key_terminology": ["Term 1", "Term 2"],
  "names_and_organizations": [{"name": "Entity Name", "type": "Person | Organization | Product | Regulation", "context": "Role or mention context"}],
  "dates_and_deadlines": [{"date_or_deadline": "2026-05-01", "event": "What happens", "page_reference": 1}],
  "important_statistics": [{"metric": "Metric name", "value": "Value/percentage", "context": "Brief context"}],
  "formulas": [{"name": "Formula name", "expression": "E = mc^2", "explanation": "Meaning"}],
  "advantages": ["Advantage or strength mentioned"],
  "disadvantages": ["Disadvantage, risk, or limitation mentioned"],
  "action_items": ["Actionable next step, recommendation, or requirement"]
}"""


async def extract_important_info(doc_title: str, pages_json: str) -> Tuple[ExtractionPayload, str]:
    pages = json.loads(pages_json or "[]")
    context = prepare_document_context(pages, max_chars=44000)

    user_prompt = (
        f"Document Title: {doc_title}\n"
        f"Extract all important structured information from this document.\n\n"
        f"Document Content:\n{context}"
    )

    return await ai_client.structured_completion(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=ExtractionPayload,
        temperature=0.1,
        max_tokens=4096,
    )
