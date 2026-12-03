export type DirectorDeviceType = "camera" | "phone";
export type DirectorSubjectCount = "solo" | "couple" | "group";
export type DirectorSubjectGender = "female" | "male" | "neutral";
export type DirectorVibe = "editorial" | "natural" | "street" | "poetic" | "moody";
export type DirectorShotGoal =
  | "shallow_dof"
  | "deep_context"
  | "motion_freeze"
  | "motion_blur"
  | "low_light_clean";
export type DirectorFraming = "full_body" | "half_body" | "close_up";

export interface DirectorGearInput {
  device_type: DirectorDeviceType;
  camera_model: string;
  lens_focal_mm: number;
  lens_max_aperture: number;
  use_flash: boolean;
}

export interface DirectorContextInput {
  subject_count: DirectorSubjectCount;
  subject_gender: DirectorSubjectGender;
  vibe: DirectorVibe;
  shot_goal: DirectorShotGoal;
  framing: DirectorFraming;
  props: string[];
  scene_hint?: string;
}

export interface DirectorAnalyzePayload {
  gear: DirectorGearInput;
  context: DirectorContextInput;
  language: string;
}

export interface SceneLightingDTO {
  direction: string;
  direction_label: string;
  quality: string;
  color_temp_k: number;
  dynamic_range: "low" | "medium" | "high";
  brightness_score: number;
}

export interface SceneAnchorDTO {
  label: string;
  bbox: number[];
}

export interface SpecialScenarioAlertDTO {
  code: "night_low_light" | "backlight_high_dr" | "flash_slow_sync" | "balanced";
  title: string;
  summary: string;
  tips: string[];
}

export interface SceneAnalysisDTO {
  environment: string;
  exif_detected: boolean;
  exif_summary?: string | null;
  measured_ev: number;
  exposure_confidence: "high" | "estimated";
  lighting: SceneLightingDTO;
  anchors: SceneAnchorDTO[];
  special_scenario: SpecialScenarioAlertDTO;
}

export interface PoseOverlayDTO {
  anchor_x: number;
  anchor_y: number;
  scale: number;
  flip_horizontal: boolean;
}

export interface PoseMicroCuesDTO {
  position: string;
  hands: string;
  legs: string;
  head_and_gaze: string;
}

export interface ReferencePhotoDTO {
  id: string;
  image_url: string;
  title: string;
  pose_tip: string;
  source_name: string;
  source_url: string;
}

export interface PoseGuideDTO {
  pose_id: string;
  pose_label: string;
  overlay: PoseOverlayDTO;
  micro_cues: PoseMicroCuesDTO;
  reference_photos?: ReferencePhotoDTO[];
  search_query?: string;
}

export interface TopDownMapDTO {
  light_angle_deg: number;
  subject_facing_deg: number;
  camera_angle_deg: number;
}

export interface PhotographerPositioningDTO {
  distance_meters: number;
  camera_height: "low_angle" | "waist_level" | "eye_level" | "high_angle";
  camera_height_label: string;
  camera_height_note: string;
  angle_note: string;
  top_down_map: TopDownMapDTO;
}

export interface PhotographerFramingDTO {
  recommended_focal_mm: number;
  composition_rule: "rule_of_thirds_left" | "rule_of_thirds_right" | "center_symmetry" | "leading_lines";
  composition_label: string;
  aspect_ratio: string;
}

export interface ExposureSettingsDTO {
  aperture: string;
  aperture_reason: string;
  shutter_speed: string;
  shutter_reason: string;
  iso: number;
  iso_reason: string;
  ev_compensation: string;
  white_balance_k: number;
  metering_mode: string;
  flash_note?: string | null;
}

export interface PhoneEquivalentDTO {
  lens: string;
  mode: string;
  ev_slider: string;
  tip: string;
}

export interface PhotographerGuideDTO {
  positioning: PhotographerPositioningDTO;
  framing: PhotographerFramingDTO;
  exposure: ExposureSettingsDTO;
  phone_equivalent: PhoneEquivalentDTO;
}

export interface ShotPlanDTO {
  id: string;
  title: string;
  tag: string;
  pose_guide: PoseGuideDTO;
  photographer_guide: PhotographerGuideDTO;
}

export interface DirectorAnalyzeResponseDTO {
  request_id: string;
  engine_mode: "vision_hybrid" | "local_fallback";
  scene_analysis: SceneAnalysisDTO;
  shot_plans: ShotPlanDTO[];
}

export interface CritiqueAxisDTO {
  name: string;
  score: number;
  feedback: string;
}

export interface DirectorCritiqueResponseDTO {
  overall_score: number;
  verdict: string;
  axes: CritiqueAxisDTO[];
  retake_actions: string[];
  ready_for_postprocess: boolean;
}
