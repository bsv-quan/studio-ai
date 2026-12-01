import type { CategoryType, FidelityLevel } from "./template.model";

export type CropAspect = "original" | "1:1" | "3:4" | "4:5" | "9:16" | "16:9";

export type PhotoboothFrameStyle =
  | "none"
  | "polaroid"
  | "k-booth"
  | "instax-wide"
  | "gallery-mat"
  | "film-35mm"
  | "film-120"
  | "love-diary"
  | "minimal-line"
  | "magazine"
  | "y2k-cam"
  | "cinema-scope";

export type OverlayMaskEffect =
  | "none"
  | "light-leak"
  | "prism-rainbow"
  | "soft-bloom"
  | "starlight"
  | "vintage-dust";

export type OverlayMaskLayerEffect = Exclude<OverlayMaskEffect, "none">;

export interface OverlayMaskLayer {
  id: string;
  effect: OverlayMaskLayerEffect;
  intensity: number; // 0 .. 100
  x: number; // -50 .. 50 (% horizontal shift)
  y: number; // -50 .. 50 (% vertical shift)
  scale: number; // 50 .. 180 (%)
  visible: boolean;
}

export interface PhotoboothParams {
  frame: PhotoboothFrameStyle;
  frameColor: string;
  caption: string;
  showDate: boolean;
  overlay: OverlayMaskEffect;
  overlayIntensity: number; // 0 .. 100
  overlayLayers?: OverlayMaskLayer[];
}

export type LutPresetId =
  | "none"
  | "fuji-pro-400h"
  | "fuji-classic-chrome"
  | "fuji-classic-neg"
  | "fuji-astia"
  | "canon-eos-portrait"
  | "sony-creative-fl"
  | "sony-scinetone"
  | "hasselblad-hncs"
  | "ricoh-gr-positive"
  | "nikon-z-rich"
  | "korean-ivory"
  | "nordic-cool"
  | "kodak-portra"
  | "kodak-gold-200"
  | "kodak-ektar-100"
  | "cinestill-800t"
  | "fuji-velvia"
  | "agfa-vista"
  | "teal-orange"
  | "wong-kar-wai"
  | "matte-cinema"
  | "golden-warm"
  | "cyber-neon"
  | "leica-natural"
  | "warm-coffee-food"
  | "leica-mono"
  | "ilford-hp5"
  | "sepia-noir";

export type CompareViewMode = "split" | "after" | "before";
export type StudioWorkspaceMode = "easy" | "ai" | "editor";

export type ExportFormat = "jpeg" | "png" | "webp" | "avif";

export interface ExportOptions {
  format: ExportFormat;
  quality: number; // 60 .. 100 (applies to jpeg, webp, avif)
  maxEdge: number; // 1200 | 1920 | 2400 | 4096
}

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  format: "jpeg",
  quality: 95,
  maxEdge: 2400,
};

export type ProcessingStatus = "idle" | "queued" | "processing" | "completed" | "failed";

export type CurveChannel = "rgb" | "red" | "green" | "blue";

export interface CurvePoint {
  x: number; // 0 .. 255
  y: number; // 0 .. 255
}

export type ToneCurvesParams = Record<CurveChannel, CurvePoint[]>;

export type HslColorKey =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "aqua"
  | "blue"
  | "purple"
  | "magenta";

export interface HslChannelAdjust {
  h: number; // -100 .. 100
  s: number; // -100 .. 100
  l: number; // -100 .. 100
}

export type HslMixerParams = Record<HslColorKey, HslChannelAdjust>;

export interface ColorGradingParams {
  shadowsHue: number; // 0 .. 360
  shadowsSat: number; // 0 .. 100
  highlightsHue: number; // 0 .. 360
  highlightsSat: number; // 0 .. 100
  balance: number; // -100 .. 100
}

