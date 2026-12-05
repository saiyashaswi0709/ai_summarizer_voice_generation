import ipaddress
import os
import re
import socket
from pathlib import Path
from typing import Tuple
from urllib.parse import urlparse

import bleach
from fastapi import HTTPException, status

from app.core.config import settings

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


def validate_uploaded_file(filename: str, content: bytes) -> str:
    """Validate file extension, size, and magic signature."""
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing filename.",
        )

    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Supported types: PDF, DOCX, TXT.",
        )

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size limit of {settings.MAX_UPLOAD_MB} MB.",
        )

    if ext == ".pdf" and not content.lstrip().startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted PDF file header.",
        )

    if ext == ".docx" and not content.startswith(b"PK\x03\x04"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted DOCX file header.",
        )

    return ext


def safe_filename(filename: str) -> str:
    base = os.path.basename(filename or "document")
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("._")
    return cleaned[:120] or "document"


def _is_disallowed_ip(ip_str: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def validate_safe_url(raw_url: str) -> Tuple[str, str]:
    """Validate URL scheme and guard against SSRF by verifying resolved IPs."""
    url = (raw_url or "").strip()
    if not url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URL cannot be empty.",
        )

    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only HTTP and HTTPS URLs are allowed.",
        )

    if not parsed.hostname or parsed.username or parsed.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid URL format.",
        )

    hostname = parsed.hostname.lower().rstrip(".")
    blocked_hosts = {"localhost", "127.0.0.1", "0.0.0.0", "::1", "metadata.google.internal"}
    if hostname in blocked_hosts or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Access to local or internal network addresses is blocked.",
        )

    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    try:
        addr_info = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not resolve hostname '{hostname}'.",
        ) from exc

    if not addr_info:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hostname did not resolve to any IP address.",
        )

    resolved_ips = [info[4][0] for info in addr_info if info[4]]
    for ip_str in resolved_ips:
        if _is_disallowed_ip(ip_str):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Target URL resolves to a restricted or private network address.",
            )

    return url, hostname


def sanitize_html_fragment(html: str) -> str:
    """Strip unsafe HTML tags and attributes before text extraction."""
    return bleach.clean(
        html or "",
        tags=["h1", "h2", "h3", "h4", "p", "li", "ul", "ol", "blockquote", "pre", "code", "strong", "em"],
        attributes={},
        strip=True,
    )
