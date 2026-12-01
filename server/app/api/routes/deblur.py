from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.photo_schema import BlurKindType, DeblurResponse, DeblurScopeType
from app.services.deblur_service import deblur_photo

router = APIRouter(prefix="/api/deblur", tags=["deblur"])


@router.post("", response_model=DeblurResponse)
async def deblur_and_sharpen_photo(
    file: UploadFile = File(...),
    mask: UploadFile | None = File(default=None),
    scope: DeblurScopeType = Form(default="auto"),
    strength: int = Form(default=65),
    blur_type: BlurKindType = Form(default="defocus"),
    use_ai: bool = Form(default=True),
) -> DeblurResponse:
    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Không đọc được ảnh nguồn.")

    mask_bytes = await mask.read() if mask is not None else None
    if scope == "brush" and not mask_bytes:
        raise HTTPException(
            status_code=400,
            detail="Vui lòng tô cọ chọn chủ thể cần làm nét trước khi thực hiện.",
        )

    return await deblur_photo(
        image_bytes=image_bytes,
        mask_bytes=mask_bytes,
        scope=scope,
        strength=max(10, min(100, strength)),
        blur_type=blur_type,
        use_ai=use_ai,
    )
