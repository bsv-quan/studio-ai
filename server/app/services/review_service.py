import asyncio
import base64
import io
import json
import logging
import time
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.core.config import settings
from app.schemas.photo_schema import (
    PhotoReviewResponse,
    ReviewFocusType,
    ReviewIssue,
    ReviewMetrics,
    ReviewSuggestedSliders,
)

logger = logging.getLogger(__name__)

VISION_MODELS = ("gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-4o-mini")

FOCUS_LABELS_VI: dict[ReviewFocusType, str] = {
    "overall": "Đánh giá tổng thể toàn diện (ánh sáng, cân bằng trắng, màu sắc, chủ thể)",
    "subject": "Tập trung làm nổi bật chủ thể (tách nền, độ nét, dẫn sáng vào chủ thể)",
    "white_balance": "Tập trung cân bằng trắng (khử ám vàng/xanh/lục-hồng, chuẩn sắc trắng & tông da)",
    "color": "Tập trung màu sắc (hài hòa dải màu, vibrance, saturation, color grading)",
    "lighting": "Tập trung ánh sáng & tương phản (phơi sáng, cứu vùng sáng/tối, dynamic range)",
}

VALID_FILTER_IDS = [
    "flt-japanese-airy",
    "flt-korean-glow",
    "flt-subject-pop",
    "flt-editorial-fullbody",
    "flt-kodak-portra",
    "flt-clear-fuji-street",
    "flt-tokyo-teal-orange",
    "flt-leica-mono",
    "flt-golden-sunset",
    "flt-botanical-moody",
    "flt-botanical-dew",
    "flt-wildlife-natgeo",
    "flt-food-kyoto-bright",
    "flt-food-michelin-dark",
]

VALID_TEMPLATE_IDS = [
    "portrait-leica-editorial",
    "portrait-japanese-airy",
    "portrait-korean-clean",
    "portrait-subject-pop",
    "portrait-environmental-wide",
    "portrait-kodak-portra",
    "street-clear-daylight",
    "street-subject-pop",
    "street-tokyo-rainy",
    "street-monochrome-story",
    "street-golden-hour",
    "botanical-morning-dew",
    "botanical-dark-moody",
    "wildlife-natgeo",
    "food-japanese-airy",
    "food-michelin-dark",
    "food-golden-brunch",
    "food-izakaya-steam",
]


def _clamp(val: float, lo: int, hi: int) -> int:
    return int(max(lo, min(hi, round(val))))


def analyze_image_metrics(image_bytes: bytes) -> tuple[ReviewMetrics, bytes]:
    """Compute real quantitative photography telemetry via OpenCV & prepare compact JPEG for Vision."""
    with Image.open(io.BytesIO(image_bytes)) as pil_img:
        pil_img = ImageOps.exif_transpose(pil_img).convert("RGB")
        # Resize to max 1024px for fast, accurate Vision + CV analysis
        w, h = pil_img.size
        longest = max(w, h)
        if longest > 1024:
            scale = 1024.0 / longest
            pil_img = pil_img.resize(
                (max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS
            )
        buf = io.BytesIO()
        pil_img.save(buf, format="JPEG", quality=88)
        compact_jpeg = buf.getvalue()
        rgb = np.array(pil_img, dtype=np.float32)

    r = rgb[:, :, 0]
    g = rgb[:, :, 1]
    b = rgb[:, :, 2]

    luma = 0.299 * r + 0.587 * g + 0.114 * b
    mean_luma = float(np.mean(luma))
    shadow_clip = float(np.mean(luma < 14.0) * 100.0)
    highlight_clip = float(np.mean(luma > 242.0) * 100.0)

    # White balance cast: positive warmth_bias = warm/yellow cast; negative = cool/blue cast
    warmth_bias = float(np.mean(r) - np.mean(b))
    # Tint cast: positive = green cast; negative = magenta cast
    tint_bias = float(np.mean(g) - 0.5 * (np.mean(r) + np.mean(b)))

    hsv = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2HSV)
    mean_sat = float(np.mean(hsv[:, :, 1]) / 255.0 * 100.0)

    # Sharpness via Laplacian variance normalized to 0..100
    gray = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2GRAY)
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    sharpness_score = float(min(100.0, (np.log1p(lap_var) / np.log1p(2200.0)) * 100.0))

    # Subject separation: compare center sharpness/contrast vs outer border
    gh, gw = gray.shape
    cy1, cy2 = int(gh * 0.22), int(gh * 0.78)
    cx1, cx2 = int(gw * 0.22), int(gw * 0.78)
    center_lap = float(cv2.Laplacian(gray[cy1:cy2, cx1:cx2], cv2.CV_64F).var())
    ratio = center_lap / max(lap_var, 1.0)
    subject_sep = float(max(0.0, min(100.0, ratio * 58.0)))

    metrics = ReviewMetrics(
        mean_luminance=round(mean_luma, 1),
        shadow_clip_pct=round(shadow_clip, 1),
        highlight_clip_pct=round(highlight_clip, 1),
        warmth_bias=round(warmth_bias, 1),
        tint_bias=round(tint_bias, 1),
        mean_saturation=round(mean_sat, 1),
        sharpness_score=round(sharpness_score, 1),
        subject_separation=round(subject_sep, 1),
    )
    return metrics, compact_jpeg


