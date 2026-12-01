import asyncio
import base64
import io
import logging
import time
from pathlib import Path
from uuid import uuid4

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.core.config import settings
from app.schemas.photo_schema import BackgroundReplaceResponse
from app.services.openai_service import DEFAULT_MODEL_CANDIDATES
from app.services.retouch_service import _detect_faces_px

logger = logging.getLogger(__name__)

BACKGROUND_PRESETS: dict[str, dict[str, str]] = {
    "studio-grey": {
        "prompt": "Minimalist luxury Leica portrait studio backdrop with soft seamless warm-grey matte canvas gradient, gentle studio key falloff, realistic soft floor shadow, 85mm f/2 depth of field.",
        "fallback_top": "#2E323B",
        "fallback_bot": "#171A20",
    },
    "paris-cafe": {
        "prompt": "Sunlit Parisian outdoor corner cafe background with creamy 85mm f/1.4 optical bokeh, warm morning sunlight filtering across limestone architecture and bistro tables.",
        "fallback_top": "#6B523B",
        "fallback_bot": "#261E18",
    },
    "tokyo-night": {
        "prompt": "Cinematic Tokyo rainy midnight street background out of focus with luminous teal, cyan, and warm amber neon bokeh orbs reflecting softly.",
        "fallback_top": "#0F293A",
        "fallback_bot": "#1A1226",
    },
    "golden-beach": {
        "prompt": "Serene coastal golden hour sunset beach horizon with soft warm pastel sky, gentle glowing sunlight over distant ocean waves, creamy shallow bokeh.",
        "fallback_top": "#C47D44",
        "fallback_bot": "#382924",
    },
    "kyoto-garden": {
        "prompt": "Bright airy Japanese Kyoto courtyard garden with soft diffused morning daylight, delicate green foliage bokeh and pale cedar woodwork.",
        "fallback_top": "#7FA896",
        "fallback_bot": "#24362E",
    },
    "luxury-interior": {
        "prompt": "Modern architectural minimalist interior lounge with travertine stone walls, warm diffused natural window light, clean editorial negative space, shallow bokeh.",
        "fallback_top": "#8C8275",
        "fallback_bot": "#2D2925",
    },
}


def _hex_to_bgr(hex_str: str) -> np.ndarray:
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    return np.array([b, g, r], dtype=np.float32)


def _extract_subject_matte(bgr: np.ndarray) -> np.ndarray:
    """
    Face-guided OpenCV GrabCut subject segmentation (person + full clothing).
    Returns soft float32 foreground matte in [0..1] (1 = subject, 0 = background).
    """
    h, w = bgr.shape[:2]
    # Run GrabCut on working resolution (~512px) for fast, crisp segmentation
    scale = min(1.0, 512.0 / max(w, h))
    sw, sh = max(32, int(w * scale)), max(32, int(h * scale))
    small = cv2.resize(bgr, (sw, sh), interpolation=cv2.INTER_AREA)

    faces = _detect_faces_px(small)
    mask = np.full((sh, sw), cv2.GC_PR_BGD, dtype=np.uint8)

    # Outer 4% border is definite background
    bx, by = max(2, int(sw * 0.04)), max(2, int(sh * 0.04))
    mask[:by, :] = cv2.GC_BGD
    mask[:, :bx] = cv2.GC_BGD
    mask[:, sw - bx :] = cv2.GC_BGD

    if faces:
        fx, fy, fw, fh = faces[0]
        # Definite foreground: face + upper chest
        cv2.ellipse(
            mask,
            (int(fx + fw * 0.5), int(fy + fh * 0.5)),
            (int(fw * 0.45), int(fh * 0.55)),
            0,
            0,
            360,
            cv2.GC_FGD,
            -1,
        )
        # Definite foreground torso core
        cx = int(fx + fw * 0.5)
        cv2.rectangle(
            mask,
            (max(bx, cx - int(fw * 0.55)), min(sh - 1, fy + fh)),
            (min(sw - bx, cx + int(fw * 0.55)), min(sh - 1, int(fy + fh * 3.4))),
            cv2.GC_FGD,
            -1,
        )
        # Probable foreground: hair halo + shoulders + full lower clothing/legs
        cv2.rectangle(
            mask,
            (max(bx, cx - int(fw * 1.75)), max(by, fy - int(fh * 0.55))),
            (min(sw - bx, cx + int(fw * 1.75)), sh - 1),
            cv2.GC_PR_FGD,
            -1,
        )
        # Re-assert definite face & torso core
        cv2.ellipse(
            mask,
            (int(fx + fw * 0.5), int(fy + fh * 0.5)),
            (int(fw * 0.42), int(fh * 0.52)),
            0,
            0,
            360,
            cv2.GC_FGD,
            -1,
        )
    else:
        # Fallback center subject box
        rect = (int(sw * 0.14), int(sh * 0.08), int(sw * 0.72), int(sh * 0.9))
        bgd_model = np.zeros((1, 65), np.float64)
        fgd_model = np.zeros((1, 65), np.float64)
        cv2.grabCut(small, mask, rect, bgd_model, fgd_model, 5, cv2.GC_INIT_WITH_RECT)

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    if faces:
        cv2.grabCut(small, mask, None, bgd_model, fgd_model, 5, cv2.GC_INIT_WITH_MASK)

    fg_bin = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)

    # Keep largest connected component(s) and close tiny clothing holes
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_bin = cv2.morphologyEx(fg_bin, cv2.MORPH_CLOSE, kernel, iterations=2)
    fg_bin = cv2.morphologyEx(fg_bin, cv2.MORPH_OPEN, kernel, iterations=1)

    # Upscale matte back to full resolution with soft feathered anti-aliased boundary
    fg_full = cv2.resize(fg_bin.astype(np.float32) / 255.0, (w, h), interpolation=cv2.INTER_LINEAR)
    fg_full = cv2.GaussianBlur(fg_full, (9, 9), 0)
    return np.clip(fg_full, 0.0, 1.0)


