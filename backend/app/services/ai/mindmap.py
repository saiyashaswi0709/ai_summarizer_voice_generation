import json
from typing import Tuple

from app.schemas.documents import MindMapNodeData, MindMapPayload
from app.services.ai_client import ai_client, prepare_document_context

SYSTEM_PROMPT = """You are FolioMind AI, a knowledge architect.
Analyze the document and build a hierarchical mind map as structured JSON.
Identify the central topic, 4-6 major concept branches, and 2-4 subtopics per branch (up to 3 levels deep).
Keep labels concise (2-6 words) and provide a crisp 1-sentence description for each node.

Return ONLY valid JSON matching this schema:
{
  "central_topic": "Main Document Theme",
  "summary": "Brief 1-sentence overview of the knowledge map",
  "root": {
    "id": "root",
    "label": "Main Document Theme",
    "description": "Core focus of the document",
    "page_reference": 1,
    "children": [
      {
        "id": "branch-1",
        "label": "Major Concept 1",
        "description": "Summary of this concept",
        "page_reference": 2,
        "children": [
          {
            "id": "branch-1-1",
            "label": "Subtopic A",
            "description": "Key detail",
            "page_reference": 2,
            "children": []
          }
        ]
      }
    ]
  }
}"""


def _normalize_ids(node: MindMapNodeData, prefix: str = "node") -> None:
    for idx, child in enumerate(node.children, start=1):
        child.id = f"{prefix}-{idx}"
        _normalize_ids(child, child.id)


async def generate_mindmap(doc_title: str, pages_json: str) -> Tuple[MindMapPayload, str]:
    pages = json.loads(pages_json or "[]")
    context = prepare_document_context(pages, max_chars=42000)

    user_prompt = (
        f"Document Title: {doc_title}\n"
        f"Build a clean, hierarchical mind map capturing the structure and key concepts of this document.\n\n"
        f"Document Content:\n{context}"
    )

    payload, used_model = await ai_client.structured_completion(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=MindMapPayload,
        temperature=0.2,
        max_tokens=4096,
    )
    payload.root.id = "root"
    _normalize_ids(payload.root, "n")
    return payload, used_model
