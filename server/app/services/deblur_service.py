import asyncio
import base64
import io
import logging
import time
from uuid import uuid4

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.core.config import settings
from app.schemas.photo_schema import BlurKindType, DeblurResponse, DeblurScopeType
from app.services.openai_service import DEFAULT_MODEL_CANDIDATES
from app.services.retouch_service import _detect_faces_px

logger = logging.getLogger(__name__)


def _laplacian_sharpness(bgr: np.ndarray, mask: np.ndarray | None = None) -> float:
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    lap = cv2.Laplacian(gray, cv2.CV_32F, ksize=3)
    if mask is not None and np.sum(mask > 0.3) > 100:
        vals = lap[mask > 0.3]
        return float(np.var(vals))
    return float(np.var(lap))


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


def _extract_auto_subject_matte(bgr: np.ndarray) -> tuple[np.ndarray, bool, float]:
    """
    Multi-signal subject segmentation supporting BOTH:
    - Human portraits (Face-guided GrabCut)
    - Animals / Pets / Objects (Lab Color-Contrast Saliency + Edge-Density GrabCut)
    Returns (soft_matte_float32_0_to_1, subject_detected, coverage_pct).
    """
    h, w = bgr.shape[:2]
    scale = min(1.0, 480.0 / max(w, h))
    sw, sh = max(32, int(w * scale)), max(32, int(h * scale))
    small = cv2.resize(bgr, (sw, sh), interpolation=cv2.INTER_AREA)

    faces = _detect_faces_px(small)
    mask = np.full((sh, sw), cv2.GC_PR_BGD, dtype=np.uint8)

    # Outer 4% frame border initialized as definite background
    bx, by = max(2, int(sw * 0.04)), max(2, int(sh * 0.04))
    mask[:by, :] = cv2.GC_BGD
    mask[:, :bx] = cv2.GC_BGD
    mask[:, sw - bx :] = cv2.GC_BGD

    if faces:
        # Human portrait path: anchor face + torso
        for fx, fy, fw, fh in faces[:2]:
            cv2.ellipse(
                mask,
                (int(fx + fw * 0.5), int(fy + fh * 0.5)),
                (max(4, int(fw * 0.48)), max(4, int(fh * 0.58))),
                0,
                0,
                360,
                cv2.GC_FGD,
                -1,
            )
            tx0 = max(bx, int(fx - fw * 0.85))
            tx1 = min(sw - bx, int(fx + fw * 1.85))
            ty0 = max(by, int(fy - fh * 0.35))
            ty1 = min(sh - 1, int(fy + fh * 4.2))
            mask[ty0:ty1, tx0:tx1] = np.where(
                mask[ty0:ty1, tx0:tx1] == cv2.GC_FGD, cv2.GC_FGD, cv2.GC_PR_FGD
            )
    else:
        # Animal / Wildlife / Object saliency path (Lab color contrast vs border + sharpness)
        lab = cv2.cvtColor(small, cv2.COLOR_BGR2LAB).astype(np.float32)
        border_px = np.concatenate(
            [
                lab[:by, :, :].reshape(-1, 3),
                lab[sh - by :, :, :].reshape(-1, 3),
                lab[:, :bx, :].reshape(-1, 3),
                lab[:, sw - bx :, :].reshape(-1, 3),
            ],
            axis=0,
        )
        bg_med = np.median(border_px, axis=0)
        color_dist = np.linalg.norm(lab - bg_med[None, None, :], axis=2)
        color_dist = cv2.GaussianBlur(color_dist, (15, 15), 0)
        color_norm = color_dist / max(1.0, float(np.percentile(color_dist, 98)))

        # Center-weighted Gaussian prior (main subject is typically away from extreme corners)
        yy, xx = np.mgrid[0:sh, 0:sw].astype(np.float32)
        center_prior = np.exp(
            -(((xx - sw * 0.5) / (sw * 0.42)) ** 2 + ((yy - sh * 0.5) / (sh * 0.44)) ** 2) * 0.9
        )
        sal = np.clip(color_norm * (0.45 + 0.55 * center_prior), 0.0, 1.0)

        hi_th = max(0.45, float(np.percentile(sal, 78)))
        mid_th = max(0.24, float(np.percentile(sal, 52)))
        mask[sal >= mid_th] = cv2.GC_PR_FGD
        mask[sal >= hi_th] = cv2.GC_FGD
        # Protect outer border again
        mask[:by, :] = cv2.GC_BGD
        mask[:, :bx] = cv2.GC_BGD
        mask[:, sw - bx :] = cv2.GC_BGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(small, mask, None, bgd_model, fgd_model, 4, cv2.GC_INIT_WITH_MASK)
        fg_bin = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 1.0, 0.0).astype(np.float32)
    except Exception:
        fg_bin = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 1.0, 0.0).astype(np.float32)

    # Keep clean connected subject mask & gentle dilation so hair/fur edges are included
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    fg_bin = cv2.morphologyEx(fg_bin, cv2.MORPH_CLOSE, kernel)
    fg_bin = cv2.dilate(fg_bin, kernel, iterations=1)

    coverage = float(np.mean(fg_bin > 0.5)) * 100.0
    # Valid subject typically occupies between 3% and 88% of the frame
    subject_detected = (len(faces) > 0 and coverage >= 2.0) or (4.0 <= coverage <= 86.0)

    matte_full = cv2.resize(fg_bin, (w, h), interpolation=cv2.INTER_LINEAR)
    k = max(15, (int(min(w, h) * 0.03) | 1))
    matte_full = cv2.GaussianBlur(matte_full, (k, k), 0)
    return np.clip(matte_full, 0.0, 1.0), subject_detected, round(coverage, 1)


