from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "FolioMind AI"
    APP_ENV: str = "development"

    # OpenRouter / NVIDIA Nemotron Configuration
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    OPENROUTER_FALLBACK_MODEL: str = "nvidia/nemotron-3-nano-30b-a3b:free"
    OPENROUTER_SITE_URL: str = "http://localhost:5173"
    OPENROUTER_APP_NAME: str = "FolioMind AI"

    # Database (PostgreSQL in production, local SQLite fallback for dev)
    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'data' / 'foliomind.db').as_posix()}"

    # Security & Limits
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    MAX_UPLOAD_MB: int = 25
    MAX_URL_CONTENT_MB: int = 8
    MAX_TEXT_CHARS: int = 1_500_000
    AI_REQUEST_TIMEOUT_SECONDS: int = 90
    URL_FETCH_TIMEOUT_SECONDS: int = 20
    TESSERACT_CMD: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def data_dir(self) -> Path:
        path = BACKEND_DIR / "data"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def uploads_dir(self) -> Path:
        path = BACKEND_DIR / "uploads"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def exports_dir(self) -> Path:
        path = BACKEND_DIR / "exports"
        path.mkdir(parents=True, exist_ok=True)
        return path

    def is_ai_configured(self) -> bool:
        key = (self.OPENROUTER_API_KEY or "").strip()
        return bool(key and key != "your_openrouter_api_key_here")


settings = Settings()
