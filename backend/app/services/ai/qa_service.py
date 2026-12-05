from typing import List, Optional, Sequence, Tuple
from pydantic import BaseModel, Field

from app.db.models import ChatMessage, DocumentChunk
from app.schemas.documents import CitationOut
from app.services.ai_client import ai_client
from app.services.rag import format_rag_context, retrieve_relevant_chunks


class QAStructuredResponse(BaseModel):
    answer: str
    grounded: bool = True
    cited_pages: List[int] = Field(default_factory=list)
    follow_up_questions: List[str] = Field(default_factory=list)


SYSTEM_PROMPT = """You are FolioMind AI, a rigorous document assistant.
Answer the user's question using ONLY the provided document excerpts.

Rules:
1. Ground every factual claim in the excerpts and cite exact page numbers inline like [Page 3].
2. If the answer CANNOT be found in the provided excerpts, set "grounded": false and explicitly state:
   "I could not find enough information in the uploaded document to answer this question."
   Do NOT guess or fabricate facts from outside the document.
3. If the user asks to explain a complex paragraph or concept from the document, break it down step-by-step in clear, accessible language with an example grounded in the text.
4. Suggest 2-3 helpful contextual follow-up questions the user could ask next about this document.

Return ONLY valid JSON:
{
  "answer": "Detailed grounded answer with [Page X] citations",
  "grounded": true,
  "cited_pages": [1, 2],
  "follow_up_questions": ["Follow up 1?", "Follow up 2?"]
}"""


async def answer_document_question(
    doc_title: str,
    chunks: Sequence[DocumentChunk],
    history: Sequence[ChatMessage],
    question: str,
    page_focus: Optional[int] = None,
    mode: str = "qa",
) -> Tuple[QAStructuredResponse, List[CitationOut], str]:
    # Include recent user context in retrieval query for contextual follow-ups
    recent_user_turns = [m.content for m in history[-4:] if m.role == "user"]
    retrieval_query = " ".join(recent_user_turns[-1:] + [question]).strip()

    retrieved = retrieve_relevant_chunks(
        chunks=chunks,
        query=retrieval_query,
        top_k=6,
        page_focus=page_focus,
    )
    rag_context = format_rag_context(retrieved)

    history_lines = []
    for msg in history[-6:]:
        prefix = "User" if msg.role == "user" else "Assistant"
        history_lines.append(f"{prefix}: {msg.content[:600]}")
    history_block = "\n".join(history_lines) if history_lines else "None"

    mode_instruction = (
        "Mode: EXPLAIN IN DETAIL — break down the concept/paragraph clearly using plain language and structure."
        if mode == "explain"
        else "Mode: QUESTION ANSWERING — answer accurately and concisely with page citations."
    )

    user_prompt = (
        f"Document Title: {doc_title}\n"
        f"{mode_instruction}\n\n"
        f"Recent Conversation History:\n{history_block}\n\n"
        f"Retrieved Document Excerpts:\n{rag_context}\n\n"
        f"User Question: {question}"
    )

    result, used_model = await ai_client.structured_completion(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=QAStructuredResponse,
        temperature=0.15,
        max_tokens=2048,
    )

    # Map cited pages (or top retrieved chunks if grounded and model omitted list) back to source excerpts
    cited_set = set(result.cited_pages)
    citations: List[CitationOut] = []
    seen_pages = set()
    for chunk in retrieved:
        if (not cited_set or chunk.page_number in cited_set) and chunk.page_number not in seen_pages:
            excerpt = chunk.content.strip().replace("\n", " ")
            if len(excerpt) > 220:
                excerpt = excerpt[:217].rstrip() + "..."
            citations.append(
                CitationOut(
                    page_number=chunk.page_number,
                    section_title=chunk.section_title,
                    excerpt=excerpt,
                )
            )
            seen_pages.add(chunk.page_number)
        if len(citations) >= 4:
            break

    if not result.grounded:
        citations = []

    return result, citations, used_model
