from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.photo_schema import FaceDetectResponse, RetouchResponse
from app.services.retouch_service import apply_precision_retouch, detect_faces

router = APIRouter(prefix="/api/retouch", tags=["retouch"])


@router.post("/detect", response_model=FaceDetectResponse)
async def detect_photo_faces(file: UploadFile = File(...)) -> FaceDetectResponse:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Không đọc được ảnh để tìm gương mặt.")
    return await detect_faces(content)


@router.post("/apply", response_model=RetouchResponse)
async def apply_photo_retouch(
    file: UploadFile = File(...),
    skin_smooth: int = Form(default=0),
    face_brighten: int = Form(default=0),
    face_slim: int = Form(default=0),
    eye_enhance: int = Form(default=0),
    waist_slim: int = Form(default=0),
    arm_slim: int = Form(default=0),
    leg_lengthen: int = Form(default=0),
    body_anchor_x: float = Form(default=0.5),
    body_anchor_y: float = Form(default=0.58),
    lip_tint: int = Form(default=0),
    lip_color: str = Form(default="rose"),
    blush: int = Form(default=0),
    blush_color: str = Form(default="peach"),
    eye_makeup: int = Form(default=0),
    contour_highlight: int = Form(default=0),
    brow_define: int = Form(default=0),
    brow_shape: str = Form(default="natural"),
    brow_color: str = Form(default="dark_brown"),
    brow_thickness: int = Form(default=0),
    brow_arch: int = Form(default=0),
    faces_json: str = Form(default=""),
) -> RetouchResponse:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Không đọc được ảnh nguồn.")
    return await apply_precision_retouch(
        image_bytes=content,
        skin_smooth=max(0, min(100, skin_smooth)),
        face_brighten=max(0, min(100, face_brighten)),
        face_slim=max(0, min(100, face_slim)),
        eye_enhance=max(0, min(100, eye_enhance)),
        waist_slim=max(0, min(100, waist_slim)),
        arm_slim=max(0, min(100, arm_slim)),
        leg_lengthen=max(0, min(100, leg_lengthen)),
        body_anchor_x=max(0.1, min(0.9, body_anchor_x)),
        body_anchor_y=max(0.25, min(0.85, body_anchor_y)),
        lip_tint=max(0, min(100, lip_tint)),
        lip_color=lip_color,
        blush=max(0, min(100, blush)),
        blush_color=blush_color,
        eye_makeup=max(0, min(100, eye_makeup)),
        contour_highlight=max(0, min(100, contour_highlight)),
        brow_define=max(0, min(100, brow_define)),
        brow_shape=brow_shape,
        brow_color=brow_color,
        brow_thickness=max(-50, min(50, brow_thickness)),
        brow_arch=max(-50, min(50, brow_arch)),
        faces_json=faces_json,
    )
