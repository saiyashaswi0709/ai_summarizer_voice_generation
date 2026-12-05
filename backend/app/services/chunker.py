from dataclasses import dataclass
from typing import List, Optional

from app.services.document_processor import ExtractedPage


@dataclass
class TextChunk:
    chunk_index: int
    page_number: int
    section_title: Optional[str]
    content: str
    token_estimate: int


def estimate_tokens(text: str) -> int:
    # Fast, reliable heuristic (~4 chars per token in English prose)
    return max(1, len(text) // 4)


def chunk_pages(
    pages: List[ExtractedPage],
    max_chars: int = 2600,
    overlap_chars: int = 320,
) -> List[TextChunk]:
    """Split pages into overlapping, page-aware chunks for RAG and map-reduce."""
    chunks: List[TextChunk] = []
    chunk_index = 0

    for page in pages:
        text = page.text.strip()
        if not text:
            continue

        if len(text) <= max_chars:
            chunks.append(
                TextChunk(
                    chunk_index=chunk_index,
                    page_number=page.page_number,
                    section_title=page.section_title,
                    content=text,
                    token_estimate=estimate_tokens(text),
                )
            )
            chunk_index += 1
            continue

        start = 0
        text_len = len(text)
        while start < text_len:
            end = min(start + max_chars, text_len)
            if end < text_len:
                # Prefer breaking at paragraph or sentence boundary
                para_break = text.rfind("\n\n", start + max_chars // 2, end)
                sent_break = text.rfind(". ", start + max_chars // 2, end)
                break_at = para_break if para_break != -1 else sent_break
                if break_at != -1 and break_at > start:
                    end = break_at + 1

            piece = text[start:end].strip()
            if piece:
                chunks.append(
                    TextChunk(
                        chunk_index=chunk_index,
                        page_number=page.page_number,
                        section_title=page.section_title,
                        content=piece,
                        token_estimate=estimate_tokens(piece),
                    )
                )
                chunk_index += 1

            if end >= text_len:
                break
            start = max(end - overlap_chars, start + 1)

    return chunks
