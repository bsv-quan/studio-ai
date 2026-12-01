import asyncio
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.batch import serialize_photo
from app.core.config import settings
from app.core.database import get_db
from app.repositories.photo_repository import PhotoRepository
from app.schemas.photo_schema import PhotoItemResponse, SharpenRequest
from app.services.image_processor import ImageProcessor

router = APIRouter(prefix="/api/photos", tags=["enhance"])


@router.get("", response_model=list[PhotoItemResponse])
async def list_gallery_photos(db: AsyncSession = Depends(get_db)) -> list[PhotoItemResponse]:
    repo = PhotoRepository(db)
    items = await repo.list_completed_photos()
    return [serialize_photo(item) for item in items]


@router.post("/{photo_id}/sharpen", response_model=PhotoItemResponse)
async def sharpen_photo(
    photo_id: str,
    payload: SharpenRequest,
    db: AsyncSession = Depends(get_db),
) -> PhotoItemResponse:
    repo = PhotoRepository(db)
    photo = await repo.get_photo_item(photo_id)
    if photo is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ảnh cần làm nét.")

    source = Path(photo.output_path) if photo.output_path else Path(photo.original_path)
    if not source.exists():
        raise HTTPException(status_code=404, detail="File ảnh nguồn không tồn tại trên server.")

    out_path = settings.outputs_dir / f"{photo.id}_sharp_{uuid4().hex[:6]}.jpg"
    width, height = await asyncio.to_thread(
        ImageProcessor.smart_sharpen,
        source,
        out_path,
        payload.strength,
        payload.radius,
        payload.clahe_clip,
        payload.denoise,
    )

    photo.output_path = str(out_path)
    photo.width = width
    photo.height = height
    await db.commit()
    await db.refresh(photo)
    return serialize_photo(photo)


@router.delete("/{photo_id}")
async def delete_photo(photo_id: str, db: AsyncSession = Depends(get_db)) -> dict[str, str | bool]:
    repo = PhotoRepository(db)
    deleted = await repo.delete_photo_item(photo_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Không tìm thấy ảnh cần xóa.")
    return {"deleted": True, "photo_id": photo_id}
