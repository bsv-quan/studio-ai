from __future__ import annotations

import asyncio
import base64
import hashlib
import io
import logging
import math
import uuid
from typing import Any

import cv2
import numpy as np
from PIL import ExifTags, Image

from app.core.config import settings

logger = logging.getLogger(__name__)
from app.schemas.director_schema import (
    CritiqueAxis,
    DirectorAnalyzePayload,
    DirectorAnalyzeResponse,
    DirectorCritiqueResponse,
    ExposureSettings,
    PhoneEquivalent,
    PhotographerFraming,
    PhotographerGuide,
    PhotographerPositioning,
    PoseGuide,
    PoseMicroCues,
    PoseOverlay,
    ReferencePhoto,
    SceneAnalysis,
    SceneAnchor,
    SceneLighting,
    ShotPlan,
    SpecialScenarioAlert,
    TopDownMap,
)

STANDARD_APERTURES = [1.2, 1.4, 1.8, 2.0, 2.8, 4.0, 5.6, 8.0, 11.0]
STANDARD_SHUTTERS = [
    (1 / 4000, "1/4000s"),
    (1 / 2000, "1/2000s"),
    (1 / 1000, "1/1000s"),
    (1 / 500, "1/500s"),
    (1 / 250, "1/250s"),
    (1 / 160, "1/160s"),
    (1 / 125, "1/125s"),
    (1 / 80, "1/80s"),
    (1 / 60, "1/60s"),
    (1 / 30, "1/30s"),
    (1 / 15, "1/15s"),
]
STANDARD_ISOS = [100, 160, 200, 320, 400, 640, 800, 1250, 1600, 3200, 6400]

