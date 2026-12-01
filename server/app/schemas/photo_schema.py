from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

CategoryType = Literal["portrait", "street", "botanical", "wildlife", "food"]
FidelityLevel = Literal["high", "balanced", "creative"]
JobStatus = Literal["queued", "processing", "completed", "failed", "partial"]


class ArtTemplateResponse(BaseModel):
    id: str
    category: CategoryType
    name: str
    subtitle: str
    description: str
    prompt_base: str
    default_fidelity: FidelityLevel
    filter_profile: str
    accent_from: str
    accent_to: str
    sort_order: int

    model_config = {"from_attributes": True}


class PhotoItemResponse(BaseModel):
    id: str
    batch_id: str
    original_filename: str
    original_url: str
    output_url: str | None = None
    template_id: str
    category: str
    fidelity: str
    custom_prompt: str
    applied_prompt: str
    status: str
    progress: int
    width: int
    height: int
    ai_engine: str
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class BatchJobResponse(BaseModel):
    id: str
    name: str
    status: str
    default_template_id: str | None = None
    fidelity: str
    auto_sharpen: bool
    custom_prompt: str
    total_count: int
    completed_count: int
    failed_count: int
    created_at: datetime
    updated_at: datetime
    items: list[PhotoItemResponse] = Field(default_factory=list)


class SharpenRequest(BaseModel):
    strength: float = Field(default=1.25, ge=0.1, le=3.0)
    radius: float = Field(default=1.4, ge=0.5, le=5.0)
    clahe_clip: float = Field(default=2.0, ge=0.5, le=5.0)
    denoise: bool = Field(default=False)


class HealthResponse(BaseModel):
    status: str
    app_name: str
    ai_mode: str
    openai_image_model: str
    database: str
    max_batch_concurrency: int


ReviewFocusType = Literal["overall", "subject", "white_balance", "color", "lighting"]


class ReviewIssue(BaseModel):
    title: str
    detail: str
    severity: Literal["high", "medium", "low"] = "medium"


class ReviewSuggestedSliders(BaseModel):
    exposure: int = 0
    contrast: int = 0
    highlights: int = 0
    shadows: int = 0
    whites: int = 0
    blacks: int = 0
    temperature: int = 0
    tint: int = 0
    vibrance: int = 0
    saturation: int = 0
    clarity: int = 0
    sharpen: int = 0
    vignette: int = 0


class ReviewMetrics(BaseModel):
    mean_luminance: float
    shadow_clip_pct: float
    highlight_clip_pct: float
    warmth_bias: float
    tint_bias: float
    mean_saturation: float
    sharpness_score: float
    subject_separation: float


class PhotoReviewResponse(BaseModel):
    focus: ReviewFocusType
    engine: str
    overall_score: int = Field(ge=0, le=100)
    scores: dict[str, int]
    summary: str
    strengths: list[str]
    issues: list[ReviewIssue]
    recommended_sliders: ReviewSuggestedSliders
    recommended_filter_id: str | None = None
    recommended_template_id: str | None = None
    suggested_ai_prompt: str
    metrics: ReviewMetrics


InpaintModeType = Literal["remove", "fill"]


class InpaintResponse(BaseModel):
    output_url: str
    width: int
    height: int
    mode: InpaintModeType
    engine: str
    applied_prompt: str


class FaceLandmarkPoint(BaseModel):
    x: float  # normalized 0..1 of full image
    y: float
    r: float = 0.035  # normalized radius relative to image width
    tilt: float = 0.0  # per-part clockwise tilt offset in degrees (-45..45)
    enabled: bool = True


class FaceMouthLandmark(BaseModel):
    x: float  # normalized 0..1 center
    y: float
    rx: float = 0.055  # horizontal radius relative to image width
    ry: float = 0.024  # vertical radius relative to image height
    tilt: float = 0.0  # per-part clockwise tilt offset in degrees (-45..45)
    enabled: bool = True


FaceAngleMode = Literal["front", "left_profile", "right_profile"]


class DetectedFace(BaseModel):
    id: str | None = None
    label: str | None = None
    locked: bool = False
    x: float  # normalized 0..1
    y: float
    w: float
    h: float
    roll: float = 0.0  # clockwise rotation in degrees (-60..60)
    angle: FaceAngleMode = "front"
    left_eye: FaceLandmarkPoint | None = None
    right_eye: FaceLandmarkPoint | None = None
    mouth: FaceMouthLandmark | None = None
    left_cheek: FaceLandmarkPoint | None = None
    right_cheek: FaceLandmarkPoint | None = None
    makeup: dict[str, str | int | float] | None = None


class FaceDetectResponse(BaseModel):
    faces: list[DetectedFace]
    suggested_waist_y: float  # normalized 0..1
    width: int
    height: int


class RetouchResponse(BaseModel):
    output_url: str
    width: int
    height: int
    faces_detected: int
    engine: str


class BackgroundReplaceResponse(BaseModel):
    output_url: str
    width: int
    height: int
    engine: str
    preset_id: str
    subject_preserved: bool = True


DeblurScopeType = Literal["auto", "brush", "full"]
BlurKindType = Literal["defocus", "motion"]


class DeblurResponse(BaseModel):
    output_url: str
    width: int
    height: int
    scope: DeblurScopeType
    engine: str
    subject_detected: bool
    subject_coverage_pct: float
    blur_score_before: float
    blur_score_after: float
    detail_preserved: bool = True
