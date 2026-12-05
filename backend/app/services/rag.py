import math
import re
from collections import Counter
from dataclasses import dataclass
from typing import List, Optional, Sequence

from app.db.models import DocumentChunk

STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
    "how", "why", "can", "will", "would", "could", "should", "into", "about",
    "their", "there", "they", "them", "these", "those", "been", "being", "than",
    "then", "also", "such", "more", "most", "some", "each", "other", "only",
}


@dataclass
class RetrievedChunk:
    chunk_index: int
    page_number: int
    section_title: Optional[str]
    content: str
    score: float


def _tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-zA-Z0-9]{2,}", text.lower())
    return [t for t in tokens if t not in STOPWORDS]


def retrieve_relevant_chunks(
    chunks: Sequence[DocumentChunk],
    query: str,
    top_k: int = 6,
    page_focus: Optional[int] = None,
) -> List[RetrievedChunk]:
    """BM25 + keyword overlap + page focus retriever over document chunks."""
    if not chunks:
        return []

    if len(chunks) <= top_k and page_focus is None:
        return [
            RetrievedChunk(
                chunk_index=c.chunk_index,
                page_number=c.page_number,
                section_title=c.section_title,
                content=c.content,
                score=1.0,
            )
            for c in chunks
        ]

    tokenized_docs = [_tokenize(f"{c.section_title or ''} {c.content}") for c in chunks]
    doc_freqs: Counter[str] = Counter()
    for doc_tokens in tokenized_docs:
        doc_freqs.update(set(doc_tokens))

    n_docs = len(chunks)
    avg_len = sum(len(d) for d in tokenized_docs) / max(1, n_docs)
    k1 = 1.5
    b = 0.75

    query_tokens = _tokenize(query)
    query_set = set(query_tokens)

    scored: List[RetrievedChunk] = []
    for chunk, doc_tokens in zip(chunks, tokenized_docs):
        doc_len = len(doc_tokens)
        tf_counts = Counter(doc_tokens)
        bm25 = 0.0
        for term in query_tokens:
            tf = tf_counts.get(term, 0)
            if tf == 0:
                continue
            df = doc_freqs.get(term, 0)
            idf = math.log((n_docs - df + 0.5) / (df + 0.5) + 1.0)
            denom = tf + k1 * (1.0 - b + b * (doc_len / max(1.0, avg_len)))
            bm25 += idf * (tf * (k1 + 1.0)) / max(1e-9, denom)

        overlap = len(query_set & set(doc_tokens)) / max(1, len(query_set)) if query_set else 0.0
        page_bonus = 2.0 if (page_focus is not None and chunk.page_number == page_focus) else 0.0
        if page_focus is not None and abs(chunk.page_number - page_focus) == 1:
            page_bonus += 0.5

        total_score = bm25 + overlap * 1.5 + page_bonus
        scored.append(
            RetrievedChunk(
                chunk_index=chunk.chunk_index,
                page_number=chunk.page_number,
                section_title=chunk.section_title,
                content=chunk.content,
                score=total_score,
            )
        )

    scored.sort(key=lambda item: item.score, reverse=True)
    selected = scored[:top_k]
    selected.sort(key=lambda item: item.chunk_index)
    return selected


def format_rag_context(retrieved: List[RetrievedChunk], max_chars: int = 16000) -> str:
    """Format retrieved chunks with explicit page and section markers."""
    parts: List[str] = []
    running = 0
    for item in retrieved:
        header = f"[Page {item.page_number} | Section: {item.section_title or 'General'}]"
        block = f"{header}\n{item.content.strip()}"
        if running + len(block) > max_chars and parts:
            break
        parts.append(block)
        running += len(block) + 2
    return "\n\n---\n\n".join(parts)
