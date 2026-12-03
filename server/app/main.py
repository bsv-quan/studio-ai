import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import background, batch, deblur, director, enhance, health, inpaint, retouch, review, templates
from app.core.config import settings
from app.core.database import AsyncSessionLocal, init_db
from app.repositories.photo_repository import PhotoRepository

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("studio-ai")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    settings.outputs_dir.mkdir(parents=True, exist_ok=True)

    try:
        await init_db()
        async with AsyncSessionLocal() as db:
            repo = PhotoRepository(db)
            await repo.seed_templates()
        logger.info(
            "studio-ai ready | ai_mode=%s | image_model=%s | concurrency=%s",
            settings.ai_mode,
            settings.openai_image_model,
            settings.max_batch_concurrency,
        )
    except Exception as exc:
        logger.warning("Database startup initialization skipped/deferred: %s", exc)

    yield


app = FastAPI(
    title="studio-ai API",
    description="AI Art & Photography Studio Backend (FastAPI + OpenCV/Pillow + PostgreSQL)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

settings.storage_dir.mkdir(parents=True, exist_ok=True)
app.mount("/storage", StaticFiles(directory=str(settings.storage_dir)), name="storage")

app.include_router(health.router)
app.include_router(templates.router)
app.include_router(batch.router)
app.include_router(enhance.router)
app.include_router(review.router)
app.include_router(inpaint.router)
app.include_router(retouch.router)
app.include_router(background.router)
app.include_router(deblur.router)
app.include_router(director.router)


@app.get("/")
async def root() -> dict[str, str]:
    return {
        "app": settings.app_name,
        "status": "running",
        "ai_mode": settings.ai_mode,
        "docs": "/docs",
    }
