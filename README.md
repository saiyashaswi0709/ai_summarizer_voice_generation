# FolioMind AI — Document Intelligence & Learning Platform

FolioMind AI transforms static documents and web articles into searchable, listenable, and interactive knowledge workspaces powered by **NVIDIA Nemotron 3 Ultra** (`nvidia/nemotron-3-ultra-550b-a55b:free`) via OpenRouter.

---

## Core Capabilities

- **Multi-Format Ingestion & OCR**: Upload **PDF** (with page/section detection and Tesseract OCR fallback for scanned pages), **DOCX**, **TXT**, **Pasted Text**, or **Article URLs** (SSRF-protected + HTML sanitized).
- **AI Summarization (5 Modes)**: Generate Quick, Detailed, Comprehensive, Chapter-wise, and Bullet-point summaries with key takeaways, important terminology, and page references.
- **Text-to-Speech Audio Summaries**: Built-in audio player with Play, Pause, Resume, Speed control (`0.75x–2.0x`), voice selector, scrubbing progress bar, and live sentence highlighting. Architected behind an extensible provider adapter (`frontend/src/services/ttsService.js`).
- **RAG Document Chat**: Page-aware chunking and hybrid TF-IDF + keyword retrieval (`backend/app/services/rag.py`) for grounded Q&A, complex paragraph explanation, contextual follow-ups, clickable source page citations, and explicit "not found in document" guardrails.
- **Interactive Flashcards**: Generate 5, 10, 15, or 20 active-recall flashcards with 3D flip animation, shuffle, navigation, and Known / Needs Revision tracking.
- **Interactive Mind Maps**: Structured JSON concept trees rendered via **React Flow** (`@xyflow/react`) with zoom/pan, branch expand/collapse, node inspector, and **PNG / PDF export**.
- **Adaptive Quizzes**: 4-option multiple-choice quizzes with explanations, difficulty selection, score calculation, performance report, and retry mode.
- **Information Extraction**: Extracts definitions, terminology, names & organizations, dates & deadlines, statistics, formulas, advantages/disadvantages, and action items.
- **Document Comparison**: Compare two uploaded documents side-by-side for similarities, differences, missing clauses, and important changes.
- **Professional PDF Export Center**: Compile customizable multi-page **ReportLab** PDF reports with user-selectable sections and download history.

---

## Architecture Overview

```text
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py          # Centralized env settings & OpenRouter model config
│   │   │   └── security.py        # File validation, SSRF URL guard, HTML sanitization
│   │   ├── db/
│   │   │   ├── database.py        # SQLAlchemy engine (PostgreSQL + SQLite dev fallback)
│   │   │   └── models.py          # Document, DocumentChunk, GeneratedArtifact, ChatMessage, etc.
│   │   ├── routers/
│   │   │   ├── documents.py       # Upload (file/URL/text), list, inspect, delete
│   │   │   ├── ai_routes.py       # Summarize, RAG Chat, Flashcards, MindMap, Quiz, Extract
│   │   │   ├── compare_export.py  # Document comparison & ReportLab PDF export center
│   │   │   └── system.py          # Health check & user preferences
│   │   ├── schemas/documents.py   # Strict Pydantic request/response & AI JSON schemas
│   │   └── services/
│   │       ├── ai_client.py       # OpenRouter async client (retries, timeouts, JSON repair)
│   │       ├── ai/                # Dedicated prompt & validation services per capability
│   │       ├── chunker.py         # Page-preserving overlapping chunker
│   │       ├── document_processor.py # PyMuPDF, OCR, python-docx, BeautifulSoup extractors
│   │       ├── pdf_generator.py   # ReportLab Platypus multi-section PDF builder
│   │       └── rag.py             # Hybrid TF-IDF + keyword + page-focus retriever
│   ├── tests/test_platform.py     # Automated API, extraction, SSRF, and AI schema tests
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/            # Layout, UploadModal, AudioPlayer, Summary/Chat/Cards/Map/Quiz/Extract tabs
    │   ├── context/ThemeContext.jsx
    │   ├── pages/                 # Landing, Dashboard, Workspace, Compare, ExportCenter, Settings
    │   └── services/              # api.js & extensible ttsService.js
    └── package.json
```

---

## Local Setup & Running

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

Configure `backend/.env` (copy from `backend/.env.example`):

```env
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free
OPENROUTER_FALLBACK_MODEL=nvidia/nemotron-3-nano-30b-a3b:free
DATABASE_URL=sqlite:///./data/foliomind.db
```

Start the FastAPI backend:

```bash
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Optional: Scanned PDF OCR

For scanned image-only PDFs, install **Tesseract OCR** on your system and ensure `tesseract` is on `PATH` (or set `TESSERACT_CMD` in `backend/.env`).

---

## API Endpoints Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service, DB, OCR, and AI key configuration status |
| `GET` / `PUT` | `/api/settings` | Retrieve or update persisted user preferences |
| `POST` | `/api/documents/upload` | Upload PDF, DOCX, or TXT file |
| `POST` | `/api/documents/url` | Fetch & sanitize article URL (SSRF-protected) |
| `POST` | `/api/documents/text` | Ingest pasted text with title |
| `GET` | `/api/documents` | List documents with optional `?search=` query |
| `GET` / `DELETE` | `/api/documents/{doc_id}` | Fetch document pages/metadata or delete document |
| `POST` | `/api/documents/{doc_id}/summarize` | Generate/retrieve summary (`quick`, `detailed`, `comprehensive`, `chapter_wise`, `bullet_point`) |
| `GET` / `POST` / `DELETE` | `/api/documents/{doc_id}/chat` | RAG Q&A with citations, explain mode, and history |
| `POST` | `/api/documents/{doc_id}/flashcards` | Generate 5, 10, 15, or 20 flashcards |
| `POST` | `/api/documents/{doc_id}/mindmap` | Generate hierarchical mind map JSON |
| `POST` | `/api/documents/{doc_id}/quiz` | Generate MCQ quiz with explanations |
| `POST` | `/api/documents/{doc_id}/extract` | Extract definitions, entities, dates, stats, formulas, pros/cons, actions |
| `POST` | `/api/compare` | Compare two documents (`doc_a_id`, `doc_b_id`) |
| `GET` | `/api/compare/history` | List previous document comparisons |
| `POST` | `/api/exports/pdf` | Generate customizable ReportLab PDF report |
| `GET` | `/api/exports/history` | List generated PDF exports |
| `GET` / `DELETE` | `/api/exports/{export_id}/download` | Download or delete a generated PDF report |

---

## Running Tests

```bash
cd backend
.venv\Scripts\python.exe -m pytest -v tests/test_platform.py
```

```bash
cd frontend
npm run build
```

---

## Production Deployment Notes

1. **Database**: Provision PostgreSQL and set `DATABASE_URL=postgresql+psycopg2://user:password@host:5432/foliomind` in `backend/.env`.
2. **Backend**: Run behind Gunicorn/Uvicorn workers (`uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2`) behind Nginx/Caddy HTTPS reverse proxy.
3. **Frontend**: Build static assets (`npm run build` -> `frontend/dist/`) and serve via Vercel, Netlify, Cloudflare Pages, or Nginx with `/api` proxied to the FastAPI backend.
4. **Security**: Set `CORS_ORIGINS` to your production frontend origin, keep `OPENROUTER_API_KEY` solely in server environment variables, and adjust `MAX_UPLOAD_MB` as needed.
