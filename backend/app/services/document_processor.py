import io
import logging
import re
from dataclasses import dataclass
from typing import List, Optional, Tuple

import fitz  # PyMuPDF
import httpx
from bs4 import BeautifulSoup
from docx import Document as DocxDocument
from fastapi import HTTPException, status
from PIL import Image

from app.core.config import settings
from app.core.security import sanitize_html_fragment, validate_safe_url

logger = logging.getLogger(__name__)

try:
    import pytesseract
    if settings.TESSERACT_CMD:
        pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD
except Exception:  # pragma: no cover
    pytesseract = None


@dataclass
class ExtractedPage:
    page_number: int
    section_title: Optional[str]
    text: str


@dataclass
class ExtractedDocument:
    title: str
    pages: List[ExtractedPage]
    ocr_used: bool = False
    warnings: List[str] = None

    def __post_init__(self):
        if self.warnings is None:
            self.warnings = []

    @property
    def full_text(self) -> str:
        return "\n\n".join(p.text for p in self.pages if p.text.strip())

    @property
    def word_count(self) -> int:
        return len(self.full_text.split())

    @property
    def char_count(self) -> int:
        return len(self.full_text)


def _clean_whitespace(text: str) -> str:
    text = text.replace("\x00", "")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    # Collapse >2 consecutive blank lines
    cleaned = "\n".join(lines)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def _detect_pdf_heading(page: fitz.Page) -> Optional[str]:
    """Heuristic: pick largest font text span near top of page as section title."""
    try:
        blocks = page.get_text("dict").get("blocks", [])
    except Exception:
        return None
    best_size = 0.0
    best_text = None
    for block in blocks[:12]:
        for line in block.get("lines", []):
            line_text_parts = []
            max_span_size = 0.0
            for span in line.get("spans", []):
                txt = (span.get("text") or "").strip()
                if txt:
                    line_text_parts.append(txt)
                    max_span_size = max(max_span_size, float(span.get("size", 0)))
            candidate = " ".join(line_text_parts).strip()
            if (
                candidate
                and 3 <= len(candidate) <= 120
                and max_span_size > best_size
                and max_span_size >= 13.0
                and not candidate.isdigit()
            ):
                best_size = max_span_size
                best_text = candidate
    return best_text


def _ocr_pdf_page(page: fitz.Page) -> Tuple[str, Optional[str]]:
    """Run Tesseract OCR on a PDF page rendered as an image."""
    if pytesseract is None:
        return "", "OCR package pytesseract is not available."
    try:
        pix = page.get_pixmap(dpi=200)
        img = Image.open(io.BytesIO(pix.tobytes("png")))
        text = pytesseract.image_to_string(img)
        return _clean_whitespace(text), None
    except Exception as exc:
        return "", f"OCR skipped on scanned page ({exc.__class__.__name__}: {exc})."


def extract_pdf(content: bytes, filename: str) -> ExtractedDocument:
    try:
        doc = fitz.open(stream=content, filetype="pdf")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to open PDF. The file may be corrupted or encrypted.",
        ) from exc

    if doc.is_encrypted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Encrypted/password-protected PDFs are not supported.",
        )

    pages: List[ExtractedPage] = []
    ocr_used = False
    warnings: List[str] = []
    ocr_warning_added = False
    current_section: Optional[str] = None

    title = (doc.metadata or {}).get("title") or ""
    title = title.strip() or filename.rsplit(".", 1)[0]

    for idx in range(len(doc)):
        page = doc[idx]
        raw_text = _clean_whitespace(page.get_text("text") or "")
        heading = _detect_pdf_heading(page)
        if heading:
            current_section = heading

        if len(raw_text) < 35 and (page.get_images() or page.get_drawings()):
            ocr_text, warn = _ocr_pdf_page(page)
            if ocr_text:
                raw_text = ocr_text
                ocr_used = True
            elif warn and not ocr_warning_added:
                warnings.append(warn)
                ocr_warning_added = True

        if raw_text:
            pages.append(
                ExtractedPage(
                    page_number=idx + 1,
                    section_title=current_section or f"Page {idx + 1}",
                    text=raw_text,
                )
            )

    doc.close()

    if not pages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No readable text could be extracted from this PDF. If it is a scanned document, install Tesseract OCR.",
        )

    return ExtractedDocument(title=title[:300], pages=pages, ocr_used=ocr_used, warnings=warnings)


def _paginate_blocks(
    blocks: List[Tuple[Optional[str], str]],
    target_words_per_page: int = 420,
) -> List[ExtractedPage]:
    """Group (section_title, paragraph_text) pairs into clean logical pages."""
    pages: List[ExtractedPage] = []
    current_texts: List[str] = []
    current_words = 0
    current_section: Optional[str] = None
    page_num = 1

    for sec, text in blocks:
        if sec:
            if current_texts and current_words >= 180:
                pages.append(
                    ExtractedPage(
                        page_number=page_num,
                        section_title=current_section or f"Section {page_num}",
                        text=_clean_whitespace("\n\n".join(current_texts)),
                    )
                )
                page_num += 1
                current_texts = []
                current_words = 0
            current_section = sec

        words = len(text.split())
        current_texts.append(text)
        current_words += words

        if current_words >= target_words_per_page:
            pages.append(
                ExtractedPage(
                    page_number=page_num,
                    section_title=current_section or f"Section {page_num}",
                    text=_clean_whitespace("\n\n".join(current_texts)),
                )
            )
            page_num += 1
            current_texts = []
            current_words = 0

    if current_texts:
        pages.append(
            ExtractedPage(
                page_number=page_num,
                section_title=current_section or f"Section {page_num}",
                text=_clean_whitespace("\n\n".join(current_texts)),
            )
        )

    return pages


