import json
import shutil
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db
from app.db.models import UserPreference
from app.schemas.documents import PreferencesPayload

router = APIRouter(prefix="/api", tags=["System & Settings"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    tesseract_available = bool(settings.TESSERACT_CMD or shutil.which("tesseract"))
    db_type = "postgresql" if "postgres" in settings.DATABASE_URL.lower() else "sqlite"

    return {
        "status": "ok" if db_ok else "degraded",
        "database": {"connected": db_ok, "engine": db_type},
        "ai": {
            "configured": settings.is_ai_configured(),
            "provider": "OpenRouter",
            "model": settings.OPENROUTER_MODEL,
            "fallback_model": settings.OPENROUTER_FALLBACK_MODEL,
        },
        "capabilities": {
            "ocr_tesseract_available": tesseract_available,
            "tts_provider": "browser_speech_synthesis",
            "pdf_engine": "reportlab",
        },
    }


@router.get("/settings", response_model=PreferencesPayload)
def get_settings(db: Session = Depends(get_db)):
    row = db.query(UserPreference).filter(UserPreference.id == "default").first()
    if not row:
        return PreferencesPayload()
    try:
        data = json.loads(row.preferences_json or "{}")
        return PreferencesPayload.model_validate(data)
    except Exception:
        return PreferencesPayload()


@router.put("/settings", response_model=PreferencesPayload)
def update_settings(payload: PreferencesPayload, db: Session = Depends(get_db)):
    row = db.query(UserPreference).filter(UserPreference.id == "default").first()
    serialized = payload.model_dump_json()
    if not row:
        row = UserPreference(id="default", preferences_json=serialized)
        db.add(row)
    else:
        row.preferences_json = serialized
    db.commit()
    return payload
