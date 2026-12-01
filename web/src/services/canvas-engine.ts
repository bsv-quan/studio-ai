import { getLutPreset } from "@/data/lut-presets";
import type {
  CropAspect,
  CurvePoint,
  ExportFormat,
  ExportOptions,
  HistogramData,
  HslColorKey,
  HslMixerParams,
  PhotoboothParams,
  PostProcessParams,
} from "@/models/photo.model";

function clamp255(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

export function computeCropRect(
  srcW: number,
  srcH: number,
  aspect: CropAspect,
  cropZoom = 100,
  cropOffsetX = 0,
  cropOffsetY = 0
): { sx: number; sy: number; sw: number; sh: number } {
  const targetRatio =
    aspect === "1:1"
      ? 1
      : aspect === "3:4"
        ? 3 / 4
        : aspect === "4:5"
          ? 4 / 5
          : aspect === "9:16"
            ? 9 / 16
            : aspect === "16:9"
              ? 16 / 9
              : srcW / Math.max(1, srcH);

  const srcRatio = srcW / Math.max(1, srcH);
  let baseW = srcW;
  let baseH = srcH;
  if (aspect !== "original") {
    if (srcRatio > targetRatio) {
      baseW = Math.round(srcH * targetRatio);
      baseH = srcH;
    } else {
      baseW = srcW;
      baseH = Math.round(srcW / targetRatio);
    }
  }

  const zoomFactor = Math.max(1, Math.min(2.5, (cropZoom || 100) / 100));
  const sw = Math.max(16, Math.round(baseW / zoomFactor));
  const sh = Math.max(16, Math.round(baseH / zoomFactor));

  const maxShiftX = Math.max(0, srcW - sw);
  const maxShiftY = Math.max(0, srcH - sh);
  const normX = (Math.max(-100, Math.min(100, cropOffsetX || 0)) + 100) / 200; // 0..1
  const normY = (Math.max(-100, Math.min(100, cropOffsetY || 0)) + 100) / 200; // 0..1

  const sx = Math.round(maxShiftX * normX);
  const sy = Math.round(maxShiftY * normY);
  return { sx, sy, sw, sh };
}

/**
 * Monotone Cubic Hermite Spline (Fritsch-Carlson) lookup table (0..255).
 * Prevents ringing/overshoot just like Adobe Lightroom & Photoshop Tone Curves.
 */
export function buildCurveLut(rawPoints: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  if (!rawPoints || rawPoints.length < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  const pts = [...rawPoints]
    .sort((a, b) => a.x - b.x)
    .filter((pt, idx, arr) => idx === 0 || pt.x > arr[idx - 1].x);

  const n = pts.length;
  if (n < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  // Fast path if purely identity linear
  if (n === 2 && pts[0].x === 0 && pts[0].y === 0 && pts[1].x === 255 && pts[1].y === 255) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  const dx = new Array<number>(n - 1);
  const dy = new Array<number>(n - 1);
  const secant = new Array<number>(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    dy[i] = pts[i + 1].y - pts[i].y;
    secant[i] = dy[i] / Math.max(dx[i], 1e-5);
  }

  const tangents = new Array<number>(n);
  tangents[0] = secant[0];
  tangents[n - 1] = secant[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (secant[i - 1] * secant[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (secant[i - 1] + secant[i]) * 0.5;
    }
  }

  // Fritsch-Carlson monotonicity constraint
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(secant[i]) < 1e-6) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / secant[i];
      const b = tangents[i + 1] / secant[i];
      const norm = a * a + b * b;
      if (norm > 9) {
        const tau = 3 / Math.sqrt(norm);
        tangents[i] = tau * a * secant[i];
        tangents[i + 1] = tau * b * secant[i];
      }
    }
  }

  let seg = 0;
  for (let x = 0; x < 256; x++) {
    if (x <= pts[0].x) {
      lut[x] = Math.round(clamp255(pts[0].y));
      continue;
    }
    if (x >= pts[n - 1].x) {
      lut[x] = Math.round(clamp255(pts[n - 1].y));
      continue;
    }
    while (seg < n - 2 && x > pts[seg + 1].x) {
      seg++;
    }
    const h = dx[seg];
    const t = (x - pts[seg].x) / Math.max(h, 1e-5);
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    const y =
      h00 * pts[seg].y +
      h10 * h * tangents[seg] +
      h01 * pts[seg + 1].y +
      h11 * h * tangents[seg + 1];
    lut[x] = Math.round(clamp255(y));
  }

  return lut;
}

export function isCurveModified(points: CurvePoint[]): boolean {
  if (!points || points.length !== 2) return true;
  return (
    points[0].x !== 0 ||
    points[0].y !== 0 ||
    points[1].x !== 255 ||
    points[1].y !== 255
  );
}

// Lightroom 8-channel HSL centers (degrees 0..360) and half-widths
const HSL_BANDS: { key: HslColorKey; center: number; width: number }[] = [
  { key: "red", center: 0, width: 32 },
  { key: "orange", center: 30, width: 30 },
  { key: "yellow", center: 60, width: 35 },
  { key: "green", center: 120, width: 55 },
  { key: "aqua", center: 180, width: 42 },
  { key: "blue", center: 225, width: 45 },
  { key: "purple", center: 275, width: 42 },
  { key: "magenta", center: 320, width: 40 },
];

export function hasActiveHsl(hsl: HslMixerParams): boolean {
  for (const band of HSL_BANDS) {
    const ch = hsl[band.key];
    if (ch && (ch.h !== 0 || ch.s !== 0 || ch.l !== 0)) return true;
  }
  return false;
}

function rgbToHsl(r255: number, g255: number, b255: number): [number, number, number] {
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

function hslToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  if (s <= 0) {
    const v = clamp255(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    clamp255(hue2rgb(h + 1 / 3) * 255),
    clamp255(hue2rgb(h) * 255),
    clamp255(hue2rgb(h - 1 / 3) * 255),
  ];
}

function hueToTintVector(hueDeg: number): [number, number, number] {
  const [r, g, b] = hslToRgb(hueDeg, 0.9, 0.55);
  return [(r - 127.5) / 127.5, (g - 127.5) / 127.5, (b - 127.5) / 127.5];
}

/**
 * Full Lightroom-inspired real-time HTML5 Canvas pipeline:
 * Geometry -> Light (Exposure, Contrast, Highlights, Shadows, Whites, Blacks) ->
 * Tone Curves (RGB + R/G/B) -> White Balance (Temp/Tint) -> Vibrance & Saturation ->
 * 8-Channel HSL Color Mixer -> Color Grading Split Toning -> LUT -> Clarity/Grain/Vignette -> Sharpen.
 */
export function renderProcessedCanvas(
  img: HTMLImageElement,
  targetCanvas: HTMLCanvasElement,
  params: PostProcessParams,
  maxPreviewEdge = 1280
): HistogramData {
  const natW = img.naturalWidth || img.width || 800;
  const natH = img.naturalHeight || img.height || 600;

  const { sx, sy, sw, sh } = computeCropRect(
    natW,
    natH,
    params.cropAspect,
    params.cropZoom ?? 100,
    params.cropOffsetX ?? 0,
    params.cropOffsetY ?? 0
  );
  const rotated90 = params.rotation % 180 !== 0;
  const rawOutW = rotated90 ? sh : sw;
  const rawOutH = rotated90 ? sw : sh;

  const scale = Math.min(1, maxPreviewEdge / Math.max(rawOutW, rawOutH, 1));
  const outW = Math.max(1, Math.round(rawOutW * scale));
  const outH = Math.max(1, Math.round(rawOutH * scale));

  if (targetCanvas.width !== outW || targetCanvas.height !== outH) {
    targetCanvas.width = outW;
    targetCanvas.height = outH;
  }

  const ctx = targetCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return emptyHistogram();
  }

  ctx.save();
  ctx.clearRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((params.rotation * Math.PI) / 180);
  ctx.scale(params.flipH ? -1 : 1, params.flipV ? -1 : 1);

  const drawW = rotated90 ? outH : outW;
  const drawH = rotated90 ? outW : outH;
  ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, outW, outH);
  const data = imageData.data;

  const lut = getLutPreset(params.lut);
  const lutMix = params.lut === "none" ? 0 : Math.max(0, Math.min(1, (params.lutIntensity ?? 100) / 100));
  const exposureMul = Math.pow(2, params.exposure / 65);
  const contrastFactor = (1 + params.contrast / 100) * (1 + (lut.contrastBoost - 1) * lutMix);
  const satFactor = Math.max(0, (1 + params.saturation / 100) * (1 + (lut.satMul - 1) * lutMix));
  const vibranceAmt = (params.vibrance || 0) / 100;
  const tempShift = params.temperature * 0.48;
  const tintShift = (params.tint || 0) * 0.42;
  const highlightsShift = params.highlights * 0.55;
  const shadowsShift = params.shadows * 0.55;
  const whitesShift = (params.whites || 0) * 0.65;
  const blacksShift = (params.blacks || 0) * 0.65;
  const clarityAmt = params.clarity / 100;
  const grainAmt = params.grain * 0.42;
  const vignetteAmt = params.vignette / 100;

  // Build O(1) Tone Curve LUTs
  const hasRgbCurve = isCurveModified(params.curves.rgb);
  const hasRedCurve = isCurveModified(params.curves.red);
  const hasGreenCurve = isCurveModified(params.curves.green);
  const hasBlueCurve = isCurveModified(params.curves.blue);
  const anyCurve = hasRgbCurve || hasRedCurve || hasGreenCurve || hasBlueCurve;

  const rgbCurveLut = hasRgbCurve ? buildCurveLut(params.curves.rgb) : null;
  const redCurveLut = hasRedCurve ? buildCurveLut(params.curves.red) : null;
  const greenCurveLut = hasGreenCurve ? buildCurveLut(params.curves.green) : null;
  const blueCurveLut = hasBlueCurve ? buildCurveLut(params.curves.blue) : null;

  // HSL Color Mixer check
  const hslEnabled = hasActiveHsl(params.hsl);

  // Color Grading (Split Toning) precomputed vectors
  const cg = params.colorGrading;
  const cgEnabled = cg.shadowsSat > 0 || cg.highlightsSat > 0;
  const shadowVec = cgEnabled ? hueToTintVector(cg.shadowsHue) : [0, 0, 0];
  const highlightVec = cgEnabled ? hueToTintVector(cg.highlightsHue) : [0, 0, 0];
  const shadowStrength = (cg.shadowsSat / 100) * 34;
  const highlightStrength = (cg.highlightsSat / 100) * 34;
  const cgPivot = 0.5 - (cg.balance / 100) * 0.25;

  const bins = 64;
  const histR = new Array<number>(bins).fill(0);
  const histG = new Array<number>(bins).fill(0);
  const histB = new Array<number>(bins).fill(0);
  const histL = new Array<number>(bins).fill(0);

  const halfW = outW / 2;
  const halfH = outH / 2;

  for (let y = 0; y < outH; y++) {
    const dy = (y - halfH) / Math.max(halfH, 1);
    const dySq = dy * dy;

    for (let x = 0; x < outW; x++) {
      const idx = (y * outW + x) * 4;
      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];

      // 1. Exposure
      r *= exposureMul;
      g *= exposureMul;
      b *= exposureMul;

      // 2. White Balance (Temperature + Tint)
      r += tempShift + tintShift * 0.45;
      g -= tintShift * 0.65;
      b -= tempShift * 0.85 - tintShift * 0.45;

      // 3. Highlights / Shadows / Whites / Blacks
      const lumNorm = Math.max(0, Math.min(1, (0.299 * r + 0.587 * g + 0.114 * b) / 255));
      if (shadowsShift !== 0) {
        const sWeight = Math.pow(Math.max(0, 1 - lumNorm * 1.45), 1.6);
        r += shadowsShift * sWeight;
        g += shadowsShift * sWeight;
        b += shadowsShift * sWeight;
      }
      if (highlightsShift !== 0) {
        const hWeight = Math.pow(Math.max(0, (lumNorm - 0.35) * 1.54), 1.6);
        r += highlightsShift * hWeight;
        g += highlightsShift * hWeight;
        b += highlightsShift * hWeight;
      }
      if (blacksShift !== 0) {
        const bWeight = Math.pow(Math.max(0, 1 - lumNorm * 2.6), 1.8);
        r += blacksShift * bWeight;
        g += blacksShift * bWeight;
        b += blacksShift * bWeight;
      }
      if (whitesShift !== 0) {
        const wWeight = Math.pow(Math.max(0, (lumNorm - 0.62) * 2.63), 1.8);
        r += whitesShift * wWeight;
        g += whitesShift * wWeight;
        b += whitesShift * wWeight;
      }

      // 4. Midtone Clarity
      if (clarityAmt !== 0) {
        const midWeight = 1 - Math.abs(lumNorm - 0.5) * 2;
        const cBoost = 1 + clarityAmt * 0.45 * Math.max(0, midWeight);
        r = (r - 127.5) * cBoost + 127.5;
        g = (g - 127.5) * cBoost + 127.5;
        b = (b - 127.5) * cBoost + 127.5;
      }

      // 5. Contrast
      r = (r - 127.5) * contrastFactor + 127.5;
      g = (g - 127.5) * contrastFactor + 127.5;
      b = (b - 127.5) * contrastFactor + 127.5;

      // 6. Tone Curves (Master RGB + R / G / B channels)
      if (anyCurve) {
        let ri = Math.round(clamp255(r));
        let gi = Math.round(clamp255(g));
        let bi = Math.round(clamp255(b));
        if (rgbCurveLut) {
          ri = rgbCurveLut[ri];
          gi = rgbCurveLut[gi];
          bi = rgbCurveLut[bi];
        }
        if (redCurveLut) ri = redCurveLut[ri];
        if (greenCurveLut) gi = greenCurveLut[gi];
        if (blueCurveLut) bi = blueCurveLut[bi];
        r = ri;
        g = gi;
        b = bi;
      }

      // 7. LUT Preset Color Grading (blended by lutIntensity 0..100%)
      if (lutMix > 0) {
        let lr = r * lut.rMul;
        let lg = g * lut.gMul;
        let lb = b * lut.bMul;

        if (lut.splitShadow || lut.splitHighlight) {
          const l01 = Math.max(0, Math.min(1, (0.299 * lr + 0.587 * lg + 0.114 * lb) / 255));
          if (lut.splitShadow) {
            const swt = Math.max(0, 1 - l01 * 1.5);
            lr += lut.splitShadow[0] * swt;
            lg += lut.splitShadow[1] * swt;
            lb += lut.splitShadow[2] * swt;
          }
          if (lut.splitHighlight) {
            const hwt = Math.max(0, (l01 - 0.35) * 1.5);
            lr += lut.splitHighlight[0] * hwt;
            lg += lut.splitHighlight[1] * hwt;
            lb += lut.splitHighlight[2] * hwt;
          }
        }

        if (lut.blackLift > 0) {
          const liftScale = (255 - lut.blackLift) / 255;
          lr = lr * liftScale + lut.blackLift;
          lg = lg * liftScale + lut.blackLift;
          lb = lb * liftScale + lut.blackLift;
        }

        if (lut.grayscale) {
          const mono = 0.299 * lr + 0.587 * lg + 0.114 * lb;
          lr = mono + (lut.monoTint ? lut.monoTint[0] : 0);
          lg = mono + (lut.monoTint ? lut.monoTint[1] : 0);
          lb = mono + (lut.monoTint ? lut.monoTint[2] : 0);
        }

        r = r + (lr - r) * lutMix;
        g = g + (lg - g) * lutMix;
        b = b + (lb - b) * lutMix;
      }

      // 8. Lightroom Color Grading (Shadows & Highlights Split Toning)
      if (cgEnabled) {
        const l01 = Math.max(0, Math.min(1, (0.299 * r + 0.587 * g + 0.114 * b) / 255));
        if (shadowStrength > 0) {
          const sMask = Math.max(0, (cgPivot - l01) / Math.max(cgPivot, 0.1));
          const sAmt = sMask * sMask * shadowStrength;
          r += shadowVec[0] * sAmt;
          g += shadowVec[1] * sAmt;
          b += shadowVec[2] * sAmt;
        }
        if (highlightStrength > 0) {
          const hMask = Math.max(0, (l01 - cgPivot) / Math.max(1 - cgPivot, 0.1));
          const hAmt = hMask * hMask * highlightStrength;
          r += highlightVec[0] * hAmt;
          g += highlightVec[1] * hAmt;
          b += highlightVec[2] * hAmt;
        }
      }

      // 9. Smart Vibrance & Saturation
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      if (!(lut.grayscale && lutMix >= 0.99)) {
        if (vibranceAmt !== 0) {
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const currentSat = maxC > 0 ? (maxC - minC) / maxC : 0;
          const vibScale = 1 + vibranceAmt * (1 - currentSat) * 0.9;
          r = gray + (r - gray) * vibScale;
          g = gray + (g - gray) * vibScale;
          b = gray + (b - gray) * vibScale;
        }
        if (satFactor !== 1) {
          r = gray + (r - gray) * satFactor;
          g = gray + (g - gray) * satFactor;
          b = gray + (b - gray) * satFactor;
        }
      }

      // 10. Lightroom 8-Channel HSL Color Mixer
      if (hslEnabled && !lut.grayscale) {
        const [h, s, l] = rgbToHsl(clamp255(r), clamp255(g), clamp255(b));
        if (s > 0.025) {
          let dh = 0;
          let ds = 0;
          let dl = 0;
          for (let bIdx = 0; bIdx < HSL_BANDS.length; bIdx++) {
            const band = HSL_BANDS[bIdx];
            const adj = params.hsl[band.key];
            if (adj.h === 0 && adj.s === 0 && adj.l === 0) continue;
            let dist = Math.abs(h - band.center);
            if (dist > 180) dist = 360 - dist;
            if (dist < band.width) {
              // Smooth cosine falloff between adjacent hue bands
              const w = 0.5 * (1 + Math.cos((Math.PI * dist) / band.width));
              dh += adj.h * 0.32 * w;
              ds += (adj.s / 100) * w;
              dl += (adj.l / 100) * 0.34 * w;
            }
          }
          if (dh !== 0 || ds !== 0 || dl !== 0) {
            const nextH = h + dh;
            const nextS = Math.max(0, Math.min(1, s * (1 + ds)));
            const nextL = Math.max(0, Math.min(1, l + dl * (1 - Math.abs(2 * l - 1) * 0.35)));
            [r, g, b] = hslToRgb(nextH, nextS, nextL);
          }
        }
      }

      // 11. Vignette
      if (vignetteAmt > 0) {
        const dx = (x - halfW) / Math.max(halfW, 1);
        const distSq = dx * dx + dySq;
        const vFactor = Math.max(0.28, 1 - vignetteAmt * 0.58 * distSq);
        r *= vFactor;
        g *= vFactor;
        b *= vFactor;
      }

      // 12. Film Grain
      if (grainAmt > 0) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const noise = (hash - Math.floor(hash) - 0.5) * 2 * grainAmt;
        r += noise;
        g += noise;
        b += noise;
      }

      const fr = clamp255(r);
      const fg = clamp255(g);
      const fb = clamp255(b);

      data[idx] = fr;
      data[idx + 1] = fg;
      data[idx + 2] = fb;

      if ((x & 1) === 0 && (y & 1) === 0) {
        histR[fr >> 2]++;
        histG[fg >> 2]++;
        histB[fb >> 2]++;
        const fl = Math.round(0.299 * fr + 0.587 * fg + 0.114 * fb);
        histL[clamp255(fl) >> 2]++;
      }
    }
  }

  // 13. Unsharp Mask Sharpen pass
  if (params.sharpen > 0) {
    const amount = (params.sharpen / 100) * 1.15;
    const postCopy = new Uint8ClampedArray(data);
    for (let y = 1; y < outH - 1; y++) {
      for (let x = 1; x < outW - 1; x++) {
        const idx = (y * outW + x) * 4;
        const up = idx - outW * 4;
        const down = idx + outW * 4;
        const left = idx - 4;
        const right = idx + 4;
        for (let c = 0; c < 3; c++) {
          const avg =
            (postCopy[up + c] + postCopy[down + c] + postCopy[left + c] + postCopy[right + c]) *
            0.25;
          const detail = postCopy[idx + c] - avg;
          data[idx + c] = clamp255(postCopy[idx + c] + detail * amount);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // 14. Photobooth Light Masks & Overlays (Supports Multi-Layer Stacking + Position/Scale!)
  if (params.photobooth) {
    const layers = params.photobooth.overlayLayers;
    if (layers && layers.length > 0) {
      for (const layer of layers) {
        if (!layer.visible || layer.intensity <= 0) continue;
        drawSingleOverlayEffect(
          ctx,
          outW,
          outH,
          layer.effect,
          layer.intensity,
          layer.x,
          layer.y,
          layer.scale
        );
      }
    } else if (params.photobooth.overlay !== "none") {
      drawSingleOverlayEffect(
        ctx,
        outW,
        outH,
        params.photobooth.overlay,
        params.photobooth.overlayIntensity ?? 65,
        0,
        0,
        100
      );
    }
  }

  // 15. Photobooth Frames (Polaroid, K-Booth, 35mm Film, Magazine, Y2K Cam)
  if (params.photobooth && params.photobooth.frame !== "none") {
    drawPhotoboothFrame(ctx, outW, outH, params.photobooth);
  }

  const maxPeak = Math.max(1, ...histR, ...histG, ...histB, ...histL);
  return {
    r: histR.map((v) => v / maxPeak),
    g: histG.map((v) => v / maxPeak),
    b: histB.map((v) => v / maxPeak),
    luma: histL.map((v) => v / maxPeak),
  };
}

function drawSingleOverlayEffect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effect: Exclude<PhotoboothParams["overlay"], "none">,
  intensity: number,
  offsetXPct: number,
  offsetYPct: number,
  scalePct: number
): void {
  const alpha = Math.max(0, Math.min(1, intensity / 100));
  if (alpha <= 0) return;

  const s = Math.max(0.4, Math.min(2.2, (scalePct || 100) / 100));
  const tx = (offsetXPct / 100) * w;
  const ty = (offsetYPct / 100) * h;

  ctx.save();
  ctx.translate(w * 0.5 + tx, h * 0.5 + ty);
  ctx.scale(s, s);
  ctx.translate(-w * 0.5, -h * 0.5);

  if (effect === "light-leak") {
    ctx.globalCompositeOperation = "screen";
    const g1 = ctx.createRadialGradient(w * 0.06, h * 0.25, 10, w * 0.14, h * 0.35, w * 0.65);
    g1.addColorStop(0, `rgba(255, 118, 42, ${0.72 * alpha})`);
    g1.addColorStop(0.45, `rgba(244, 63, 94, ${0.32 * alpha})`);
    g1.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.94, h * 0.8, 10, w * 0.88, h * 0.78, w * 0.45);
    g2.addColorStop(0, `rgba(251, 191, 36, ${0.42 * alpha})`);
    g2.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  } else if (effect === "prism-rainbow") {
    ctx.globalCompositeOperation = "screen";
    const prism = ctx.createLinearGradient(w * 0.05, 0, w * 0.55, h * 0.65);
    prism.addColorStop(0, "rgba(0,0,0,0)");
    prism.addColorStop(0.28, `rgba(244, 63, 94, ${0.28 * alpha})`);
    prism.addColorStop(0.42, `rgba(250, 204, 21, ${0.26 * alpha})`);
    prism.addColorStop(0.56, `rgba(52, 211, 153, ${0.24 * alpha})`);
    prism.addColorStop(0.7, `rgba(56, 189, 248, ${0.28 * alpha})`);
    prism.addColorStop(0.84, `rgba(168, 85, 247, ${0.22 * alpha})`);
    prism.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = prism;
    ctx.fillRect(0, 0, w, h);
  } else if (effect === "soft-bloom") {
    // Dreamy Pro-Mist atmospheric bloom
    ctx.globalCompositeOperation = "screen";
    const bloom = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.05, w * 0.5, h * 0.45, Math.max(w, h) * 0.68);
    bloom.addColorStop(0, `rgba(255, 244, 232, ${0.28 * alpha})`);
    bloom.addColorStop(0.55, `rgba(255, 218, 224, ${0.12 * alpha})`);
    bloom.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, w, h);
  } else if (effect === "starlight") {
    // K-Booth soft 4-point star sparkles
    ctx.globalCompositeOperation = "screen";
    const stars = [
      { x: 0.14, y: 0.16, r: 0.032 },
      { x: 0.84, y: 0.18, r: 0.04 },
      { x: 0.2, y: 0.78, r: 0.026 },
      { x: 0.82, y: 0.72, r: 0.034 },
      { x: 0.72, y: 0.28, r: 0.02 },
      { x: 0.28, y: 0.24, r: 0.018 },
    ];
    const minSide = Math.min(w, h);
    for (const st of stars) {
      const sx = st.x * w;
      const sy = st.y * h;
      const sr = st.r * minSide;
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 1.4);
      glow.addColorStop(0, `rgba(255, 255, 255, ${0.9 * alpha})`);
      glow.addColorStop(0.35, `rgba(254, 240, 138, ${0.45 * alpha})`);
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * alpha})`;
      ctx.lineWidth = Math.max(1.2, sr * 0.08);
      ctx.beginPath();
      ctx.moveTo(sx - sr, sy);
      ctx.lineTo(sx + sr, sy);
      ctx.moveTo(sx, sy - sr);
      ctx.lineTo(sx, sy + sr);
      ctx.stroke();
    }
  } else if (effect === "vintage-dust") {
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(255, 250, 240, ${0.45 * alpha})`;
    for (let i = 0; i < 65; i++) {
      const dx = ((Math.sin(i * 41.7) * 0.5 + 0.5) * w);
      const dy = ((Math.cos(i * 23.3) * 0.5 + 0.5) * h);
      const dr = (i % 3 === 0 ? 1.8 : 0.9) * Math.max(1, w / 900);
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255, 248, 235, ${0.22 * alpha})`;
    ctx.lineWidth = Math.max(0.8, w / 1200);
    for (let i = 0; i < 5; i++) {
      const lx = ((i * 29 + 13) % 100) * 0.01 * w;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx + (i % 2 === 0 ? 4 : -4), h);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

function drawPhotoboothFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pb: PhotoboothParams
): void {
  const minSide = Math.min(w, h);
  const caption = (pb.caption || "studio AI").trim();
  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, "0")}.${String(
    today.getDate()
  ).padStart(2, "0")}`;

  const frameColor = pb.frameColor || "#F8F6F2";
  const darkBg = isDarkHex(frameColor);
  const inkColor = darkBg ? "#F5F7FA" : "#18181B";
  const mutedInk = darkBg ? "rgba(245,247,250,0.65)" : "rgba(24,24,27,0.55)";

  ctx.save();

  if (pb.frame === "polaroid" || pb.frame === "k-booth") {
    // Snapshot current canvas image, scale into inner window, draw crisp Polaroid/K-Booth border
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")?.drawImage(ctx.canvas, 0, 0);

    const padX = Math.round(minSide * (pb.frame === "polaroid" ? 0.065 : 0.055));
    const padTop = Math.round(minSide * (pb.frame === "polaroid" ? 0.065 : 0.065));
    const padBottom = Math.round(minSide * (pb.frame === "polaroid" ? 0.2 : 0.165));

    ctx.fillStyle = frameColor;
    ctx.fillRect(0, 0, w, h);

    const innerW = Math.max(10, w - padX * 2);
    const innerH = Math.max(10, h - padTop - padBottom);

    // Draw photo cleanly inside rounded or crisp window
    ctx.save();
    if (pb.frame === "k-booth") {
      const radius = Math.round(minSide * 0.025);
      ctx.beginPath();
      ctx.roundRect(padX, padTop, innerW, innerH, radius);
      ctx.clip();
    }
    ctx.drawImage(snap, 0, 0, w, h, padX, padTop, innerW, innerH);
    ctx.restore();

    // Hairline inner frame border
    ctx.strokeStyle = darkBg ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
    ctx.lineWidth = Math.max(1, minSide * 0.002);
    if (pb.frame === "k-booth") {
      ctx.beginPath();
      ctx.roundRect(padX, padTop, innerW, innerH, Math.round(minSide * 0.025));
      ctx.stroke();
    } else {
      ctx.strokeRect(padX, padTop, innerW, innerH);
    }

    // Bottom caption & date strip
    const textY = h - padBottom * 0.5;
    const fontSize = Math.max(13, Math.round(minSide * 0.042));
    ctx.fillStyle = inkColor;
    ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
    ctx.textBaseline = "middle";

    if (pb.frame === "k-booth") {
      ctx.textAlign = "left";
      ctx.fillText(caption, padX, textY);
      if (pb.showDate) {
        ctx.textAlign = "right";
        ctx.fillStyle = mutedInk;
        ctx.font = `600 ${Math.round(fontSize * 0.62)}px ui-monospace, Menlo, monospace`;
        ctx.fillText(dateStr, w - padX, textY);
      }
    } else {
      ctx.textAlign = "center";
      ctx.fillText(caption, w / 2, textY - (pb.showDate ? fontSize * 0.22 : 0));
      if (pb.showDate) {
        ctx.fillStyle = mutedInk;
        ctx.font = `500 ${Math.round(fontSize * 0.56)}px ui-monospace, Menlo, monospace`;
        ctx.fillText(dateStr, w / 2, textY + fontSize * 0.52);
      }
    }
  } else if (pb.frame === "film-35mm") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")?.drawImage(ctx.canvas, 0, 0);

    const sideBand = Math.round(minSide * 0.095);
    const vBand = Math.round(minSide * 0.045);

    ctx.fillStyle = "#0B0C0E";
    ctx.fillRect(0, 0, w, h);

    const innerW = Math.max(10, w - sideBand * 2);
    const innerH = Math.max(10, h - vBand * 2);
    ctx.drawImage(snap, 0, 0, w, h, sideBand, vBand, innerW, innerH);

    // Authentic 35mm sprocket perforations on left & right bands
    const holeW = Math.round(sideBand * 0.44);
    const holeH = Math.round(holeW * 1.45);
    const step = Math.round(holeH * 1.65);
    ctx.fillStyle = "#1E222B";
    for (let y = vBand; y < h - vBand - holeH; y += step) {
      ctx.beginPath();
      ctx.roundRect(Math.round((sideBand - holeW) / 2), y, holeW, holeH, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(w - sideBand + Math.round((sideBand - holeW) / 2), y, holeW, holeH, 3);
      ctx.fill();
    }

    // Glowing Kodak amber edge markings
    const markSize = Math.max(10, Math.round(minSide * 0.022));
    ctx.fillStyle = "#F5A623";
    ctx.font = `700 ${markSize}px ui-monospace, Menlo, monospace`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(`PORTRA 400 · ${caption.toUpperCase()}`, sideBand, vBand * 0.5);
    if (pb.showDate) {
      ctx.textAlign = "right";
      ctx.fillText(`36A  ${dateStr}`, w - sideBand, h - vBand * 0.5);
    }
  } else if (pb.frame === "magazine") {
    // Editorial Magazine Cover overlay
    const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.28);
    topGrad.addColorStop(0, "rgba(0,0,0,0.58)");
    topGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, h * 0.28);

    const botGrad = ctx.createLinearGradient(0, h * 0.78, 0, h);
    botGrad.addColorStop(0, "rgba(0,0,0,0)");
    botGrad.addColorStop(1, "rgba(0,0,0,0.65)");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, h * 0.78, w, h * 0.22);

    const margin = Math.round(minSide * 0.045);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = Math.max(1, minSide * 0.0025);
    ctx.strokeRect(margin * 0.6, margin * 0.6, w - margin * 1.2, h - margin * 1.2);

    const mastheadSize = Math.max(24, Math.round(w * 0.11));
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `800 ${mastheadSize}px Georgia, 'Times New Roman', serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("STUDIO AI", w / 2, margin * 0.9);

    const subSize = Math.max(11, Math.round(minSide * 0.026));
    ctx.fillStyle = "#F5A623";
    ctx.font = `700 ${subSize}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(caption.toUpperCase(), margin, h - margin);

    if (pb.showDate) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.textAlign = "right";
      ctx.fillText(`EDITION · ${dateStr}`, w - margin, h - margin);
    }
  } else if (pb.frame === "y2k-cam") {
    // Retro 2000s CCD Digicam Viewfinder HUD
    const m = Math.round(minSide * 0.055);
    const arm = Math.round(minSide * 0.065);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.lineWidth = Math.max(2, minSide * 0.004);

    // 4 viewfinder corner brackets
    const corners: [number, number, number, number][] = [
      [m, m, 1, 1],
      [w - m, m, -1, 1],
      [m, h - m, 1, -1],
      [w - m, h - m, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * arm);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * arm, cy);
      ctx.stroke();
    }

    // Center focus crosshair
    const cross = Math.round(minSide * 0.022);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = Math.max(1, minSide * 0.002);
    ctx.beginPath();
    ctx.moveTo(w / 2 - cross, h / 2);
    ctx.lineTo(w / 2 + cross, h / 2);
    ctx.moveTo(w / 2, h / 2 - cross);
    ctx.lineTo(w / 2, h / 2 + cross);
    ctx.stroke();

    // REC dot & label top-left
    const fontSize = Math.max(12, Math.round(minSide * 0.032));
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    ctx.arc(m + fontSize * 0.65, m + fontSize * 0.75, fontSize * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${fontSize}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`REC  ${caption}`, m + fontSize * 1.2, m + fontSize * 0.78);

    // Glowing orange vintage CCD date stamp bottom-right
    if (pb.showDate) {
      ctx.shadowColor = "rgba(249, 115, 22, 0.85)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#FB923C";
      ctx.textAlign = "right";
      ctx.font = `700 ${Math.round(fontSize * 1.05)}px ui-monospace, Menlo, monospace`;
      ctx.fillText(`'${String(today.getFullYear()).slice(-2)} ${String(today.getMonth() + 1).padStart(2, "0")} ${String(today.getDate()).padStart(2, "0")}`, w - m - 6, h - m - fontSize * 0.6);
    }
  } else if (pb.frame === "instax-wide") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")?.drawImage(ctx.canvas, 0, 0);

    const padX = Math.round(minSide * 0.055);
    const padTop = Math.round(minSide * 0.055);
    const padBottom = Math.round(minSide * 0.15);

    ctx.fillStyle = frameColor;
    ctx.fillRect(0, 0, w, h);

    const innerW = Math.max(10, w - padX * 2);
    const innerH = Math.max(10, h - padTop - padBottom);
    const radius = Math.round(minSide * 0.015);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = Math.round(minSide * 0.018);
    ctx.beginPath();
    ctx.roundRect(padX, padTop, innerW, innerH, radius);
    ctx.clip();
    ctx.drawImage(snap, 0, 0, w, h, padX, padTop, innerW, innerH);
    ctx.restore();

    ctx.strokeStyle = darkBg ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.12)";
    ctx.lineWidth = Math.max(1, minSide * 0.0022);
    ctx.beginPath();
    ctx.roundRect(padX, padTop, innerW, innerH, radius);
    ctx.stroke();

    const textY = h - padBottom * 0.5;
    const fontSize = Math.max(12, Math.round(minSide * 0.036));
    ctx.fillStyle = inkColor;
    ctx.font = `700 italic ${fontSize}px Georgia, serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(`instax · ${caption}`, padX, textY);
    if (pb.showDate) {
      ctx.textAlign = "right";
      ctx.fillStyle = mutedInk;
      ctx.font = `600 ${Math.round(fontSize * 0.62)}px ui-monospace, Menlo, monospace`;
      ctx.fillText(dateStr, w - padX, textY);
    }
  } else if (pb.frame === "gallery-mat") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")?.drawImage(ctx.canvas, 0, 0);

    const padX = Math.round(minSide * 0.105);
    const padTop = Math.round(minSide * 0.105);
    const padBottom = Math.round(minSide * 0.155);

    ctx.fillStyle = frameColor;
    ctx.fillRect(0, 0, w, h);

    const innerW = Math.max(10, w - padX * 2);
    const innerH = Math.max(10, h - padTop - padBottom);
    ctx.drawImage(snap, 0, 0, w, h, padX, padTop, innerW, innerH);

    // Double fine-art museum mat lines
    ctx.strokeStyle = darkBg ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.22)";
    ctx.lineWidth = Math.max(1, minSide * 0.002);
    ctx.strokeRect(padX, padTop, innerW, innerH);
    const bevel = Math.round(minSide * 0.012);
    ctx.strokeStyle = darkBg ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.08)";
    ctx.strokeRect(padX - bevel, padTop - bevel, innerW + bevel * 2, innerH + bevel * 2);

    const textY = h - padBottom * 0.46;
    const fontSize = Math.max(11, Math.round(minSide * 0.028));
    ctx.fillStyle = inkColor;
    ctx.font = `600 ${fontSize}px Georgia, 'Times New Roman', serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(
      pb.showDate ? `${caption.toUpperCase()}  —  ${dateStr}` : caption.toUpperCase(),
      w / 2,
      textY
    );
  } else if (pb.frame === "film-120") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")?.drawImage(ctx.canvas, 0, 0);

    const hBand = Math.round(minSide * 0.045);
    const vBand = Math.round(minSide * 0.085);
    ctx.fillStyle = "#090A0D";
    ctx.fillRect(0, 0, w, h);

    const innerW = Math.max(10, w - hBand * 2);
    const innerH = Math.max(10, h - vBand * 2);
    ctx.drawImage(snap, 0, 0, w, h, hBand, vBand, innerW, innerH);

    const markSize = Math.max(11, Math.round(minSide * 0.025));
    ctx.fillStyle = "#F5A623";
    ctx.font = `700 ${markSize}px ui-monospace, Menlo, monospace`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(`HASSELBLAD 120  ▲  06`, hBand, vBand * 0.5);
    ctx.textAlign = "right";
    ctx.fillText(caption.toUpperCase(), w - hBand, vBand * 0.5);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(245, 166, 35, 0.82)";
    ctx.fillText(`KODAK PORTRA 400  •  6×6`, hBand, h - vBand * 0.5);
    if (pb.showDate) {
      ctx.textAlign = "right";
      ctx.fillText(dateStr, w - hBand, h - vBand * 0.5);
    }
  } else if (pb.frame === "love-diary") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")?.drawImage(ctx.canvas, 0, 0);

    const padX = Math.round(minSide * 0.068);
    const padTop = Math.round(minSide * 0.082);
    const padBottom = Math.round(minSide * 0.165);

    ctx.fillStyle = frameColor;
    ctx.fillRect(0, 0, w, h);

    // Subtle decorative dashed outer card stitching
    const stitchPad = Math.round(minSide * 0.02);
    ctx.save();
    ctx.setLineDash([Math.max(4, minSide * 0.008), Math.max(4, minSide * 0.008)]);
    ctx.strokeStyle = darkBg ? "rgba(249,168,212,0.5)" : "rgba(244,63,94,0.35)";
    ctx.lineWidth = Math.max(1.5, minSide * 0.003);
    ctx.beginPath();
    ctx.roundRect(stitchPad, stitchPad, w - stitchPad * 2, h - stitchPad * 2, Math.round(minSide * 0.035));
    ctx.stroke();
    ctx.restore();

    const innerW = Math.max(10, w - padX * 2);
    const innerH = Math.max(10, h - padTop - padBottom);
    const radius = Math.round(minSide * 0.045);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX, padTop, innerW, innerH, radius);
    ctx.clip();
    ctx.drawImage(snap, 0, 0, w, h, padX, padTop, innerW, innerH);
    ctx.restore();

    // Cute header badge + bottom heart caption
    const topSize = Math.max(11, Math.round(minSide * 0.026));
    ctx.fillStyle = darkBg ? "#F9A8D4" : "#E11D48";
    ctx.font = `700 ${topSize}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("♥  SWEET MEMORY  ♥", w / 2, padTop * 0.54);

    const fontSize = Math.max(13, Math.round(minSide * 0.04));
    ctx.fillStyle = inkColor;
    ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(
      pb.showDate ? `${caption}  ·  ${dateStr}` : `${caption} ♥`,
      w / 2,
      h - padBottom * 0.48
    );
  } else if (pb.frame === "minimal-line") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")?.drawImage(ctx.canvas, 0, 0);

    const pad = Math.round(minSide * 0.042);
    const padBottom = Math.round(minSide * 0.088);
    ctx.fillStyle = frameColor;
    ctx.fillRect(0, 0, w, h);

    const innerW = Math.max(10, w - pad * 2);
    const innerH = Math.max(10, h - pad - padBottom);
    ctx.drawImage(snap, 0, 0, w, h, pad, pad, innerW, innerH);

    const fontSize = Math.max(10, Math.round(minSide * 0.024));
    ctx.fillStyle = inkColor;
    ctx.font = `600 ${fontSize}px ui-monospace, Menlo, monospace`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(caption.toUpperCase(), pad, h - padBottom * 0.5);
    if (pb.showDate) {
      ctx.fillStyle = mutedInk;
      ctx.textAlign = "right";
      ctx.fillText(dateStr, w - pad, h - padBottom * 0.5);
    }
  } else if (pb.frame === "cinema-scope") {
    const barH = Math.round(h * 0.115);
    ctx.fillStyle = "#060709";
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);

    const subSize = Math.max(13, Math.round(minSide * 0.032));
    ctx.fillStyle = "#FDE68A";
    ctx.font = `500 italic ${subSize}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(caption || "A Studio AI Film", w / 2, h - barH * 0.5);

    if (pb.showDate) {
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.font = `600 ${Math.round(subSize * 0.65)}px ui-monospace, Menlo, monospace`;
      ctx.fillText(`ANAMORPHIC 2.39:1  ·  ${dateStr}`, w / 2, barH * 0.5);
    }
  }

  ctx.restore();
}