VIBE_PLAN_PRESETS: dict[str, list[dict[str, str]]] = {
    "editorial": [
        {
            "plan_title": "Phương án 1 · Editorial Tạp chí nghiêng vai 45°",
            "tag": "Khuyên dùng",
            "pose_label": "Dáng Editorial thanh lịch",
            "prompt_pose": "posing gracefully at a 45-degree editorial magazine angle, composed confident expression, chic tailored outfit",
            "position": "Đứng lệch 1/3, xoay thân 45° đón ánh sáng tạo khối khuôn mặt.",
            "hands": "Một tay chạm nhẹ ve áo hoặc thả lỏng dọc thân, ngón tay duỗi tự nhiên.",
            "legs": "Dồn trọng tâm chân sau, chân trước bước lên nửa bước tạo đường chéo.",
            "head_and_gaze": "Rướn nhẹ cằm, ánh mắt sắc nét nhìn thẳng hoặc lệch ống kính 10°.",
        },
        {
            "plan_title": "Phương án 2 · Góc thấp High-Fashion tôn dáng",
            "tag": "Tạp chí",
            "pose_label": "High-Fashion góc thấp",
            "prompt_pose": "standing in a high-fashion editorial pose with one leg slightly forward, chin slightly raised, stylish outfit",
            "position": "Đứng cân đối gần trung tâm để tôn tỷ lệ chiều cao và kiến trúc nền.",
            "hands": "Một tay chống nhẹ hông hoặc đút túi, vai mở thẳng tự tin.",
            "legs": "Đứng tách nhẹ hai chân tạo dáng chữ A vững chắc, kéo dài đôi chân.",
            "head_and_gaze": "Hơi ngẩng cằm nhẹ, ánh mắt tự tin lạnh lùng chuẩn tạp chí.",
        },
        {
            "plan_title": "Phương án 3 · Editorial tương tác không gian",
            "tag": "Chiều sâu",
            "pose_label": "Tựa nhẹ Editorial",
            "prompt_pose": "leaning gently near the side furniture in a relaxed editorial portrait pose, soft gaze",
            "position": "Đứng gần điểm tựa (tường/bàn/cột) tạo bố cục có tiền cảnh và hậu cảnh.",
            "hands": "Tựa nhẹ khuỷu tay hoặc bàn tay lên điểm tựa, không đè mạnh làm gồng vai.",
            "legs": "Bắt chéo cổ chân nhẹ nhàng, giữ lưng thẳng thoải mái.",
            "head_and_gaze": "Xoay đầu 30° về phía nguồn sáng, biểu cảm điềm tĩnh.",
        },
    ],
    "natural": [
        {
            "plan_title": "Phương án 1 · Tự nhiên Hàn Quốc trong trẻo",
            "tag": "Khuyên dùng",
            "pose_label": "Dáng Hàn Quốc nhẹ nhàng",
            "prompt_pose": "standing naturally with a warm gentle Korean-style smile, casual minimalist outfit, soft relaxed posture",
            "position": "Đứng lệch nhẹ 1/3 trong vùng sáng đều, tạo cảm giác gần gũi trong trẻo.",
            "hands": "Hai tay đan nhẹ phía trước hoặc cầm hờ vật dụng nhỏ ngang eo.",
            "legs": "Đứng tự nhiên, mũi chân hơi hướng nhẹ về phía máy ảnh.",
            "head_and_gaze": "Nghiêng đầu nhẹ 10° và mỉm cười tươi tắn tự nhiên.",
        },
        {
            "plan_title": "Phương án 2 · Khoảnh khắc đời thường gần gũi",
            "tag": "Đời thường",
            "pose_label": "Cười tự nhiên không gượng",
            "prompt_pose": "casual candid everyday pose laughing softly while looking slightly aside, cozy minimalist clothing",
            "position": "Đứng thoải mái trong khoảng trống tự nhiên của căn phòng/không gian.",
            "hands": "Một tay vén nhẹ tóc hoặc chỉnh cổ áo tạo chuyển động đời thường.",
            "legs": "Trọng tâm dồn nhẹ một bên, dáng đứng thả lỏng hoàn toàn.",
            "head_and_gaze": "Ánh mắt nhìn sang bên như đang trò chuyện, nụ cười tự nhiên.",
        },
        {
            "plan_title": "Phương án 3 · Ngoái nhìn nhẹ nhàng (Candid)",
            "tag": "Tự nhiên",
            "pose_label": "Ngoái nhìn qua vai",
            "prompt_pose": "gentle over-the-shoulder pose turning back with a soft natural smile, casual light-toned outfit",
            "position": "Xoay lưng 3/4 về phía máy ảnh, tạo chiều sâu tự nhiên với hậu cảnh.",
            "hands": "Hai tay thả lỏng tự nhiên theo nhịp đứng.",
            "legs": "Bước nhẹ một chân lên trước như đang di chuyển chậm.",
            "head_and_gaze": "Ngoái đầu nhìn lại qua vai, ánh mắt ấm áp.",
        },
    ],
    "poetic": [
        {
            "plan_title": "Phương án 1 · Nàng thơ đón ánh sáng mềm",
            "tag": "Khuyên dùng",
            "pose_label": "Nàng thơ dịu dàng",
            "prompt_pose": "soft poetic dreamy pose with gentle posture, wearing flowing feminine outfit, serene expression",
            "position": "Đứng gần vùng ánh sáng dịu nhất (cửa sổ/ánh nắng xiên) để tạo chất thơ.",
            "hands": "Một tay đưa nhẹ lên gần má hoặc chạm hờ vào vai/tóc đầy mềm mại.",
            "legs": "Đứng khép nhẹ, hơi nghiêng hông tạo đường cong mềm mại.",
            "head_and_gaze": "Hơi cúi nhẹ ánh mắt hoặc nhìn mơ màng ra hướng ánh sáng.",
        },
        {
            "plan_title": "Phương án 2 · Dáng nghiêng mơ màng (Film)",
            "tag": "Chất Film",
            "pose_label": "Góc nghiêng Nàng thơ",
            "prompt_pose": "dreamy side-profile poetic pose gazing softly into the distance, vintage film aesthetic, soft dress",
            "position": "Đứng chếch 60° so với máy ảnh để bắt trọn đường nét góc nghiêng.",
            "hands": "Hai tay đặt nhẹ phía trước hoặc nâng nhẹ tà áo/váy.",
            "legs": "Bước chậm một bước nhỏ tạo độ bay tự nhiên cho trang phục.",
            "head_and_gaze": "Xoay nghiêng mặt 60°, thả lỏng môi, ánh mắt mơ màng.",
        },
        {
            "plan_title": "Phương án 3 · Xoay nhẹ dịu dàng trong không gian",
            "tag": "Thơ mộng",
            "pose_label": "Chuyển động mềm mại",
            "prompt_pose": "delicate candid turning motion pose with soft smile, poetic romantic film photography style",
            "position": "Đứng ở khoảng trống rộng vừa đủ để xoay nhẹ người tự nhiên.",
            "hands": "Mở nhẹ cổ tay thả lỏng, tránh nắm chặt bàn tay.",
            "legs": "Xoay nhẹ gót chân tạo cảm giác bồng bềnh thanh thoát.",
            "head_and_gaze": "Nhìn thoáng qua ống kính với nụ cười mỉm dịu dàng.",
        },
    ],
    "street": [
        {
            "plan_title": "Phương án 1 · Street Style góc thấp cá tính",
            "tag": "Khuyên dùng",
            "pose_label": "Street cá tính",
            "prompt_pose": "cool confident street style pose with hands in pockets, trendy streetwear outfit, relaxed swagger",
            "position": "Đứng lệch 1/3, hướng máy từ góc thấp nhẹ để tăng vẻ năng động.",
            "hands": "Đút hờ hai tay vào túi quần/áo khoác hoặc một tay chỉnh kính/mũ.",
            "legs": "Đứng rộng vai nhẹ hoặc đặt một chân lên trước đầy cá tính.",
            "head_and_gaze": "Hơi hạ cằm nhìn thẳng ống kính với thần thái tự tin.",
        },
        {
            "plan_title": "Phương án 2 · Bước sải năng động (Street Motion)",
            "tag": "Năng động",
            "pose_label": "Sải bước Street",
            "prompt_pose": "dynamic street style walking stride pose mid-step, trendy urban fashion outfit, energetic candid vibe",
            "position": "Sải bước tự nhiên chéo qua khung hình, chừa khoảng trống phía trước.",
            "hands": "Đánh tay tự nhiên theo nhịp bước hoặc một tay cầm túi/áo khoác.",
            "legs": "Bước sải dứt khoát, chụp liên tiếp để bắt khoảnh khắc đẹp nhất.",
            "head_and_gaze": "Nhìn thẳng về phía trước hoặc liếc nhẹ sang ống kính.",
        },
        {
            "plan_title": "Phương án 3 · Tựa tường phóng khoáng",
            "tag": "Phóng khoáng",
            "pose_label": "Tựa lưng Street",
            "prompt_pose": "relaxed cool leaning pose with one shoulder back and ankles crossed, streetwear look",
            "position": "Tựa nhẹ một bên vai vào tường/cột gần nhất trong khung hình.",
            "hands": "Khoanh tay nhẹ hoặc một tay đút túi, vai thả lỏng.",
            "legs": "Một chân đứng thẳng, chân kia gác nhẹ cổ chân tạo dáng thoải mái.",
            "head_and_gaze": "Nghiêng đầu nhẹ nhìn lệch khỏi máy ảnh.",
        },
    ],
    "moody": [
        {
            "plan_title": "Phương án 1 · Moody Điện ảnh tương phản sâu",
            "tag": "Khuyên dùng",
            "pose_label": "Moody Điện ảnh",
            "prompt_pose": "cinematic moody contemplative pose with half-lit face, dark minimalist outfit, deep emotional atmosphere",
            "position": "Đứng nơi ánh sáng chiếu xiên một bên mặt tạo mảng sáng tối giàu cảm xúc.",
            "hands": "Một tay đặt nhẹ gần cằm hoặc cổ áo, động tác chậm rãi tinh tế.",
            "legs": "Đứng tĩnh vững chắc, tạo cảm giác trầm lắng điện ảnh.",
            "head_and_gaze": "Ánh mắt nhìn xa xăm về vùng tối hoặc cửa sổ, biểu cảm sâu lắng.",
        },
        {
            "plan_title": "Phương án 2 · Góc nghiêng Side Profile sâu lắng",
            "tag": "Nghệ thuật",
            "pose_label": "Side Profile Moody",
            "prompt_pose": "dramatic 75-degree side-profile moody portrait pose, artistic stillness, dark stylish outfit",
            "position": "Đứng chếch 75°–90° tận dụng đường viền sáng tách khỏi nền tối.",
            "hands": "Tách nhẹ tay khỏi thân để đường nét hình thể hiện rõ.",
            "legs": "Đứng thẳng tự nhiên, hơi xoay hông theo hướng ánh sáng.",
            "head_and_gaze": "Góc nghiêng rõ sống mũi và đường hàm, ánh mắt trầm tư.",
        },
        {
            "plan_title": "Phương án 3 · Tĩnh lặng kể chuyện (Cinematic)",
            "tag": "Phim ảnh",
            "pose_label": "Cinematic tĩnh lặng",
            "prompt_pose": "quiet cinematic storytelling pose standing thoughtfully in the room, subtle dramatic lighting",
            "position": "Đặt chủ thể nhỏ gọn trong không gian rộng để tăng cảm giác điện ảnh.",
            "hands": "Buông lỏng tự nhiên hoặc đan nhẹ phía sau lưng.",
            "legs": "Đứng yên tự nhiên, giữ trục thẳng đứng.",
            "head_and_gaze": "Hơi cúi đầu nhẹ hoặc nhìn nghiêng khỏi khung hình.",
        },
    ],
}

