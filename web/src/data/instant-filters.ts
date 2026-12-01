import {
  createDefaultColorGrading,
  createDefaultCurves,
  createDefaultHsl,
  createDefaultPhotobooth,
  createDefaultPostProcess,
  type ColorGradingParams,
  type CurvePoint,
  type HslChannelAdjust,
  type HslColorKey,
  type LutPresetId,
  type PhotoboothParams,
  type PostProcessParams,
  type ToneCurvesParams,
} from "@/models/photo.model";
import type { CategoryType } from "@/models/template.model";

export interface InstantFilterPreset {
  id: string;
  name: string;
  subtitle: string;
  category: CategoryType;
  tag: string;
  swatches: [string, string, string];
  recipe: {
    exposure?: number;
    contrast?: number;
    highlights?: number;
    shadows?: number;
    whites?: number;
    blacks?: number;
    temperature?: number;
    tint?: number;
    vibrance?: number;
    saturation?: number;
    sharpen?: number;
    clarity?: number;
    grain?: number;
    vignette?: number;
    lut?: LutPresetId;
    hsl?: Partial<Record<HslColorKey, Partial<HslChannelAdjust>>>;
    colorGrading?: Partial<ColorGradingParams>;
    curves?: Partial<ToneCurvesParams>;
    photobooth?: Partial<PhotoboothParams>;
  };
}

