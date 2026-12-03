from typing import Literal, Optional
from pydantic import BaseModel, Field


DeviceType = Literal["camera", "phone"]
SubjectCountType = Literal["solo", "couple", "group"]
SubjectGenderType = Literal["female", "male", "neutral"]
VibeType = Literal["editorial", "natural", "street", "poetic", "moody"]
ShotGoalType = Literal["shallow_dof", "deep_context", "motion_freeze", "motion_blur", "low_light_clean"]
FramingType = Literal["full_body", "half_body", "close_up"]


class DirectorGearInput(BaseModel):
    device_type: DeviceType = "camera"
    camera_model: str = "Mirrorless / DSLR"
    lens_focal_mm: int = Field(default=50, ge=12, le=400)
    lens_max_aperture: float = Field(default=1.8, ge=1.0, le=11.0)
    use_flash: bool = False


class DirectorContextInput(BaseModel):
    subject_count: SubjectCountType = "solo"
    subject_gender: SubjectGenderType = "female"
    vibe: VibeType = "editorial"
    shot_goal: ShotGoalType = "shallow_dof"
    framing: FramingType = "half_body"
    props: list[str] = Field(default_factory=list)
    scene_hint: str = ""


class DirectorAnalyzePayload(BaseModel):
    gear: DirectorGearInput = Field(default_factory=DirectorGearInput)
    context: DirectorContextInput = Field(default_factory=DirectorContextInput)
    language: str = "vi"


class SceneLighting(BaseModel):
    direction: str
    direction_label: str
    quality: str
    color_temp_k: int
    dynamic_range: Literal["low", "medium", "high"]
    brightness_score: float


class SceneAnchor(BaseModel):
    label: str
    bbox: list[float]


class SpecialScenarioAlert(BaseModel):
    code: Literal["night_low_light", "backlight_high_dr", "flash_slow_sync", "balanced"]
    title: str
    summary: str
    tips: list[str]


class SceneAnalysis(BaseModel):
    environment: str
    exif_detected: bool
    exif_summary: Optional[str] = None
    measured_ev: float
    exposure_confidence: Literal["high", "estimated"]
    lighting: SceneLighting
    anchors: list[SceneAnchor]
    special_scenario: SpecialScenarioAlert


class PoseOverlay(BaseModel):
    anchor_x: float
    anchor_y: float
    scale: float
    flip_horizontal: bool = False


class PoseMicroCues(BaseModel):
    position: str
    hands: str
    legs: str
    head_and_gaze: str


class ReferencePhoto(BaseModel):
    id: str
    image_url: str
    title: str
    pose_tip: str
    source_name: str
    source_url: str


class PoseGuide(BaseModel):
    pose_id: str
    pose_label: str
    overlay: PoseOverlay
    micro_cues: PoseMicroCues
    reference_photos: list[ReferencePhoto] = Field(default_factory=list)
    search_query: str = ""


class TopDownMap(BaseModel):
    light_angle_deg: int
    subject_facing_deg: int
    camera_angle_deg: int


class PhotographerPositioning(BaseModel):
    distance_meters: float
    camera_height: Literal["low_angle", "waist_level", "eye_level", "high_angle"]
    camera_height_label: str
    camera_height_note: str
    angle_note: str
    top_down_map: TopDownMap


class PhotographerFraming(BaseModel):
    recommended_focal_mm: int
    composition_rule: Literal["rule_of_thirds_left", "rule_of_thirds_right", "center_symmetry", "leading_lines"]
    composition_label: str
    aspect_ratio: str


class ExposureSettings(BaseModel):
    aperture: str
    aperture_reason: str
    shutter_speed: str
    shutter_reason: str
    iso: int
    iso_reason: str
    ev_compensation: str
    white_balance_k: int
    metering_mode: str
    flash_note: Optional[str] = None


class PhoneEquivalent(BaseModel):
    lens: str
    mode: str
    ev_slider: str
    tip: str


class PhotographerGuide(BaseModel):
    positioning: PhotographerPositioning
    framing: PhotographerFraming
    exposure: ExposureSettings
    phone_equivalent: PhoneEquivalent


class ShotPlan(BaseModel):
    id: str
    title: str
    tag: str
    pose_guide: PoseGuide
    photographer_guide: PhotographerGuide


class DirectorAnalyzeResponse(BaseModel):
    request_id: str
    engine_mode: Literal["vision_hybrid", "local_fallback"]
    scene_analysis: SceneAnalysis
    shot_plans: list[ShotPlan]


class CritiqueAxis(BaseModel):
    name: str
    score: float
    feedback: str


class DirectorCritiqueResponse(BaseModel):
    overall_score: float
    verdict: str
    axes: list[CritiqueAxis]
    retake_actions: list[str]
    ready_for_postprocess: bool