async def _generate_openai_scene_pose(
    image_bytes: bytes,
    prompt: str,
) -> str | None:
    """Use OpenAI Image Edit API with persistent disk cache (SHA-256 of image + prompt)."""
    if settings.ai_mode != "openai" or not settings.openai_api_key:
        return None
    try:
        # Persistent cache key based on image bytes + prompt + model
        cache_hash = hashlib.sha256(
            image_bytes + b"::" + prompt.encode("utf-8") + b"::" + settings.openai_image_model.encode("utf-8")
        ).hexdigest()[:16]
        settings.outputs_dir.mkdir(parents=True, exist_ok=True)
        out_name = f"dir_pose_{cache_hash}.jpg"
        out_path = settings.outputs_dir / out_name
        if out_path.exists() and out_path.stat().st_size > 0:
            logger.info("AI Director pose cache HIT: %s", out_name)
            return f"/storage/outputs/{out_name}"

        from openai import AsyncOpenAI

        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        pil_img.thumbnail((1024, 1024))
        buf = io.BytesIO()
        pil_img.save(buf, format="PNG")
        buf.seek(0)
        buf.name = "scene.png"

        client = AsyncOpenAI(api_key=settings.openai_api_key)
        result = await client.images.edit(
            model=settings.openai_image_model,
            image=buf,
            prompt=prompt,
            size="1024x1024",
        )
        b64_img = result.data[0].b64_json if result.data else None
        if not b64_img:
            return None

        raw = base64.b64decode(b64_img)
        Image.open(io.BytesIO(raw)).convert("RGB").save(out_path, format="JPEG", quality=90)
        logger.info("AI Director pose generated & cached: %s", out_name)
        return f"/storage/outputs/{out_name}"
    except Exception as exc:
        logger.warning("OpenAI scene pose edit failed: %s", exc)
        return None


async def _generate_ai_pose_for_plan(
    image_bytes: bytes,
    scene_desc: str,
    vibe: str,
    subject_count: str,
    framing: str,
    plan_index: int,
) -> list[ReferencePhoto]:
    """Generate 1 tailored OpenAI pose-on-scene photo matching the exact vibe + shot plan (cached on disk)."""
    presets = VIBE_PLAN_PRESETS.get(vibe, VIBE_PLAN_PRESETS["editorial"])
    preset = presets[plan_index % len(presets)]

    subject_en = (
        "a stylish young Asian couple"
        if subject_count == "couple"
        else "a group of 3 stylish young friends"
        if subject_count == "group"
        else "a stylish young Asian woman"
    )
    extra_hint = f" ({scene_desc.strip()})" if scene_desc.strip() else ""

    scale_rules = (
        "STRICT REAL-WORLD HUMAN SCALE & PERSPECTIVE: "
        "Calibrate the person's height accurately (~162-168cm tall) relative to surrounding furniture, bookshelves, tables, benches, doors, and trees in the room — "
        "NEVER make the person oversized or giant. "
        "Position them standing naturally on the floor slightly to the side (not blocking the main centerpiece object), "
        "with feet firmly grounded on the floor plane, accurate vanishing-point perspective, and soft realistic contact shadows on the floor. "
        "Keep the exact background, lighting, and all existing objects 100% unchanged, photorealistic, no text."
    )

    prompt = (
        f"Naturally add {subject_en} {preset['prompt_pose']} beside the main background feature{extra_hint}. "
        f"{scale_rules}"
    )

    edited_url = await _generate_openai_scene_pose(image_bytes, prompt)
    if not edited_url:
        return []
    return [
        ReferencePhoto(
            id=f"openai_pose_{vibe}_{plan_index}_{uuid.uuid4().hex[:5]}",
            image_url=edited_url,
            title=preset["pose_label"],
            pose_tip=preset["position"],
            source_name="OpenAI Pose",
            source_url=edited_url,
        )
    ]