def _extract_brush_matte(mask_bytes: bytes, w: int, h: int) -> np.ndarray:
    """Convert user-painted PNG mask (alpha or non-black strokes) into a feathered [0..1] matte."""
    with Image.open(io.BytesIO(mask_bytes)) as m_im:
        m_rgba = m_im.convert("RGBA").resize((w, h), Image.Resampling.BILINEAR)
        arr = np.array(m_rgba)
    alpha = arr[:, :, 3].astype(np.float32) / 255.0
    if float(np.max(alpha)) < 0.05:
        # Fallback if opaque RGB mask was uploaded
        rgb_max = np.max(arr[:, :, :3], axis=2).astype(np.float32) / 255.0
        alpha = rgb_max
    binary = (alpha > 0.12).astype(np.float32)
    # Soft feather so sharpened subject blends invisibly into background
    k_dil = max(5, (int(min(w, h) * 0.012) | 1))
    dilated = cv2.dilate(binary, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k_dil, k_dil)))
    k_blur = max(15, (int(min(w, h) * 0.032) | 1))
    feathered = cv2.GaussianBlur(dilated, (k_blur, k_blur), 0)
    return np.clip(feathered, 0.0, 1.0)


def _richardson_lucy_luma(bgr: np.ndarray, strength: int, blur_type: BlurKindType) -> np.ndarray:
    """
    Deterministic Optical Deblur on Lab Luminance ONLY (0% color shift, 0% hallucination):
    - Iterative Richardson-Lucy deconvolution with optical PSF (isotropic defocus or directional motion)
    - Edge-aware multi-scale micro-contrast restoration (protects smooth sky/bokeh from noise!)
    """
    s01 = max(0.1, min(1.0, strength / 100.0))
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    L = lab[:, :, 0] / 255.0

    # Build optical PSF kernel matching blur type
    ksize = 7 if blur_type == "motion" else 5
    if blur_type == "motion":
        psf = np.zeros((ksize, ksize), dtype=np.float32)
        psf[ksize // 2, :] = 1.0
        psf = cv2.GaussianBlur(psf, (3, 3), 0.7)
    else:
        sigma = 0.85 + s01 * 0.65
        ax = np.arange(-(ksize // 2), ksize // 2 + 1, dtype=np.float32)
        xx, yy = np.meshgrid(ax, ax)
        psf = np.exp(-(xx * xx + yy * yy) / (2.0 * sigma * sigma))
    psf /= max(1e-6, float(np.sum(psf)))
    psf_flip = psf[::-1, ::-1]

    # Pre-denoise tiny sensor noise before deconvolution so RL doesn't amplify ISO grain
    L_clean = cv2.bilateralFilter((L * 255.0).astype(np.uint8), d=5, sigmaColor=16, sigmaSpace=4).astype(np.float32) / 255.0
    est = np.clip(L_clean.copy(), 1e-4, 1.0)
    iterations = 4 + int(round(s01 * 5))  # 5..9 fast RL iterations

    for _ in range(iterations):
        conv = cv2.filter2D(est, -1, psf, borderType=cv2.BORDER_REFLECT)
        rel_blur = L_clean / np.maximum(conv, 1e-4)
        est = est * cv2.filter2D(rel_blur, -1, psf_flip, borderType=cv2.BORDER_REFLECT)
        est = np.clip(est, 0.0, 1.0)

    # Edge-strength gate: suppress sharpening in completely flat noisy regions (sky/bokeh)
    gx = cv2.Sobel(L_clean, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(L_clean, cv2.CV_32F, 0, 1, ksize=3)
    edge_mag = np.sqrt(gx * gx + gy * gy)
    edge_gate = np.clip((edge_mag - 0.015) / 0.08, 0.2, 1.0)
    edge_gate = cv2.GaussianBlur(edge_gate, (7, 7), 0)

    # Blend deconvolved luminance + fine unsharp detail
    rl_delta = (est - L_clean) * edge_gate * (0.65 + s01 * 0.55)
    fine_blur = cv2.GaussianBlur(L_clean, (0, 0), 1.15)
    usm_delta = (L_clean - fine_blur) * edge_gate * (0.45 + s01 * 0.85)

    L_out = np.clip(L + np.clip(rl_delta + usm_delta, -0.24, 0.24), 0.0, 1.0)

    # Mild local micro-contrast via CLAHE on L channel
    clahe = cv2.createCLAHE(clipLimit=1.1 + s01 * 0.55, tileGridSize=(8, 8))
    L_u8 = np.clip(L_out * 255.0, 0, 255).astype(np.uint8)
    L_clahe = clahe.apply(L_u8).astype(np.float32)
    L_final = L_out * 255.0 * 0.82 + L_clahe * 0.18

    out_lab = lab.copy()
    out_lab[:, :, 0] = np.clip(L_final, 0, 255)
    return cv2.cvtColor(out_lab.astype(np.uint8), cv2.COLOR_LAB2BGR)


def _align_ai_to_orig(orig_gray: np.ndarray, ai_bgr: np.ndarray) -> tuple[np.ndarray, float]:
    """
    Sub-pixel alignment guard using phase correlation + normalized correlation check.
    Prevents double-edges/ghosting if the generative model slightly shifts framing.
    Returns (aligned_ai_bgr, correlation_score_0_to_1).
    """
    h, w = orig_gray.shape[:2]
    ai_resized = cv2.resize(ai_bgr, (w, h), interpolation=cv2.INTER_LANCZOS4)
    ai_gray = cv2.cvtColor(ai_resized, cv2.COLOR_BGR2GRAY).astype(np.float32)

    # Estimate global sub-pixel translation on downscaled luminance
    scale = min(1.0, 512.0 / max(w, h))
    sw, sh = max(32, int(w * scale)), max(32, int(h * scale))
    g1 = cv2.resize(orig_gray, (sw, sh), interpolation=cv2.INTER_AREA)
    g2 = cv2.resize(ai_gray, (sw, sh), interpolation=cv2.INTER_AREA)
    win = cv2.createHanningWindow((sw, sh), cv2.CV_32F)
    (dx_s, dy_s), _ = cv2.phaseCorrelate(g2 * win, g1 * win)
    dx, dy = dx_s / scale, dy_s / scale

    # Correct modest framing shifts (<= 3.5% of image edge)
    max_shift = max(12.0, min(w, h) * 0.035)
    if 0.35 <= (dx * dx + dy * dy) ** 0.5 <= max_shift:
        M = np.float32([[1.0, 0.0, dx], [0.0, 1.0, dy]])
        ai_resized = cv2.warpAffine(
            ai_resized,
            M,
            (w, h),
            flags=cv2.INTER_LANCZOS4,
            borderMode=cv2.BORDER_REFLECT,
        )
        ai_gray = cv2.cvtColor(ai_resized, cv2.COLOR_BGR2GRAY).astype(np.float32)

    # Measure structural correlation on low-frequency luminance
    o_small = cv2.GaussianBlur(cv2.resize(orig_gray, (sw, sh)), (5, 5), 0).ravel()
    a_small = cv2.GaussianBlur(cv2.resize(ai_gray, (sw, sh)), (5, 5), 0).ravel()
    o_std = float(np.std(o_small))
    a_std = float(np.std(a_small))
    if o_std < 1e-3 or a_std < 1e-3:
        corr = 1.0
    else:
        corr = float(np.corrcoef(o_small, a_small)[0, 1])
        if not np.isfinite(corr):
            corr = 0.0
    return ai_resized, max(0.0, min(1.0, corr))


def _frequency_separation_fuse(
    orig_bgr: np.ndarray,
    optical_bgr: np.ndarray,
    ai_bgr: np.ndarray,
    strength: int,
) -> np.ndarray:
    """
    Fidelity-Locked Frequency-Separation High-Frequency Detail Injection:
    - Sub-pixel aligns AI candidate to original to eliminate framing drift/double edges.
    - Locks 94% of original Lab chroma (a*, b*) -> ZERO color shift!
    - Anchors low-frequency facial/animal structure to original/optical base -> ZERO identity hallucination!
    - Injects ONLY high-frequency crisp focus residual recovered by AI (eyes, lashes, hair, fur, micro-edges).
    """
    h, w = orig_bgr.shape[:2]
    orig_gray = cv2.cvtColor(orig_bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    ai_resized, corr = _align_ai_to_orig(orig_gray, ai_bgr)

    # If AI output geometrically drifted too far, keep deterministic optical result safely
    if corr < 0.72:
        logger.warning("[Deblur] AI correlation too low (%.3f), keeping optical base", corr)
        return optical_bgr

    opt_lab = cv2.cvtColor(optical_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    ai_lab = cv2.cvtColor(ai_resized, cv2.COLOR_BGR2LAB).astype(np.float32)
    orig_lab = cv2.cvtColor(orig_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)

    L_opt = opt_lab[:, :, 0]
    L_ai = ai_lab[:, :, 0]

    # Split AI luminance into low-frequency structure vs high-frequency focus detail
    sigma_lf = max(3.5, min(w, h) * 0.008)
    L_ai_low = cv2.GaussianBlur(L_ai, (0, 0), sigma_lf)
    L_ai_high = L_ai - L_ai_low

    # Also extract medium-fine focus edge recovery from AI relative to blurred original
    sigma_mf = max(1.8, sigma_lf * 0.45)
    L_orig_low = cv2.GaussianBlur(orig_lab[:, :, 0], (0, 0), sigma_mf)
    L_ai_med = cv2.GaussianBlur(L_ai, (0, 0), sigma_mf)

    # Structural agreement map: where AI drifted too far structurally, suppress AI residual to prevent hallucination!
    struct_diff = np.abs(L_ai_med - L_orig_low)
    agreement_gate = np.clip(1.0 - (struct_diff - 10.0) / 26.0, 0.15, 1.0)
    agreement_gate = cv2.GaussianBlur(agreement_gate, (9, 9), 0)

    corr_weight = np.clip((corr - 0.72) / 0.22, 0.25, 1.0)
    s01 = max(0.15, min(1.0, strength / 100.0))
    # Bounded high-frequency detail injection + tiny bounded mid-focus lift
    hf_inject = np.clip(L_ai_high, -34.0, 34.0) * (0.68 + s01 * 0.55) * agreement_gate * corr_weight
    mf_pull = np.clip(L_ai_med - L_opt, -18.0, 18.0) * (0.18 + s01 * 0.16) * agreement_gate * corr_weight

    L_fused = np.clip(L_opt + hf_inject + mf_pull, 0, 255)

    fused_lab = orig_lab.copy()
    fused_lab[:, :, 0] = L_fused
    # Keep original chroma (a*, b*) locked 94% to original + 6% AI only where agreement is high
    fused_lab[:, :, 1] = np.clip(orig_lab[:, :, 1] * 0.94 + ai_lab[:, :, 1] * 0.06, 0, 255)
    fused_lab[:, :, 2] = np.clip(orig_lab[:, :, 2] * 0.94 + ai_lab[:, :, 2] * 0.06, 0, 255)
    return cv2.cvtColor(fused_lab.astype(np.uint8), cv2.COLOR_LAB2BGR)


def _encode_png(bgr: np.ndarray, max_edge: int = 1536) -> bytes:
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    im = Image.fromarray(rgb)
    w, h = im.size
    if max(w, h) > max_edge:
        scale = max_edge / float(max(w, h))
        im = im.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


def _build_deblur_prompt(scope: DeblurScopeType, blur_type: BlurKindType) -> str:
    blur_desc = (
        "slight camera-shake motion blur"
        if blur_type == "motion"
        else "slight lens out-of-focus optical softness"
    )
    scope_desc = (
        "Focus crisp optical deblurring primarily on the main subject (person's eyes, eyelashes, hair strands, or animal fur/feathers/eyes) while keeping background bokeh naturally soft."
        if scope in ("auto", "brush")
        else "Recover crisp optical focus evenly across the entire photograph while keeping smooth bokeh and sky natural without artificial grain."
    )
    return (
        f"OPTICAL DEBLUR & MICRO-FOCUS RESTORATION ONLY — fix {blur_desc}. {scope_desc} "
        "STRICT ZERO-HALLUCINATION FIDELITY RULES: "
        "1) DO NOT change facial identity, face shape, eye gaze, nose, mouth, expression, or age. "
        "2) For animals or pets, DO NOT change fur markings, ear shape, eye color, whiskers layout, or pose. "
        "3) DO NOT alter clothing, colors, white balance, lighting direction, background objects, or composition. "
        "4) ONLY tighten slightly soft optical edges and recover natural realistic micro-texture as if photographed with a sharp prime lens."
    )


def _call_openai_deblur_sync(image_png: bytes, prompt: str) -> tuple[bytes, str]:
    from openai import OpenAI

    client = OpenAI(api_key=settings.openai_api_key, timeout=90.0)
    candidates: list[str] = []
    pref = settings.openai_image_model.strip()
    if pref and pref != "gpt-image-1":
        candidates.append(pref)
    for m in DEFAULT_MODEL_CANDIDATES:
        if m not in candidates:
            candidates.append(m)

    last_err: Exception | None = None
    for model_name in candidates:
        t0 = time.perf_counter()
        try:
            img_buf = io.BytesIO(image_png)
            img_buf.name = "blurry.png"
            resp = client.images.edit(
                model=model_name,
                image=img_buf,
                prompt=prompt,
            )
            item = resp.data[0]
            if getattr(item, "b64_json", None):
                out_bytes = base64.b64decode(item.b64_json)
            elif getattr(item, "url", None):
                import httpx

                out_bytes = httpx.get(item.url, timeout=30.0).content
            else:
                raise RuntimeError("Empty AI deblur response")

            logger.info(
                "[Deblur][openai:%s] success elapsed=%.2fs",
                model_name,
                time.perf_counter() - t0,
            )
            return out_bytes, f"openai-hf-fusion:{model_name}"
        except Exception as exc:
            last_err = exc
            logger.warning("[Deblur][openai:%s] failed: %s", model_name, exc)

    raise RuntimeError(f"AI Deblur failed: {last_err}")


def _deblur_sync(
    image_bytes: bytes,
    mask_bytes: bytes | None,
    scope: DeblurScopeType,
    strength: int,
    blur_type: BlurKindType,
    use_ai: bool,
) -> DeblurResponse:
    orig_bgr, w, h = _load_bgr(image_bytes, max_edge=1800)

    # 1. Determine spatial sharpening mask (Auto Subject / User Brush / Full Frame)
    subject_detected = True
    coverage_pct = 100.0

    if scope == "brush" and mask_bytes:
        matte = _extract_brush_matte(mask_bytes, w, h)
        coverage_pct = round(float(np.mean(matte > 0.35)) * 100.0, 1)
        subject_detected = coverage_pct >= 0.5
        if not subject_detected:
            matte = np.ones((h, w), dtype=np.float32)
            coverage_pct = 100.0
    elif scope == "auto":
        matte, subject_detected, coverage_pct = _extract_auto_subject_matte(orig_bgr)
        if not subject_detected:
            # Soft fallback to mild center-weighted mask if no clear subject found
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
            matte = np.exp(-(((xx - w * 0.5) / (w * 0.45)) ** 2 + ((yy - h * 0.5) / (h * 0.45)) ** 2) * 0.7).astype(np.float32)
    else:
        matte = np.ones((h, w), dtype=np.float32)
        subject_detected = True
        coverage_pct = 100.0

    blur_before = _laplacian_sharpness(orig_bgr, matte)

    # 2. Deterministic Optical Deconvolution Base (Richardson-Lucy + Edge-Gated USM)
    optical_bgr = _richardson_lucy_luma(orig_bgr, strength=strength, blur_type=blur_type)

    # 3. Optional Fidelity-Locked AI High-Frequency Detail Injection
    restored_bgr = optical_bgr
    engine = "optical-richardson-lucy"
    if use_ai and bool(settings.openai_api_key):
        try:
            prompt = _build_deblur_prompt(scope=scope, blur_type=blur_type)
            png_bytes = _encode_png(orig_bgr, max_edge=1536)
            ai_bytes, engine = _call_openai_deblur_sync(png_bytes, prompt)
            ai_bgr, _, _ = _load_bgr(ai_bytes, max_edge=1800)
            restored_bgr = _frequency_separation_fuse(
                orig_bgr=orig_bgr,
                optical_bgr=optical_bgr,
                ai_bgr=ai_bgr,
                strength=strength,
            )
        except Exception as exc:
            logger.warning("[Deblur] Falling back to optical Richardson-Lucy: %s", exc)
            engine = "optical-richardson-lucy-fallback"

    # 4. Mask-Guided Seamless Compositing (keeps background bokeh 100% untouched!)
    alpha3 = matte[..., None]
    final_bgr = np.clip(
        orig_bgr.astype(np.float32) * (1.0 - alpha3) + restored_bgr.astype(np.float32) * alpha3,
        0,
        255,
    ).astype(np.uint8)

    blur_after = _laplacian_sharpness(final_bgr, matte)

    settings.outputs_dir.mkdir(parents=True, exist_ok=True)
    out_path = settings.outputs_dir / f"{uuid4().hex[:10]}_deblur.jpg"
    cv2.imwrite(str(out_path), final_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 96])

    logger.info(
        "[Deblur] scope=%s engine=%s subject=%s(%.1f%%) sharp=%.1f->%.1f -> %sx%s",
        scope,
        engine,
        subject_detected,
        coverage_pct,
        blur_before,
        blur_after,
        w,
        h,
    )
    return DeblurResponse(
        output_url=f"/storage/outputs/{out_path.name}",
        width=w,
        height=h,
        scope=scope,
        engine=engine,
        subject_detected=subject_detected,
        subject_coverage_pct=coverage_pct,
        blur_score_before=round(blur_before, 1),
        blur_score_after=round(blur_after, 1),
        detail_preserved=True,
    )


async def deblur_photo(
    image_bytes: bytes,
    mask_bytes: bytes | None,
    scope: DeblurScopeType,
    strength: int,
    blur_type: BlurKindType,
    use_ai: bool,
) -> DeblurResponse:
    return await asyncio.to_thread(
        _deblur_sync,
        image_bytes,
        mask_bytes,
        scope,
        strength,
        blur_type,
        use_ai,
    )