export const INSTANT_FILTER_PRESETS: InstantFilterPreset[] = [
  // 1. Chân dung (portrait)
  {
    id: "flt-japanese-airy",
    name: "Trong trẻo Nhật Bản",
    subtitle: "Sáng sạch · Bóng mở xanh dịu · Da tự nhiên",
    category: "portrait",
    tag: "TRONG TRẺO",
    swatches: ["#BAE6FD", "#E0F2FE", "#F8FAFC"],
    recipe: {
      exposure: 16,
      contrast: -6,
      highlights: -14,
      shadows: 34,
      whites: 10,
      blacks: 14,
      temperature: -12,
      tint: -4,
      vibrance: 10,
      saturation: -6,
      clarity: 6,
      sharpen: 12,
      hsl: {
        orange: { h: 2, s: -8, l: 10 },
        blue: { h: -10, s: 12, l: 12 },
        green: { h: 12, s: -12, l: 8 },
      },
      colorGrading: { shadowsHue: 200, shadowsSat: 16, highlightsHue: 45, highlightsSat: 6, balance: 15 },
      curves: {
        rgb: [
          { x: 0, y: 14 },
          { x: 68, y: 78 },
          { x: 192, y: 204 },
          { x: 255, y: 252 },
        ],
      },
    },
  },
  {
    id: "flt-korean-glow",
    name: "Korean Studio Glow",
    subtitle: "Sáng mịn Hàn Quốc · Tông da hồng sạch",
    category: "portrait",
    tag: "K-STUDIO",
    swatches: ["#FBCFE8", "#FCE7F3", "#FFFFFF"],
    recipe: {
      exposure: 14,
      contrast: 4,
      highlights: -10,
      shadows: 24,
      whites: 8,
      blacks: 8,
      temperature: -4,
      tint: 8,
      vibrance: 8,
      saturation: -4,
      clarity: -4,
      sharpen: 14,
      hsl: {
        red: { h: 4, s: 8, l: 6 },
        orange: { h: 4, s: -10, l: 14 },
        yellow: { h: -6, s: -14, l: 8 },
      },
      curves: {
        rgb: [
          { x: 0, y: 8 },
          { x: 84, y: 96 },
          { x: 185, y: 198 },
          { x: 255, y: 255 },
        ],
      },
    },
  },
  {
    id: "flt-subject-pop",
    name: "Nổi bật chủ thể Pop",
    subtitle: "Clarity cao · Tối nhẹ viền · Sắc nét trung tâm",
    category: "portrait",
    tag: "SUBJECT POP",
    swatches: ["#0891B2", "#22D3EE", "#F5A623"],
    recipe: {
      exposure: 4,
      contrast: 18,
      highlights: -6,
      shadows: 14,
      whites: 12,
      blacks: -12,
      vibrance: 16,
      clarity: 28,
      sharpen: 32,
      vignette: 38,
      curves: {
        rgb: [
          { x: 0, y: 0 },
          { x: 62, y: 48 },
          { x: 194, y: 210 },
          { x: 255, y: 255 },
        ],
      },
    },
  },
  {
    id: "flt-editorial-fullbody",
    name: "Người toàn cảnh 35mm",
    subtitle: "Hòa quyện nhân vật & bối cảnh · Màu tạp chí",
    category: "portrait",
    tag: "TOÀN CẢNH",
    swatches: ["#1E3A5F", "#64748B", "#F59E0B"],
    recipe: {
      exposure: 6,
      contrast: 12,
      highlights: -16,
      shadows: 22,
      temperature: 6,
      vibrance: 14,
      clarity: 16,
      sharpen: 18,
      vignette: 18,
      hsl: {
        orange: { h: 0, s: 6, l: 6 },
        green: { h: -12, s: -16, l: -4 },
        blue: { h: -8, s: 10, l: -6 },
      },
      colorGrading: { shadowsHue: 212, shadowsSat: 14, highlightsHue: 38, highlightsSat: 14, balance: 0 },
    },
  },
  {
    id: "flt-kodak-portra",
    name: "Kodak Portra 400",
    subtitle: "Phim ấm cổ điển · Hạt phim mịn · Da mật ong",
    category: "portrait",
    tag: "FILM",
    swatches: ["#78350F", "#D97706", "#FDE68A"],
    recipe: {
      lut: "kodak-portra",
      exposure: 6,
      contrast: 6,
      highlights: -12,
      shadows: 18,
      temperature: 12,
      tint: 4,
      vibrance: 8,
      grain: 20,
      vignette: 16,
      curves: {
        rgb: [
          { x: 0, y: 16 },
          { x: 64, y: 66 },
          { x: 192, y: 200 },
          { x: 255, y: 244 },
        ],
      },
    },
  },
  // 2. Đường phố (street)
  {
    id: "flt-clear-fuji-street",
    name: "Phố sáng Fuji Pro 400H",
    subtitle: "Trong trẻo ban ngày · Bầu trời xanh ngọc",
    category: "street",
    tag: "TRONG TRẺO",
    swatches: ["#0E7490", "#67E8F9", "#F0F9FF"],
    recipe: {
      exposure: 10,
      contrast: 8,
      highlights: -18,
      shadows: 26,
      temperature: -10,
      tint: -6,
      vibrance: 16,
      clarity: 14,
      sharpen: 18,
      hsl: {
        aqua: { h: -8, s: 18, l: 8 },
        blue: { h: -14, s: 14, l: 6 },
        yellow: { h: 6, s: -10, l: 4 },
      },
    },
  },
  {
    id: "flt-tokyo-teal-orange",
    name: "Tokyo Đêm Mưa",
    subtitle: "Teal & Orange điện ảnh · Tương phản sâu",
    category: "street",
    tag: "CINEMA",
    swatches: ["#0E7490", "#06B6D4", "#F97316"],
    recipe: {
      lut: "teal-orange",
      exposure: -4,
      contrast: 18,
      highlights: -12,
      shadows: 12,
      blacks: -10,
      clarity: 22,
      sharpen: 20,
      vignette: 30,
      colorGrading: { shadowsHue: 196, shadowsSat: 30, highlightsHue: 34, highlightsSat: 24, balance: -8 },
    },
  },
  {
    id: "flt-leica-mono",
    name: "Leica Monochrom",
    subtitle: "Đen trắng tương phản cao · Hạt phim Tri-X",
    category: "street",
    tag: "B&W",
    swatches: ["#09090B", "#52525B", "#FAFAFA"],
    recipe: {
      lut: "leica-mono",
      contrast: 24,
      highlights: 8,
      shadows: -10,
      whites: 14,
      blacks: -16,
      clarity: 26,
      sharpen: 24,
      grain: 24,
      vignette: 28,
    },
  },
  {
    id: "flt-golden-sunset",
    name: "Nắng Chiều Golden Hour",
    subtitle: "Nắng xiên mật ong · Chiều sâu hoài niệm",
    category: "street",
    tag: "WARM",
    swatches: ["#7C2D12", "#F59E0B", "#FEF3C7"],
    recipe: {
      lut: "golden-warm",
      exposure: 4,
      contrast: 10,
      highlights: -14,
      shadows: 18,
      temperature: 22,
      vibrance: 14,
      clarity: 12,
      vignette: 20,
    },
  },
  // 3. Hoa cỏ (botanical)
  {
    id: "flt-botanical-moody",
    name: "Tĩnh vật Hoa Tối Trầm",
    subtitle: "Nền sâu · Nổi gân lá & sắc cánh hoa",
    category: "botanical",
    tag: "MOODY",
    swatches: ["#064E3B", "#10B981", "#F43F5E"],
    recipe: {
      exposure: -10,
      contrast: 22,
      highlights: -8,
      shadows: -14,
      blacks: -18,
      clarity: 24,
      sharpen: 22,
      vignette: 46,
      hsl: {
        green: { h: 8, s: -18, l: -18 },
        red: { h: 0, s: 18, l: 6 },
        magenta: { h: -4, s: 16, l: 6 },
      },
    },
  },
  {
    id: "flt-botanical-dew",
    name: "Sương Sớm Trong Mát",
    subtitle: "Pastel tươi sáng · Ánh sáng ngược nhẹ",
    category: "botanical",
    tag: "TRONG TRẺO",
    swatches: ["#A7F3D0", "#34D399", "#F0FDF4"],
    recipe: {
      exposure: 12,
      contrast: -4,
      highlights: 8,
      shadows: 28,
      temperature: -6,
      vibrance: 18,
      clarity: 8,
      sharpen: 16,
      hsl: {
        green: { h: 10, s: 10, l: 10 },
        yellow: { h: 8, s: 6, l: 10 },
      },
    },
  },
  // 4. Động vật (wildlife)
  {
    id: "flt-wildlife-natgeo",
    name: "NatGeo Siêu Nét Lông",
    subtitle: "Clarity & Sharpen cao · Màu tự nhiên sống động",
    category: "wildlife",
    tag: "ULTRA SHARP",
    swatches: ["#14532D", "#84CC16", "#FACC15"],
    recipe: {
      lut: "fuji-velvia",
      exposure: 4,
      contrast: 16,
      highlights: -10,
      shadows: 16,
      vibrance: 16,
      clarity: 32,
      sharpen: 44,
      vignette: 22,
    },
  },
  // 5. Đồ ăn (food)
  {
    id: "flt-food-kyoto-bright",
    name: "Ẩm thực Trong trẻo Kyoto",
    subtitle: "Bàn ăn sáng sạch · Màu nguyên liệu tươi ngon",
    category: "food",
    tag: "FOOD AIRY",
    swatches: ["#FEF9C3", "#FDE047", "#22C55E"],
    recipe: {
      exposure: 14,
      contrast: 8,
      highlights: -10,
      shadows: 26,
      whites: 10,
      temperature: 6,
      vibrance: 20,
      clarity: 16,
      sharpen: 24,
      hsl: {
        red: { h: 2, s: 16, l: 4 },
        orange: { h: 0, s: 14, l: 6 },
        green: { h: 6, s: 18, l: 4 },
      },
    },
  },
  {
    id: "flt-food-michelin-dark",
    name: "Michelin Dark Moody",
    subtitle: "Nền bàn tối sang · Sốt bóng ấm · Bắt mắt",
    category: "food",
    tag: "FINE DINING",
    swatches: ["#1C1917", "#D97706", "#EF4444"],
    recipe: {
      exposure: -8,
      contrast: 22,
      highlights: 8,
      shadows: -12,
      blacks: -16,
      temperature: 14,
      vibrance: 18,
      clarity: 28,
      sharpen: 30,
      vignette: 48,
      hsl: {
        red: { h: -4, s: 20, l: 4 },
        orange: { h: -4, s: 18, l: 6 },
        blue: { h: 0, s: -24, l: -12 },
      },
      colorGrading: { shadowsHue: 215, shadowsSat: 16, highlightsHue: 36, highlightsSat: 24, balance: 10 },
    },
  },
  // --- 6 Camera Brand Color-Science Instant Filters ---
  {
    id: "flt-fuji-classic-neg",
    name: "Fuji Classic Neg.",
    subtitle: "Màu máy Fujifilm X-Series · Bóng xanh rêu · Tương phản hoài niệm",
    category: "street",
    tag: "FUJIFILM",
    swatches: ["#14532D", "#D97706", "#FDE68A"],
    recipe: {
      lut: "fuji-classic-neg",
      exposure: 4,
      contrast: 14,
      highlights: -10,
      shadows: 12,
      temperature: 6,
      clarity: 12,
      grain: 14,
      hsl: {
        green: { h: 12, s: -14, l: -8 },
        orange: { h: -4, s: 8, l: 4 },
      },
    },
  },
  {
    id: "flt-canon-eos-portrait",
    name: "Canon EOS Portrait",
    subtitle: "Khoa học màu da hồng sáng nịnh mắt chuẩn Canon EOS R5",
    category: "portrait",
    tag: "CANON",
    swatches: ["#9F1239", "#FB7185", "#FFF1F2"],
    recipe: {
      lut: "canon-eos-portrait",
      exposure: 10,
      contrast: 4,
      highlights: -8,
      shadows: 20,
      tint: 8,
      vibrance: 10,
      sharpen: 16,
      hsl: {
        red: { h: 4, s: 10, l: 6 },
        orange: { h: 4, s: -6, l: 10 },
      },
    },
  },
  {
    id: "flt-sony-creative-fl",
    name: "Sony Creative Look FL",
    subtitle: "Màu phim trong trẻo Sony Alpha · Bóng sâu, bầu trời xanh chuẩn",
    category: "street",
    tag: "SONY",
    swatches: ["#0F172A", "#0284C7", "#E2E8F0"],
    recipe: {
      lut: "sony-creative-fl",
      exposure: 4,
      contrast: 12,
      highlights: -14,
      shadows: 14,
      temperature: -6,
      clarity: 16,
      sharpen: 20,
      hsl: {
        blue: { h: -8, s: 14, l: -4 },
        green: { h: 8, s: -10, l: -4 },
      },
    },
  },
  {
    id: "flt-hasselblad-hncs",
    name: "Hasselblad Natural HNCS",
    subtitle: "Màu trung thực chuẩn Medium Format Hasselblad X2D · Chuyển sắc mượt",
    category: "portrait",
    tag: "HASSELBLAD",
    swatches: ["#1E293B", "#64748B", "#F8FAFC"],
    recipe: {
      lut: "hasselblad-hncs",
      exposure: 6,
      contrast: 8,
      highlights: -12,
      shadows: 18,
      whites: 6,
      vibrance: 8,
      clarity: 14,
      sharpen: 22,
    },
  },
  {
    id: "flt-ricoh-gr-positive",
    name: "Ricoh GR Positive Film",
    subtitle: "Chất đường phố sắc gắt huyền thoại từ Ricoh GR III",
    category: "street",
    tag: "RICOH GR",
    swatches: ["#18181B", "#B45309", "#0EA5E9"],
    recipe: {
      lut: "ricoh-gr-positive",
      exposure: -2,
      contrast: 20,
      highlights: -8,
      shadows: 6,
      blacks: -12,
      clarity: 24,
      sharpen: 22,
      vignette: 26,
    },
  },
  {
    id: "flt-leica-m11-chrome",
    name: "Leica M11 Chrome",
    subtitle: "Độ nổi khối micro-contrast & sắc trầm sang trọng của Leica M11",
    category: "street",
    tag: "LEICA",
    swatches: ["#18181B", "#A16207", "#F4F4F5"],
    recipe: {
      lut: "leica-natural",
      exposure: 2,
      contrast: 14,
      highlights: -12,
      shadows: 14,
      blacks: -8,
      clarity: 20,
      sharpen: 22,
      vignette: 20,
    },
  },
  // --- 6 Trendy Photobooth / Y2K / Gen-Z Instant Filters ---
  {
    id: "flt-life4cuts-pink",
    name: "Life4Cuts Pastel Pink",
    subtitle: "Photobooth Hàn Quốc · Hồng phấn sáng mịn + khung K-Booth",
    category: "portrait",
    tag: "PHOTOBOOTH",
    swatches: ["#FBCFE8", "#F9A8D4", "#FFF1F2"],
    recipe: {
      lut: "korean-ivory",
      exposure: 16,
      contrast: 2,
      shadows: 26,
      tint: 14,
      vibrance: 8,
      photobooth: {
        frame: "k-booth",
        frameColor: "#FCE7F3",
        caption: "studio AI ♥",
        showDate: true,
        overlay: "starlight",
        overlayIntensity: 55,
      },
    },
  },
  {
    id: "flt-ccd-digicam-2004",
    name: "CCD Digicam 2004",
    subtitle: "Máy ảnh số Y2K · Flash sắc nét · Viewfinder REC",
    category: "street",
    tag: "Y2K CAM",
    swatches: ["#0EA5E9", "#F59E0B", "#18181B"],
    recipe: {
      lut: "cinestill-800t",
      exposure: 6,
      contrast: 16,
      highlights: 12,
      clarity: 14,
      grain: 24,
      vignette: 22,
      photobooth: {
        frame: "y2k-cam",
        frameColor: "#0B0C0E",
        caption: "CCD-2004",
        showDate: true,
        overlay: "light-leak",
        overlayIntensity: 35,
      },
    },
  },
  {
    id: "flt-haru-film-mint",
    name: "Haru Film Mint",
    subtitle: "Photobooth Haru Film · Xanh mint trong vắt · Trẻ trung",
    category: "portrait",
    tag: "HARU FILM",
    swatches: ["#A7F3D0", "#CCFBF1", "#FFFFFF"],
    recipe: {
      lut: "fuji-pro-400h",
      exposure: 14,
      shadows: 28,
      temperature: -12,
      tint: -6,
      photobooth: {
        frame: "k-booth",
        frameColor: "#E6FFFA",
        caption: "HARU · studio AI",
        showDate: true,
        overlay: "soft-bloom",
        overlayIntensity: 50,
      },
    },
  },
  {
    id: "flt-polaroid-memories",
    name: "Polaroid Light Leak",
    subtitle: "Ảnh lấy liền Polaroid + vệt lọt sáng analog mộng mơ",
    category: "portrait",
    tag: "POLAROID",
    swatches: ["#FB923C", "#FDE68A", "#F8F6F2"],
    recipe: {
      lut: "kodak-gold-200",
      exposure: 6,
      shadows: 18,
      grain: 18,
      photobooth: {
        frame: "polaroid",
        frameColor: "#F8F6F2",
        caption: "Memories",
        showDate: true,
        overlay: "light-leak",
        overlayIntensity: 62,
      },
    },
  },
  {
    id: "flt-magazine-cover",
    name: "Editorial Cover",
    subtitle: "Khung bìa tạp chí thời trang + Leica Look sang trọng",
    category: "portrait",
    tag: "MAGAZINE",
    swatches: ["#18181B", "#F5A623", "#F8FAFC"],
    recipe: {
      lut: "leica-natural",
      contrast: 14,
      clarity: 16,
      sharpen: 18,
      photobooth: {
        frame: "magazine",
        frameColor: "#0B0C0E",
        caption: "MODERN STUDIO ISSUE",
        showDate: true,
        overlay: "none",
        overlayIntensity: 0,
      },
    },
  },
  {
    id: "flt-35mm-film-strip",
    name: "35mm Film Frame",
    subtitle: "Viền cuộn phim 35mm lỗ răng cưa + bụi phim cổ điển",
    category: "street",
    tag: "35MM FILM",
    swatches: ["#0B0C0E", "#F5A623", "#D97706"],
    recipe: {
      lut: "kodak-portra",
      contrast: 10,
      grain: 22,
      photobooth: {
        frame: "film-35mm",
        frameColor: "#0B0C0E",
        caption: "STUDIO AI",
        showDate: true,
        overlay: "vintage-dust",
        overlayIntensity: 48,
      },
    },
  },
];