export interface PostProcessParams {
  // Lightroom Light Panel
  exposure: number; // -100 .. 100
  contrast: number; // -100 .. 100
  highlights: number; // -100 .. 100
  shadows: number; // -100 .. 100
  whites: number; // -100 .. 100
  blacks: number; // -100 .. 100
  // Lightroom Color Panel
  temperature: number; // -100 .. 100
  tint: number; // -100 .. 100 (Green <-> Magenta)
  vibrance: number; // -100 .. 100
  saturation: number; // -100 .. 100
  // Lightroom HSL Color Mixer & Color Grading
  hsl: HslMixerParams;
  colorGrading: ColorGradingParams;
  // Lightroom Tone Curve (RGB + R/G/B channels)
  curves: ToneCurvesParams;
  // Detail & Effects
  sharpen: number; // 0 .. 100
  clarity: number; // -50 .. 100
  grain: number; // 0 .. 100
  vignette: number; // 0 .. 100
  // LUT, Photobooth & Geometry
  lut: LutPresetId;
  lutIntensity: number; // 0 .. 100
  photobooth: PhotoboothParams;
  cropAspect: CropAspect;
  cropZoom?: number; // 100 .. 220 (%)
  cropOffsetX?: number; // -100 .. 100 (%)
  cropOffsetY?: number; // -100 .. 100 (%)
  rotation: number; // 0 | 90 | 180 | 270
  flipH: boolean;
  flipV: boolean;
}

export function createDefaultLinearCurve(): CurvePoint[] {
  return [
    { x: 0, y: 0 },
    { x: 255, y: 255 },
  ];
}

export function createDefaultCurves(): ToneCurvesParams {
  return {
    rgb: createDefaultLinearCurve(),
    red: createDefaultLinearCurve(),
    green: createDefaultLinearCurve(),
    blue: createDefaultLinearCurve(),
  };
}

export function createDefaultHsl(): HslMixerParams {
  return {
    red: { h: 0, s: 0, l: 0 },
    orange: { h: 0, s: 0, l: 0 },
    yellow: { h: 0, s: 0, l: 0 },
    green: { h: 0, s: 0, l: 0 },
    aqua: { h: 0, s: 0, l: 0 },
    blue: { h: 0, s: 0, l: 0 },
    purple: { h: 0, s: 0, l: 0 },
    magenta: { h: 0, s: 0, l: 0 },
  };
}

export function createDefaultColorGrading(): ColorGradingParams {
  return {
    shadowsHue: 210,
    shadowsSat: 0,
    highlightsHue: 38,
    highlightsSat: 0,
    balance: 0,
  };
}

export function createDefaultPhotobooth(): PhotoboothParams {
  return {
    frame: "none",
    frameColor: "#F8F6F2",
    caption: "studio AI",
    showDate: true,
    overlay: "none",
    overlayIntensity: 65,
    overlayLayers: [],
  };
}

export function createDefaultPostProcess(): PostProcessParams {
  return {
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    saturation: 0,
    hsl: createDefaultHsl(),
    colorGrading: createDefaultColorGrading(),
    curves: createDefaultCurves(),
    sharpen: 0,
    clarity: 0,
    grain: 0,
    vignette: 0,
    lut: "none",
    lutIntensity: 100,
    photobooth: createDefaultPhotobooth(),
    cropAspect: "original",
    cropZoom: 100,
    cropOffsetX: 0,
    cropOffsetY: 0,
    rotation: 0,
    flipH: false,
    flipV: false,
  };
}

export const DEFAULT_POST_PROCESS: PostProcessParams = createDefaultPostProcess();

export function clonePostProcess(params: PostProcessParams): PostProcessParams {
  return {
    ...params,
    hsl: {
      red: { ...params.hsl.red },
      orange: { ...params.hsl.orange },
      yellow: { ...params.hsl.yellow },
      green: { ...params.hsl.green },
      aqua: { ...params.hsl.aqua },
      blue: { ...params.hsl.blue },
      purple: { ...params.hsl.purple },
      magenta: { ...params.hsl.magenta },
    },
    colorGrading: { ...params.colorGrading },
    photobooth: {
      ...params.photobooth,
      overlayLayers: (params.photobooth.overlayLayers ?? []).map((l) => ({ ...l })),
    },
    curves: {
      rgb: params.curves.rgb.map((p) => ({ ...p })),
      red: params.curves.red.map((p) => ({ ...p })),
      green: params.curves.green.map((p) => ({ ...p })),
      blue: params.curves.blue.map((p) => ({ ...p })),
    },
  };
}