def build_cv_heuristic_review(
    metrics: ReviewMetrics,
    focus: ReviewFocusType,
) -> PhotoReviewResponse:
    """Deterministic expert-rule photo critique & slider proposal based on real pixel telemetry."""
    sliders = ReviewSuggestedSliders()
    strengths: list[str] = []
    issues: list[ReviewIssue] = []

    # Lighting evaluation
    lighting_score = 84
    if metrics.mean_luminance < 95:
        sliders.exposure = _clamp((118 - metrics.mean_luminance) * 0.42, 6, 34)
        sliders.shadows = _clamp((118 - metrics.mean_luminance) * 0.5, 10, 38)
        lighting_score -= 18
        issues.append(
            ReviewIssue(
                title="Ảnh hơi thiếu sáng / vùng tối bị đè",
                detail=f"Độ sáng trung bình {metrics.mean_luminance:.0f}/255 ({metrics.shadow_clip_pct:.1f}% vùng tối sâu). Nên nâng Exposure & mở Shadows.",
                severity="high" if metrics.mean_luminance < 75 else "medium",
            )
        )
    elif metrics.mean_luminance > 175 or metrics.highlight_clip_pct > 12:
        sliders.exposure = _clamp(-(metrics.mean_luminance - 155) * 0.35, -26, -4)
        sliders.highlights = _clamp(-metrics.highlight_clip_pct * 1.4, -45, -12)
        lighting_score -= 15
        issues.append(
            ReviewIssue(
                title="Vùng sáng cao có nguy cơ cháy chi tiết",
                detail=f"Có {metrics.highlight_clip_pct:.1f}% điểm ảnh sát ngưỡng trắng. Kéo giảm Highlights để cứu chi tiết vùng sáng.",
                severity="medium",
            )
        )
    else:
        strengths.append("Phơi sáng nền tảng tương đối cân bằng, giữ được nhiều thông tin chi tiết.")

    # White balance evaluation
    wb_score = 86
    if abs(metrics.warmth_bias) > 14:
        sliders.temperature = _clamp(-metrics.warmth_bias * 0.55, -36, 36)
        wb_score -= min(28, int(abs(metrics.warmth_bias) * 0.65))
        cast_label = "ám vàng/ấm" if metrics.warmth_bias > 0 else "ám xanh lạnh"
        issues.append(
            ReviewIssue(
                title=f"Cân bằng trắng bị {cast_label}",
                detail=f"Độ lệch kênh Đỏ-Lam là {metrics.warmth_bias:+.1f}. Điều chỉnh Temperature {sliders.temperature:+d} để cân lại sắc trắng tinh khiết.",
                severity="high" if abs(metrics.warmth_bias) > 28 else "medium",
            )
        )
    else:
        strengths.append("Nhiệt độ màu khá tự nhiên, không bị ám xanh/vàng quá gắt.")

    if abs(metrics.tint_bias) > 7:
        # Positive tint_bias means too much green -> push Tint positive (toward magenta)
        sliders.tint = _clamp(metrics.tint_bias * 0.9, -24, 24)
        wb_score -= 10
        tint_label = "ám lục (Green)" if metrics.tint_bias > 0 else "ám hồng tím (Magenta)"
        issues.append(
            ReviewIssue(
                title=f"Phát hiện lệch sắc thái {tint_label}",
                detail=f"Đề xuất chỉnh Tint {sliders.tint:+d} để tông da và nền trung tính sạch hơn.",
                severity="medium",
            )
        )

    # Color richness evaluation
    color_score = 82
    if metrics.mean_saturation < 24:
        sliders.vibrance = _clamp((34 - metrics.mean_saturation) * 1.1, 10, 32)
        sliders.saturation = 6
        color_score -= 14
        issues.append(
            ReviewIssue(
                title="Màu sắc hơi nhạt, thiếu sức sống",
                detail=f"Độ bão hòa trung bình {metrics.mean_saturation:.0f}%. Nên tăng Vibrance (+{sliders.vibrance}) để kéo màu tươi mà không làm cháy tông da.",
                severity="medium",
            )
        )
    elif metrics.mean_saturation > 64:
        sliders.saturation = -12
        sliders.vibrance = -8
        color_score -= 12
        issues.append(
            ReviewIssue(
                title="Độ bão hòa hơi gắt",
                detail="Một số dải màu quá rực dễ gây bệt chi tiết. Giảm nhẹ Saturation để ảnh sang và dịu mắt hơn.",
                severity="low",
            )
        )
    else:
        strengths.append("Độ bão hòa màu ở mức hài hòa, dễ hậu kì theo nhiều phong cách.")

    # Subject separation & sharpness
    subject_score = int(min(94, max(52, metrics.sharpness_score * 0.55 + metrics.subject_separation * 0.45)))
    if metrics.sharpness_score < 58:
        sliders.sharpen = 24
        sliders.clarity = 14
        issues.append(
            ReviewIssue(
                title="Độ nét vi mô chưa thật sắc",
                detail="Nên tăng Sharpen + Clarity nhẹ (hoặc chạy Unsharp Mask + CLAHE) để làm nổi chi tiết chủ thể.",
                severity="medium",
            )
        )
    else:
        strengths.append("Độ sắc nét chi tiết tốt, giữ được kết cấu bề mặt rõ ràng.")

    # Amplify tailored recommendations based on selected Focus Mode
    rec_filter = "flt-japanese-airy"
    rec_template = "portrait-japanese-airy"
    suggested_prompt = (
        "Balance exposure and white balance cleanly, refine natural micro-contrast, "
        "and keep original subject likeness unchanged."
    )

    if focus == "subject":
        sliders.clarity = max(sliders.clarity, 24)
        sliders.sharpen = max(sliders.sharpen, 28)
        sliders.contrast = max(sliders.contrast, 14)
        sliders.vignette = max(sliders.vignette, 34)
        rec_filter = "flt-subject-pop"
        rec_template = "portrait-subject-pop"
        suggested_prompt = (
            "Increase subject separation sharply: gently soften and dim distracting background clutter "
            "like an 85mm f/1.2 lens, add subtle rim light and crisp clarity onto the primary subject."
        )
    elif focus == "white_balance":
        if sliders.temperature == 0:
            sliders.temperature = _clamp(-metrics.warmth_bias * 0.65, -24, 24)
        if sliders.tint == 0 and abs(metrics.tint_bias) > 2:
            sliders.tint = _clamp(metrics.tint_bias * 1.1, -18, 18)
        sliders.whites = max(sliders.whites, 8)
        rec_filter = "flt-korean-glow"
        rec_template = "portrait-japanese-airy"
        suggested_prompt = (
            "Correct white balance precisely: remove any yellow, green, or blue color cast so whites are "
            "clean neutral ivory and skin tones look true-to-life under soft natural daylight."
        )
    elif focus == "color":
        sliders.vibrance = sliders.vibrance if sliders.vibrance != 0 else 18
        sliders.contrast = max(sliders.contrast, 10)
        rec_filter = "flt-clear-fuji-street" if metrics.warmth_bias > 10 else "flt-kodak-portra"
        rec_template = "portrait-kodak-portra"
        suggested_prompt = (
            "Refine color harmony with clean editorial color grading: enrich muted tones naturally "
            "with balanced highlights and rich cinematic midtones without oversaturating skin."
        )
    elif focus == "lighting":
        sliders.contrast = max(sliders.contrast, 12)
        sliders.blacks = -6 if metrics.shadow_clip_pct < 5 else 8
        sliders.whites = 10 if metrics.highlight_clip_pct < 4 else -10
        rec_filter = "flt-editorial-fullbody"
        rec_template = "portrait-leica-editorial"
        suggested_prompt = (
            "Sculpt directional studio-quality lighting across the frame: recover shadow detail, "
            "tame harsh highlights, and add smooth dimensional tonal falloff."
        )

    if not issues:
        issues.append(
            ReviewIssue(
                title="Bức ảnh nền tảng rất tốt",
                detail="Bạn chỉ cần tinh chỉnh nhẹ độ trong trẻo và điểm nhấn theo phong cách mong muốn.",
                severity="low",
            )
        )

    overall_score = int(
        round(lighting_score * 0.28 + wb_score * 0.24 + color_score * 0.24 + subject_score * 0.24)
    )
    summary = (
        f"Phân tích theo trọng tâm {FOCUS_LABELS_VI[focus].split('(')[0].strip()}: "
        f"ảnh đạt {overall_score}/100 (độ sáng {metrics.mean_luminance:.0f}/255, lệch cân bằng trắng {metrics.warmth_bias:+.1f}). "
        "Đã chuẩn bị sẵn bộ thông số Lightroom tối ưu để bạn áp dụng ngay chỉ với 1 chạm."
    )

    return PhotoReviewResponse(
        focus=focus,
        engine="studio-cv-analyzer",
        overall_score=overall_score,
        scores={
            "lighting": _clamp(lighting_score, 0, 100),
            "white_balance": _clamp(wb_score, 0, 100),
            "color": _clamp(color_score, 0, 100),
            "subject_focus": _clamp(subject_score, 0, 100),
        },
        summary=summary,
        strengths=strengths[:3],
        issues=issues[:4],
        recommended_sliders=sliders,
        recommended_filter_id=rec_filter,
        recommended_template_id=rec_template,
        suggested_ai_prompt=suggested_prompt,
        metrics=metrics,
    )


