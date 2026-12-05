import json
from typing import Tuple

from app.schemas.documents import FlashcardsPayload
from app.services.ai_client import ai_client, prepare_document_context

SYSTEM_PROMPT = """You are FolioMind AI, an instructional designer creating high-retention active-recall flashcards.
Generate flashcards strictly grounded in the provided document. Each flashcard must test an important concept, definition, mechanism, comparison, or key fact.

Return ONLY valid JSON matching this schema:
{
  "count": 10,
  "cards": [
    {
      "id": "fc-1",
      "question": "Clear, focused question or prompt",
      "answer": "Concise, accurate answer grounded in the text",
      "topic": "Topic or section name",
      "page_reference": 1
    }
  ]
}"""


async def generate_flashcards(
    doc_title: str,
    pages_json: str,
    count: int = 10,
) -> Tuple[FlashcardsPayload, str]:
    pages = json.loads(pages_json or "[]")
    context = prepare_document_context(pages, max_chars=42000)

    user_prompt = (
        f"Document Title: {doc_title}\n"
        f"Generate exactly {count} high-quality flashcards covering diverse sections of the document.\n\n"
        f"Document Content:\n{context}"
    )

    payload, used_model = await ai_client.structured_completion(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=FlashcardsPayload,
        temperature=0.25,
        max_tokens=4096,
    )
    payload.cards = payload.cards[:count]
    for idx, card in enumerate(payload.cards, start=1):
        card.id = f"fc-{idx}"
    payload.count = len(payload.cards)
    return payload, used_model
