from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.photo_schema import BackgroundReplaceResponse
from app.services.background_service import replace_background_subject_locked

router = APIRouter(prefix="/api/background", tags=["background"])


@router.post("/replace", response_model=BackgroundReplaceResponse)
async def replace_photo_background(
    file: UploadFile = File(...),
    preset_id: str = Form(default="studio-grey"),
    custom_prompt: str = Form(default=""),
) -> BackgroundReplaceResponse:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Không đọc được ảnh nguồn để tách nền.")
    try:
        return await replace_background_subject_locked(
            image_bytes=content,
            preset_id=preset_id,
            custom_prompt=custom_prompt,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Lỗi thay đổi background: {exc}") from exc
