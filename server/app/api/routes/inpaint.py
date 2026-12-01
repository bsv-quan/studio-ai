from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.photo_schema import InpaintModeType, InpaintResponse
from app.services.inpaint_service import run_ai_inpaint

router = APIRouter(prefix="/api", tags=["inpaint"])


@router.post("/inpaint", response_model=InpaintResponse)
async def inpaint_photo(
    image: UploadFile = File(...),
    mask: UploadFile = File(...),
    mode: InpaintModeType = Form(default="remove"),
    prompt: str = Form(default=""),
) -> InpaintResponse:
    img_bytes = await image.read()
    mask_bytes = await mask.read()
    if not img_bytes or not mask_bytes:
        raise HTTPException(status_code=400, detail="Thiếu ảnh gốc hoặc vùng mặt nạ (mask).")
    try:
        return await run_ai_inpaint(
            image_bytes=img_bytes,
            mask_bytes=mask_bytes,
            mode=mode,
            prompt=prompt,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Lỗi xử lý xóa/bổ sung AI: {exc}") from exc
