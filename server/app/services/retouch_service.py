import asyncio
from dataclasses import dataclass
import io
import json
import logging
import math
from uuid import uuid4

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.core.config import settings
from app.schemas.photo_schema import (
    DetectedFace,
    FaceAngleMode,
    FaceDetectResponse,
    FaceLandmarkPoint,
    FaceMouthLandmark,
    RetouchResponse,
)

logger = logging.getLogger(__name__)


def _load_cascade(filename: str):
    cls = getattr(cv2, "CascadeClassifier", None)
    data_mod = getattr(cv2, "data", None)
    base_dir = getattr(data_mod, "haarcascades", "") if data_mod is not None else ""
    if cls is None or not base_dir:
        return None
    cascade = cls(base_dir + filename)
    return cascade if not cascade.empty() else None


_FACE_CASCADE_ALT2 = _load_cascade("haarcascade_frontalface_alt2.xml")
_FACE_CASCADE_DEFAULT = _load_cascade("haarcascade_frontalface_default.xml")
_FACE_CASCADE_PROFILE = _load_cascade("haarcascade_profileface.xml")
_EYE_CASCADE = _load_cascade("haarcascade_eye.xml")

# Virtual Makeup Palettes (BGR tuples for OpenCV)
LIP_COLORS_BGR: dict[str, tuple[int, int, int]] = {
    "rose": (98, 72, 206),        # Natural rose red
    "coral": (86, 118, 232),      # Warm coral peach
    "cherry": (68, 36, 196),      # Vivid Douyin cherry red
    "nude": (122, 118, 178),      # Soft MLBB dusty rose
    "berry": (92, 34, 138),       # Deep editorial berry wine
    "terracotta": (62, 91, 196),  # Warm earthy terracotta
    "brick": (45, 50, 168),       # Classic brick chili red
    "peach_nude": (123, 140, 226),# Milky peach nude
    "mauve": (122, 85, 168),      # Cool K-beauty soft mauve
    "crimson": (60, 31, 214),     # Pure studio crimson red
}

BLUSH_COLORS_BGR: dict[str, tuple[int, int, int]] = {
    "peach": (118, 148, 242),         # Warm peach glow
    "pink": (166, 134, 246),          # K-beauty baby pink
    "rose": (124, 114, 198),          # Editorial dusty rose
    "apricot": (98, 164, 245),        # Sun-kissed apricot
    "berry_blush": (122, 88, 209),    # Igari juicy berry blush
    "lavender": (232, 165, 212),      # Cool K-beauty milk lavender
    "terracotta_blush": (88, 115, 204), # Bronzy warm terracotta
    "coral_blush": (107, 121, 242),   # Bright lively coral
}

BROW_COLORS_BGR: dict[str, tuple[int, int, int]] = {
    "black": (34, 34, 38),       # Soft charcoal black
    "dark_brown": (32, 44, 62),  # Deep espresso brown
    "ash_brown": (66, 74, 86),   # Cool taupe ash brown
    "warm_brown": (42, 66, 102), # Warm chestnut brown
}


def _rot_pt(px: float, py: float, cx: float, cy: float, roll_deg: float) -> tuple[float, float]:
    """Rotate point (px, py) clockwise around (cx, cy) in image coords (+x right, +y down)."""
    if abs(roll_deg) < 0.05:
        return px, py
    rad = math.radians(roll_deg)
    c, s = math.cos(rad), math.sin(rad)
    dx, dy = px - cx, py - cy
    return cx + dx * c - dy * s, cy + dx * s + dy * c


@dataclass
class PixelLandmark:
    x: int
    y: int
    r: int
    enabled: bool = True
    tilt: float = 0.0


@dataclass
class PixelMouth:
    x: int
    y: int
    rx: int
    ry: int
    enabled: bool = True
    tilt: float = 0.0


@dataclass
class FaceSpecPx:
    x: int
    y: int
    w: int
    h: int
    roll: float
    angle: str
    left_eye: PixelLandmark
    right_eye: PixelLandmark
    mouth: PixelMouth
    left_cheek: PixelLandmark
    right_cheek: PixelLandmark
    makeup: dict[str, object] | None = None

    @property
    def cx(self) -> float:
        return self.x + self.w * 0.5

    @property
    def cy(self) -> float:
        return self.y + self.h * 0.5

    @property
    def active_eyes(self) -> list[PixelLandmark]:
        return [pt for pt in (self.left_eye, self.right_eye) if pt.enabled]

    @property
    def active_cheeks(self) -> list[PixelLandmark]:
        return [pt for pt in (self.left_cheek, self.right_cheek) if pt.enabled]


def _load_bgr(image_bytes: bytes, max_edge: int = 1800) -> tuple[np.ndarray, int, int]:
    with Image.open(io.BytesIO(image_bytes)) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        w, h = im.size
        longest = max(w, h)
        if longest > max_edge:
            scale = max_edge / float(longest)
            w, h = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
            im = im.resize((w, h), Image.Resampling.LANCZOS)
        rgb = np.array(im)
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), w, h


def _iou(a: tuple[int, int, int, int], b: tuple[int, int, int, int]) -> float:
    ax1, ay1, aw, ah = a
    bx1, by1, bw, bh = b
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax1 + aw, bx1 + bw), min(ay1 + ah, by1 + bh)
    iw, ih = max(0, ix2 - ix1), max(0, iy2 - iy1)
    inter = iw * ih
    if inter <= 0:
        return 0.0
    return inter / float(aw * ah + bw * bh - inter)