def _nearest_value(val: float, choices: list[float]) -> float:
    return min(choices, key=lambda c: abs(c - val))


def _nearest_shutter(val: float) -> tuple[float, str]:
    return min(STANDARD_SHUTTERS, key=lambda item: abs(math.log2(max(val, 1e-4)) - math.log2(item[0])))


def _nearest_iso(val: float) -> int:
    clamped = max(100.0, min(6400.0, val))
    return min(STANDARD_ISOS, key=lambda c: abs(c - clamped))


def _extract_exif_ev(img: Image.Image) -> tuple[bool, float | None, str | None]:
    """Extract FNumber, ExposureTime, ISO from EXIF and compute EV100."""
    try:
        exif_raw = img.getexif()
        if not exif_raw:
            return False, None, None
        tag_map = {ExifTags.TAGS.get(k, str(k)): v for k, v in exif_raw.items()}
        # Also inspect Exif SubIFD (0x8769)
        if 0x8769 in exif_raw:
            sub_ifd = exif_raw.get_ifd(0x8769)
            for k, v in sub_ifd.items():
                tag_map[ExifTags.TAGS.get(k, str(k))] = v

        fnumber = tag_map.get("FNumber")
        exposure_time = tag_map.get("ExposureTime")
        iso = tag_map.get("ISOSpeedRatings") or tag_map.get("PhotographicSensitivity")

        if isinstance(iso, (list, tuple)) and iso:
            iso = iso[0]

        if fnumber and exposure_time and iso:
            n_val = float(fnumber)
            t_val = float(exposure_time)
            iso_val = float(iso)
            if n_val > 0 and t_val > 0 and iso_val > 0:
                ev100 = math.log2((n_val ** 2) / t_val) - math.log2(iso_val / 100.0)
                shutter_str = f"1/{round(1 / t_val)}s" if t_val < 1 else f"{t_val:.1f}s"
                summary = f"f/{n_val:.1f} · {shutter_str} · ISO {int(iso_val)}"
                return True, round(ev100, 2), summary
    except Exception:
        pass
    return False, None, None


