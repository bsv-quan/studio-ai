from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.photo_schema import PhotoReviewResponse, ReviewFocusType
from app.services.review_service import review_photo_with_ai

router = APIRouter(prefix="/api", tags=["review"])


@router.post("/review", response_model=PhotoReviewResponse)
async def review_uploaded_photo(
    file: UploadFile = File(...),
    focus: ReviewFocusType = Form(default="overall"),
) -> PhotoReviewResponse:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Không đọc được dữ liệu ảnh để đánh giá.")
    try:
        return await review_photo_with_ai(image_bytes=content, focus=focus)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Không thể phân tích ảnh: {exc}") from exc