def extract_docx(content: bytes, filename: str) -> ExtractedDocument:
    try:
        doc = DocxDocument(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to parse DOCX file. The document may be malformed.",
        ) from exc

    blocks: List[Tuple[Optional[str], str]] = []
    current_section: Optional[str] = None
    title: Optional[str] = None

    for para in doc.paragraphs:
        txt = para.text.strip()
        if not txt:
            continue
        style_name = (para.style.name or "").lower() if para.style else ""
        if "title" in style_name and not title:
            title = txt
        if "heading" in style_name or "title" in style_name:
            current_section = txt[:150]
            blocks.append((current_section, txt))
        else:
            blocks.append((current_section, txt))

    for table in doc.tables:
        rows_text = []
        for row in table.rows:
            cells = [c.text.strip().replace("\n", " ") for c in row.cells]
            if any(cells):
                rows_text.append(" | ".join(cells))
        if rows_text:
            blocks.append((current_section, "\n".join(rows_text)))

    pages = _paginate_blocks(blocks)
    if not pages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The DOCX file contains no extractable text.",
        )

    resolved_title = (title or filename.rsplit(".", 1)[0])[:300]
    return ExtractedDocument(title=resolved_title, pages=pages)


def _segment_plain_text(raw_text: str, title: str) -> ExtractedDocument:
    cleaned = _clean_whitespace(raw_text)
    if len(cleaned) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document text is too short to analyze (minimum 20 characters).",
        )
    if len(cleaned) > settings.MAX_TEXT_CHARS:
        cleaned = cleaned[: settings.MAX_TEXT_CHARS]

    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", cleaned) if p.strip()]
    blocks: List[Tuple[Optional[str], str]] = []
    current_section: Optional[str] = None

    for para in paragraphs:
        is_heading = (
            para.startswith("#")
            or (len(para) < 90 and "\n" not in para and para.endswith(":"))
            or bool(re.match(r"^(Chapter|Section|Part|\d+\.)\s+\S+", para, re.IGNORECASE) and len(para) < 100)
        )
        if is_heading:
            current_section = para.lstrip("# ").rstrip(":")[:150]
        blocks.append((current_section, para))

    pages = _paginate_blocks(blocks)
    return ExtractedDocument(title=title[:300], pages=pages)


def extract_txt(content: bytes, filename: str) -> ExtractedDocument:
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        text = content.decode("latin-1", errors="replace")
    return _segment_plain_text(text, filename.rsplit(".", 1)[0])


def extract_pasted_text(text: str, title: str) -> ExtractedDocument:
    return _segment_plain_text(text, title.strip() or "Untitled Notes")


async def extract_url(raw_url: str, custom_title: Optional[str] = None) -> ExtractedDocument:
    current_url, _ = validate_safe_url(raw_url)
    max_bytes = settings.MAX_URL_CONTENT_MB * 1024 * 1024

    headers = {
        "User-Agent": "FolioMindAI/1.0 (+Document Intelligence Platform)",
        "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9",
    }

    response: Optional[httpx.Response] = None
    async with httpx.AsyncClient(
        timeout=settings.URL_FETCH_TIMEOUT_SECONDS,
        follow_redirects=False,
        headers=headers,
    ) as client:
        for _ in range(5):
            validate_safe_url(current_url)
            try:
                resp = await client.get(current_url)
            except httpx.TimeoutException as exc:
                raise HTTPException(
                    status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                    detail="Timed out while fetching the target URL.",
                ) from exc
            except httpx.RequestError as exc:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Could not connect to the target URL.",
                ) from exc

            if resp.status_code in {301, 302, 303, 307, 308}:
                location = resp.headers.get("location")
                if not location:
                    break
                current_url = str(httpx.URL(current_url).join(location))
                continue
            response = resp
            break

    if response is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Too many redirects while fetching URL.",
        )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Target URL returned HTTP {response.status_code}.",
        )

    if len(response.content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Web page content exceeds allowed size limit.",
        )

    content_type = (response.headers.get("content-type") or "").lower()
    if "text/plain" in content_type:
        return _segment_plain_text(response.text, custom_title or current_url)

    if "html" not in content_type and "xml" not in content_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported URL content type '{content_type}'. Please provide an article webpage or upload PDF/DOCX/TXT directly.",
        )

    soup = BeautifulSoup(response.text, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "iframe", "nav", "footer", "aside", "form"]):
        tag.decompose()

    page_title = (soup.title.string or "").strip() if soup.title and soup.title.string else ""
    main_container = soup.find("article") or soup.find("main") or soup.body or soup
    sanitized = sanitize_html_fragment(str(main_container))
    clean_soup = BeautifulSoup(sanitized, "html.parser")

    blocks: List[Tuple[Optional[str], str]] = []
    current_section: Optional[str] = None
    for el in clean_soup.find_all(["h1", "h2", "h3", "h4", "p", "li", "blockquote", "pre"]):
        txt = _clean_whitespace(el.get_text(" ", strip=True))
        if not txt or len(txt) < 3:
            continue
        if el.name in {"h1", "h2", "h3", "h4"}:
            current_section = txt[:150]
            blocks.append((current_section, txt))
        else:
            blocks.append((current_section, txt))

    if not blocks:
        fallback_text = _clean_whitespace(clean_soup.get_text("\n", strip=True))
        return _segment_plain_text(fallback_text, custom_title or page_title or current_url)

    pages = _paginate_blocks(blocks)
    if not pages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract readable article content from this URL.",
        )

    resolved_title = (custom_title or page_title or current_url)[:300]
    return ExtractedDocument(title=resolved_title, pages=pages)
