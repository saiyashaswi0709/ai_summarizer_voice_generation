import json
from typing import Tuple

from app.schemas.documents import QuizPayload
from app.services.ai_client import ai_client, prepare_document_context

SYSTEM_PROMPT = """You are FolioMind AI, an assessment specialist.
Create a rigorous multiple-choice quiz strictly based on the provided document.
Every question MUST have:
- exactly 4 distinct options
- a valid correct_index (0, 1, 2, or 3)
- a clear explanation citing why the correct answer is right and grounded in the document
- topic and page_reference

Return ONLY valid JSON matching this schema:
{
  "title": "Quiz title",
  "questions": [
    {
      "id": "q-1",
      "question": "Question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "explanation": "Explanation grounded in the document.",
      "topic": "Section or concept",
      "page_reference": 1
    }
  ]
}"""


async def generate_quiz(
    doc_title: str,
    pages_json: str,
    num_questions: int = 8,
    difficulty: str = "mixed",
) -> Tuple[QuizPayload, str]:
    pages = json.loads(pages_json or "[]")
    context = prepare_document_context(pages, max_chars=42000)

    user_prompt = (
        f"Document Title: {doc_title}\n"
        f"Number of Questions: {num_questions}\n"
        f"Difficulty: {difficulty}\n\n"
        f"Document Content:\n{context}"
    )

    payload, used_model = await ai_client.structured_completion(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=QuizPayload,
        temperature=0.25,
        max_tokens=4096,
    )
    payload.questions = payload.questions[:num_questions]
    for idx, q in enumerate(payload.questions, start=1):
        q.id = f"q-{idx}"
    return payload, used_model