def _composite_subject_on_background(
    orig_bgr: np.ndarray,
    new_bg_bgr: np.ndarray,
    fg_matte: np.ndarray,
    out_path: Path,
) -> tuple[int, int]:
    """
    Composites ORIGINAL untouched person + clothing pixels strictly onto the new background
    with subtle edge ambient color harmonization so the subject is 100% preserved.
    """
    h, w = orig_bgr.shape[:2]
    if new_bg_bgr.shape[:2] != (h, w):
        new_bg_bgr = cv2.resize(new_bg_bgr, (w, h), interpolation=cv2.INTER_LANCZOS4)

    alpha = fg_matte[..., None]

    # Subtle edge light-wrap (8% ambient background spill strictly on the 4px boundary fringe)
    edge_band = np.clip((fg_matte * (1.0 - fg_matte)) * 4.0, 0.0, 1.0)[..., None]
    bg_blur = cv2.GaussianBlur(new_bg_bgr.astype(np.float32), (25, 25), 0)
    fg_harmonized = orig_bgr.astype(np.float32) * (1.0 - edge_band * 0.14) + bg_blur * (edge_band * 0.14)

    composed = fg_harmonized * alpha + new_bg_bgr.astype(np.float32) * (1.0 - alpha)
    out_u8 = np.clip(composed, 0, 255).astype(np.uint8)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out_path), out_u8, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
    return w, h


def _build_fallback_studio_bg(w: int, h: int, preset_id: str) -> np.ndarray:
    meta = BACKGROUND_PRESETS.get(preset_id, BACKGROUND_PRESETS["studio-grey"])
    top = _hex_to_bgr(meta["fallback_top"])
    bot = _hex_to_bgr(meta["fallback_bot"])
    t = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None, None]
    bg = top[None, None, :] * (1.0 - t) + bot[None, None, :] * t
    bg = np.repeat(bg, w, axis=1)
    # Soft studio radial light pool behind subject
    yy, xx = np.ogrid[:h, :w]
    dist_sq = ((xx - w * 0.5) / max(w * 0.55, 1.0)) ** 2 + ((yy - h * 0.4) / max(h * 0.55, 1.0)) ** 2
    glow = np.clip(1.0 - dist_sq * 0.65, 0.0, 1.0).astype(np.float32)[..., None]
    bg = np.clip(bg + glow * 32.0, 0, 255).astype(np.uint8)
    return bg