def _analyze_image_telemetry(image_bytes: bytes) -> dict[str, Any]:
    pil_img = Image.open(io.BytesIO(image_bytes))
    exif_detected, exif_ev, exif_summary = _extract_exif_ev(pil_img)

    rgb = pil_img.convert("RGB")
    rgb.thumbnail((960, 960))
    arr = np.array(rgb, dtype=np.uint8)
    bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    h, w = gray.shape
    mean_luma = float(np.mean(gray))
    std_luma = float(np.std(gray))
    dark_ratio = float(np.mean(gray < 45))
    bright_ratio = float(np.mean(gray > 225))

    # Left vs Right brightness to infer main light direction
    left_mean = float(np.mean(gray[:, : w // 2]))
    right_mean = float(np.mean(gray[:, w // 2 :]))
    top_mean = float(np.mean(gray[: h // 3, :]))
    diff_lr = left_mean - right_mean

    if bright_ratio > 0.14 and top_mean > mean_luma + 28:
        light_dir = "backlight_top"
        light_dir_label = "Ngược sáng mạnh từ phía sau/trên"
        light_deg = 180
    elif diff_lr > 12:
        light_dir = "front_left_45"
        light_dir_label = "Ánh sáng xiên từ bên trái (45°)"
        light_deg = -45
    elif diff_lr < -12:
        light_dir = "front_right_45"
        light_dir_label = "Ánh sáng xiên từ bên phải (45°)"
        light_deg = 45
    else:
        light_dir = "front_soft"
        light_dir_label = "Ánh sáng đều phía trước"
        light_deg = 0

    # Estimate color temperature from R/B ratio
    r_mean = float(np.mean(arr[:, :, 0])) + 1e-5
    b_mean = float(np.mean(arr[:, :, 2])) + 1e-5
    rb_ratio = r_mean / b_mean
    if rb_ratio > 1.25:
        color_temp_k = 4600
    elif rb_ratio < 0.88:
        color_temp_k = 6200
    else:
        color_temp_k = 5500

    # Dynamic range classification
    if dark_ratio > 0.18 and bright_ratio > 0.12:
        dynamic_range = "high"
    elif std_luma < 38:
        dynamic_range = "low"
    else:
        dynamic_range = "medium"

    # Estimate EV if EXIF missing
    if exif_ev is not None:
        # Adjust EV based on whether test shot is under/overexposed
        luma_offset_stops = (mean_luma - 122.0) / 48.0
        measured_ev = round(max(1.0, min(15.5, exif_ev + luma_offset_stops)), 2)
    else:
        # Map mean_luma [20..230] roughly to EV [3.5..13.5]
        measured_ev = round(max(2.5, min(14.0, 2.5 + (mean_luma / 255.0) * 11.5)), 2)

    is_night = measured_ev < 5.2 or dark_ratio > 0.55
    is_backlight = dynamic_range == "high" and bright_ratio > 0.12

    return {
        "exif_detected": exif_detected,
        "exif_summary": exif_summary,
        "measured_ev": measured_ev,
        "mean_luma": mean_luma,
        "dark_ratio": dark_ratio,
        "bright_ratio": bright_ratio,
        "dynamic_range": dynamic_range,
        "light_dir": light_dir,
        "light_dir_label": light_dir_label,
        "light_deg": light_deg,
        "color_temp_k": color_temp_k,
        "is_night": is_night,
        "is_backlight": is_backlight,
        "aspect_ratio": round(w / max(h, 1), 2),
    }


def _solve_exposure(
    measured_ev: float,
    focal_mm: int,
    max_aperture: float,
    shot_goal: str,
    use_flash: bool,
    is_night: bool,
    is_backlight: bool,
    color_temp_k: int,
    mode: str = "balanced",
) -> tuple[ExposureSettings, PhoneEquivalent]:
    """Compute physically consistent (Aperture, Shutter, ISO) from measured EV100."""
    # Target Aperture
    if mode == "deep_context" or shot_goal == "deep_context":
        target_f = max(max_aperture, 4.0 if not is_night else 2.8)
        ap_reason = "Khép khẩu vừa phải để giữ rõ cả chủ thể lẫn kiến trúc bối cảnh phía sau."
    elif mode == "silhouette":
        target_f = max(max_aperture, 4.0)
        ap_reason = "Khép khẩu f/4.0 giúp viền bóng đen (silhouette) sắc nét và nền trời chi tiết."
    else:
        target_f = max(max_aperture, 1.8 if max_aperture <= 1.8 else max_aperture)
        ap_reason = "Mở khẩu lớn để tách chủ thể khỏi hậu cảnh mượt mà và thu nhiều ánh sáng."

    aperture_val = _nearest_value(target_f, [a for a in STANDARD_APERTURES if a >= max_aperture] or [max_aperture])

    # Target Shutter
    min_handheld = 1.0 / max(60.0, focal_mm * 1.5)
    if use_flash and is_night:
        shutter_val, shutter_str = (1 / 30, "1/30s")
        sh_reason = "Slow Sync Flash: tốc chậm lấy ánh đèn hậu cảnh, tia flash đóng băng sắc nét mẫu."
    elif shot_goal == "motion_blur" or mode == "motion_blur":
        shutter_val, shutter_str = (1 / 30, "1/30s")
        sh_reason = "Tốc độ chậm tạo hiệu ứng chuyển động mờ (motion blur) giàu cảm xúc đường phố."
    elif shot_goal == "motion_freeze":
        shutter_val, shutter_str = _nearest_shutter(min(min_handheld, 1 / 500))
        sh_reason = "Tốc độ cao đóng băng hoàn toàn bước chân, tà váy và tóc bay."
    elif is_night:
        shutter_val, shutter_str = _nearest_shutter(min(min_handheld, 1 / 80))
        sh_reason = "Giữ ngưỡng chống rung tối thiểu; ưu tiên tăng ISO để ảnh không bị nhòe."
    else:
        shutter_val, shutter_str = _nearest_shutter(min(min_handheld, 1 / 250))
        sh_reason = f"Đủ nhanh chống rung tay ở tiêu cự {focal_mm}mm và bắt trọn biểu cảm tự nhiên."

    # EV compensation & metering
    if mode == "silhouette":
        ev_comp = "-1.7"
        metering = "Đo sáng điểm (Spot) vào vùng trời sáng"
        effective_ev = measured_ev + 1.7
    elif is_backlight:
        ev_comp = "+0.7"
        metering = "Đo sáng điểm (Spot) vào khuôn mặt mẫu"
        effective_ev = measured_ev - 0.7
    elif mode == "moody":
        ev_comp = "-0.5"
        metering = "Đo sáng trung tâm (Center-Weighted)"
        effective_ev = measured_ev + 0.5
    else:
        ev_comp = "0.0"
        metering = "Đo sáng đa vùng (Evaluative / Matrix)"
        effective_ev = measured_ev

    # Solve ISO: EV100 = log2(N^2 / t) - log2(ISO / 100) => ISO = 100 * (N^2 / t) / 2^EV100
    raw_iso = 100.0 * ((aperture_val ** 2) / shutter_val) / (2.0 ** effective_ev)
    if use_flash and is_night:
        raw_iso = min(raw_iso, 800.0)
    iso_val = _nearest_iso(raw_iso)

    if iso_val <= 200:
        iso_reason = "Ánh sáng tốt, giữ ISO thấp nhất để ảnh trong trẻo và dải tương phản rộng."
    elif iso_val <= 800:
        iso_reason = "Mức ISO cân bằng, giữ chi tiết vùng tối tốt mà vẫn hạn chế nhiễu hạt."
    else:
        iso_reason = "Bối cảnh thiếu sáng, đẩy ISO để bảo toàn tốc độ màn trập chống rung."

    flash_note = None
    if use_flash:
        if is_night:
            flash_note = "Bật Flash TTL (-0.3 EV) hoặc đánh Bounce lên tường/trần gần nhất, giữ khoảng cách >1.5m."
        else:
            flash_note = "Dùng Fill Flash nhẹ (-1.0 EV) để bù sáng mềm cho khuôn mặt và tạo catchlight mắt."

    # Phone equivalent
    if focal_mm <= 26:
        phone_lens = "0.5x – 1x"
    elif focal_mm <= 45:
        phone_lens = "1x – 1.5x"
    elif focal_mm <= 75:
        phone_lens = "2x Tele"
    else:
        phone_lens = "3x Tele"

    phone_mode = "Portrait (f/2.8)" if aperture_val <= 2.8 else "Photo chuẩn"
    if is_night and not use_flash:
        phone_mode = "Night Mode (Giữ chắc tay 1–2s)"
    elif use_flash:
        phone_mode = "Flash On + Live Photo tắt"

    phone_eq = PhoneEquivalent(
        lens=phone_lens,
        mode=phone_mode,
        ev_slider=f"EV {ev_comp}",
        tip="Chạm giữ vào mặt mẫu để khóa nét (AE/AF Lock) rồi kéo thanh mặt trời theo mức EV.",
    )

    exposure = ExposureSettings(
        aperture=f"f/{aperture_val:.1f}",
        aperture_reason=ap_reason,
        shutter_speed=shutter_str,
        shutter_reason=sh_reason,
        iso=iso_val,
        iso_reason=iso_reason,
        ev_compensation=ev_comp,
        white_balance_k=color_temp_k,
        metering_mode=metering,
        flash_note=flash_note,
    )
    return exposure, phone_eq


async def analyze_scene_for_director(
    image_bytes: bytes,
    payload: DirectorAnalyzePayload,
) -> DirectorAnalyzeResponse:
    telemetry = _analyze_image_telemetry(image_bytes)
    gear = payload.gear
    ctx = payload.context

    is_night = telemetry["is_night"]
    is_backlight = telemetry["is_backlight"]
    light_deg = telemetry["light_deg"]

    # Special scenario detection
    if gear.use_flash and is_night:
        special = SpecialScenarioAlert(
            code="flash_slow_sync",
            title="Chế độ Đêm + Đèn Flash (Slow Sync)",
            summary="Phát hiện ánh sáng yếu kết hợp bật Flash — tối ưu kỹ thuật tốc chậm lấy nền đêm + flash đóng băng mẫu.",
            tips=[
                "Giữ khoảng cách tối thiểu 1.5m để tránh cháy sáng mặt mẫu.",
                "Nhắc mẫu hơi nghiêng mặt 15° để tránh bóng dầu và mắt đỏ.",
                "Nếu ở trong nhà có trần sáng, hướng đèn lên trần (Bounce Flash).",
            ],
        )
    elif is_night:
        special = SpecialScenarioAlert(
            code="night_low_light",
            title="Cảnh báo Chụp đêm / Thiếu sáng",
            summary=f"Độ sáng môi trường thấp (EV {telemetry['measured_ev']}). Hệ thống ưu tiên giữ tốc độ chống rung và tận dụng nguồn sáng gần nhất.",
            tips=[
                "Đưa mẫu đứng gần nguồn sáng thực tế (đèn đường, biển hiệu, tủ kính) để hắt sáng tự nhiên lên mặt.",
                "Chọn dáng tĩnh có điểm tựa (tựa tường/lan can) để tránh mờ chuyển động.",
                "Ưu tiên tăng ISO thay vì hạ tốc độ xuống dưới 1/60s khi cầm tay.",
            ],
        )
    elif is_backlight:
        special = SpecialScenarioAlert(
            code="backlight_high_dr",
            title="Phát hiện Ngược sáng / Tương phản cao",
            summary="Chênh lệch sáng tối giữa hậu cảnh và chủ thể lớn. Đã tạo sẵn cả phương án Giữ rõ mặt mẫu (Dreamy) và Bóng đen (Silhouette).",
            tips=[
                "Chuyển sang đo sáng điểm (Spot Metering) vào khuôn mặt mẫu nếu muốn giữ rõ nét mặt.",
                "Xoay góc máy nhẹ để ánh sáng lọt qua viền tóc (Rim Light), tránh chiếu thẳng gây lóa ống kính.",
            ],
        )
    else:
        special = SpecialScenarioAlert(
            code="balanced",
            title="Ánh sáng cân bằng — Lý tưởng để sáng tạo",
            summary=f"Độ sáng ổn định (EV {telemetry['measured_ev']}), {telemetry['light_dir_label'].lower()}.",
            tips=[
                "Tận dụng hướng sáng xiên để tạo khối khuôn mặt tự nhiên.",
                "Thử cả góc ngang mắt (Editorial) và góc thấp (kéo dài tỷ lệ cơ thể).",
            ],
        )

    props_text = (
        f"Tận dụng đạo cụ ({', '.join(ctx.props)}) đặt tự nhiên ngang ngực hoặc cầm hờ."
        if ctx.props
        else "Thả lỏng ngón tay, một tay chạm nhẹ cổ áo/tóc hoặc đút hờ túi quần để tránh đơ."
    )

    subject_label = (
        "cặp đôi đứng sát vai, một người xoay nhẹ nhìn người kia"
        if ctx.subject_count == "couple"
        else "nhóm xếp theo hình tam giác so le độ cao, người trước hơi nghiêng vai"
        if ctx.subject_count == "group"
        else "đứng lệch trục 1/3, xoay thân 45° hướng về phía nguồn sáng"
    )

    # Plan 1: Primary Recommended Plan
    exp1, phone1 = _solve_exposure(
        measured_ev=telemetry["measured_ev"],
        focal_mm=gear.lens_focal_mm,
        max_aperture=gear.lens_max_aperture,
        shot_goal=ctx.shot_goal,
        use_flash=gear.use_flash,
        is_night=is_night,
        is_backlight=is_backlight,
        color_temp_k=telemetry["color_temp_k"],
        mode="balanced",
    )

    plan1_pose_id = "couple_candid" if ctx.subject_count == "couple" else "standing_editorial"
    anchor_x_1 = 0.62 if light_deg < 0 else 0.38
    comp_rule_1 = "rule_of_thirds_right" if anchor_x_1 > 0.5 else "rule_of_thirds_left"

    effective_hint = ctx.scene_hint.strip()
    vibe_presets = VIBE_PLAN_PRESETS.get(ctx.vibe, VIBE_PLAN_PRESETS["editorial"])
    p1, p2, p3 = vibe_presets[0], vibe_presets[1], vibe_presets[2]

    # Generate 1 tailored AI pose photo per plan (3 plans = 3 distinct cached photos in parallel)
    refs1, refs2, refs3 = await asyncio.gather(
        _generate_ai_pose_for_plan(image_bytes, effective_hint, ctx.vibe, ctx.subject_count, ctx.framing, 0),
        _generate_ai_pose_for_plan(image_bytes, effective_hint, ctx.vibe, ctx.subject_count, ctx.framing, 1),
        _generate_ai_pose_for_plan(image_bytes, effective_hint, ctx.vibe, ctx.subject_count, ctx.framing, 2),
    )
    q1 = q2 = q3 = ""

    plan1 = ShotPlan(
        id=f"plan_{ctx.vibe}_1",
        title=p1["plan_title"],
        tag=p1["tag"],
        pose_guide=PoseGuide(
            pose_id=plan1_pose_id,
            pose_label=p1["pose_label"],
            overlay=PoseOverlay(anchor_x=anchor_x_1, anchor_y=0.56, scale=0.72, flip_horizontal=light_deg > 0),
            micro_cues=PoseMicroCues(
                position=p1["position"],
                hands=p1["hands"],
                legs=p1["legs"],
                head_and_gaze=p1["head_and_gaze"],
            ),
            reference_photos=refs1,
            search_query=q1,
        ),
        photographer_guide=PhotographerGuide(
            positioning=PhotographerPositioning(
                distance_meters=2.2 if ctx.framing == "half_body" else (3.2 if ctx.framing == "full_body" else 1.2),
                camera_height="eye_level",
                camera_height_label="Ngang tầm mắt",
                camera_height_note="Giữ máy ngang tầm mắt mẫu giúp tỷ lệ khuôn mặt chuẩn xác, không bị méo góc.",
                angle_note="Đứng lệch nhẹ 15° so với trục thẳng để lấy chiều sâu hậu cảnh.",
                top_down_map=TopDownMap(light_angle_deg=light_deg, subject_facing_deg=light_deg // 2, camera_angle_deg=15),
            ),
            framing=PhotographerFraming(
                recommended_focal_mm=gear.lens_focal_mm,
                composition_rule=comp_rule_1,
                composition_label="Bố cục 1/3 lệch phải" if comp_rule_1 == "rule_of_thirds_right" else "Bố cục 1/3 lệch trái",
                aspect_ratio="4:5",
            ),
            exposure=exp1,
            phone_equivalent=phone1,
        ),
    )

    # Plan 2: Creative / Backlight Silhouette or Moody Street
    mode2 = "silhouette" if is_backlight else "moody"
    exp2, phone2 = _solve_exposure(
        measured_ev=telemetry["measured_ev"],
        focal_mm=min(gear.lens_focal_mm, 35) if gear.device_type == "camera" else 28,
        max_aperture=gear.lens_max_aperture,
        shot_goal="deep_context",
        use_flash=gear.use_flash,
        is_night=is_night,
        is_backlight=is_backlight,
        color_temp_k=max(4800, telemetry["color_temp_k"] - 200),
        mode=mode2,
    )

    plan2 = ShotPlan(
        id=f"plan_{ctx.vibe}_2",
        title=p2["plan_title"],
        tag=p2["tag"],
        pose_guide=PoseGuide(
            pose_id="silhouette_profile" if is_backlight else "leaning_wall",
            pose_label=p2["pose_label"],
            overlay=PoseOverlay(anchor_x=0.5, anchor_y=0.58, scale=0.76, flip_horizontal=False),
            micro_cues=PoseMicroCues(
                position=p2["position"],
                hands=p2["hands"],
                legs=p2["legs"],
                head_and_gaze=p2["head_and_gaze"],
            ),
            reference_photos=refs2,
            search_query=q2,
        ),
        photographer_guide=PhotographerGuide(
            positioning=PhotographerPositioning(
                distance_meters=3.0,
                camera_height="low_angle",
                camera_height_label="Góc thấp ngang eo",
                camera_height_note="Hạ máy ngang thắt lưng và hơi ngước lên 10° để kéo dài đôi chân và lấy trọn hậu cảnh.",
                angle_note="Căn trục đối xứng hoặc đường dẫn từ hai bên hội tụ vào chủ thể.",
                top_down_map=TopDownMap(light_angle_deg=light_deg, subject_facing_deg=60, camera_angle_deg=0),
            ),
            framing=PhotographerFraming(
                recommended_focal_mm=min(gear.lens_focal_mm, 35),
                composition_rule="center_symmetry",
                composition_label="Đối xứng trung tâm",
                aspect_ratio="4:5",
            ),
            exposure=exp2,
            phone_equivalent=phone2,
        ),
    )

    # Plan 3: Candid Walking / Storytelling
    exp3, phone3 = _solve_exposure(
        measured_ev=telemetry["measured_ev"],
        focal_mm=gear.lens_focal_mm,
        max_aperture=gear.lens_max_aperture,
        shot_goal="motion_blur" if (ctx.vibe == "street" and not is_night) else "shallow_dof",
        use_flash=gear.use_flash,
        is_night=is_night,
        is_backlight=is_backlight,
        color_temp_k=telemetry["color_temp_k"],
        mode="deep_context",
    )

    plan3 = ShotPlan(
        id=f"plan_{ctx.vibe}_3",
        title=p3["plan_title"],
        tag=p3["tag"],
        pose_guide=PoseGuide(
            pose_id="walking_street",
            pose_label=p3["pose_label"],
            overlay=PoseOverlay(anchor_x=0.42, anchor_y=0.58, scale=0.68, flip_horizontal=False),
            micro_cues=PoseMicroCues(
                position=p3["position"],
                hands=p3["hands"],
                legs=p3["legs"],
                head_and_gaze=p3["head_and_gaze"],
            ),
            reference_photos=refs3,
            search_query=q3,
        ),
        photographer_guide=PhotographerGuide(
            positioning=PhotographerPositioning(
                distance_meters=3.5,
                camera_height="waist_level",
                camera_height_label="Ngang ngực / eo",
                camera_height_note="Giữ máy ngang ngực và lia nhẹ theo nhịp bước của mẫu (chế độ lấy nét liên tục AF-C).",
                angle_note="Chừa khoảng trống (lead room) phía trước hướng mẫu đang bước tới.",
                top_down_map=TopDownMap(light_angle_deg=light_deg, subject_facing_deg=-25, camera_angle_deg=-10),
            ),
            framing=PhotographerFraming(
                recommended_focal_mm=gear.lens_focal_mm,
                composition_rule="leading_lines",
                composition_label="Đường dẫn & Khoảng thở",
                aspect_ratio="3:2",
            ),
            exposure=exp3,
            phone_equivalent=phone3,
        ),
    )

    env_desc = (
        f"Bối cảnh ánh sáng {'yếu/đêm' if is_night else ('ngược sáng tương phản cao' if is_backlight else 'tự nhiên cân bằng')} · "
        f"{telemetry['light_dir_label']} · Nhiệt độ màu ~{telemetry['color_temp_k']}K."
    )

    scene = SceneAnalysis(
        environment=env_desc,
        exif_detected=telemetry["exif_detected"],
        exif_summary=telemetry["exif_summary"],
        measured_ev=telemetry["measured_ev"],
        exposure_confidence="high" if telemetry["exif_detected"] else "estimated",
        lighting=SceneLighting(
            direction=telemetry["light_dir"],
            direction_label=telemetry["light_dir_label"],
            quality="soft_diffused" if telemetry["dynamic_range"] != "high" else "hard_contrast",
            color_temp_k=telemetry["color_temp_k"],
            dynamic_range=telemetry["dynamic_range"],
            brightness_score=round(telemetry["mean_luma"] / 25.5, 1),
        ),
        anchors=[
            SceneAnchor(label="Vùng đặt chủ thể tối ưu", bbox=[anchor_x_1 - 0.15, 0.2, 0.3, 0.65]),
        ],
        special_scenario=special,
    )

    return DirectorAnalyzeResponse(
        request_id=f"dir_{uuid.uuid4().hex[:8]}",
        engine_mode="vision_hybrid" if settings.ai_mode == "openai" else "local_fallback",
        scene_analysis=scene,
        shot_plans=[plan1, plan2, plan3],
    )


async def critique_shot_with_ai(
    image_bytes: bytes,
    plan_title: str | None = None,
) -> DirectorCritiqueResponse:
    """Evaluate a captured photo on 4 axes using OpenCV telemetry + actionable retake tips."""
    pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    pil_img.thumbnail((960, 960))
    arr = np.array(pil_img, dtype=np.uint8)
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)

    # 1. Sharpness (Laplacian variance)
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    sharp_score = round(min(9.8, max(4.5, 4.5 + math.log1p(lap_var) * 0.85)), 1)

    # 2. Lighting & Exposure
    mean_luma = float(np.mean(gray))
    dark_clip = float(np.mean(gray < 18))
    bright_clip = float(np.mean(gray > 242))
    luma_penalty = abs(mean_luma - 125.0) / 35.0
    clip_penalty = (dark_clip + bright_clip) * 6.0
    light_score = round(min(9.7, max(4.2, 9.4 - luma_penalty - clip_penalty)), 1)

    # 3. Composition (center/thirds contrast balance)
    h, w = gray.shape
    center_std = float(np.std(gray[h // 4 : (3 * h) // 4, w // 4 : (3 * w) // 4]))
    edge_std = float(np.std(gray[: h // 5, :])) + 1e-5
    comp_score = round(min(9.5, max(5.5, 7.2 + min(2.0, (center_std / max(edge_std, 15.0)) * 0.9))), 1)

    # 4. Pose & Presence (derived heuristic balanced with clarity & framing)
    pose_score = round(min(9.5, max(6.0, (comp_score * 0.5 + sharp_score * 0.5))), 1)

    overall = round((sharp_score + light_score + comp_score + pose_score) / 4.0, 1)

    retake_actions: list[str] = []
    if mean_luma < 85:
        retake_actions.append("Ảnh đang hơi tối — tấm sau tăng EV +0.7 hoặc đẩy ISO lên thêm 1 bậc.")
    elif mean_luma > 175 or bright_clip > 0.12:
        retake_actions.append("Vùng sáng hơi cháy — kéo EV -0.7 và đo sáng vào vùng sáng nhất trên mặt mẫu.")
    if sharp_score < 7.0:
        retake_actions.append("Độ nét chưa căng — tăng tốc độ màn trập tối thiểu lên 1/200s và giữ chắc tay khi bấm.")
    if comp_score < 7.8:
        retake_actions.append("Lùi lại nửa bước và đặt chủ thể đúng giao điểm lưới 1/3 để khung hình thoáng hơn.")
    if not retake_actions:
        retake_actions.append("Tấm ảnh đạt độ nét và phơi sáng rất tốt! Có thể chuyển thẳng sang Studio để hậu kì màu.")

    verdict = (
        f"Xuất sắc ({overall}/10) — Sẵn sàng hậu kì!"
        if overall >= 8.0
        else f"Khá tốt ({overall}/10) — Chỉnh nhẹ 1–2 điểm là hoàn hảo."
        if overall >= 6.8
        else f"Cần chụp lại ({overall}/10) — Xem lệnh sửa nhanh bên dưới."
    )

    axes = [
        CritiqueAxis(
            name="Bố cục & Khung hình",
            score=comp_score,
            feedback="Chủ thể nổi bật rõ so với hậu cảnh." if comp_score >= 7.8 else "Nên căn lại theo lưới 1/3 và chừa thêm khoảng thở.",
        ),
        CritiqueAxis(
            name="Ánh sáng & Phơi sáng",
            score=light_score,
            feedback="Phơi sáng cân bằng, giữ tốt chi tiết sáng tối." if light_score >= 7.8 else "Độ sáng chưa tối ưu, cần bù trừ EV nhẹ.",
        ),
        CritiqueAxis(
            name="Tạo dáng & Thần thái",
            score=pose_score,
            feedback=f"Tư thế hòa hợp tốt với bối cảnh{f' ({plan_title})' if plan_title else ''}.",
        ),
        CritiqueAxis(
            name="Độ nét & Chống rung",
            score=sharp_score,
            feedback="Ảnh sắc nét, không bị rung tay." if sharp_score >= 7.5 else "Hơi mềm nét, nên tăng tốc độ màn trập.",
        ),
    ]

    return DirectorCritiqueResponse(
        overall_score=overall,
        verdict=verdict,
        axes=axes,
        retake_actions=retake_actions,
        ready_for_postprocess=overall >= 7.5,
    )