function lerp(from: number, to: number, t: number): number {
  return Math.round(from + (to - from) * t);
}

function blendCurvePoints(points: CurvePoint[] | undefined, t: number): CurvePoint[] {
  if (!points || points.length < 2) {
    return [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ];
  }
  return points.map((pt) => ({
    x: pt.x,
    y: Math.max(0, Math.min(255, Math.round(pt.x + (pt.y - pt.x) * t))),
  }));
}

/**
 * Generates a complete PostProcessParams object from an InstantFilterPreset scaled
 * smoothly by intensity (0..100%), while keeping existing Crop / Rotate / Flip intact.
 */
export function buildPostProcessFromFilter(
  preset: InstantFilterPreset,
  intensityPercent: number,
  preserveGeometryFrom?: PostProcessParams
): PostProcessParams {
  const t = Math.max(0, Math.min(1, intensityPercent / 100));
  const base = createDefaultPostProcess();
  const r = preset.recipe;

  const hsl = createDefaultHsl();
  if (r.hsl) {
    for (const [key, adj] of Object.entries(r.hsl)) {
      const k = key as HslColorKey;
      if (adj && hsl[k]) {
        hsl[k] = {
          h: lerp(0, adj.h ?? 0, t),
          s: lerp(0, adj.s ?? 0, t),
          l: lerp(0, adj.l ?? 0, t),
        };
      }
    }
  }

  const defaultCg = createDefaultColorGrading();
  const colorGrading: ColorGradingParams = {
    shadowsHue: r.colorGrading?.shadowsHue ?? defaultCg.shadowsHue,
    shadowsSat: lerp(0, r.colorGrading?.shadowsSat ?? 0, t),
    highlightsHue: r.colorGrading?.highlightsHue ?? defaultCg.highlightsHue,
    highlightsSat: lerp(0, r.colorGrading?.highlightsSat ?? 0, t),
    balance: lerp(0, r.colorGrading?.balance ?? 0, t),
  };

  const defaultCurves = createDefaultCurves();
  const curves: ToneCurvesParams = {
    rgb: r.curves?.rgb ? blendCurvePoints(r.curves.rgb, t) : defaultCurves.rgb,
    red: r.curves?.red ? blendCurvePoints(r.curves.red, t) : defaultCurves.red,
    green: r.curves?.green ? blendCurvePoints(r.curves.green, t) : defaultCurves.green,
    blue: r.curves?.blue ? blendCurvePoints(r.curves.blue, t) : defaultCurves.blue,
  };

  const defaultPb = createDefaultPhotobooth();
  const photobooth: PhotoboothParams = r.photobooth
    ? {
        ...defaultPb,
        ...r.photobooth,
        overlayIntensity:
          r.photobooth.overlayIntensity !== undefined
            ? lerp(0, r.photobooth.overlayIntensity, t)
            : defaultPb.overlayIntensity,
      }
    : preserveGeometryFrom?.photobooth
      ? { ...preserveGeometryFrom.photobooth }
      : defaultPb;

  return {
    ...base,
    exposure: lerp(0, r.exposure ?? 0, t),
    contrast: lerp(0, r.contrast ?? 0, t),
    highlights: lerp(0, r.highlights ?? 0, t),
    shadows: lerp(0, r.shadows ?? 0, t),
    whites: lerp(0, r.whites ?? 0, t),
    blacks: lerp(0, r.blacks ?? 0, t),
    temperature: lerp(0, r.temperature ?? 0, t),
    tint: lerp(0, r.tint ?? 0, t),
    vibrance: lerp(0, r.vibrance ?? 0, t),
    saturation: lerp(0, r.saturation ?? 0, t),
    sharpen: lerp(0, r.sharpen ?? 0, t),
    clarity: lerp(0, r.clarity ?? 0, t),
    grain: lerp(0, r.grain ?? 0, t),
    vignette: lerp(0, r.vignette ?? 0, t),
    lut: r.lut ?? "none",
    lutIntensity: r.lut ? Math.round(t * 100) : 100,
    photobooth,
    hsl,
    colorGrading,
    curves,
    cropAspect: preserveGeometryFrom?.cropAspect ?? base.cropAspect,
    rotation: preserveGeometryFrom?.rotation ?? base.rotation,
    flipH: preserveGeometryFrom?.flipH ?? base.flipH,
    flipV: preserveGeometryFrom?.flipV ?? base.flipV,
  };
}
