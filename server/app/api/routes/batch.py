import io
import json
import zipfile
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.batch_job import BatchJob, PhotoItem
from app.repositories.photo_repository import PhotoRepository
from app.schemas.photo_schema import BatchJobResponse, PhotoItemResponse
from app.services.batch_worker import run_batch_job

router = APIRouter(prefix="/api/batch", tags=["batch"])


def _to_storage_url(file_path: str | None) -> str | None:
    if not file_path:
        return None
    p = Path(file_path)
    try:
        rel = p.relative_to(settings.storage_dir)
        return f"/storage/{rel.as_posix()}"
    except ValueError:
        return f"/storage/outputs/{p.name}"


def serialize_photo(item: PhotoItem) -> PhotoItemResponse:
    return PhotoItemResponse(
        id=item.id,
        batch_id=item.batch_id,
        original_filename=item.original_filename,
        original_url=_to_storage_url(item.original_path) or "",
        output_url=_to_storage_url(item.output_path),
        template_id=item.template_id,
        category=item.category,
        fidelity=item.fidelity,
        custom_prompt=item.custom_prompt,
        applied_prompt=item.applied_prompt,
        status=item.status,
        progress=item.progress,
        width=item.width,
        height=item.height,
        ai_engine=item.ai_engine,
        error_message=item.error_message,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def serialize_batch(job: BatchJob) -> BatchJobResponse:
    return BatchJobResponse(
        id=job.id,
        name=job.name,
        status=job.status,
        default_template_id=job.default_template_id,
        fidelity=job.fidelity,
        auto_sharpen=job.auto_sharpen,
        custom_prompt=job.custom_prompt,
        total_count=job.total_count,
        completed_count=job.completed_count,
        failed_count=job.failed_count,
        created_at=job.created_at,
        updated_at=job.updated_at,
        items=[serialize_photo(item) for item in job.items],
    )


@router.post("/upload-and-process", response_model=BatchJobResponse)
async def upload_and_process_batch(
    background_tasks: BackgroundTasks,
    files: list[UploadFile] = File(...),
    default_template_id: str = Form(default="portrait-leica-editorial"),
    fidelity: str = Form(default="high"),
    auto_sharpen: bool = Form(default=True),
    custom_prompt: str = Form(default=""),
    template_map_json: str = Form(default="{}"),
    batch_name: str = Form(default="Studio Batch"),
    db: AsyncSession = Depends(get_db),
) -> BatchJobResponse:
    if not files:
        raise HTTPException(status_code=400, detail="Vui lòng chọn ít nhất một ảnh để xử lý.")

    try:
        template_map: dict[str, str] = json.loads(template_map_json) if template_map_json else {}
    except json.JSONDecodeError:
        template_map = {}

    repo = PhotoRepository(db)
    all_templates = {tpl.id: tpl for tpl in await repo.list_templates()}

    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    settings.outputs_dir.mkdir(parents=True, exist_ok=True)

    job = BatchJob(
        name=batch_name.strip() or "Studio Batch",
        status="queued",
        default_template_id=default_template_id,
        fidelity=fidelity,
        auto_sharpen=auto_sharpen,
        custom_prompt=custom_prompt,
        total_count=len(files),
        completed_count=0,
        failed_count=0,
    )

    items: list[PhotoItem] = []
    for index, upload in enumerate(files):
        safe_name = Path(upload.filename or f"photo_{index + 1}.jpg").name
        ext = Path(safe_name).suffix.lower() or ".jpg"
        if ext not in {".jpg", ".jpeg", ".png", ".webp", ".heic", ".bmp"}:
            ext = ".jpg"

        photo_id = str(uuid4())
        stored_path = settings.uploads_dir / f"{photo_id}{ext}"
        content = await upload.read()
        stored_path.write_bytes(content)

        assigned_tpl_id = (
            template_map.get(str(index))
            or template_map.get(safe_name)
            or default_template_id
        )
        tpl = all_templates.get(assigned_tpl_id)
        category = tpl.category if tpl else "portrait"

        items.append(
            PhotoItem(
                id=photo_id,
                original_filename=safe_name,
                original_path=str(stored_path),
                template_id=assigned_tpl_id,
                category=category,
                fidelity=fidelity,
                custom_prompt=custom_prompt,
                status="queued",
                progress=0,
                ai_engine=settings.ai_mode,
            )
        )

    job.items = items
    await repo.create_batch_job(job)

    hydrated = await repo.get_batch_job(job.id)
    background_tasks.add_task(run_batch_job, job.id)
    return serialize_batch(hydrated or job)


@router.get("", response_model=list[BatchJobResponse])
async def list_batches(db: AsyncSession = Depends(get_db)) -> list[BatchJobResponse]:
    repo = PhotoRepository(db)
    jobs = await repo.list_batch_jobs()
    return [serialize_batch(job) for job in jobs]


@router.get("/{batch_id}", response_model=BatchJobResponse)
async def get_batch_status(batch_id: str, db: AsyncSession = Depends(get_db)) -> BatchJobResponse:
    repo = PhotoRepository(db)
    job = await repo.get_batch_job(batch_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên xử lý batch.")
    return serialize_batch(job)


@router.get("/{batch_id}/zip")
async def download_batch_zip(
    batch_id: str,
    format: str = Query(default="jpg", pattern="^(jpg|jpeg|png|webp)$"),
    quality: int = Query(default=95, ge=60, le=100),
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    repo = PhotoRepository(db)
    job = await repo.get_batch_job(batch_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên xử lý batch.")

    norm_ext = "jpg" if format in {"jpg", "jpeg"} else format
    pil_format = "JPEG" if norm_ext == "jpg" else norm_ext.upper()

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for idx, item in enumerate(job.items):
            target_path = Path(item.output_path) if item.output_path else Path(item.original_path)
            if not target_path.exists():
                continue
            stem = Path(item.original_filename).stem
            arcname = f"{idx + 1:02d}_{stem}_studio_ai.{norm_ext}"
            if norm_ext == "jpg" and target_path.suffix.lower() in {".jpg", ".jpeg"} and quality >= 94:
                zf.write(target_path, arcname=arcname)
            else:
                img_buf = io.BytesIO()
                with Image.open(target_path) as im:
                    converted = im.convert("RGB") if pil_format == "JPEG" else im.convert("RGBA")
                    save_kwargs = {"quality": quality} if pil_format in {"JPEG", "WEBP"} else {}
                    converted.save(img_buf, format=pil_format, **save_kwargs)
                zf.writestr(arcname, img_buf.getvalue())

    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="studio-ai-batch-{batch_id[:8]}-{norm_ext}.zip"'
        },
    )


@router.delete("/{batch_id}")
async def delete_batch(batch_id: str, db: AsyncSession = Depends(get_db)) -> dict[str, str | bool]:
    repo = PhotoRepository(db)
    deleted = await repo.delete_batch_job(batch_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên batch cần xóa.")
    return {"deleted": True, "batch_id": batch_id}


@router.delete("")
async def clear_all_batches(db: AsyncSession = Depends(get_db)) -> dict[str, int | bool]:
    repo = PhotoRepository(db)
    deleted_count = await repo.clear_all_batches()
    return {"deleted": True, "deleted_batches": deleted_count}
