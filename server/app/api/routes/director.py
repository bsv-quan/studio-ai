import json
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.director_schema import (
    DirectorAnalyzePayload,
    DirectorAnalyzeResponse,
    DirectorCritiqueResponse,
)
from app.services.director_service import analyze_scene_for_director, critique_shot_with_ai

router = APIRouter(prefix="/api/director", tags=["director"])


@router.post("/analyze", response_model=DirectorAnalyzeResponse)
async def analyze_director_scene(
    image: UploadFile = File(...),
    payload: str = Form(default="{}"),
) -> DirectorAnalyzeResponse:
    content = await image.read()
    if not content:
        raise HTTPException(status_code=400, detail="Không đọc được dữ liệu ảnh bối cảnh.")
    try:
        raw_data = json.loads(payload) if payload else {}
        parsed_payload = DirectorAnalyzePayload.model_validate(raw_data)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Cấu hình payload không hợp lệ: {exc}") from exc

    try:
        return await analyze_scene_for_director(image_bytes=content, payload=parsed_payload)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Không thể phân tích bối cảnh: {exc}") from exc


@router.post("/critique", response_model=DirectorCritiqueResponse)
async def critique_director_shot(
    image: UploadFile = File(...),
    plan_title: Optional[str] = Form(default=None),
) -> DirectorCritiqueResponse:
    content = await image.read()
    if not content:
        raise HTTPException(status_code=400, detail="Không đọc được ảnh vừa chụp để chấm điểm.")
    try:
        return await critique_shot_with_ai(image_bytes=content, plan_title=plan_title)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Không thể chấm điểm ảnh: {exc}") from exc
