import os
from dataclasses import dataclass, field
from pathlib import Path


def _parse_csv(raw: str) -> list[str]:
    return [item.strip() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    app_name: str = field(default_factory=lambda: os.getenv("APP_NAME", "studio-ai"))
    port: int = field(default_factory=lambda: int(os.getenv("PORT", "8009")))
    database_url: str = field(
        default_factory=lambda: os.getenv(
            "DATABASE_URL",
            "postgresql+asyncpg://studio_user:studio_local_password@localhost:5432/photo_studio",
        )
    )
    openai_api_key: str = field(default_factory=lambda: os.getenv("OPENAI_API_KEY", "").strip())
    openai_image_model: str = field(
        default_factory=lambda: os.getenv("OPENAI_IMAGE_MODEL", "gpt-image-1.5").strip()
        or "gpt-image-1.5"
    )
    cors_origins: list[str] = field(
        default_factory=lambda: _parse_csv(
            os.getenv("CORS_ORIGINS", "http://localhost:3004,http://127.0.0.1:3004")
        )
    )
    storage_dir: Path = field(
        default_factory=lambda: Path(
            os.getenv("STORAGE_DIR", str(Path(__file__).resolve().parents[2] / "storage"))
        )
    )
    max_batch_concurrency: int = field(
        default_factory=lambda: max(1, int(os.getenv("MAX_BATCH_CONCURRENCY", "3")))
    )

    @property
    def uploads_dir(self) -> Path:
        return self.storage_dir / "uploads"

    @property
    def outputs_dir(self) -> Path:
        return self.storage_dir / "outputs"

    @property
    def ai_mode(self) -> str:
        return "openai" if bool(self.openai_api_key) else "studio-local-demo"


settings = Settings()