async def replace_background_subject_locked(
    image_bytes: bytes,
    preset_id: str = "studio-grey",
    custom_prompt: str = "",
) -> BackgroundReplaceResponse:
    """
    Zero-Hallucination Subject-Locked AI Background Replacement Pipeline:
    1. Face-guided GrabCut extracts foreground subject (person + hair + full clothing).
    2. Inverted mask (alpha=0 on background, alpha=255 on subject) sent to OpenAI gpt-image-2/1.5.
    3. Original untouched subject pixels are alpha-composited back onto the AI-generated background
       so the person's face, body, and outfit are 100% preserved.
    """
    work_id = uuid4().hex[:10]
    settings.outputs_dir.mkdir(parents=True, exist_ok=True)
    src_png = settings.outputs_dir / f"{work_id}_bg_src.png"
    mask_png = settings.outputs_dir / f"{work_id}_bg_mask.png"
    final_jpg = settings.outputs_dir / f"{work_id}_bg_out.jpg"

    def _prep() -> tuple[np.ndarray, np.ndarray, int, int]:
        with Image.open(io.BytesIO(image_bytes)) as im:
            im = ImageOps.exif_transpose(im).convert("RGBA")
            w, h = im.size
            longest = max(w, h)
            if longest > 1536:
                scale = 1536.0 / float(longest)
                w, h = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
                im = im.resize((w, h), Image.Resampling.LANCZOS)
            im.save(src_png, format="PNG")
            bgr = cv2.cvtColor(np.array(im.convert("RGB")), cv2.COLOR_RGB2BGR)

        fg_matte = _extract_subject_matte(bgr)
        # OpenAI mask: alpha=0 on BACKGROUND (edit), alpha=255 on SUBJECT (preserve)
        bg_edit_mask = np.zeros((h, w, 4), dtype=np.uint8)
        bg_edit_mask[:, :, :3] = 255
        bg_edit_mask[:, :, 3] = np.where(fg_matte > 0.35, 255, 0).astype(np.uint8)
        Image.fromarray(bg_edit_mask, mode="RGBA").save(mask_png, format="PNG")
        return bgr, fg_matte, w, h

    orig_bgr, fg_matte, w, h = await asyncio.to_thread(_prep)

    scene_desc = custom_prompt.strip() or BACKGROUND_PRESETS.get(
        preset_id, BACKGROUND_PRESETS["studio-grey"]
    )["prompt"]

    prompt = (
        f"CHANGE (BACKGROUND ONLY): Replace ONLY the transparent masked background with: {scene_desc}\n"
        "Match natural perspective, camera focal depth, and soft environmental light direction.\n"
        "STRICT INVARIANT LOCK: DO NOT alter, re-pose, redraw, or modify the foreground person, face, hair, "
        "skin, body proportions, or ANY detail of their clothing and accessories."
    )

    engine_used = "studio-local-backdrop"
    out_w, out_h = w, h

    if settings.openai_api_key:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=settings.openai_api_key)
        candidates: list[str] = []
        for m in (settings.openai_image_model, *DEFAULT_MODEL_CANDIDATES):
            cm = (m or "").strip()
            if cm and cm != "gpt-image-1" and cm not in candidates:
                candidates.append(cm)

        succeeded = False
        for model_name in candidates:
            started = time.perf_counter()
            logger.info("[Background][openai] Calling images.edit model=%s preset=%s", model_name, preset_id)
            try:
                with src_png.open("rb") as img_f, mask_png.open("rb") as mask_f:
                    kwargs: dict = {
                        "model": model_name,
                        "image": img_f,
                        "mask": mask_f,
                        "prompt": prompt,
                    }
                    if model_name == "gpt-image-1.5":
                        kwargs["extra_body"] = {"input_fidelity": "high"}
                    response = await client.images.edit(**kwargs)

                b64_payload = response.data[0].b64_json if response.data else None
                if not b64_payload:
                    raise RuntimeError("OpenAI background response missing b64_json.")

                raw_bytes = base64.b64decode(b64_payload)
                ai_arr = np.frombuffer(raw_bytes, dtype=np.uint8)
                ai_bgr = cv2.imdecode(ai_arr, cv2.IMREAD_COLOR)
                if ai_bgr is None:
                    raise RuntimeError("Failed decoding OpenAI background PNG.")

                # STRICT SUBJECT LOCK: re-composite original person + clothing pixels onto AI background
                out_w, out_h = await asyncio.to_thread(
                    _composite_subject_on_background, orig_bgr, ai_bgr, fg_matte, final_jpg
                )
                elapsed = time.perf_counter() - started
                engine_used = f"openai:{model_name}"
                logger.info(
                    "[Background][%s] SUCCESS (subject-locked) -> %sx%s in %.2fs",
                    engine_used,
                    out_w,
                    out_h,
                    elapsed,
                )
                succeeded = True
                break
            except Exception as exc:
                err_text = str(exc)
                logger.warning("[Background][openai] model=%s failed: %s", model_name, err_text)
                if "does not exist" in err_text or "model_not_found" in err_text or "invalid_value" in err_text:
                    continue
                break

        if not succeeded:
            fallback_bg = _build_fallback_studio_bg(w, h, preset_id)
            out_w, out_h = await asyncio.to_thread(
                _composite_subject_on_background, orig_bgr, fallback_bg, fg_matte, final_jpg
            )
    else:
        fallback_bg = _build_fallback_studio_bg(w, h, preset_id)
        out_w, out_h = await asyncio.to_thread(
            _composite_subject_on_background, orig_bgr, fallback_bg, fg_matte, final_jpg
        )

    src_png.unlink(missing_ok=True)
    mask_png.unlink(missing_ok=True)

    return BackgroundReplaceResponse(
        output_url=f"/storage/outputs/{final_jpg.name}",
        width=out_w,
        height=out_h,
        engine=engine_used,
        preset_id=preset_id,
        subject_preserved=True,
    )