export interface BatchItem {
  id: string;
  serverPhotoId?: string;
  file?: File;
  name: string;
  originalUrl: string;
  aiOutputUrl?: string;
  templateId: string;
  category: CategoryType;
  fidelity: FidelityLevel;
  customPrompt: string;
  status: ProcessingStatus;
  progress: number;
  width: number;
  height: number;
  aiEngine?: string;
  errorMessage?: string;
  postProcess: PostProcessParams;
  activeFilterId?: string;
  filterIntensity?: number;
}

export interface PhotoEditSnapshot {
  postProcess: PostProcessParams;
  aiOutputUrl?: string;
  activeFilterId?: string;
  filterIntensity?: number;
}

export interface EditHistory {
  past: PhotoEditSnapshot[];
  future: PhotoEditSnapshot[];
}

export interface HistogramData {
  r: number[];
  g: number[];
  b: number[];
  luma: number[];
}

export interface ServerPhotoItemDTO {
  id: string;
  batch_id: string;
  original_filename: string;
  original_url: string;
  output_url: string | null;
  template_id: string;
  category: string;
  fidelity: string;
  custom_prompt: string;
  applied_prompt: string;
  status: string;
  progress: number;
  width: number;
  height: number;
  ai_engine: string;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface BatchJobStatusDTO {
  id: string;
  name: string;
  status: string;
  default_template_id: string | null;
  fidelity: string;
  auto_sharpen: boolean;
  custom_prompt: string;
  total_count: number;
  completed_count: number;
  failed_count: number;
  created_at: string;
  updated_at: string;
  items: ServerPhotoItemDTO[];
}

export interface HealthStatusDTO {
  status: string;
  app_name: string;
  ai_mode: string;
  openai_image_model?: string;
  database: string;
  max_batch_concurrency: number;
}

export type ReviewFocusType = "overall" | "subject" | "white_balance" | "color" | "lighting";

export interface ReviewIssue {
  title: string;
  detail: string;
  severity: "high" | "medium" | "low";
}

export interface ReviewSuggestedSliders {
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  whites: number;
  blacks: number;
  temperature: number;
  tint: number;
  vibrance: number;
  saturation: number;
  clarity: number;
  sharpen: number;
  vignette: number;
}

export interface ReviewMetrics {
  mean_luminance: number;
  shadow_clip_pct: number;
  highlight_clip_pct: number;
  warmth_bias: number;
  tint_bias: number;
  mean_saturation: number;
  sharpness_score: number;
  subject_separation: number;
}

export interface PhotoReviewDTO {
  focus: ReviewFocusType;
  engine: string;
  overall_score: number;
  scores: Record<string, number>;
  summary: string;
  strengths: string[];
  issues: ReviewIssue[];
  recommended_sliders: ReviewSuggestedSliders;
  recommended_filter_id: string | null;
  recommended_template_id: string | null;
  suggested_ai_prompt: string;
  metrics: ReviewMetrics;
}

export type InpaintModeType = "remove" | "fill";

export interface InpaintResponseDTO {
  output_url: string;
  width: number;
  height: number;
  mode: InpaintModeType;
  engine: string;
  applied_prompt: string;
}

export interface FaceLandmarkPoint {
  x: number; // normalized 0..1 of full image
  y: number;
  r: number; // normalized radius relative to image width
  tilt?: number; // per-part clockwise tilt offset in degrees (-45..45)
  enabled: boolean;
}

export interface FaceMouthLandmark {
  x: number; // normalized 0..1 center
  y: number;
  rx: number; // horizontal radius relative to image width
  ry: number; // vertical radius relative to image height
  tilt?: number; // per-part clockwise tilt offset in degrees (-45..45)
  enabled: boolean;
}

export type FaceAngleMode = "front" | "left_profile" | "right_profile";
export type FacePartKey = "left_eye" | "right_eye" | "mouth" | "left_cheek" | "right_cheek";

export interface FaceMakeupConfig {
  skinSmooth: number;
  faceBrighten: number;
  faceSlim: number;
  eyeEnhance: number;
  lipTint: number;
  lipColor: LipColorId;
  blush: number;
  blushColor: BlushColorId;
  eyeMakeup: number;
  contourHighlight: number;
  browDefine: number;
  browShape: BrowShapeId;
  browColor: BrowColorId;
  browThickness: number;
  browArch: number;
}

export function createDefaultFaceMakeup(): FaceMakeupConfig {
  return {
    skinSmooth: 0,
    faceBrighten: 0,
    faceSlim: 0,
    eyeEnhance: 0,
    lipTint: 0,
    lipColor: "rose",
    blush: 0,
    blushColor: "peach",
    eyeMakeup: 0,
    contourHighlight: 0,
    browDefine: 0,
    browShape: "natural",
    browColor: "dark_brown",
    browThickness: 0,
    browArch: 0,
  };
}

export function hasFaceMakeupEdits(m?: Partial<FaceMakeupConfig> | null): boolean {
  if (!m) return false;
  return (
    (m.skinSmooth ?? 0) > 0 ||
    (m.faceBrighten ?? 0) > 0 ||
    (m.faceSlim ?? 0) > 0 ||
    (m.eyeEnhance ?? 0) > 0 ||
    (m.lipTint ?? 0) > 0 ||
    (m.blush ?? 0) > 0 ||
    (m.eyeMakeup ?? 0) > 0 ||
    (m.contourHighlight ?? 0) > 0 ||
    (m.browDefine ?? 0) > 0
  );
}

export interface DetectedFaceDTO {
  id?: string;
  label?: string;
  locked?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  roll?: number; // clockwise rotation in degrees (-60..60)
  angle?: FaceAngleMode;
  left_eye?: FaceLandmarkPoint;
  right_eye?: FaceLandmarkPoint;
  mouth?: FaceMouthLandmark;
  left_cheek?: FaceLandmarkPoint;
  right_cheek?: FaceLandmarkPoint;
  makeup?: FaceMakeupConfig;
}

export function buildLandmarksForFace(
  x: number,
  y: number,
  w: number,
  h: number,
  angle: FaceAngleMode = "front",
  roll = 0,
  extra?: { id?: string; label?: string; locked?: boolean; makeup?: FaceMakeupConfig }
): Required<DetectedFaceDTO> {
  // Low minimums support distant small faces in wide/group photos!
  const eyeR = Math.max(0.004, Number((w * 0.1).toFixed(4)));
  const cheekR = Math.max(0.006, Number((w * 0.15).toFixed(4)));
  const clamp = (v: number) => Math.max(0.005, Math.min(0.995, Number(v.toFixed(4))));
  const id = extra?.id ?? `face-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const label = extra?.label ?? "";
  const locked = extra?.locked ?? false;
  const makeup = extra?.makeup ? { ...createDefaultFaceMakeup(), ...extra.makeup } : createDefaultFaceMakeup();

  if (angle === "left_profile") {
    return {
      id,
      label,
      locked,
      makeup,
      x,
      y,
      w,
      h,
      roll,
      angle,
      left_eye: { x: clamp(x + w * 0.34), y: clamp(y + h * 0.39), r: eyeR, enabled: true },
      right_eye: { x: clamp(x + w * 0.68), y: clamp(y + h * 0.39), r: eyeR, enabled: false },
      mouth: {
        x: clamp(x + w * 0.32),
        y: clamp(y + h * 0.77),
        rx: Math.max(0.006, Number((w * 0.13).toFixed(4))),
        ry: Math.max(0.004, Number((h * 0.065).toFixed(4))),
        enabled: true,
      },
      left_cheek: { x: clamp(x + w * 0.44), y: clamp(y + h * 0.58), r: cheekR, enabled: true },
      right_cheek: { x: clamp(x + w * 0.74), y: clamp(y + h * 0.58), r: cheekR, enabled: false },
    };
  }

  if (angle === "right_profile") {
    return {
      id,
      label,
      locked,
      makeup,
      x,
      y,
      w,
      h,
      roll,
      angle,
      left_eye: { x: clamp(x + w * 0.32), y: clamp(y + h * 0.39), r: eyeR, enabled: false },
      right_eye: { x: clamp(x + w * 0.66), y: clamp(y + h * 0.39), r: eyeR, enabled: true },
      mouth: {
        x: clamp(x + w * 0.68),
        y: clamp(y + h * 0.77),
        rx: Math.max(0.006, Number((w * 0.13).toFixed(4))),
        ry: Math.max(0.004, Number((h * 0.065).toFixed(4))),
        enabled: true,
      },
      left_cheek: { x: clamp(x + w * 0.26), y: clamp(y + h * 0.58), r: cheekR, enabled: false },
      right_cheek: { x: clamp(x + w * 0.56), y: clamp(y + h * 0.58), r: cheekR, enabled: true },
    };
  }

  return {
    id,
    label,
    locked,
    makeup,
    x,
    y,
    w,
    h,
    roll,
    angle: "front",
    left_eye: { x: clamp(x + w * 0.33), y: clamp(y + h * 0.39), r: eyeR, enabled: true },
    right_eye: { x: clamp(x + w * 0.67), y: clamp(y + h * 0.39), r: eyeR, enabled: true },
    mouth: {
      x: clamp(x + w * 0.5),
      y: clamp(y + h * 0.77),
      rx: Math.max(0.006, Number((w * 0.19).toFixed(4))),
      ry: Math.max(0.004, Number((h * 0.072).toFixed(4))),
      enabled: true,
    },
    left_cheek: { x: clamp(x + w * 0.25), y: clamp(y + h * 0.58), r: cheekR, enabled: true },
    right_cheek: { x: clamp(x + w * 0.75), y: clamp(y + h * 0.58), r: cheekR, enabled: true },
  };
}

export function ensureFaceLandmarks(face: DetectedFaceDTO): Required<DetectedFaceDTO> {
  const roll = typeof face.roll === "number" && Number.isFinite(face.roll) ? face.roll : 0;
  const defaults = buildLandmarksForFace(face.x, face.y, face.w, face.h, face.angle ?? "front", roll, {
    id: face.id,
    label: face.label,
    locked: face.locked,
    makeup: face.makeup,
  });
  return {
    ...defaults,
    ...face,
    id: face.id || defaults.id,
    label: face.label ?? defaults.label,
    locked: Boolean(face.locked),
    makeup: face.makeup ? { ...createDefaultFaceMakeup(), ...face.makeup } : defaults.makeup,
    roll,
    angle: face.angle ?? defaults.angle,
    left_eye: face.left_eye ?? defaults.left_eye,
    right_eye: face.right_eye ?? defaults.right_eye,
    mouth: face.mouth ?? defaults.mouth,
    left_cheek: face.left_cheek ?? defaults.left_cheek,
    right_cheek: face.right_cheek ?? defaults.right_cheek,
  };
}

export function rotateFaceWithLandmarks(
  rawFace: DetectedFaceDTO,
  nextRollDeg: number,
  aspectRatio = 1
): Required<DetectedFaceDTO> {
  const full = ensureFaceLandmarks(rawFace);
  const clampedRoll = Math.max(-60, Math.min(60, Math.round(nextRollDeg)));
  const deltaDeg = clampedRoll - full.roll;
  if (Math.abs(deltaDeg) < 0.01) {
    return { ...full, roll: clampedRoll };
  }

  const rad = (deltaDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const cx = full.x + full.w * 0.5;
  const cy = full.y + full.h * 0.5;
  const safeAspect = aspectRatio > 0.05 ? aspectRatio : 1;
  const clamp01 = (v: number) => Math.max(0.01, Math.min(0.99, Number(v.toFixed(4))));

  const rotXY = (px: number, py: number) => {
    // Rotate in uniform pixel space (x scaled by aspectRatio) so non-square images never distort
    const dx = (px - cx) * safeAspect;
    const dy = py - cy;
    const rx = dx * c - dy * s;
    const ry = dx * s + dy * c;
    return {
      x: clamp01(cx + rx / safeAspect),
      y: clamp01(cy + ry),
    };
  };

  return {
    ...full,
    roll: clampedRoll,
    left_eye: { ...full.left_eye, ...rotXY(full.left_eye.x, full.left_eye.y) },
    right_eye: { ...full.right_eye, ...rotXY(full.right_eye.x, full.right_eye.y) },
    mouth: { ...full.mouth, ...rotXY(full.mouth.x, full.mouth.y) },
    left_cheek: { ...full.left_cheek, ...rotXY(full.left_cheek.x, full.left_cheek.y) },
    right_cheek: { ...full.right_cheek, ...rotXY(full.right_cheek.x, full.right_cheek.y) },
  };
}

export interface FaceDetectResponseDTO {
  faces: DetectedFaceDTO[];
  suggested_waist_y: number;
  width: number;
  height: number;
}

export type LipColorId =
  | "rose"
  | "coral"
  | "cherry"
  | "nude"
  | "berry"
  | "terracotta"
  | "brick"
  | "peach_nude"
  | "mauve"
  | "crimson";
export type BlushColorId =
  | "peach"
  | "pink"
  | "rose"
  | "apricot"
  | "berry_blush"
  | "lavender"
  | "terracotta_blush"
  | "coral_blush";
export type BrowShapeId = "natural" | "korean" | "arched" | "soft";
export type BrowColorId = "black" | "dark_brown" | "ash_brown" | "warm_brown";

export interface RetouchParams {
  skinSmooth: number;
  faceBrighten: number;
  faceSlim: number;
  eyeEnhance: number;
  waistSlim: number;
  armSlim: number;
  legLengthen: number;
  bodyAnchorY: number; // 0.30 .. 0.80
  // Virtual Makeup (Zero-Hallucination OpenCV)
  lipTint: number;
  lipColor: LipColorId;
  blush: number;
  blushColor: BlushColorId;
  eyeMakeup: number;
  contourHighlight: number;
  browDefine: number;
  browShape: BrowShapeId;
  browColor: BrowColorId;
  browThickness: number; // -50 .. 50
  browArch: number; // -50 .. 50
}

export const DEFAULT_RETOUCH_PARAMS: RetouchParams = {
  skinSmooth: 0,
  faceBrighten: 0,
  faceSlim: 0,
  eyeEnhance: 0,
  waistSlim: 0,
  armSlim: 0,
  legLengthen: 0,
  bodyAnchorY: 0.58,
  lipTint: 0,
  lipColor: "rose",
  blush: 0,
  blushColor: "peach",
  eyeMakeup: 0,
  contourHighlight: 0,
  browDefine: 0,
  browShape: "natural",
  browColor: "dark_brown",
  browThickness: 0,
  browArch: 0,
};

export interface RetouchResponseDTO {
  output_url: string;
  width: number;
  height: number;
  faces_detected: number;
  engine: string;
}

export interface BackgroundReplaceResponseDTO {
  output_url: string;
  width: number;
  height: number;
  engine: string;
  preset_id: string;
  subject_preserved: boolean;
}

export type DeblurScopeType = "auto" | "brush" | "full";
export type BlurKindType = "defocus" | "motion";

export interface DeblurResponseDTO {
  output_url: string;
  width: number;
  height: number;
  scope: DeblurScopeType;
  engine: string;
  subject_detected: boolean;
  subject_coverage_pct: number;
  blur_score_before: number;
  blur_score_after: number;
  detail_preserved: boolean;
}
