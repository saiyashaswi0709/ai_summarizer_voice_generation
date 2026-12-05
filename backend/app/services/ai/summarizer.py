import json
from typing import Tuple

from app.schemas.documents import SummaryPayload, SummaryStyle
from app.services.ai_client import ai_client, prepare_document_context

STYLE_INSTRUCTIONS = {
    "quick": (
        "Produce a crisp executive quick summary (2-3 short sections, 3-5 key takeaways, "
        "and a smooth 90-second spoken tts_script)."
    ),
    "detailed": (
        "Produce a well-structured detailed summary covering all main arguments, methods, "
        "evidence, and conclusions across 4-6 clear sections with page_references."
    ),
    "comprehensive": (
        "Produce an exhaustive, deep-dive comprehensive summary covering every major theme, "
        "supporting evidence, nuances, caveats, and implications with detailed bullet points and page_references."
    ),
    "chapter_wise": (
        "Organize the summary strictly chapter-by-chapter or section-by-section following the "
        "document's actual headings and page progression."
    ),
    "bullet_point": (
        "Produce a highly scannable bullet-point summary where every section uses concise, "
        "high-signal bullet points and bold key phrases."
    ),
}

SYSTEM_PROMPT = """You are FolioMind AI, a senior research analyst and educational architect.
Your task is to transform the provided document into an accurate, deeply structured summary strictly grounded in the source text.
Do NOT invent facts, numbers, or citations that are not present in the document.

Return ONLY valid JSON matching this exact structure:
{
  "style": "detailed",
  "title": "Document summary title",
  "overview": "2-4 sentence executive overview paragraph",
  "sections": [
    {
      "heading": "Section heading",
      "subheading": "Optional concise subheading or null",
      "content": "Clear explanatory paragraph(s)",
      "bullet_points": ["Key point 1", "Key point 2"],
      "page_references": [1, 2]
    }
  ],
  "key_takeaways": ["Takeaway 1", "Takeaway 2"],
  "important_terminology": [
    {"term": "Term", "definition": "Clear definition grounded in the document"}
  ],
  "reading_time_minutes": 3,
  "tts_script": "Natural, flowing spoken version of the summary suitable for text-to-speech playback without markdown symbols."
}"""


async def generate_summary(
    doc_title: str,
    pages_json: str,
    style: SummaryStyle,
) -> Tuple[SummaryPayload, str]:
    pages = json.loads(pages_json or "[]")
    context = prepare_document_context(pages, max_chars=44000)

    user_prompt = (
        f"Document Title: {doc_title}\n"
        f"Requested Summary Style: {style}\n"
        f"Style Guidance: {STYLE_INSTRUCTIONS[style]}\n\n"
        f"Document Content:\n{context}"
    )

    payload, used_model = await ai_client.structured_completion(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=SummaryPayload,
        temperature=0.2,
        max_tokens=4096,
    )
    payload.style = style
    if not payload.tts_script.strip():
        parts = [payload.title, payload.overview]
        for s in payload.sections:
            parts.append(f"{s.heading}. {s.content}")
        payload.tts_script = " ".join(parts)
    return payload, used_model