export function emptyHistogram(): HistogramData {
  return {
    r: new Array<number>(64).fill(0),
    g: new Array<number>(64).fill(0),
    b: new Array<number>(64).fill(0),
    luma: new Array<number>(64).fill(0),
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export const EXPORT_FORMAT_META: Record<
  ExportFormat,
  { mime: string; ext: string; label: string; badge: string; lossy: boolean; hint: string }
> = {
  jpeg: {
    mime: "image/jpeg",
    ext: "jpg",
    label: "JPEG (.jpg)",
    badge: "Phổ biến",
    lossy: true,
    hint: "Tương thích mọi thiết bị, gọn nhẹ cho chia sẻ & lưu trữ.",
  },
  png: {
    mime: "image/png",
    ext: "png",
    label: "PNG (.png)",
    badge: "Không nén",
    lossy: false,
    hint: "Chất lượng Lossless sắc nét tuyệt đối cho in ấn & đồ họa.",
  },
  webp: {
    mime: "image/webp",
    ext: "webp",
    label: "WebP (.webp)",
    badge: "Nhẹ & Nét",
    lossy: true,
    hint: "Dung lượng nhỏ hơn ~30% so với JPG nhưng vẫn giữ chi tiết cao.",
  },
  avif: {
    mime: "image/avif",
    ext: "avif",
    label: "AVIF (.avif)",
    badge: "Thế hệ mới",
    lossy: true,
    hint: "Nén siêu tối ưu & dải màu sâu (tự chuyển WebP nếu trình duyệt chưa hỗ trợ).",
  },
};

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export async function exportPhotoBlob(
  imageUrl: string,
  params: PostProcessParams,
  options: Partial<ExportOptions> = {}
): Promise<{ blob: Blob; ext: string; actualFormat: ExportFormat; fellBack: boolean }> {
  const format: ExportFormat = options.format ?? "jpeg";
  const maxEdge = options.maxEdge ?? 2400;
  const quality01 = Math.max(0.5, Math.min(1, (options.quality ?? 95) / 100));

  const img = await loadImageElement(imageUrl);
  const canvas = document.createElement("canvas");
  renderProcessedCanvas(img, canvas, params, maxEdge);

  const meta = EXPORT_FORMAT_META[format];
  const blob = await canvasToBlobAsync(
    canvas,
    meta.mime,
    meta.lossy ? quality01 : undefined
  );

  // Some browsers silently return image/png when requested mime (e.g. image/avif) is unsupported
  if (blob && blob.type === meta.mime) {
    return { blob, ext: meta.ext, actualFormat: format, fellBack: false };
  }

  // Graceful fallback to WebP or JPEG when AVIF/WebP encoding isn't supported by the browser
  const fallbackOrder: ExportFormat[] = format === "avif" ? ["webp", "jpeg"] : ["jpeg"];
  for (const fb of fallbackOrder) {
    const fbMeta = EXPORT_FORMAT_META[fb];
    const fbBlob = await canvasToBlobAsync(canvas, fbMeta.mime, quality01);
    if (fbBlob && fbBlob.type === fbMeta.mime) {
      return { blob: fbBlob, ext: fbMeta.ext, actualFormat: fb, fellBack: true };
    }
  }

  if (blob) {
    return { blob, ext: "png", actualFormat: "png", fellBack: format !== "png" };
  }

  throw new Error("Không thể xuất ảnh từ Canvas.");
}