async def review_photo_with_ai(
    image_bytes: bytes,
    focus: ReviewFocusType = "overall",
) -> PhotoReviewResponse:
    """
    Hybrid Photography Review Pipeline:
    1) OpenCV quantitative pixel diagnostics (luminance, clipping, WB cast, sharpness, separation).
    2) OpenAI Vision critique & Lightroom adjustment synthesis (when OPENAI_API_KEY is available),
       falling back cleanly to the deterministic CV photography critic.
    """
    metrics, compact_jpeg = await asyncio.to_thread(analyze_image_metrics, image_bytes)
    fallback_review = build_cv_heuristic_review(metrics, focus)

    if not settings.openai_api_key:
        logger.info("[Review] OPENAI_API_KEY absent; returning studio-cv-analyzer review (focus=%s).", focus)
        return fallback_review

    from openai import AsyncOpenAI

    client = AsyncOpenAI(api_key=settings.openai_api_key)
    b64_img = base64.b64encode(compact_jpeg).decode("ascii")

    system_prompt = (
        "Bạn là Giám đốc Nhiếp ảnh & Chuyên gia hậu kì Adobe Lightroom hàng đầu. "
        "Hãy đánh giá bức ảnh dựa trên cả hình ảnh trực quan lẫn chỉ số kỹ thuật đo được, "
        "viết hoàn toàn bằng tiếng Việt tự nhiên, súc tích, chuyên nghiệp. "
        "Trả về DUY NHẤT một JSON object hợp lệ (không markdown) theo schema sau:\n"
        "{\n"
        '  "overall_score": 0-100,\n'
        '  "scores": {"lighting": 0-100, "white_balance": 0-100, "color": 0-100, "subject_focus": 0-100},\n'
        '  "summary": "2-3 câu nhận xét sắc sảo bám đúng trọng tâm người dùng chọn",\n'
        '  "strengths": ["điểm mạnh 1", "điểm mạnh 2"],\n'
        '  "issues": [{"title": "...", "detail": "...", "severity": "high|medium|low"}],\n'
        '  "recommended_sliders": {\n'
        '    "exposure": -60..60, "contrast": -50..60, "highlights": -80..60, "shadows": -50..70,\n'
        '    "whites": -50..50, "blacks": -50..50, "temperature": -60..60, "tint": -40..40,\n'
        '    "vibrance": -50..60, "saturation": -50..50, "clarity": -30..60, "sharpen": 0..60, "vignette": 0..60\n'
        "  },\n"
        f'  "recommended_filter_id": một trong {VALID_FILTER_IDS},\n'
        f'  "recommended_template_id": một trong {VALID_TEMPLATE_IDS},\n'
        '  "suggested_ai_prompt": "1 câu prompt tiếng Anh chuẩn nhiếp ảnh cho GPT Image 1.5 để sửa đúng điểm yếu bức ảnh này"\n'
        "}"
    )

    user_text = (
        f"Trọng tâm đánh giá người dùng chọn: {focus} — {FOCUS_LABELS_VI[focus]}.\n"
        f"Chỉ số kỹ thuật đo được từ ảnh: {metrics.model_dump_json()}.\n"
        "Hãy tập trung nhận xét và đưa ra thông số chỉnh sửa ưu tiên đúng trọng tâm đã chọn."
    )

    for model_name in VISION_MODELS:
        started = time.perf_counter()
        logger.info("[Review][openai] Calling vision model=%s focus=%s", model_name, focus)
        try:
            completion = await client.chat.completions.create(
                model=model_name,
                response_format={"type": "json_object"},
                temperature=0.35,
                max_tokens=900,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": user_text},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:image/jpeg;base64,{b64_img}", "detail": "low"},
                            },
                        ],
                    },
                ],
            )
            raw_content = completion.choices[0].message.content or "{}"
            parsed: dict[str, Any] = json.loads(raw_content)

            sliders_raw = parsed.get("recommended_sliders") or {}
            sliders = ReviewSuggestedSliders(
                exposure=_clamp(float(sliders_raw.get("exposure", 0)), -60, 60),
                contrast=_clamp(float(sliders_raw.get("contrast", 0)), -50, 60),
                highlights=_clamp(float(sliders_raw.get("highlights", 0)), -80, 60),
                shadows=_clamp(float(sliders_raw.get("shadows", 0)), -50, 70),
                whites=_clamp(float(sliders_raw.get("whites", 0)), -50, 50),
                blacks=_clamp(float(sliders_raw.get("blacks", 0)), -50, 50),
                temperature=_clamp(float(sliders_raw.get("temperature", 0)), -60, 60),
                tint=_clamp(float(sliders_raw.get("tint", 0)), -40, 40),
                vibrance=_clamp(float(sliders_raw.get("vibrance", 0)), -50, 60),
                saturation=_clamp(float(sliders_raw.get("saturation", 0)), -50, 50),
                clarity=_clamp(float(sliders_raw.get("clarity", 0)), -30, 60),
                sharpen=_clamp(float(sliders_raw.get("sharpen", 0)), 0, 60),
                vignette=_clamp(float(sliders_raw.get("vignette", 0)), 0, 60),
            )

            issues_list = [
                ReviewIssue(
                    title=str(item.get("title", "Cần tinh chỉnh")),
                    detail=str(item.get("detail", "")),
                    severity=item.get("severity")
                    if item.get("severity") in {"high", "medium", "low"}
                    else "medium",
                )
                for item in (parsed.get("issues") or [])[:4]
                if isinstance(item, dict)
            ]

            scores_raw = parsed.get("scores") or {}
            scores = {
                "lighting": _clamp(float(scores_raw.get("lighting", fallback_review.scores["lighting"])), 0, 100),
                "white_balance": _clamp(
                    float(scores_raw.get("white_balance", fallback_review.scores["white_balance"])), 0, 100
                ),
                "color": _clamp(float(scores_raw.get("color", fallback_review.scores["color"])), 0, 100),
                "subject_focus": _clamp(
                    float(scores_raw.get("subject_focus", fallback_review.scores["subject_focus"])), 0, 100
                ),
            }

            rec_filter = parsed.get("recommended_filter_id")
            if rec_filter not in VALID_FILTER_IDS:
                rec_filter = fallback_review.recommended_filter_id

            rec_template = parsed.get("recommended_template_id")
            if rec_template not in VALID_TEMPLATE_IDS:
                rec_template = fallback_review.recommended_template_id

            elapsed = time.perf_counter() - started
            engine_tag = f"openai:{model_name}"
            logger.info("[Review][%s] SUCCESS focus=%s in %.2fs", engine_tag, focus, elapsed)

            return PhotoReviewResponse(
                focus=focus,
                engine=engine_tag,
                overall_score=_clamp(float(parsed.get("overall_score", fallback_review.overall_score)), 0, 100),
                scores=scores,
                summary=str(parsed.get("summary") or fallback_review.summary),
                strengths=[str(s) for s in (parsed.get("strengths") or fallback_review.strengths)[:3]],
                issues=issues_list or fallback_review.issues,
                recommended_sliders=sliders,
                recommended_filter_id=rec_filter,
                recommended_template_id=rec_template,
                suggested_ai_prompt=str(parsed.get("suggested_ai_prompt") or fallback_review.suggested_ai_prompt),
                metrics=metrics,
            )
        except Exception as exc:
            logger.warning("[Review][openai] model=%s failed: %s", model_name, exc)
            continue

    logger.warning("[Review] Vision API unavailable; returning studio-cv-analyzer fallback.")
    return fallback_review
