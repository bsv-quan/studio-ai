import asyncio
import logging
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.batch_job import BatchJob, PhotoItem
from app.models.template import ArtTemplate
from app.services.image_processor import ImageProcessor
from app.services.openai_service import get_ai_adapter
from app.services.prompt_builder import build_studio_prompt

logger = logging.getLogger(__name__)


async def _process_single_photo(
    photo_id: str,
    auto_sharpen: bool,
    semaphore: asyncio.Semaphore,
) -> None:
    async with semaphore:
        async with AsyncSessionLocal() as db:
            photo = (
                await db.execute(select(PhotoItem).where(PhotoItem.id == photo_id))
            ).scalar_one_or_none()
            if photo is None:
                return

            template = (
                await db.execute(select(ArtTemplate).where(ArtTemplate.id == photo.template_id))
            ).scalar_one_or_none()

            photo.status = "processing"
            photo.progress = 15
            await db.commit()

            try:
                src_path = Path(photo.original_path)
                normalized_path = settings.outputs_dir / f"{photo.id}_norm.jpg"
                ai_output_path = settings.outputs_dir / f"{photo.id}_ai.jpg"
                final_output_path = settings.outputs_dir / f"{photo.id}_final.jpg"

                # Step 1: Normalize orientation & cap size preserving aspect ratio
                width, height = await asyncio.to_thread(
                    ImageProcessor.normalize_image, src_path, normalized_path
                )
                photo.width = width
                photo.height = height
                photo.progress = 35
                await db.commit()

                # Step 2: Build subject-locked prompt & invoke AI Adapter (OpenAI or Local Studio Fallback)
                category = template.category if template else photo.category
                filter_profile = template.filter_profile if template else "leica_editorial"
                applied_prompt = build_studio_prompt(
                    template=template,
                    category=category,
                    fidelity=photo.fidelity,
                    custom_prompt=photo.custom_prompt,
                )
                photo.applied_prompt = applied_prompt
                photo.progress = 55
                await db.commit()

                adapter = get_ai_adapter()
                out_w, out_h, engine_used = await adapter.transform(
                    source_path=normalized_path,
                    output_path=ai_output_path,
                    prompt=applied_prompt,
                    filter_profile=filter_profile,
                    fidelity=photo.fidelity,
                )
                photo.ai_engine = engine_used
                photo.progress = 80
                await db.commit()

                # Step 3: Optional Smart Sharpen (Unsharp Mask + CLAHE)
                if auto_sharpen:
                    out_w, out_h = await asyncio.to_thread(
                        ImageProcessor.smart_sharpen,
                        ai_output_path,
                        final_output_path,
                        1.15,
                        1.3,
                        1.8,
                        False,
                    )
                    ai_output_path.unlink(missing_ok=True)
                else:
                    ai_output_path.replace(final_output_path)

                normalized_path.unlink(missing_ok=True)

                photo.output_path = str(final_output_path)
                photo.width = out_w
                photo.height = out_h
                photo.status = "completed"
                photo.progress = 100
                photo.error_message = None
                await db.commit()
            except Exception as exc:
                logger.exception("Failed processing photo %s", photo_id)
                photo.status = "failed"
                photo.progress = 100
                photo.error_message = str(exc)
                await db.commit()


async def run_batch_job(batch_id: str) -> None:
    """Process all queued items in a BatchJob with bounded concurrency (default Semaphore=3)."""
    async with AsyncSessionLocal() as db:
        job = (
            await db.execute(
                select(BatchJob)
                .where(BatchJob.id == batch_id)
                .options(selectinload(BatchJob.items))
            )
        ).scalar_one_or_none()
        if job is None:
            return

        job.status = "processing"
        auto_sharpen = job.auto_sharpen
        photo_ids = [item.id for item in job.items]
        await db.commit()

    semaphore = asyncio.Semaphore(settings.max_batch_concurrency)
    await asyncio.gather(
        *[_process_single_photo(pid, auto_sharpen, semaphore) for pid in photo_ids]
    )

    async with AsyncSessionLocal() as db:
        job = (
            await db.execute(
                select(BatchJob)
                .where(BatchJob.id == batch_id)
                .options(selectinload(BatchJob.items))
            )
        ).scalar_one_or_none()
        if job is None:
            return

        completed = sum(1 for item in job.items if item.status == "completed")
        failed = sum(1 for item in job.items if item.status == "failed")
        job.completed_count = completed
        job.failed_count = failed
        if failed == 0:
            job.status = "completed"
        elif completed == 0:
            job.status = "failed"
        else:
            job.status = "partial"
        await db.commit()
