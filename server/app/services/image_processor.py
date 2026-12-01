from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps


class ImageProcessor:
    """Pillow + OpenCV-headless pipeline for normalization, smart sharpening, and studio filter fallbacks."""

    MAX_EDGE = 2048

    @staticmethod
    def normalize_image(src_path: Path, dst_path: Path, max_edge: int = MAX_EDGE) -> tuple[int, int]:
        """Fix EXIF orientation, cap longest side while preserving aspect ratio, and save clean RGB."""
        with Image.open(src_path) as img:
            img = ImageOps.exif_transpose(img).convert("RGB")
            width, height = img.size
            longest = max(width, height)
            if longest > max_edge:
                scale = max_edge / float(longest)
                new_size = (max(1, int(round(width * scale))), max(1, int(round(height * scale))))
                img = img.resize(new_size, Image.Resampling.LANCZOS)
                width, height = img.size

            dst_path.parent.mkdir(parents=True, exist_ok=True)
            img.save(dst_path, format="JPEG", quality=94, optimize=True)
            return width, height

    @staticmethod
    def smart_sharpen(
        src_path: Path,
        dst_path: Path,
        strength: float = 1.25,
        radius: float = 1.4,
        clahe_clip: float = 2.0,
        denoise: bool = False,
    ) -> tuple[int, int]:
        """Unsharp Mask + LAB-channel CLAHE micro-contrast enhancement."""
        bgr = cv2.imread(str(src_path), cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError(f"Could not read image at {src_path}")

        if denoise:
            bgr = cv2.fastNlMeansDenoisingColored(bgr, None, 4, 4, 7, 21)

        lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=float(clahe_clip), tileGridSize=(8, 8))
        l_enhanced = clahe.apply(l_ch)
        l_blend = cv2.addWeighted(l_ch, 0.65, l_enhanced, 0.35, 0)
        enhanced = cv2.cvtColor(cv2.merge((l_blend, a_ch, b_ch)), cv2.COLOR_LAB2BGR)

        blurred = cv2.GaussianBlur(enhanced, (0, 0), sigmaX=float(radius))
        sharpened = cv2.addWeighted(
            enhanced,
            1.0 + 0.55 * float(strength),
            blurred,
            -0.55 * float(strength),
            0,
        )

        dst_path.parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(dst_path), sharpened, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
        h, w = sharpened.shape[:2]
        return w, h

    @classmethod
    def apply_studio_profile(cls, src_path: Path, dst_path: Path, profile: str) -> tuple[int, int]:
        """Deterministic cinematic OpenCV/Pillow studio look used in Safe Fallback / Local Demo Mode."""
        bgr = cv2.imread(str(src_path), cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError(f"Could not read image at {src_path}")

        img = bgr.astype(np.float32)

        if profile == "leica_editorial":
            img = cls._contrast_and_grade(img, contrast=1.14, brightness=-4, r_mul=1.05, g_mul=1.01, b_mul=0.94)
            img = cls._add_vignette(img, 0.35)
        elif profile == "japanese_airy":
            # Clean Japanese airy clear: lift shadows, cool-ivory highlights, pastel restraint
            img = cls._contrast_and_grade(img, contrast=1.03, brightness=14, r_mul=0.99, g_mul=1.02, b_mul=1.05)
            img = cls._lift_blacks(img, 16)
            img = cls._split_tone(img, shadow_bgr=(12, 8, -4), highlight_bgr=(4, 4, 2))
            img = cls._boost_saturation(img, 0.92)
        elif profile == "korean_clean":
            # Bright clean Seoul studio glow with soft ivory clarity
            img = cls._contrast_and_grade(img, contrast=1.05, brightness=12, r_mul=1.02, g_mul=1.01, b_mul=1.02)
            img = cls._lift_blacks(img, 10)
            img = cls._boost_saturation(img, 0.96)
        elif profile == "subject_pop":
            # Optical subject isolation: crisp center clarity + softly dimmed blurred periphery
            img = cls._subject_pop_effect(img, blur_sigma=4.5, edge_dim=0.34, center_pop=1.12)
        elif profile == "environmental_wide":
            # Balanced 35mm editorial lifestyle look uniting subject and scenic depth
            img = cls._contrast_and_grade(img, contrast=1.1, brightness=3, r_mul=1.03, g_mul=1.02, b_mul=0.99)
            img = cls._boost_saturation(img, 1.08)
            img = cls._add_vignette(img, 0.18)
        elif profile == "kodak_portra":
            img = cls._contrast_and_grade(img, contrast=1.06, brightness=6, r_mul=1.08, g_mul=1.03, b_mul=0.92)
            img = cls._lift_blacks(img, 12)
            img = cls._add_grain(img, 5.5)
            img = cls._add_vignette(img, 0.2)
        elif profile == "cyberpunk_neon":
            img = cls._contrast_and_grade(img, contrast=1.24, brightness=-6, r_mul=1.10, g_mul=0.94, b_mul=1.18)
            img = cls._split_tone(img, shadow_bgr=(24, 16, -6), highlight_bgr=(12, -8, 22))
            img = cls._add_vignette(img, 0.4)
        elif profile == "fine_art_oil":
            img_u8 = np.clip(img, 0, 255).astype(np.uint8)
            img_u8 = cv2.edgePreservingFilter(img_u8, flags=1, sigma_s=45, sigma_r=0.32)
            img = cls._contrast_and_grade(img_u8.astype(np.float32), contrast=1.12, brightness=-2, r_mul=1.08, g_mul=1.02, b_mul=0.88)
            img = cls._add_vignette(img, 0.38)
        elif profile == "clear_daylight_street":
            img = cls._contrast_and_grade(img, contrast=1.06, brightness=11, r_mul=0.98, g_mul=1.03, b_mul=1.07)
            img = cls._lift_blacks(img, 12)
            img = cls._boost_saturation(img, 1.04)
        elif profile == "street_subject_pop":
            img = cls._subject_pop_effect(img, blur_sigma=3.2, edge_dim=0.38, center_pop=1.15)
            img = cls._split_tone(img, shadow_bgr=(10, 6, -4), highlight_bgr=(-4, 4, 10))
        elif profile == "tokyo_rainy":
            img = cls._contrast_and_grade(img, contrast=1.2, brightness=-8, r_mul=1.04, g_mul=1.02, b_mul=1.12)
            img = cls._split_tone(img, shadow_bgr=(22, 14, -10), highlight_bgr=(-8, 6, 20))
            img = cls._add_vignette(img, 0.35)
        elif profile == "monochrome_street":
            gray = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
            clahe = cv2.createCLAHE(clipLimit=2.6, tileGridSize=(8, 8))
            gray = clahe.apply(gray)
            img = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR).astype(np.float32)
            img = cls._contrast_and_grade(img, contrast=1.22, brightness=-4, r_mul=1.0, g_mul=1.0, b_mul=1.0)
            img = cls._add_grain(img, 7.0)
            img = cls._add_vignette(img, 0.35)
        elif profile == "golden_street":
            img = cls._contrast_and_grade(img, contrast=1.1, brightness=4, r_mul=1.12, g_mul=1.04, b_mul=0.86)
            img = cls._add_vignette(img, 0.25)
        elif profile == "morning_dew":
            img = cls._contrast_and_grade(img, contrast=1.04, brightness=10, r_mul=1.01, g_mul=1.06, b_mul=1.04)
            img = cls._lift_blacks(img, 14)
        elif profile == "dark_botanical":
            img = cls._contrast_and_grade(img, contrast=1.22, brightness=-16, r_mul=0.98, g_mul=1.05, b_mul=0.95)
            img = cls._add_vignette(img, 0.52)
        elif profile == "watercolor_sketch":
            img_u8 = np.clip(img, 0, 255).astype(np.uint8)
            styled = cv2.stylization(img_u8, sigma_s=50, sigma_r=0.45)
            img = cv2.addWeighted(styled, 0.72, img_u8, 0.28, 0).astype(np.float32)
            img = cls._lift_blacks(img, 10)
        elif profile == "natgeo_wildlife":
            img = cls._contrast_and_grade(img, contrast=1.16, brightness=2, r_mul=1.04, g_mul=1.03, b_mul=0.97)
            img = cls._boost_saturation(img, 1.18)
            img = cls._add_vignette(img, 0.22)
        elif profile == "royal_pet":
            img = cls._contrast_and_grade(img, contrast=1.15, brightness=-5, r_mul=1.09, g_mul=1.02, b_mul=0.89)
            img = cls._add_vignette(img, 0.45)
        elif profile == "forest_sunlight":
            img = cls._contrast_and_grade(img, contrast=1.08, brightness=6, r_mul=1.08, g_mul=1.06, b_mul=0.90)
            img = cls._split_tone(img, shadow_bgr=(4, 10, -4), highlight_bgr=(-6, 12, 18))
            img = cls._add_vignette(img, 0.28)
        elif profile == "food_airy":
            img = cls._contrast_and_grade(img, contrast=1.06, brightness=13, r_mul=1.03, g_mul=1.02, b_mul=0.99)
            img = cls._lift_blacks(img, 12)
            img = cls._boost_saturation(img, 1.12)
        elif profile == "food_michelin_dark":
            img = cls._subject_pop_effect(img, blur_sigma=3.0, edge_dim=0.46, center_pop=1.16)
            img = cls._contrast_and_grade(img, contrast=1.14, brightness=-8, r_mul=1.08, g_mul=1.02, b_mul=0.91)
            img = cls._boost_saturation(img, 1.16)
        elif profile == "food_golden_brunch":
            img = cls._contrast_and_grade(img, contrast=1.08, brightness=7, r_mul=1.10, g_mul=1.04, b_mul=0.88)
            img = cls._boost_saturation(img, 1.18)
            img = cls._add_vignette(img, 0.16)
        elif profile == "food_izakaya_steam":
            img = cls._contrast_and_grade(img, contrast=1.16, brightness=1, r_mul=1.11, g_mul=1.02, b_mul=0.87)
            img = cls._boost_saturation(img, 1.22)
            img = cls._add_vignette(img, 0.34)
        else:
            img = cls._contrast_and_grade(img, contrast=1.1, brightness=0, r_mul=1.03, g_mul=1.01, b_mul=0.98)

        out = np.clip(img, 0, 255).astype(np.uint8)
        dst_path.parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(dst_path), out, [int(cv2.IMWRITE_JPEG_QUALITY), 94])
        h, w = out.shape[:2]
        return w, h

    @classmethod
    def _subject_pop_effect(
        cls,
        img: np.ndarray,
        blur_sigma: float,
        edge_dim: float,
        center_pop: float,
    ) -> np.ndarray:
        """Subtle radial depth blur + background dimming + crisp center contrast pop."""
        h, w = img.shape[:2]
        y, x = np.ogrid[:h, :w]
        cy, cx = h * 0.48, w * 0.5
        dist_sq = ((x - cx) / max(w * 0.44, 1.0)) ** 2 + ((y - cy) / max(h * 0.46, 1.0)) ** 2
        center_mask = np.clip(1.0 - dist_sq * 0.72, 0.0, 1.0).astype(np.float32)[..., None]

        blurred = cv2.GaussianBlur(img, (0, 0), sigmaX=blur_sigma)
        # Slightly desaturate & quiet the background while boosting clarity on the subject
        bg = blurred * (1.0 - edge_dim * 0.45)
        fg = cls._contrast_and_grade(img, contrast=center_pop, brightness=4, r_mul=1.02, g_mul=1.01, b_mul=1.0)
        blended = fg * center_mask + bg * (1.0 - center_mask)
        return np.clip(blended, 0, 255)

    @staticmethod
    def _contrast_and_grade(
        img: np.ndarray,
        contrast: float,
        brightness: float,
        r_mul: float,
        g_mul: float,
        b_mul: float,
    ) -> np.ndarray:
        out = (img - 127.5) * contrast + 127.5 + brightness
        out[:, :, 0] *= b_mul
        out[:, :, 1] *= g_mul
        out[:, :, 2] *= r_mul
        return np.clip(out, 0, 255)

    @staticmethod
    def _lift_blacks(img: np.ndarray, lift: float) -> np.ndarray:
        return np.clip(img * ((255.0 - lift) / 255.0) + lift, 0, 255)

    @staticmethod
    def _split_tone(
        img: np.ndarray,
        shadow_bgr: tuple[float, float, float],
        highlight_bgr: tuple[float, float, float],
    ) -> np.ndarray:
        lum = (0.114 * img[:, :, 0] + 0.587 * img[:, :, 1] + 0.299 * img[:, :, 2]) / 255.0
        shadow_mask = np.clip(1.0 - lum * 1.4, 0.0, 1.0)[..., None]
        highlight_mask = np.clip((lum - 0.35) * 1.5, 0.0, 1.0)[..., None]
        s_vec = np.array(shadow_bgr, dtype=np.float32).reshape(1, 1, 3)
        h_vec = np.array(highlight_bgr, dtype=np.float32).reshape(1, 1, 3)
        return np.clip(img + shadow_mask * s_vec + highlight_mask * h_vec, 0, 255)

    @staticmethod
    def _boost_saturation(img: np.ndarray, factor: float) -> np.ndarray:
        hsv = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 1] = np.clip(hsv[:, :, 1] * factor, 0, 255)
        return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)

    @staticmethod
    def _add_vignette(img: np.ndarray, strength: float) -> np.ndarray:
        h, w = img.shape[:2]
        y, x = np.ogrid[:h, :w]
        cy, cx = h / 2.0, w / 2.0
        dist_sq = ((x - cx) / max(cx, 1.0)) ** 2 + ((y - cy) / max(cy, 1.0)) ** 2
        mask = np.clip(1.0 - strength * 0.55 * dist_sq, 0.35, 1.0).astype(np.float32)
        return img * mask[..., None]

    @staticmethod
    def _add_grain(img: np.ndarray, sigma: float) -> np.ndarray:
        rng = np.random.default_rng(42)
        noise = rng.normal(0.0, sigma, img.shape[:2]).astype(np.float32)
        return np.clip(img + noise[..., None], 0, 255)