def _detect_faces_with_angle(bgr: np.ndarray) -> list[tuple[int, int, int, int, FaceAngleMode]]:
    h, w = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    gray_eq = cv2.equalizeHist(gray)
    min_dim = max(32, int(min(w, h) * 0.055))

    detected: list[tuple[int, int, int, int, FaceAngleMode]] = []

    for cascade, neighbors in ((_FACE_CASCADE_ALT2, 4), (_FACE_CASCADE_DEFAULT, 5)):
        if cascade is None:
            continue
        raw = cascade.detectMultiScale(
            gray_eq,
            scaleFactor=1.1,
            minNeighbors=neighbors,
            minSize=(min_dim, min_dim),
        )
        if len(raw) > 0:
            for x, y, fw, fh in raw:
                cand = (int(x), int(y), int(fw), int(fh))
                if not any(_iou(cand, (ex, ey, ew, eh)) > 0.35 for ex, ey, ew, eh, _ in detected):
                    detected.append((cand[0], cand[1], cand[2], cand[3], "front"))
            if detected:
                break

    if not detected and _FACE_CASCADE_PROFILE is not None:
        raw_left = _FACE_CASCADE_PROFILE.detectMultiScale(
            gray_eq, scaleFactor=1.1, minNeighbors=4, minSize=(min_dim, min_dim)
        )
        for x, y, fw, fh in raw_left:
            detected.append((int(x), int(y), int(fw), int(fh), "left_profile"))

        if not detected:
            flipped = cv2.flip(gray_eq, 1)
            raw_right = _FACE_CASCADE_PROFILE.detectMultiScale(
                flipped, scaleFactor=1.1, minNeighbors=4, minSize=(min_dim, min_dim)
            )
            for x, y, fw, fh in raw_right:
                real_x = max(0, w - int(x) - int(fw))
                detected.append((real_x, int(y), int(fw), int(fh), "right_profile"))

    if detected:
        detected.sort(key=lambda f: f[2] * f[3], reverse=True)
        return detected[:4]

    ycrcb = cv2.cvtColor(bgr, cv2.COLOR_BGR2YCrCb)
    skin = cv2.inRange(ycrcb, np.array([45, 133, 77]), np.array([250, 173, 127]))
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    skin = cv2.morphologyEx(skin, cv2.MORPH_OPEN, kernel)
    skin = cv2.morphologyEx(skin, cv2.MORPH_CLOSE, kernel)
    contours, _ = cv2.findContours(skin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    candidates: list[tuple[int, int, int, int, FaceAngleMode]] = []
    for cnt in contours:
        x, y, fw, fh = cv2.boundingRect(cnt)
        area_ratio = (fw * fh) / float(max(1, w * h))
        aspect = fw / float(max(1, fh))
        if 0.008 <= area_ratio <= 0.35 and 0.55 <= aspect <= 1.45 and y < h * 0.65:
            candidates.append((int(x), int(y), int(fw), int(fh), "front"))
    candidates.sort(key=lambda f: f[2] * f[3], reverse=True)
    return candidates[:2]


def _detect_faces_px(bgr: np.ndarray) -> list[tuple[int, int, int, int]]:
    """Backwards-compatible helper used by background_service.py."""
    return [(x, y, fw, fh) for (x, y, fw, fh, _) in _detect_faces_with_angle(bgr)]


def _build_default_face_spec(
    fx: int,
    fy: int,
    fw: int,
    fh: int,
    angle: FaceAngleMode = "front",
    roll: float = 0.0,
    gray_u8: np.ndarray | None = None,
) -> FaceSpecPx:
    eye_r = max(9, int(fw * 0.10))
    cheek_r = max(12, int(fw * 0.15))

    if angle == "left_profile":
        le = PixelLandmark(int(fx + fw * 0.34), int(fy + fh * 0.39), eye_r, True)
        re = PixelLandmark(int(fx + fw * 0.68), int(fy + fh * 0.39), eye_r, False)
        mouth = PixelMouth(int(fx + fw * 0.32), int(fy + fh * 0.77), max(10, int(fw * 0.13)), max(6, int(fh * 0.065)), True)
        lc = PixelLandmark(int(fx + fw * 0.44), int(fy + fh * 0.58), cheek_r, True)
        rc = PixelLandmark(int(fx + fw * 0.74), int(fy + fh * 0.58), cheek_r, False)
    elif angle == "right_profile":
        le = PixelLandmark(int(fx + fw * 0.32), int(fy + fh * 0.39), eye_r, False)
        re = PixelLandmark(int(fx + fw * 0.66), int(fy + fh * 0.39), eye_r, True)
        mouth = PixelMouth(int(fx + fw * 0.68), int(fy + fh * 0.77), max(10, int(fw * 0.13)), max(6, int(fh * 0.065)), True)
        lc = PixelLandmark(int(fx + fw * 0.26), int(fy + fh * 0.58), cheek_r, False)
        rc = PixelLandmark(int(fx + fw * 0.56), int(fy + fh * 0.58), cheek_r, True)
    else:
        le = PixelLandmark(int(fx + fw * 0.33), int(fy + fh * 0.39), eye_r, True)
        re = PixelLandmark(int(fx + fw * 0.67), int(fy + fh * 0.39), eye_r, True)
        mouth = PixelMouth(int(fx + fw * 0.50), int(fy + fh * 0.77), max(12, int(fw * 0.19)), max(6, int(fh * 0.072)), True)
        lc = PixelLandmark(int(fx + fw * 0.25), int(fy + fh * 0.58), cheek_r, True)
        rc = PixelLandmark(int(fx + fw * 0.75), int(fy + fh * 0.58), cheek_r, True)

    detected_roll = roll
    if gray_u8 is not None and _EYE_CASCADE is not None and angle == "front":
        ih, iw = gray_u8.shape[:2]
        roi_y2 = min(ih, int(fy + fh * 0.58))
        roi_gray = gray_u8[max(0, fy) : roi_y2, max(0, fx) : min(iw, fx + fw)]
        if roi_gray.size > 0:
            raw_eyes = _EYE_CASCADE.detectMultiScale(
                roi_gray,
                scaleFactor=1.1,
                minNeighbors=4,
                minSize=(max(10, fw // 9), max(8, fh // 11)),
            )
            found: list[tuple[int, int, int]] = []
            if len(raw_eyes) > 0:
                for ex, ey, ew, eh in sorted(raw_eyes, key=lambda e: e[2] * e[3], reverse=True):
                    cx = fx + int(ex + ew * 0.5)
                    cy = fy + int(ey + eh * 0.5)
                    if not any(abs(cx - px) < fw * 0.16 for px, _, _ in found):
                        found.append((cx, cy, max(9, int(ew * 0.48))))
                    if len(found) == 2:
                        break
            if len(found) == 2:
                found.sort(key=lambda c: c[0])
                le = PixelLandmark(found[0][0], found[0][1], found[0][2], True)
                re = PixelLandmark(found[1][0], found[1][1], found[1][2], True)
                # Auto-estimate head roll from eye-to-eye tilt!
                est_roll = math.degrees(math.atan2(re.y - le.y, max(1.0, float(re.x - le.x))))
                if abs(est_roll) <= 45.0:
                    detected_roll = round(est_roll, 1)

    return FaceSpecPx(
        x=fx,
        y=fy,
        w=fw,
        h=fh,
        roll=max(-60.0, min(60.0, float(detected_roll))),
        angle=angle,
        left_eye=le,
        right_eye=re,
        mouth=mouth,
        left_cheek=lc,
        right_cheek=rc,
    )


def _spec_to_dto(spec: FaceSpecPx, w: int, h: int) -> DetectedFace:
    fw_f, fh_f = float(max(1, w)), float(max(1, h))

    def pt_dto(pt: PixelLandmark) -> FaceLandmarkPoint:
        return FaceLandmarkPoint(
            x=round(pt.x / fw_f, 4),
            y=round(pt.y / fh_f, 4),
            r=round(pt.r / fw_f, 4),
            tilt=round(pt.tilt, 1),
            enabled=pt.enabled,
        )

    return DetectedFace(
        x=round(spec.x / fw_f, 4),
        y=round(spec.y / fh_f, 4),
        w=round(spec.w / fw_f, 4),
        h=round(spec.h / fh_f, 4),
        roll=round(spec.roll, 1),
        angle=spec.angle if spec.angle in ("front", "left_profile", "right_profile") else "front",
        left_eye=pt_dto(spec.left_eye),
        right_eye=pt_dto(spec.right_eye),
        mouth=FaceMouthLandmark(
            x=round(spec.mouth.x / fw_f, 4),
            y=round(spec.mouth.y / fh_f, 4),
            rx=round(spec.mouth.rx / fw_f, 4),
            ry=round(spec.mouth.ry / fh_f, 4),
            tilt=round(spec.mouth.tilt, 1),
            enabled=spec.mouth.enabled,
        ),
        left_cheek=pt_dto(spec.left_cheek),
        right_cheek=pt_dto(spec.right_cheek),
    )


def _parse_explicit_faces(faces_json: str, w: int, h: int, gray_u8: np.ndarray | None) -> list[FaceSpecPx]:
    if not faces_json or not faces_json.strip():
        return []
    try:
        parsed = json.loads(faces_json)
        if not isinstance(parsed, list):
            return []
        out: list[FaceSpecPx] = []
        for item in parsed[:12]:
            if not isinstance(item, dict):
                continue
            x = max(0.0, min(0.98, float(item.get("x", 0))))
            y = max(0.0, min(0.98, float(item.get("y", 0))))
            fw = max(0.015, min(1.0 - x, float(item.get("w", 0.2))))
            fh = max(0.015, min(1.0 - y, float(item.get("h", 0.2))))
            roll = max(-60.0, min(60.0, float(item.get("roll", 0.0))))
            angle_raw = str(item.get("angle", "front"))
            angle: FaceAngleMode = (
                angle_raw if angle_raw in ("front", "left_profile", "right_profile") else "front"  # type: ignore[assignment]
            )
            px_x, px_y, px_w, px_h = (
                int(round(x * w)),
                int(round(y * h)),
                max(8, int(round(fw * w))),
                max(8, int(round(fh * h))),
            )
            base = _build_default_face_spec(px_x, px_y, px_w, px_h, angle=angle, roll=roll, gray_u8=gray_u8)

            def parse_pt(key: str, fallback: PixelLandmark) -> PixelLandmark:
                raw = item.get(key)
                if not isinstance(raw, dict):
                    return fallback
                return PixelLandmark(
                    x=max(0, min(w - 1, int(round(float(raw.get("x", fallback.x / w)) * w)))),
                    y=max(0, min(h - 1, int(round(float(raw.get("y", fallback.y / h)) * h)))),
                    r=max(3, int(round(float(raw.get("r", fallback.r / w)) * w))),
                    enabled=bool(raw.get("enabled", fallback.enabled)),
                    tilt=max(-45.0, min(45.0, float(raw.get("tilt", fallback.tilt)))),
                )

            def parse_mouth(fallback: PixelMouth) -> PixelMouth:
                raw = item.get("mouth")
                if not isinstance(raw, dict):
                    return fallback
                return PixelMouth(
                    x=max(0, min(w - 1, int(round(float(raw.get("x", fallback.x / w)) * w)))),
                    y=max(0, min(h - 1, int(round(float(raw.get("y", fallback.y / h)) * h)))),
                    rx=max(4, int(round(float(raw.get("rx", fallback.rx / w)) * w))),
                    ry=max(2, int(round(float(raw.get("ry", fallback.ry / h)) * h))),
                    enabled=bool(raw.get("enabled", fallback.enabled)),
                    tilt=max(-45.0, min(45.0, float(raw.get("tilt", fallback.tilt)))),
                )

            raw_makeup = item.get("makeup")
            makeup_dict = raw_makeup if isinstance(raw_makeup, dict) else None

            out.append(
                FaceSpecPx(
                    x=px_x,
                    y=px_y,
                    w=px_w,
                    h=px_h,
                    roll=roll,
                    angle=angle,
                    left_eye=parse_pt("left_eye", base.left_eye),
                    right_eye=parse_pt("right_eye", base.right_eye),
                    mouth=parse_mouth(base.mouth),
                    left_cheek=parse_pt("left_cheek", base.left_cheek),
                    right_cheek=parse_pt("right_cheek", base.right_cheek),
                    makeup=makeup_dict,
                )
            )
        return out
    except Exception:
        return []


def detect_faces_sync(image_bytes: bytes) -> FaceDetectResponse:
    bgr, w, h = _load_bgr(image_bytes, max_edge=1200)
    gray_u8 = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    raw_faces = _detect_faces_with_angle(bgr)
    specs = [
        _build_default_face_spec(fx, fy, fw, fh, angle=angle, gray_u8=gray_u8)
        for (fx, fy, fw, fh, angle) in raw_faces
    ]
    faces = [_spec_to_dto(spec, w, h) for spec in specs]

    if specs:
        suggested_waist_y = min(0.82, max(0.38, (specs[0].y + specs[0].h * 2.35) / float(h)))
    else:
        suggested_waist_y = 0.58

    return FaceDetectResponse(
        faces=faces,
        suggested_waist_y=round(suggested_waist_y, 3),
        width=w,
        height=h,
    )


def _adaptive_face_skin_mask(
    bgr: np.ndarray,
    spec: FaceSpecPx,
    protect_features: bool = True,
) -> np.ndarray:
    """
    Adaptive cheek-sampled YCrCb skin mask rotated by spec.roll to match tilted heads,
    protecting exact rotated eye & mouth regions so features stay razor sharp.
    """
    h, w = bgr.shape[:2]
    ycrcb = cv2.cvtColor(bgr, cv2.COLOR_BGR2YCrCb)

    samples: list[np.ndarray] = []
    for ck in spec.active_cheeks:
        r = max(6, int(ck.r * 0.7))
        sy0, sy1 = max(0, ck.y - r), min(h, ck.y + r)
        sx0, sx1 = max(0, ck.x - r), min(w, ck.x + r)
        patch = ycrcb[sy0:sy1, sx0:sx1]
        if patch.size > 0:
            samples.append(patch.reshape(-1, 3))

    if not samples:
        sx0, sx1 = max(0, int(spec.x + spec.w * 0.25)), min(w, int(spec.x + spec.w * 0.75))
        sy0, sy1 = max(0, int(spec.y + spec.h * 0.42)), min(h, int(spec.y + spec.h * 0.72))
        patch = ycrcb[sy0:sy1, sx0:sx1]
        if patch.size > 0:
            samples.append(patch.reshape(-1, 3))

    if samples:
        all_px = np.vstack(samples)
        med_cr = float(np.median(all_px[:, 1]))
        med_cb = float(np.median(all_px[:, 2]))
        low = np.array([25, max(0, med_cr - 28), max(0, med_cb - 24)], dtype=np.uint8)
        high = np.array([252, min(255, med_cr + 28), min(255, med_cb + 24)], dtype=np.uint8)
        skin_bin = cv2.inRange(ycrcb, low, high).astype(np.float32) / 255.0
    else:
        skin_bin = (
            cv2.inRange(ycrcb, np.array([30, 128, 72]), np.array([252, 180, 136])).astype(np.float32)
            / 255.0
        )

    skin_soft = cv2.GaussianBlur(skin_bin, (15, 15), 0)
    skin_soft = np.clip(skin_soft * 0.8 + 0.2, 0.0, 1.0)

    face_mask = np.zeros((h, w), dtype=np.float32)
    cv2.ellipse(
        face_mask,
        (int(round(spec.cx)), int(round(spec.cy))),
        (max(8, int(spec.w * 0.48)), max(8, int(spec.h * 0.55))),
        float(spec.roll),
        0,
        360,
        1.0,
        -1,
    )

    if protect_features:
        for eye in spec.active_eyes:
            cv2.ellipse(
                face_mask,
                (eye.x, eye.y),
                (max(6, int(eye.r * 1.25)), max(4, int(eye.r * 0.75))),
                float(spec.roll),
                0,
                360,
                0.08,
                -1,
            )
        if spec.mouth.enabled:
            cv2.ellipse(
                face_mask,
                (spec.mouth.x, spec.mouth.y),
                (max(6, int(spec.mouth.rx * 1.05)), max(4, int(spec.mouth.ry * 1.1))),
                float(spec.roll),
                0,
                360,
                0.08,
                -1,
            )

    k = max(15, (int(spec.w * 0.16) | 1))
    face_mask = cv2.GaussianBlur(face_mask, (k, k), 0)
    return np.clip(face_mask * skin_soft, 0.0, 1.0)


def _apply_makeup_on_face(
    out: np.ndarray,
    spec: FaceSpecPx,
    skin_mask: np.ndarray,
    lip_tint: int,
    lip_color: str,
    blush: int,
    blush_color: str,
    eye_makeup: int,
    contour_highlight: int,
    brow_define: int,
    brow_shape: str = "natural",
    brow_color: str = "dark_brown",
    brow_thickness: int = 0,
    brow_arch: int = 0,
) -> np.ndarray:
    """
    Zero-hallucination optical virtual makeup with FULL ROLL ROTATION support
    for tilted/angled heads, 3/4 views, and 1-eye side profiles!
    """
    h, w = out.shape[:2]
    work = out.astype(np.float32)
    roll = float(spec.roll)
    rad = math.radians(roll)
    # Local "up" vector along tilted face axis (rotated (0, -1) -> (+sin, -cos))
    up_x, up_y = math.sin(rad), -math.cos(rad)

    # A. Blush strictly on enabled cheek landmark(s), rotated along roll + per-cheek tilt
    if blush > 0 and spec.active_cheeks:
        b_col = np.array(BLUSH_COLORS_BGR.get(blush_color, BLUSH_COLORS_BGR["peach"]), dtype=np.float32)
        blush_mask = np.zeros((h, w), dtype=np.float32)
        for ck in spec.active_cheeks:
            ck_roll = roll + float(ck.tilt)
            cv2.ellipse(
                blush_mask,
                (ck.x, ck.y),
                (max(8, int(ck.r * 1.05)), max(6, int(ck.r * 0.72))),
                ck_roll,
                0,
                360,
                1.0,
                -1,
            )
        kb = max(19, (int(spec.w * 0.22) | 1))
        blush_mask = cv2.GaussianBlur(blush_mask, (kb, kb), 0)
        alpha = (blush_mask * skin_mask * (blush / 100.0) * 0.46)[..., None]
        tinted = work * 0.55 + (work * b_col / 255.0) * 0.45 + b_col * 0.15
        work = np.clip(work * (1.0 - alpha) + tinted * alpha, 0, 255)

    # B. Contour & Highlight rotated along face roll axis
    if contour_highlight > 0:
        strength = contour_highlight / 100.0
        lab = cv2.cvtColor(work.astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)
        fx, fy, fw, fh = spec.x, spec.y, spec.w, spec.h

        hi_mask = np.zeros((h, w), dtype=np.float32)
        nose_raw_x = fx + fw * (0.34 if spec.angle == "left_profile" else 0.66 if spec.angle == "right_profile" else 0.50)
        nx, ny = _rot_pt(nose_raw_x, fy + fh * 0.50, spec.cx, spec.cy, roll)
        cv2.ellipse(
            hi_mask,
            (int(round(nx)), int(round(ny))),
            (max(3, int(fw * 0.045)), max(8, int(fh * 0.14))),
            roll,
            0,
            360,
            1.0,
            -1,
        )
        for ck in spec.active_cheeks:
            hx = int(round(ck.x + up_x * ck.r * 0.55))
            hy = int(round(ck.y + up_y * ck.r * 0.55))
            cv2.ellipse(
                hi_mask,
                (hx, hy),
                (max(6, int(ck.r * 0.75)), max(3, int(ck.r * 0.28))),
                roll,
                0,
                360,
                0.75,
                -1,
            )
        kh = max(15, (int(fw * 0.14) | 1))
        hi_mask = cv2.GaussianBlur(hi_mask, (kh, kh), 0) * skin_mask

        sh_mask = np.zeros((h, w), dtype=np.float32)
        for ck in spec.active_cheeks:
            # Shade slightly below each enabled cheekbone along tilted down-vector (-up_x, -up_y)
            sx = int(round(ck.x - up_x * ck.r * 0.72))
            sy = int(round(ck.y - up_y * ck.r * 0.72))
            cv2.ellipse(
                sh_mask,
                (sx, sy),
                (max(6, int(ck.r * 0.78)), max(4, int(ck.r * 0.42))),
                roll,
                0,
                360,
                1.0,
                -1,
            )
        sh_mask = cv2.GaussianBlur(sh_mask, (kh, kh), 0) * skin_mask

        lab[:, :, 0] = np.clip(lab[:, :, 0] + hi_mask * (18.0 * strength) - sh_mask * (16.0 * strength), 0, 255)
        lab[:, :, 2] = np.clip(lab[:, :, 2] + sh_mask * (5.0 * strength), 0, 255)
        work = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)

    # C. Eyeshadow & Eyeliner rotated along per-eye roll (face roll + eye.tilt)
    if eye_makeup > 0 and spec.active_eyes:
        strength = eye_makeup / 100.0
        shadow_col = np.array([72.0, 82.0, 128.0], dtype=np.float32)
        for eye in spec.active_eyes:
            eye_roll = roll + float(eye.tilt)
            eye_rad = math.radians(eye_roll)
            e_up_x, e_up_y = math.sin(eye_rad), -math.cos(eye_rad)
            lid_x = int(round(eye.x + e_up_x * eye.r * 0.42))
            lid_y = int(round(eye.y + e_up_y * eye.r * 0.42))
            lid_mask = np.zeros((h, w), dtype=np.float32)
            cv2.ellipse(
                lid_mask,
                (lid_x, lid_y),
                (max(6, int(eye.r * 1.42)), max(4, int(eye.r * 0.55))),
                eye_roll,
                180,
                360,
                1.0,
                -1,
            )
            kl = max(9, (int(eye.r * 0.9) | 1))
            lid_mask = cv2.GaussianBlur(lid_mask, (kl, kl), 0)
            lid_alpha = (lid_mask * strength * 0.50)[..., None]
            work = np.clip(work * (1.0 - lid_alpha) + (work * 0.55 + shadow_col * 0.45) * lid_alpha, 0, 255)

            liner_x = int(round(eye.x + e_up_x * eye.r * 0.10))
            liner_y = int(round(eye.y + e_up_y * eye.r * 0.10))
            liner_mask = np.zeros((h, w), dtype=np.float32)
            cv2.ellipse(
                liner_mask,
                (liner_x, liner_y),
                (max(5, int(eye.r * 1.15)), max(2, int(eye.r * 0.36))),
                eye_roll,
                195,
                345,
                1.0,
                max(2, int(eye.r * 0.18)),
            )
            liner_mask = cv2.GaussianBlur(liner_mask, (5, 5), 0)
            liner_alpha = (liner_mask * strength * 0.54)[..., None]
            work = np.clip(work * (1.0 - liner_alpha) + (work * 0.30) * liner_alpha, 0, 255)

    # D. Studio Eyebrow Styling (Per-Eye Tilt, Shape, Color, Thickness, Arch, Hair-Preserving Feather)
    if brow_define > 0:
        strength = brow_define / 100.0
        target_col = np.array(
            BROW_COLORS_BGR.get(brow_color, BROW_COLORS_BGR["dark_brown"]), dtype=np.float32
        )

        thick_mul = 1.0 + (brow_thickness / 100.0) * 0.85  # 0.575 .. 1.425
        arch_lift = (brow_arch / 100.0) * 0.42  # -0.21 .. +0.21

        # Shape curve definitions: list of (u_along_eye_outward, v_height_above_eye, half_thickness_rel)
        # u runs from inner brow (-0.95 toward nose) to outer brow tail (+1.38)
        if brow_shape == "korean":
            # Straight K-beauty brow with gentle soft drop at tail
            curve_pts = [
                (-0.98, 0.90, 0.30),
                (-0.42, 0.97, 0.31),
                (0.22, 1.01 + arch_lift * 0.5, 0.28),
                (0.82, 0.98 + arch_lift * 0.3, 0.20),
                (1.32, 0.86, 0.08),
            ]
        elif brow_shape == "arched":
            # High editorial lifted arch with crisp tail
            curve_pts = [
                (-0.96, 0.86, 0.27),
                (-0.36, 1.04, 0.27),
                (0.32, 1.24 + arch_lift, 0.24),
                (0.88, 1.06 + arch_lift * 0.4, 0.16),
                (1.40, 0.84, 0.06),
            ]
        elif brow_shape == "soft":
            # Slender feathery Japanese arch
            curve_pts = [
                (-0.92, 0.92, 0.20),
                (-0.32, 1.04, 0.21),
                (0.28, 1.12 + arch_lift * 0.8, 0.18),
                (0.85, 1.02 + arch_lift * 0.3, 0.13),
                (1.30, 0.88, 0.05),
            ]
        else:
            # Classic natural sculpted brow
            curve_pts = [
                (-0.96, 0.88, 0.28),
                (-0.36, 1.02, 0.28),
                (0.28, 1.14 + arch_lift, 0.25),
                (0.85, 1.02 + arch_lift * 0.4, 0.17),
                (1.36, 0.85, 0.07),
            ]

        eye_pairs: list[tuple[PixelLandmark, float]] = []
        if spec.left_eye.enabled:
            # For viewer's LEFT eye, outer tail points LEFT (-1 along local x)
            eye_pairs.append((spec.left_eye, -1.0))
        if spec.right_eye.enabled:
            # For viewer's RIGHT eye, outer tail points RIGHT (+1 along local x)
            eye_pairs.append((spec.right_eye, +1.0))

        brow_mask_full = np.zeros((h, w), dtype=np.float32)
        for eye, outward_sign in eye_pairs:
            # Each eyebrow inherits its own eye's real tilt angle (face.roll + eye.tilt)!
            e_rad = math.radians(roll + float(eye.tilt))
            rx_u, ry_u = math.cos(e_rad), math.sin(e_rad)
            ux_u, uy_u = math.sin(e_rad), -math.cos(e_rad)
            er = max(10.0, float(eye.r))
            upper_poly: list[tuple[int, int]] = []
            lower_poly: list[tuple[int, int]] = []

            for u_rel, v_rel, th_rel in curve_pts:
                u_px = u_rel * outward_sign * er
                v_px = v_rel * er
                th_px = max(1.8, th_rel * thick_mul * er)

                cx_p = eye.x + u_px * rx_u + v_px * ux_u
                cy_p = eye.y + u_px * ry_u + v_px * uy_u

                up_x_p = int(round(cx_p + th_px * ux_u))
                up_y_p = int(round(cy_p + th_px * uy_u))
                lo_x_p = int(round(cx_p - th_px * ux_u))
                lo_y_p = int(round(cy_p - th_px * uy_u))
                upper_poly.append((up_x_p, up_y_p))
                lower_poly.append((lo_x_p, lo_y_p))

            poly_pts = np.array(upper_poly + list(reversed(lower_poly)), dtype=np.int32)
            local_m = np.zeros((h, w), dtype=np.float32)
            cv2.fillPoly(local_m, [poly_pts], 1.0)

            # Soften inner brow head (ombre effect: softer near nose, richer mid-arch to tail)
            head_x = eye.x + (-0.95 * outward_sign * er) * rx_u + (0.95 * er) * ux_u
            head_y = eye.y + (-0.95 * outward_sign * er) * ry_u + (0.95 * er) * uy_u
            cv2.circle(local_m, (int(round(head_x)), int(round(head_y))), max(4, int(er * 0.42)), 0.55, -1)

            kb = max(5, (int(er * 0.34) | 1))
            local_m = cv2.GaussianBlur(local_m, (kb, kb), 0)
            brow_mask_full = np.maximum(brow_mask_full, local_m)

        if np.max(brow_mask_full) > 0.01:
            # Blend target eyebrow pigment naturally using multiply + soft alpha so real skin/hairs show through
            gray_norm = cv2.cvtColor(work.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
            # Slightly stronger fill on existing darker brow hairs, soft powdery tint on sparse skin gaps
            hair_boost = np.clip(1.18 - gray_norm * 0.45, 0.72, 1.18)
            b_alpha = np.clip(brow_mask_full * hair_boost * (strength * 0.68), 0.0, 0.82)[..., None]
            tinted_brow = work * 0.32 + (work * (target_col / 255.0)) * 0.38 + target_col * 0.30
            work = np.clip(work * (1.0 - b_alpha) + tinted_brow * b_alpha, 0, 255)

    # E. Lipstick strictly on enabled mouth landmark, rotated along roll
    if lip_tint > 0 and spec.mouth.enabled:
        strength = lip_tint / 100.0
        m = spec.mouth
        pad = max(10, int(max(m.rx, m.ry) * 1.55))
        mx0, mx1 = max(0, m.x - pad), min(w, m.x + pad)
        my0, my1 = max(0, m.y - pad), min(h, m.y + pad)
        if mx1 > mx0 + 8 and my1 > my0 + 6:
            mouth_bgr = work[my0:my1, mx0:mx1].astype(np.uint8)
            mouth_lab = cv2.cvtColor(mouth_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
            mh, mw = mouth_bgr.shape[:2]

            a_chan = mouth_lab[:, :, 1]
            border_a = np.concatenate([a_chan[0 : max(2, mh // 6), :].ravel(), a_chan[-max(2, mh // 6) :, :].ravel()])
            skin_a = float(np.median(border_a)) if border_a.size > 0 else 136.0
            red_score = np.clip((a_chan - (skin_a + 1.2)) / 9.5, 0.0, 1.0)

            cx_local = m.x - mx0
            cy_local = m.y - my0
            mouth_roll = roll + float(m.tilt)
            lip_prior = np.zeros((mh, mw), dtype=np.float32)
            cv2.ellipse(
                lip_prior,
                (cx_local, cy_local),
                (max(4, int(m.rx * 1.05)), max(3, int(m.ry * 1.05))),
                mouth_roll,
                0,
                360,
                1.0,
                -1,
            )
            lip_prior = cv2.GaussianBlur(lip_prior, (9, 9), 0)

            core_prior = np.zeros((mh, mw), dtype=np.float32)
            cv2.ellipse(
                core_prior,
                (cx_local, cy_local),
                (max(3, int(m.rx * 0.72)), max(2, int(m.ry * 0.65))),
                mouth_roll,
                0,
                360,
                0.62,
                -1,
            )
            core_prior = cv2.GaussianBlur(core_prior, (9, 9), 0)

            lip_mask = np.clip(np.maximum(red_score * lip_prior, core_prior * 0.72), 0.0, 1.0)
            lip_mask = cv2.GaussianBlur(lip_mask, (7, 7), 0)

            target_bgr = np.array(LIP_COLORS_BGR.get(lip_color, LIP_COLORS_BGR["rose"]), dtype=np.float32)
            target_lab = cv2.cvtColor(np.uint8([[target_bgr]]), cv2.COLOR_BGR2LAB).astype(np.float32)[0, 0]

            blend = lip_mask * (strength * 0.76)
            out_lab = mouth_lab.copy()
            out_lab[:, :, 0] = np.clip(mouth_lab[:, :, 0] * (1.0 - blend * 0.18) + target_lab[0] * (blend * 0.18), 0, 255)
            out_lab[:, :, 1] = np.clip(mouth_lab[:, :, 1] * (1.0 - blend) + target_lab[1] * blend, 0, 255)
            out_lab[:, :, 2] = np.clip(mouth_lab[:, :, 2] * (1.0 - blend) + target_lab[2] * blend, 0, 255)
            work[my0:my1, mx0:mx1] = cv2.cvtColor(out_lab.astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)

    return np.clip(work, 0, 255).astype(np.uint8)


def _apply_local_pinch_map(
    map_x: np.ndarray,
    map_y: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    dx_pull: float,
    dy_pull: float = 0.0,
) -> None:
    h, w = map_x.shape
    rmax = max(rx, ry)
    x0 = max(0, int(cx - rmax * 1.7))
    x1 = min(w, int(cx + rmax * 1.7))
    y0 = max(0, int(cy - rmax * 1.7))
    y1 = min(h, int(cy + rmax * 1.7))
    if x1 <= x0 or y1 <= y0:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dist_sq = ((xx - cx) / max(rx, 1.0)) ** 2 + ((yy - cy) / max(ry, 1.0)) ** 2
    weight = np.exp(-1.65 * dist_sq)
    map_x[y0:y1, x0:x1] += dx_pull * weight
    if dy_pull != 0.0:
        map_y[y0:y1, x0:x1] += dy_pull * weight


def _apply_radial_scale_map(
    map_x: np.ndarray,
    map_y: np.ndarray,
    cx: float,
    cy: float,
    radius: float,
    strength: float,
) -> None:
    h, w = map_x.shape
    x0 = max(0, int(cx - radius))
    x1 = min(w, int(cx + radius))
    y0 = max(0, int(cy - radius))
    y1 = min(h, int(cy + radius))
    if x1 <= x0 or y1 <= y0:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx = xx - cx
    dy = yy - cy
    r_norm = np.sqrt(dx * dx + dy * dy) / max(radius, 1.0)
    mask = r_norm < 1.0
    factor = np.where(mask, (1.0 - r_norm * r_norm) * strength, 0.0)
    map_x[y0:y1, x0:x1] -= dx * factor
    map_y[y0:y1, x0:x1] -= dy * factor


def _apply_retouch_sync(
    image_bytes: bytes,
    skin_smooth: int,
    face_brighten: int,
    face_slim: int,
    eye_enhance: int,
    waist_slim: int,
    arm_slim: int,
    leg_lengthen: int,
    body_anchor_x: float,
    body_anchor_y: float,
    lip_tint: int = 0,
    lip_color: str = "rose",
    blush: int = 0,
    blush_color: str = "peach",
    eye_makeup: int = 0,
    contour_highlight: int = 0,
    brow_define: int = 0,
    brow_shape: str = "natural",
    brow_color: str = "dark_brown",
    brow_thickness: int = 0,
    brow_arch: int = 0,
    faces_json: str = "",
) -> RetouchResponse:
    """
    100% Deterministic Zero-Hallucination Face Retouch, Virtual Makeup & Body Reshape Pipeline.
    Supports full face roll rotation (-60..+60 deg) + independent eye/mouth/cheek landmarks.
    """
    bgr, w, h = _load_bgr(image_bytes, max_edge=1800)
    gray_u8 = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    specs = _parse_explicit_faces(faces_json, w, h, gray_u8=gray_u8)
    if not specs:
        raw_faces = _detect_faces_with_angle(bgr)
        specs = [
            _build_default_face_spec(fx, fy, fw, fh, angle=angle, gray_u8=gray_u8)
            for (fx, fy, fw, fh, angle) in raw_faces
        ]

    out = bgr.copy()

    def _f_int(spec: FaceSpecPx, key: str, fallback: int, lo: int = 0, hi: int = 100) -> int:
        if spec.makeup is not None and key in spec.makeup:
            try:
                return max(lo, min(hi, int(round(float(spec.makeup[key])))))  # type: ignore[arg-type]
            except Exception:
                return fallback
        return fallback

    def _f_str(spec: FaceSpecPx, key: str, fallback: str) -> str:
        if spec.makeup is not None and key in spec.makeup and isinstance(spec.makeup[key], str):
            return str(spec.makeup[key])
        return fallback

    max_smooth = max((_f_int(s, "skinSmooth", skin_smooth) for s in specs), default=skin_smooth)
    smooth_bgr = None
    if specs and max_smooth > 0:
        sigma_color = 32 + max_smooth * 0.72
        sigma_space = 10 + max_smooth * 0.18
        pass1 = cv2.bilateralFilter(out, d=9, sigmaColor=sigma_color, sigmaSpace=sigma_space)
        smooth_bgr = cv2.bilateralFilter(pass1, d=9, sigmaColor=sigma_color * 0.75, sigmaSpace=sigma_space)

    # 1. Per-Face INDEPENDENT Skin Smooth, Brighten, Virtual Makeup & Eye Clarity
    for spec in specs:
        f_smooth = _f_int(spec, "skinSmooth", skin_smooth)
        f_brighten = _f_int(spec, "faceBrighten", face_brighten)
        f_eye_enh = _f_int(spec, "eyeEnhance", eye_enhance)
        f_lip = _f_int(spec, "lipTint", lip_tint)
        f_lip_col = _f_str(spec, "lipColor", lip_color)
        f_blush = _f_int(spec, "blush", blush)
        f_blush_col = _f_str(spec, "blushColor", blush_color)
        f_eye_mk = _f_int(spec, "eyeMakeup", eye_makeup)
        f_contour = _f_int(spec, "contourHighlight", contour_highlight)
        f_brow = _f_int(spec, "browDefine", brow_define)
        f_brow_shape = _f_str(spec, "browShape", brow_shape)
        f_brow_col = _f_str(spec, "browColor", brow_color)
        f_brow_thick = _f_int(spec, "browThickness", brow_thickness, -50, 50)
        f_brow_arch = _f_int(spec, "browArch", brow_arch, -50, 50)

        f_has_makeup = f_lip > 0 or f_blush > 0 or f_eye_mk > 0 or f_contour > 0 or f_brow > 0
        skin_mask = (
            _adaptive_face_skin_mask(out, spec, protect_features=True)
            if (f_smooth > 0 or f_brighten > 0 or f_has_makeup)
            else None
        )

        if smooth_bgr is not None and f_smooth > 0 and skin_mask is not None:
            alpha = (skin_mask * (f_smooth / 100.0) * 0.84)[..., None]
            out = np.clip(
                out.astype(np.float32) * (1.0 - alpha) + smooth_bgr.astype(np.float32) * alpha,
                0,
                255,
            ).astype(np.uint8)

        if f_brighten > 0 and skin_mask is not None:
            lab = cv2.cvtColor(out, cv2.COLOR_BGR2LAB).astype(np.float32)
            lift = (f_brighten / 100.0) * 30.0
            lab[:, :, 0] = np.clip(lab[:, :, 0] + lift * skin_mask, 0, 255)
            lab[:, :, 1] = np.clip(lab[:, :, 1] + (f_brighten / 100.0) * 2.5 * skin_mask, 0, 255)
            out = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR)

        if f_has_makeup and skin_mask is not None:
            out = _apply_makeup_on_face(
                out=out,
                spec=spec,
                skin_mask=skin_mask,
                lip_tint=f_lip,
                lip_color=f_lip_col,
                blush=f_blush,
                blush_color=f_blush_col,
                eye_makeup=f_eye_mk,
                contour_highlight=f_contour,
                brow_define=f_brow,
                brow_shape=f_brow_shape,
                brow_color=f_brow_col,
                brow_thickness=f_brow_thick,
                brow_arch=f_brow_arch,
            )

        if f_eye_enh > 0 and spec.active_eyes:
            for eye in spec.active_eyes:
                ey0, ey1 = max(0, eye.y - eye.r), min(h, eye.y + eye.r)
                ex0, ex1 = max(0, eye.x - eye.r), min(w, eye.x + eye.r)
                patch = out[ey0:ey1, ex0:ex1].astype(np.float32)
                if patch.size == 0:
                    continue
                ph, pw = patch.shape[:2]
                yy, xx = np.mgrid[0:ph, 0:pw].astype(np.float32)
                dist = np.sqrt(((xx - pw * 0.5) / max(1.0, pw * 0.5)) ** 2 + ((yy - ph * 0.5) / max(1.0, ph * 0.5)) ** 2)
                soft = np.clip(1.0 - dist * dist, 0.0, 1.0)[..., None]
                blur = cv2.GaussianBlur(patch, (0, 0), 1.3)
                amt = (f_eye_enh / 100.0) * 0.85
                enhanced = np.clip(patch + (patch - blur) * amt + amt * 13.0, 0, 255)
                out[ey0:ey1, ex0:ex1] = np.clip(patch * (1.0 - soft) + enhanced * soft, 0, 255).astype(np.uint8)

    # 2. Geometric Liquify Warps (Per-face independent V-Line & eye enlarge along roll!)
    any_face_warp = any(
        _f_int(s, "faceSlim", face_slim) > 0 or _f_int(s, "eyeEnhance", eye_enhance) > 0
        for s in specs
    )
    needs_warp = any_face_warp or waist_slim > 0 or arm_slim > 0
    if needs_warp:
        grid_y, grid_x = np.mgrid[0:h, 0:w].astype(np.float32)

        for spec in specs:
            fx, fy, fw, fh = spec.x, spec.y, spec.w, spec.h
            f_slim = _f_int(spec, "faceSlim", face_slim)
            f_eye_e = _f_int(spec, "eyeEnhance", eye_enhance)
            if f_slim > 0:
                pull = (f_slim / 100.0) * fw * 0.14
                rad = math.radians(spec.roll)
                c, s = math.cos(rad), math.sin(rad)
                if spec.angle in ("front", "right_profile"):
                    p1x, p1y = _rot_pt(fx + fw * 0.10, fy + fh * 0.66, spec.cx, spec.cy, spec.roll)
                    p2x, p2y = _rot_pt(fx + fw * 0.18, fy + fh * 0.84, spec.cx, spec.cy, spec.roll)
                    _apply_local_pinch_map(grid_x, grid_y, p1x, p1y, fw * 0.30, fh * 0.30, -pull * c, -pull * s)
                    _apply_local_pinch_map(grid_x, grid_y, p2x, p2y, fw * 0.26, fh * 0.22, -pull * 0.85 * c, -pull * 0.85 * s)
                if spec.angle in ("front", "left_profile"):
                    p3x, p3y = _rot_pt(fx + fw * 0.90, fy + fh * 0.66, spec.cx, spec.cy, spec.roll)
                    p4x, p4y = _rot_pt(fx + fw * 0.82, fy + fh * 0.84, spec.cx, spec.cy, spec.roll)
                    _apply_local_pinch_map(grid_x, grid_y, p3x, p3y, fw * 0.30, fh * 0.30, +pull * c, +pull * s)
                    _apply_local_pinch_map(grid_x, grid_y, p4x, p4y, fw * 0.26, fh * 0.22, +pull * 0.85 * c, +pull * 0.85 * s)
            if f_eye_e > 0 and spec.active_eyes:
                eye_s = (f_eye_e / 100.0) * 0.085
                for eye in spec.active_eyes:
                    _apply_radial_scale_map(grid_x, grid_y, float(eye.x), float(eye.y), max(6.0, eye.r * 1.45), eye_s)

        if specs:
            s0 = specs[0]
            person_cx = s0.cx
            torso_half_w = max(w * 0.12, s0.w * 0.98)
            arm_y = min(h * 0.85, s0.y + s0.h * 1.95)
            waist_y = h * body_anchor_y
        else:
            person_cx = w * body_anchor_x
            torso_half_w = w * 0.16
            waist_y = h * body_anchor_y
            arm_y = max(h * 0.22, waist_y - h * 0.14)

        if waist_slim > 0:
            pull = (waist_slim / 100.0) * torso_half_w * 0.26
            rx = torso_half_w * 0.72
            ry = h * 0.14
            _apply_local_pinch_map(grid_x, grid_y, person_cx - torso_half_w * 0.86, waist_y, rx, ry, -pull)
            _apply_local_pinch_map(grid_x, grid_y, person_cx + torso_half_w * 0.86, waist_y, rx, ry, +pull)

        if arm_slim > 0:
            pull = (arm_slim / 100.0) * torso_half_w * 0.22
            rx = torso_half_w * 0.56
            ry = h * 0.13
            _apply_local_pinch_map(grid_x, grid_y, person_cx - torso_half_w * 1.24, arm_y, rx, ry, -pull)
            _apply_local_pinch_map(grid_x, grid_y, person_cx + torso_half_w * 1.24, arm_y, rx, ry, +pull)

        out = cv2.remap(out, grid_x, grid_y, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)

    # 3. Lower-Body Leg Lengthening
    if leg_lengthen > 0:
        split_y = int(max(h * 0.45, min(h * 0.78, h * (body_anchor_y + 0.08))))
        top_part = out[:split_y, :]
        bottom_part = out[split_y:, :]
        stretch_ratio = 1.0 + (leg_lengthen / 100.0) * 0.20
        new_bot_h = max(1, int(round(bottom_part.shape[0] * stretch_ratio)))
        stretched_bot = cv2.resize(bottom_part, (w, new_bot_h), interpolation=cv2.INTER_CUBIC)
        out = np.vstack([top_part, stretched_bot])
        h, w = out.shape[:2]

    settings.outputs_dir.mkdir(parents=True, exist_ok=True)
    out_path = settings.outputs_dir / f"{uuid4().hex[:10]}_retouch.jpg"
    cv2.imwrite(str(out_path), out, [int(cv2.IMWRITE_JPEG_QUALITY), 95])

    logger.info(
        "[Retouch+Makeup][rotated] faces=%d roll=%s smooth=%d bright=%d fslim=%d lip=%d blush=%d eyemk=%d -> %sx%s",
        len(specs),
        [round(s.roll, 1) for s in specs],
        skin_smooth,
        face_brighten,
        face_slim,
        lip_tint,
        blush,
        eye_makeup,
        w,
        h,
    )
    return RetouchResponse(
        output_url=f"/storage/outputs/{out_path.name}",
        width=w,
        height=h,
        faces_detected=len(specs),
        engine="studio-precision-retouch-makeup",
    )


async def detect_faces(image_bytes: bytes) -> FaceDetectResponse:
    return await asyncio.to_thread(detect_faces_sync, image_bytes)


async def apply_precision_retouch(**kwargs) -> RetouchResponse:
    return await asyncio.to_thread(_apply_retouch_sync, **kwargs)
