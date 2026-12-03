"use client";

import { Lock, MoveHorizontal, RotateCw, X } from "lucide-react";
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_POST_PROCESS,
  ensureFaceLandmarks,
  rotateFaceWithLandmarks,
  type CompareViewMode,
  type DetectedFaceDTO,
  type HistogramData,
  type PostProcessParams,
} from "@/models/photo.model";
import { loadImageElement, renderProcessedCanvas } from "@/services/canvas-engine";
import type { FaceAlignTarget } from "./MobileFaceAlignDock";

export interface BeforeAfterViewerHandle {
  clearMask: () => void;
  exportMaskBlob: () => Promise<Blob | null>;
  getContainerRect: () => DOMRect | null;
}

interface BeforeAfterViewerProps {
  originalUrl: string;
  processedSourceUrl?: string;
  postProcess: PostProcessParams;
  viewMode: CompareViewMode;
  splitPercent: number;
  onSplitChange: (pct: number) => void;
  onHistogramUpdate?: (hist: HistogramData) => void;
  showCropGrid?: boolean;
  brushModeActive?: boolean;
  brushSize?: number;
  brushTool?: "paint" | "erase";
  brushColor?: string;
  brushHint?: string;
  onMaskStrokeChange?: (hasStrokes: boolean) => void;
  detectedFaces?: DetectedFaceDTO[];
  showFaceOverlay?: boolean;
  zoom?: number;
  multiTouchActive?: boolean;
  activeFaceIndex?: number;
  selectedFaceTarget?: FaceAlignTarget;
  onSelectFaceTarget?: (target: FaceAlignTarget, faceIdx?: number) => void;
  bodyAnchorY?: number;
  onUpdateFace?: (index: number, next: DetectedFaceDTO) => void;
  onRemoveFace?: (index: number) => void;
  onChangeBodyAnchorY?: (y: number) => void;
  onFinishFaceEdit?: () => void;
}

export const BeforeAfterViewer = forwardRef<BeforeAfterViewerHandle, BeforeAfterViewerProps>(
  function BeforeAfterViewer(
    {
      originalUrl,
      processedSourceUrl,
      postProcess,
      viewMode,
      splitPercent,
      onSplitChange,
      onHistogramUpdate,
      showCropGrid = false,
      brushModeActive = false,
      brushSize = 36,
      brushTool = "paint",
      brushColor = "#F43F5E",
      brushHint,
      onMaskStrokeChange,
      detectedFaces = [],
      showFaceOverlay = false,
      zoom = 1,
      multiTouchActive = false,
      activeFaceIndex = 0,
      selectedFaceTarget = "face",
      onSelectFaceTarget,
      bodyAnchorY = 0.58,
      onUpdateFace,
      onRemoveFace,
      onChangeBodyAnchorY,
      onFinishFaceEdit,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const originalImgRef = useRef<HTMLImageElement | null>(null);
    const afterImgRef = useRef<HTMLImageElement | null>(null);
    const [imagesReadyTick, setImagesReadyTick] = useState(0);
    const [dragging, setDragging] = useState(false);
    const [isDesktop, setIsDesktop] = useState(false);

    useEffect(() => {
      const mql = window.matchMedia("(min-width: 768px)");
      const update = () => setIsDesktop(mql.matches);
      update();
      mql.addEventListener("change", update);
      return () => mql.removeEventListener("change", update);
    }, []);

    const paintingRef = useRef(false);
    const lastPtRef = useRef<{ x: number; y: number } | null>(null);
    const hasStrokesRef = useRef(false);

    const faceDragRef = useRef<{
      kind:
        | "move"
        | "resize"
        | "rotate"
        | "waist"
        | "left_eye"
        | "right_eye"
        | "left_eye_resize"
        | "right_eye_resize"
        | "mouth"
        | "mouth_resize"
        | "left_cheek"
        | "right_cheek"
        | "left_cheek_resize"
        | "right_cheek_resize";
      index: number;
      startClientX: number;
      startClientY: number;
      startAngleDeg?: number;
      origFace?: Required<DetectedFaceDTO>;
      origWaistY?: number;
    } | null>(null);

    const activeAfterSource = processedSourceUrl || originalUrl;

    const clearMask = useCallback(() => {
      const mCanvas = maskCanvasRef.current;
      if (mCanvas) {
        const mCtx = mCanvas.getContext("2d");
        mCtx?.clearRect(0, 0, mCanvas.width, mCanvas.height);
      }
      hasStrokesRef.current = false;
      onMaskStrokeChange?.(false);
    }, [onMaskStrokeChange]);

    useImperativeHandle(
      ref,
      () => ({
        clearMask,
        async exportMaskBlob(): Promise<Blob | null> {
          const mCanvas = maskCanvasRef.current;
          if (!mCanvas || !hasStrokesRef.current) return null;
          return new Promise<Blob | null>((resolve) => {
            mCanvas.toBlob((blob) => resolve(blob), "image/png");
          });
        },
        getContainerRect: () => containerRef.current?.getBoundingClientRect() ?? null,
      }),
      [clearMask]
    );

    // Load images cleanly whenever URLs change
    useEffect(() => {
      let cancelled = false;
      const load = async () => {
        try {
          const origImg = await loadImageElement(originalUrl);
          const afterImg =
            activeAfterSource === originalUrl
              ? origImg
              : await loadImageElement(activeAfterSource).catch(() => origImg);
          if (cancelled) return;
          originalImgRef.current = origImg;
          afterImgRef.current = afterImg;
          setImagesReadyTick((t) => t + 1);
        } catch {
          // Ignore transient URLs
        }
      };
      void load();
      return () => {
        cancelled = true;
      };
    }, [originalUrl, activeAfterSource]);

    // Clear mask when switching photo
    useEffect(() => {
      clearMask();
    }, [originalUrl, clearMask]);

    const effectiveMode = brushModeActive ? "after" : viewMode;
    const isDesktopSideBySide = isDesktop && effectiveMode === "split";

    // Render canvases whenever params, loaded images, or layout mode change
    useEffect(() => {
      const origImg = originalImgRef.current;
      const afterImg = afterImgRef.current;
      const beforeCanvas = beforeCanvasRef.current;
      const afterCanvas = afterCanvasRef.current;
      if (!origImg || !afterImg || !beforeCanvas || !afterCanvas) return;

      const raf = requestAnimationFrame(() => {
        renderProcessedCanvas(
          origImg,
          beforeCanvas,
          {
            ...DEFAULT_POST_PROCESS,
            cropAspect: postProcess.cropAspect,
            cropZoom: postProcess.cropZoom ?? 100,
            cropOffsetX: postProcess.cropOffsetX ?? 0,
            cropOffsetY: postProcess.cropOffsetY ?? 0,
            rotation: postProcess.rotation,
            flipH: postProcess.flipH,
            flipV: postProcess.flipV,
          },
          1200
        );

        const hist = renderProcessedCanvas(afterImg, afterCanvas, postProcess, 1200);
        onHistogramUpdate?.(hist);

        // Keep mask canvas pixel dimensions synced with afterCanvas
        const mCanvas = maskCanvasRef.current;
        if (mCanvas && (mCanvas.width !== afterCanvas.width || mCanvas.height !== afterCanvas.height)) {
          mCanvas.width = afterCanvas.width;
          mCanvas.height = afterCanvas.height;
          hasStrokesRef.current = false;
          onMaskStrokeChange?.(false);
        }
      });

      return () => cancelAnimationFrame(raf);
    }, [imagesReadyTick, postProcess, onHistogramUpdate, onMaskStrokeChange, isDesktopSideBySide]);

    const updateSplitFromClientX = useCallback(
      (clientX: number) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        onSplitChange(Math.max(2, Math.min(98, pct)));
      },
      [onSplitChange]
    );

    const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (viewMode !== "split" || brushModeActive) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
      updateSplitFromClientX(e.clientX);
    };

    const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging || viewMode !== "split" || brushModeActive) return;
      e.stopPropagation();
      updateSplitFromClientX(e.clientX);
    };

    const handleSplitPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging) return;
      e.stopPropagation();
      setDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    };

    // Magic Brush Mask Painting Handlers
    const clientToMaskCoords = (clientX: number, clientY: number) => {
      const mCanvas = maskCanvasRef.current;
      if (!mCanvas) return null;
      const rect = mCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const scaleX = mCanvas.width / rect.width;
      const scaleY = mCanvas.height / rect.height;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
        scale: (scaleX + scaleY) * 0.5,
      };
    };

    const drawBrushSegment = (from: { x: number; y: number }, to: { x: number; y: number }, scale: number) => {
      const mCanvas = maskCanvasRef.current;
      if (!mCanvas) return;
      const ctx = mCanvas.getContext("2d");
      if (!ctx) return;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(4, brushSize * scale);
      if (brushTool === "erase") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.strokeStyle = "rgba(0,0,0,1)";
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = brushColor;
      }

      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();

      if (brushTool === "paint" && !hasStrokesRef.current) {
        hasStrokesRef.current = true;
        onMaskStrokeChange?.(true);
      }
    };

    const handleMaskPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!brushModeActive) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = clientToMaskCoords(e.clientX, e.clientY);
      if (!pt) return;
      paintingRef.current = true;
      lastPtRef.current = { x: pt.x, y: pt.y };
      drawBrushSegment({ x: pt.x, y: pt.y }, { x: pt.x + 0.1, y: pt.y + 0.1 }, pt.scale);
    };

    const handleMaskPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!brushModeActive || !paintingRef.current || !lastPtRef.current) return;
      e.stopPropagation();
      const pt = clientToMaskCoords(e.clientX, e.clientY);
      if (!pt) return;
      drawBrushSegment(lastPtRef.current, { x: pt.x, y: pt.y }, pt.scale);
      lastPtRef.current = { x: pt.x, y: pt.y };
    };

    const handleMaskPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!paintingRef.current) return;
      e.stopPropagation();
      paintingRef.current = false;
      lastPtRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    };

    // Cancel single-finger landmark drag immediately when 2-finger pinch/pan begins
    useEffect(() => {
      if (multiTouchActive) {
        faceDragRef.current = null;
        paintingRef.current = false;
        lastPtRef.current = null;
      }
    }, [multiTouchActive]);

    // Interactive Face Box, Rotate Knob & Individual Landmark Dragging (Eyes, Mouth, Cheeks, Waist)
    const startFaceDrag = (
      e: React.PointerEvent<HTMLElement>,
      kind:
        | "move"
        | "resize"
        | "rotate"
        | "waist"
        | "left_eye"
        | "right_eye"
        | "left_eye_resize"
        | "right_eye_resize"
        | "mouth"
        | "mouth_resize"
        | "left_cheek"
        | "right_cheek"
        | "left_cheek_resize"
        | "right_cheek_resize",
      index: number
    ) => {
      // Allow 2nd finger to bubble cleanly to ZoomStage for pinch-to-zoom!
      if (!e.isPrimary || multiTouchActive || (e.pointerType === "mouse" && e.button !== 0)) {
        faceDragRef.current = null;
        return;
      }
      const rawFace = detectedFaces[index];
      const origFace = rawFace ? ensureFaceLandmarks(rawFace) : undefined;
      if (
        kind === "left_eye" ||
        kind === "right_eye" ||
        kind === "mouth" ||
        kind === "left_cheek" ||
        kind === "right_cheek" ||
        kind === "waist"
      ) {
        onSelectFaceTarget?.(kind, index);
      } else if (kind === "move" || kind === "resize" || kind === "rotate") {
        onSelectFaceTarget?.("face", index);
      }
      // Locked face frames stay pinned to exact coordinates — allow panning right over them!
      if (kind !== "waist" && origFace?.locked) {
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      let startAngleDeg = 0;
      if (kind === "rotate" && origFace && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const cxPx = rect.left + (origFace.x + origFace.w * 0.5) * rect.width;
        const cyPx = rect.top + (origFace.y + origFace.h * 0.5) * rect.height;
        startAngleDeg = (Math.atan2(e.clientY - cyPx, e.clientX - cxPx) * 180) / Math.PI;
      }
      faceDragRef.current = {
        kind,
        index,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startAngleDeg,
        origFace,
        origWaistY: bodyAnchorY,
      };
    };

    const moveFaceDrag = (e: React.PointerEvent<HTMLElement>) => {
      const drag = faceDragRef.current;
      if (!drag) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      e.stopPropagation();

      const dx = (e.clientX - drag.startClientX) / rect.width;
      const dy = (e.clientY - drag.startClientY) / rect.height;
      const clamp01 = (v: number) => Math.max(0.01, Math.min(0.99, Number(v.toFixed(4))));

      if (drag.kind === "waist" && drag.origWaistY !== undefined) {
        const nextY = Math.max(0.28, Math.min(0.84, drag.origWaistY + dy));
        onChangeBodyAnchorY?.(Number(nextY.toFixed(3)));
        return;
      }

      if (!drag.origFace) return;
      const orig = drag.origFace;

      if (drag.kind === "rotate") {
        const cxPx = rect.left + (orig.x + orig.w * 0.5) * rect.width;
        const cyPx = rect.top + (orig.y + orig.h * 0.5) * rect.height;
        const curAngleDeg = (Math.atan2(e.clientY - cyPx, e.clientX - cxPx) * 180) / Math.PI;
        let delta = curAngleDeg - (drag.startAngleDeg ?? curAngleDeg);
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        const nextRoll = Math.max(-60, Math.min(60, Math.round(orig.roll + delta)));
        const aspect = rect.width / rect.height;
        onUpdateFace?.(drag.index, rotateFaceWithLandmarks(orig, nextRoll, aspect));
      } else if (drag.kind === "move") {
        const nextX = Math.max(0, Math.min(1 - orig.w, orig.x + dx));
        const nextY = Math.max(0, Math.min(1 - orig.h, orig.y + dy));
        const shiftX = nextX - orig.x;
        const shiftY = nextY - orig.y;
        onUpdateFace?.(drag.index, {
          ...orig,
          x: Number(nextX.toFixed(4)),
          y: Number(nextY.toFixed(4)),
          left_eye: { ...orig.left_eye, x: clamp01(orig.left_eye.x + shiftX), y: clamp01(orig.left_eye.y + shiftY) },
          right_eye: { ...orig.right_eye, x: clamp01(orig.right_eye.x + shiftX), y: clamp01(orig.right_eye.y + shiftY) },
          mouth: { ...orig.mouth, x: clamp01(orig.mouth.x + shiftX), y: clamp01(orig.mouth.y + shiftY) },
          left_cheek: { ...orig.left_cheek, x: clamp01(orig.left_cheek.x + shiftX), y: clamp01(orig.left_cheek.y + shiftY) },
          right_cheek: { ...orig.right_cheek, x: clamp01(orig.right_cheek.x + shiftX), y: clamp01(orig.right_cheek.y + shiftY) },
        });
      } else if (drag.kind === "resize") {
        const nextW = Math.max(0.02, Math.min(1 - orig.x, orig.w + dx));
        const nextH = Math.max(0.02, Math.min(1 - orig.y, orig.h + dy));
        const sx = nextW / Math.max(0.01, orig.w);
        const sy = nextH / Math.max(0.01, orig.h);
        const scalePt = (pt: typeof orig.left_eye) => ({
          ...pt,
          x: clamp01(orig.x + (pt.x - orig.x) * sx),
          y: clamp01(orig.y + (pt.y - orig.y) * sy),
          r: Math.max(0.003, Number((pt.r * sx).toFixed(4))),
        });
        onUpdateFace?.(drag.index, {
          ...orig,
          w: Number(nextW.toFixed(4)),
          h: Number(nextH.toFixed(4)),
          left_eye: scalePt(orig.left_eye),
          right_eye: scalePt(orig.right_eye),
          mouth: {
            ...orig.mouth,
            x: clamp01(orig.x + (orig.mouth.x - orig.x) * sx),
            y: clamp01(orig.y + (orig.mouth.y - orig.y) * sy),
            rx: Math.max(0.005, Number((orig.mouth.rx * sx).toFixed(4))),
            ry: Math.max(0.003, Number((orig.mouth.ry * sy).toFixed(4))),
          },
          left_cheek: scalePt(orig.left_cheek),
          right_cheek: scalePt(orig.right_cheek),
        });
      } else if (
        drag.kind === "left_eye" ||
        drag.kind === "right_eye" ||
        drag.kind === "left_cheek" ||
        drag.kind === "right_cheek"
      ) {
        const prevPt = orig[drag.kind];
        onUpdateFace?.(drag.index, {
          ...orig,
          [drag.kind]: {
            ...prevPt,
            x: clamp01(prevPt.x + dx),
            y: clamp01(prevPt.y + dy),
          },
        });
      } else if (
        drag.kind === "left_eye_resize" ||
        drag.kind === "right_eye_resize" ||
        drag.kind === "left_cheek_resize" ||
        drag.kind === "right_cheek_resize"
      ) {
        const partKey = drag.kind.replace("_resize", "") as
          | "left_eye"
          | "right_eye"
          | "left_cheek"
          | "right_cheek";
        const prevPt = orig[partKey];
        onUpdateFace?.(drag.index, {
          ...orig,
          [partKey]: {
            ...prevPt,
            r: Math.max(0.003, Math.min(0.16, Number((prevPt.r + dx * 0.7).toFixed(4)))),
          },
        });
      } else if (drag.kind === "mouth") {
        onUpdateFace?.(drag.index, {
          ...orig,
          mouth: {
            ...orig.mouth,
            x: clamp01(orig.mouth.x + dx),
            y: clamp01(orig.mouth.y + dy),
          },
        });
      } else if (drag.kind === "mouth_resize") {
        onUpdateFace?.(drag.index, {
          ...orig,
          mouth: {
            ...orig.mouth,
            rx: Math.max(0.005, Math.min(0.18, Number((orig.mouth.rx + dx).toFixed(4)))),
            ry: Math.max(0.003, Math.min(0.10, Number((orig.mouth.ry + dy * 0.6).toFixed(4)))),
          },
        });
      }
    };

    const endFaceDrag = (e: React.PointerEvent<HTMLElement>) => {
      if (!faceDragRef.current) return;
      e.stopPropagation();
      faceDragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      onFinishFaceEdit?.();
    };

    const invZoom = 1 / Math.max(0.5, zoom);
    const hairlinePx = `${Number((1.5 * invZoom).toFixed(2))}px`;
    const activeBorderPx = `${Number((2 * invZoom).toFixed(2))}px`;
    const showBeforeClip =
      effectiveMode === "before"
        ? "inset(0 0 0 0)"
        : effectiveMode === "after"
          ? "inset(0 100% 0 0)"
          : `inset(0 ${100 - splitPercent}% 0 0)`;

    const mobileDragKind:
      | "move"
      | "waist"
      | "left_eye"
      | "right_eye"
      | "mouth"
      | "left_cheek"
      | "right_cheek" =
      selectedFaceTarget === "face" ? "move" : selectedFaceTarget;
    const safeActiveFaceIdx =
      detectedFaces.length > 0 ? Math.min(activeFaceIndex, detectedFaces.length - 1) : 0;

    return (
      <div
        className={
          isDesktopSideBySide
            ? "flex items-center justify-center gap-3 max-w-full max-h-full select-none"
            : "inline-flex items-center justify-center max-w-full max-h-full select-none"
        }
        style={{ WebkitUserSelect: "none" }}
      >
        {/* Desktop Side-by-Side: Left Original Panel */}
        {isDesktopSideBySide && (
          <div className="relative inline-flex items-center justify-center max-w-full max-h-full shadow-[0_24px_70px_rgba(0,0,0,0.75)] rounded-[4px] overflow-hidden ring-1 ring-white/10">
            <canvas
              ref={beforeCanvasRef}
              className="block max-w-[calc(50cqw-10px)] max-h-[100cqh] w-auto h-auto object-contain"
            />
            <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-black/70 backdrop-blur-md border border-white/15 px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#E5E7EB]">
              Gốc
            </span>
          </div>
        )}

        {/* Main / Right Processed Panel */}
        <div
          ref={containerRef}
          className={`relative inline-flex items-center justify-center max-w-full max-h-full select-none shadow-[0_24px_70px_rgba(0,0,0,0.75)] rounded-[4px] overflow-hidden ${
            isDesktopSideBySide ? "ring-1 ring-[#F5A623]/30" : "ring-1 ring-white/10"
          }`}
          style={{
            touchAction:
              effectiveMode === "split" || brushModeActive || showFaceOverlay ? "none" : "none",
            WebkitUserSelect: "none",
          }}
        >
          {/* After (Processed) Layer — container-query sized to fit any mobile sheet detent & desktop cleanly */}
          <canvas
            ref={afterCanvasRef}
            className={`block ${
              isDesktopSideBySide ? "max-w-[calc(50cqw-10px)]" : "max-w-[100cqw]"
            } max-h-[100cqh] w-auto h-auto object-contain`}
          />

          {/* Before (Original) Layer — overlaid with clip-path on mobile or single-view modes */}
          {!isDesktopSideBySide && (
            <canvas
              ref={beforeCanvasRef}
              style={{ clipPath: showBeforeClip }}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
          )}

        {/* Interactive Magic Brush Mask Canvas Overlay */}
        <canvas
          ref={maskCanvasRef}
          onPointerDown={handleMaskPointerDown}
          onPointerMove={handleMaskPointerMove}
          onPointerUp={handleMaskPointerUp}
          onPointerCancel={handleMaskPointerUp}
          style={{ opacity: brushModeActive ? 0.58 : 0 }}
          className={`absolute inset-0 w-full h-full object-contain ${
            brushModeActive ? "pointer-events-auto cursor-crosshair" : "pointer-events-none"
          }`}
        />

        {/* Interactive Face & Waist Alignment Overlay (Zoom-Invariant Hairlines + Clean Mobile Mode!) */}
        {showFaceOverlay && !brushModeActive && (
          <div className="absolute inset-0 pointer-events-none z-20">
            {/* Mobile Full-Overlay 1-Finger Drag Pad: ONLY active when selected face is UNLOCKED (locked faces let 1-finger pan glide freely!) */}
            {!(
              selectedFaceTarget !== "waist" &&
              detectedFaces[safeActiveFaceIdx]?.locked
            ) && (
              <div
                onPointerDown={(e) => startFaceDrag(e, mobileDragKind, safeActiveFaceIdx)}
                onPointerMove={moveFaceDrag}
                onPointerUp={endFaceDrag}
                onPointerCancel={endFaceDrag}
                className="md:hidden pointer-events-auto absolute inset-0 touch-none"
                aria-hidden="true"
              />
            )}

            {/* Desktop Guide Banner (hidden on Mobile — Mobile uses external MobileFaceAlignDock!) */}
            <div
              style={{ transform: `translateX(-50%) scale(${invZoom})`, transformOrigin: "bottom center" }}
              className="hidden md:block pointer-events-none absolute bottom-2.5 left-1/2 rounded-full bg-black/82 border border-[#34D399]/60 backdrop-blur-md px-3 py-1 text-[10px] font-semibold text-[#D1FAE5] shadow-lg whitespace-nowrap"
            >
              {detectedFaces.length > 0
                ? "Kéo riêng từng điểm Mắt (xanh), Môi (hồng), Má (cam) hoặc kéo khung mặt"
                : "Chưa có khung mặt — bấm '+ Đặt khung' bên phải"}
            </div>

            {/* Draggable Waist Anchor Line */}
            <div
              style={{ top: `${bodyAnchorY * 100}%` }}
              onPointerDown={(e) => startFaceDrag(e, "waist", 0)}
              onPointerMove={moveFaceDrag}
              onPointerUp={endFaceDrag}
              onPointerCancel={endFaceDrag}
              title="Kéo lên/xuống để chỉnh đúng vị trí vòng eo"
              className={`pointer-events-none md:pointer-events-auto absolute inset-x-0 -translate-y-1/2 py-2 cursor-ns-resize group transition-opacity ${
                selectedFaceTarget === "waist" ? "opacity-100" : "opacity-45 md:opacity-100"
              }`}
            >
              <div
                style={{ borderTopWidth: selectedFaceTarget === "waist" ? activeBorderPx : hairlinePx }}
                className="h-px w-full border-dashed border-[#F5A623]/85 shadow-[0_0_8px_rgba(245,166,35,0.6)]"
              />
              <span
                style={{ transform: `translateY(-50%) scale(${invZoom})`, transformOrigin: "right center" }}
                className="hidden md:inline-block absolute right-2 top-1/2 rounded bg-[#0B0C0E]/90 border border-[#F5A623]/70 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-[#F5A623] group-hover:bg-[#F5A623] group-hover:text-[#0B0C0E] transition-colors"
              >
                Vùng eo ↕
              </span>
            </div>

            {/* Detected / Manual Face Boxes + Independent Movable Landmarks */}
            {detectedFaces.map((rawFace, idx) => {
              const face = ensureFaceLandmarks(rawFace);
              const isFaceSelected = idx === safeActiveFaceIdx && selectedFaceTarget === "face";
              const isPartActive = (p: FaceAlignTarget) =>
                idx === safeActiveFaceIdx && selectedFaceTarget === p;

              return (
                <React.Fragment key={`face-group-${idx}`}>
                  {/* Natural Oval Face Contour (Scale-invariant border!) */}
                  <div
                    style={{
                      left: `${face.x * 100}%`,
                      top: `${face.y * 100}%`,
                      width: `${face.w * 100}%`,
                      height: `${face.h * 100}%`,
                      transform: `rotate(${face.roll}deg)`,
                      transformOrigin: "center center",
                      borderWidth: isFaceSelected ? activeBorderPx : hairlinePx,
                    }}
                    onPointerDown={(e) => startFaceDrag(e, "move", idx)}
                    onPointerMove={moveFaceDrag}
                    onPointerUp={endFaceDrag}
                    onPointerCancel={endFaceDrag}
                    className={`pointer-events-none md:pointer-events-auto absolute rounded-[50%] ${
                      face.locked
                        ? "border-solid border-[#10B981] cursor-default"
                        : "border-dashed border-[#34D399]/90 cursor-move"
                    } transition-opacity ${
                      isFaceSelected
                        ? "bg-[#10B981]/10 opacity-100 shadow-[0_0_16px_rgba(16,185,129,0.3)]"
                        : "bg-transparent opacity-55 md:opacity-100 md:bg-[#10B981]/8"
                    }`}
                  >
                    {/* Subtle Facial Symmetry Axis Hairlines inside Oval */}
                    <span
                      aria-hidden="true"
                      style={{ width: hairlinePx }}
                      className="pointer-events-none absolute inset-y-[10%] left-1/2 -translate-x-1/2 bg-[#6EE7B7]/30"
                    />
                    <span
                      aria-hidden="true"
                      style={{ height: hairlinePx }}
                      className="pointer-events-none absolute inset-x-[12%] top-[39%] bg-[#6EE7B7]/25"
                    />

                    {/* Desktop-Only Top-Center Interactive Rotate Handle (hidden when locked!) */}
                    {!face.locked && (
                      <div
                        onPointerDown={(e) => startFaceDrag(e, "rotate", idx)}
                        onPointerMove={moveFaceDrag}
                        onPointerUp={endFaceDrag}
                        onPointerCancel={endFaceDrag}
                        style={{
                          transform: `translateX(-50%) scale(${invZoom})`,
                          transformOrigin: "bottom center",
                        }}
                        title="Kéo xoay khung oval cho ảnh nghiêng / xéo (-60° đến +60°)"
                        className="hidden md:flex absolute -top-9 left-1/2 flex-col items-center cursor-grab active:cursor-grabbing group"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#10B981] text-[#0B0C0E] border-2 border-[#0B0C0E] shadow-[0_0_10px_rgba(16,185,129,0.7)] group-hover:scale-110 transition-transform">
                          <RotateCw className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                        </span>
                        <span className="h-3 w-0.5 bg-[#34D399]" aria-hidden="true" />
                      </div>
                    )}

                    {/* Desktop-Only Top-Left Face Badge (counter-scaled!) */}
                    <span
                      style={{
                        transform: `scale(${invZoom})`,
                        transformOrigin: "bottom left",
                      }}
                      className="hidden md:inline-flex items-center gap-1 pointer-events-none absolute -top-5 left-2 rounded-full bg-[#10B981] px-2 py-0.5 font-mono-tech text-[9px] font-bold text-[#0B0C0E] shadow whitespace-nowrap"
                    >
                      {face.locked && <Lock className="w-2.5 h-2.5" aria-hidden="true" />}
                      <span>{face.label || `Người #${idx + 1}`}</span>
                      {face.angle === "left_profile"
                        ? " · Nghiêng T"
                        : face.angle === "right_profile"
                          ? " · Nghiêng P"
                          : ""}
                      {face.roll !== 0 ? ` · ${face.roll > 0 ? `+${face.roll}` : face.roll}°` : ""}
                    </span>

                    {/* Desktop-Only Top-Right Remove Face Button (counter-scaled!) */}
                    {onRemoveFace && !face.locked && (
                      <button
                        type="button"
                        style={{
                          transform: `scale(${invZoom})`,
                          transformOrigin: "bottom right",
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveFace(idx);
                        }}
                        title="Xóa khung gương mặt này"
                        aria-label={`Xóa khung gương mặt ${idx + 1}`}
                        className="hidden md:flex absolute -top-5 right-2 h-4 w-4 items-center justify-center rounded-full bg-[#EF4444] text-white hover:bg-[#DC2626] shadow cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" aria-hidden="true" />
                      </button>
                    )}

                    {/* Desktop-Only Bottom-Right Oval Resize Handle (hidden when locked!) */}
                    {!face.locked && (
                      <div
                        onPointerDown={(e) => startFaceDrag(e, "resize", idx)}
                        onPointerMove={moveFaceDrag}
                        onPointerUp={endFaceDrag}
                        onPointerCancel={endFaceDrag}
                        style={{ transform: `scale(${invZoom})` }}
                        title="Kéo để phóng to / thu nhỏ khung mặt hình oval"
                        className="hidden md:block absolute bottom-[8%] right-[8%] h-4 w-4 rounded-full bg-[#34D399] border-2 border-[#0B0C0E] cursor-nwse-resize shadow-md hover:scale-110 transition-transform"
                      />
                    )}
                  </div>

                  {/* Independent Left Eye Handle + True Distant Scale + Tilt + Eyebrow Guide */}
                  {face.left_eye.enabled && (
                    <div
                      style={{
                        left: `${face.left_eye.x * 100}%`,
                        top: `${face.left_eye.y * 100}%`,
                        width: `${Math.max(1.2, face.left_eye.r * 220)}%`,
                        height: `${Math.max(0.8, face.left_eye.r * 135)}%`,
                        transform: `translate(-50%, -50%) rotate(${face.roll + (face.left_eye.tilt ?? 0)}deg)`,
                        borderWidth: isPartActive("left_eye") ? activeBorderPx : hairlinePx,
                      }}
                      onPointerDown={(e) => startFaceDrag(e, "left_eye", idx)}
                      onPointerMove={moveFaceDrag}
                      onPointerUp={endFaceDrag}
                      onPointerCancel={endFaceDrag}
                      title="Kéo để căn Mắt trái & Lông mày trái"
                      className={`pointer-events-auto absolute rounded-full border-[#22D3EE] cursor-grab active:cursor-grabbing flex items-center justify-center transition-opacity ${
                        isPartActive("left_eye")
                          ? "bg-[#22D3EE]/24 opacity-100 shadow-[0_0_12px_rgba(34,211,238,0.85)]"
                          : "bg-[#22D3EE]/10 opacity-45 md:opacity-100 md:bg-[#22D3EE]/18"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ borderTopWidth: isPartActive("left_eye") ? activeBorderPx : hairlinePx }}
                        className="pointer-events-none absolute -top-2.5 inset-x-[-10%] h-1.5 rounded-t-full border-[#67E8F9]/90"
                      />
                      <span
                        style={{ transform: `scale(${invZoom})` }}
                        className="h-1.5 w-1.5 rounded-full bg-white shadow"
                      />
                      <span
                        style={{ transform: `translateX(-50%) scale(${invZoom})`, transformOrigin: "bottom center" }}
                        className="hidden md:inline-block pointer-events-none absolute -top-6 left-1/2 rounded bg-black/80 px-1 font-mono-tech text-[8px] font-bold text-[#67E8F9] whitespace-nowrap"
                      >
                        Mắt T
                      </span>
                      <div
                        onPointerDown={(e) => startFaceDrag(e, "left_eye_resize", idx)}
                        onPointerMove={moveFaceDrag}
                        onPointerUp={endFaceDrag}
                        onPointerCancel={endFaceDrag}
                        style={{ transform: `translateY(-50%) scale(${invZoom})` }}
                        title="Kéo để chỉnh độ lớn Mắt trái"
                        className="hidden md:block absolute -right-1.5 top-1/2 h-3 w-3 rounded-full bg-[#22D3EE] border border-[#0B0C0E] cursor-ew-resize shadow"
                      />
                    </div>
                  )}

                  {/* Independent Right Eye Handle + Real Size + Tilt + Eyebrow Guide */}
                  {face.right_eye.enabled && (
                    <div
                      style={{
                        left: `${face.right_eye.x * 100}%`,
                        top: `${face.right_eye.y * 100}%`,
                        width: `${Math.max(1.2, face.right_eye.r * 220)}%`,
                        height: `${Math.max(0.8, face.right_eye.r * 135)}%`,
                        transform: `translate(-50%, -50%) rotate(${face.roll + (face.right_eye.tilt ?? 0)}deg)`,
                        borderWidth: isPartActive("right_eye") ? activeBorderPx : hairlinePx,
                      }}
                      onPointerDown={(e) => startFaceDrag(e, "right_eye", idx)}
                      onPointerMove={moveFaceDrag}
                      onPointerUp={endFaceDrag}
                      onPointerCancel={endFaceDrag}
                      title="Kéo để căn Mắt phải & Lông mày phải"
                      className={`pointer-events-auto absolute rounded-full border-[#22D3EE] cursor-grab active:cursor-grabbing flex items-center justify-center transition-opacity ${
                        isPartActive("right_eye")
                          ? "bg-[#22D3EE]/24 opacity-100 shadow-[0_0_12px_rgba(34,211,238,0.85)]"
                          : "bg-[#22D3EE]/10 opacity-45 md:opacity-100 md:bg-[#22D3EE]/18"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ borderTopWidth: isPartActive("right_eye") ? activeBorderPx : hairlinePx }}
                        className="pointer-events-none absolute -top-2.5 inset-x-[-10%] h-1.5 rounded-t-full border-[#67E8F9]/90"
                      />
                      <span
                        style={{ transform: `scale(${invZoom})` }}
                        className="h-1.5 w-1.5 rounded-full bg-white shadow"
                      />
                      <span
                        style={{ transform: `translateX(-50%) scale(${invZoom})`, transformOrigin: "bottom center" }}
                        className="hidden md:inline-block pointer-events-none absolute -top-6 left-1/2 rounded bg-black/80 px-1 font-mono-tech text-[8px] font-bold text-[#67E8F9] whitespace-nowrap"
                      >
                        Mắt P
                      </span>
                      <div
                        onPointerDown={(e) => startFaceDrag(e, "right_eye_resize", idx)}
                        onPointerMove={moveFaceDrag}
                        onPointerUp={endFaceDrag}
                        onPointerCancel={endFaceDrag}
                        style={{ transform: `translateY(-50%) scale(${invZoom})` }}
                        title="Kéo để chỉnh độ lớn Mắt phải"
                        className="hidden md:block absolute -right-1.5 top-1/2 h-3 w-3 rounded-full bg-[#22D3EE] border border-[#0B0C0E] cursor-ew-resize shadow"
                      />
                    </div>
                  )}

                  {/* Independent Left Cheek Handle + Real Size & Tilt */}
                  {face.left_cheek.enabled && (
                    <div
                      style={{
                        left: `${face.left_cheek.x * 100}%`,
                        top: `${face.left_cheek.y * 100}%`,
                        width: `${Math.max(1.6, face.left_cheek.r * 210)}%`,
                        height: `${Math.max(1.2, face.left_cheek.r * 145)}%`,
                        transform: `translate(-50%, -50%) rotate(${face.roll + (face.left_cheek.tilt ?? 0)}deg)`,
                        borderWidth: isPartActive("left_cheek") ? activeBorderPx : hairlinePx,
                      }}
                      onPointerDown={(e) => startFaceDrag(e, "left_cheek", idx)}
                      onPointerMove={moveFaceDrag}
                      onPointerUp={endFaceDrag}
                      onPointerCancel={endFaceDrag}
                      title="Kéo để đặt gò Má trái"
                      className={`pointer-events-auto absolute rounded-full border-dashed border-[#FB923C] cursor-grab active:cursor-grabbing flex items-center justify-center transition-opacity ${
                        isPartActive("left_cheek")
                          ? "bg-[#FB923C]/22 opacity-100 shadow-[0_0_12px_rgba(251,146,60,0.75)]"
                          : "bg-[#FB923C]/10 opacity-40 md:opacity-100 md:bg-[#FB923C]/16"
                      }`}
                    >
                      <span
                        style={{ transform: `scale(${invZoom})` }}
                        className="hidden md:inline-block pointer-events-none font-mono-tech text-[8px] font-bold text-[#FDBA74] drop-shadow"
                      >
                        Má T
                      </span>
                      <div
                        onPointerDown={(e) => startFaceDrag(e, "left_cheek_resize", idx)}
                        onPointerMove={moveFaceDrag}
                        onPointerUp={endFaceDrag}
                        onPointerCancel={endFaceDrag}
                        style={{ transform: `translateY(-50%) scale(${invZoom})` }}
                        title="Kéo để chỉnh độ lớn vùng Má trái"
                        className="hidden md:block absolute -right-1.5 top-1/2 h-3 w-3 rounded-full bg-[#FB923C] border border-[#0B0C0E] cursor-ew-resize shadow"
                      />
                    </div>
                  )}

                  {/* Independent Right Cheek Handle + Real Size & Tilt */}
                  {face.right_cheek.enabled && (
                    <div
                      style={{
                        left: `${face.right_cheek.x * 100}%`,
                        top: `${face.right_cheek.y * 100}%`,
                        width: `${Math.max(1.6, face.right_cheek.r * 210)}%`,
                        height: `${Math.max(1.2, face.right_cheek.r * 145)}%`,
                        transform: `translate(-50%, -50%) rotate(${face.roll + (face.right_cheek.tilt ?? 0)}deg)`,
                        borderWidth: isPartActive("right_cheek") ? activeBorderPx : hairlinePx,
                      }}
                      onPointerDown={(e) => startFaceDrag(e, "right_cheek", idx)}
                      onPointerMove={moveFaceDrag}
                      onPointerUp={endFaceDrag}
                      onPointerCancel={endFaceDrag}
                      title="Kéo để đặt gò Má phải"
                      className={`pointer-events-auto absolute rounded-full border-dashed border-[#FB923C] cursor-grab active:cursor-grabbing flex items-center justify-center transition-opacity ${
                        isPartActive("right_cheek")
                          ? "bg-[#FB923C]/22 opacity-100 shadow-[0_0_12px_rgba(251,146,60,0.75)]"
                          : "bg-[#FB923C]/10 opacity-40 md:opacity-100 md:bg-[#FB923C]/16"
                      }`}
                    >
                      <span
                        style={{ transform: `scale(${invZoom})` }}
                        className="hidden md:inline-block pointer-events-none font-mono-tech text-[8px] font-bold text-[#FDBA74] drop-shadow"
                      >
                        Má P
                      </span>
                      <div
                        onPointerDown={(e) => startFaceDrag(e, "right_cheek_resize", idx)}
                        onPointerMove={moveFaceDrag}
                        onPointerUp={endFaceDrag}
                        onPointerCancel={endFaceDrag}
                        style={{ transform: `translateY(-50%) scale(${invZoom})` }}
                        title="Kéo để chỉnh độ lớn vùng Má phải"
                        className="hidden md:block absolute -right-1.5 top-1/2 h-3 w-3 rounded-full bg-[#FB923C] border border-[#0B0C0E] cursor-ew-resize shadow"
                      />
                    </div>
                  )}

                  {/* Independent Mouth Oval Handle + Width Resizer (Tilted along face roll + mouth.tilt!) */}
                  {face.mouth.enabled && (
                    <div
                      style={{
                        left: `${face.mouth.x * 100}%`,
                        top: `${face.mouth.y * 100}%`,
                        width: `${Math.max(1.5, face.mouth.rx * 200)}%`,
                        height: `${Math.max(0.9, face.mouth.ry * 200)}%`,
                        transform: `translate(-50%, -50%) rotate(${face.roll + (face.mouth.tilt ?? 0)}deg)`,
                        borderWidth: isPartActive("mouth") ? activeBorderPx : hairlinePx,
                      }}
                      onPointerDown={(e) => startFaceDrag(e, "mouth", idx)}
                      onPointerMove={moveFaceDrag}
                      onPointerUp={endFaceDrag}
                      onPointerCancel={endFaceDrag}
                      title="Kéo để đặt đúng vị trí Môi (son môi)"
                      className={`pointer-events-auto absolute rounded-full border-[#FB7185] cursor-grab active:cursor-grabbing flex items-center justify-center transition-opacity ${
                        isPartActive("mouth")
                          ? "bg-[#FB7185]/26 opacity-100 shadow-[0_0_12px_rgba(251,113,133,0.85)]"
                          : "bg-[#FB7185]/12 opacity-45 md:opacity-100 md:bg-[#FB7185]/20"
                      }`}
                    >
                      <span
                        style={{ transform: `translateX(-50%) scale(${invZoom})`, transformOrigin: "top center" }}
                        className="hidden md:inline-block pointer-events-none absolute -bottom-4 left-1/2 rounded bg-black/80 px-1 font-mono-tech text-[8px] font-bold text-[#FDA4AF] whitespace-nowrap"
                      >
                        Môi
                      </span>
                      <div
                        onPointerDown={(e) => startFaceDrag(e, "mouth_resize", idx)}
                        onPointerMove={moveFaceDrag}
                        onPointerUp={endFaceDrag}
                        onPointerCancel={endFaceDrag}
                        style={{ transform: `translateY(-50%) scale(${invZoom})` }}
                        title="Kéo sang phải/trái để chỉnh độ rộng khuôn môi"
                        className="hidden md:block absolute -right-1.5 top-1/2 h-3 w-3 rounded-full bg-[#FB7185] border border-[#0B0C0E] cursor-ew-resize shadow"
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* Rule-of-thirds Crop Overlay */}
        {showCropGrid && !brushModeActive && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none border-2 border-[#F5A623]/90"
          >
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
            <div className="absolute top-0 left-0 w-4 h-4 border-t-[3px] border-l-[3px] border-[#F5A623]" />
            <div className="absolute top-0 right-0 w-4 h-4 border-t-[3px] border-r-[3px] border-[#F5A623]" />
            <div className="absolute bottom-0 left-0 w-4 h-4 border-b-[3px] border-l-[3px] border-[#F5A623]" />
            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-[3px] border-r-[3px] border-[#F5A623]" />
          </div>
        )}

        {/* Brush Mode Instruction Pill */}
        {brushModeActive && (
          <span
            className={`pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 rounded-full backdrop-blur-md px-3 py-1 text-[10px] font-semibold shadow-lg whitespace-nowrap ${
              brushColor === "#10B981"
                ? "bg-[#10B981]/95 text-[#0B0C0E]"
                : "bg-[#F43F5E]/90 text-white"
            }`}
          >
            {brushHint || "Tô vùng đỏ lên chi tiết cần xóa hoặc thay thế bằng AI"}
          </span>
        )}

        {/* Desktop Side-by-Side Badge on Processed Panel */}
        {isDesktopSideBySide && (
          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-[#0B0C0E]/80 backdrop-blur-md border border-[#F5A623]/50 px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#F5A623]">
            studio AI
          </span>
        )}

        {/* Corner Badges — ONLY shown in Mobile Split Compare mode */}
        {!isDesktopSideBySide && !brushModeActive && effectiveMode === "split" && (
          <>
            <span className="pointer-events-none absolute top-2 left-2 sm:top-2.5 sm:left-2.5 rounded bg-black/70 backdrop-blur-md border border-white/15 px-1.5 py-0.5 sm:px-2 font-mono-tech text-[8px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#E5E7EB]">
              Gốc
            </span>
            <span className="pointer-events-none absolute top-2 right-2 sm:top-2.5 sm:right-2.5 rounded bg-[#0B0C0E]/80 backdrop-blur-md border border-[#F5A623]/50 px-1.5 py-0.5 sm:px-2 font-mono-tech text-[8px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#F5A623]">
              studio AI
            </span>
          </>
        )}

        {/* Interactive Split Divider Handle (Mobile only) */}
        {!isDesktopSideBySide && !brushModeActive && effectiveMode === "split" && (
          <div
            role="slider"
            tabIndex={0}
            aria-label="Thanh kéo so sánh trước và sau"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(splitPercent)}
            onPointerDown={handleSplitPointerDown}
            onPointerMove={handleSplitPointerMove}
            onPointerUp={handleSplitPointerUp}
            onPointerCancel={handleSplitPointerUp}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                onSplitChange(Math.max(2, splitPercent - 3));
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                onSplitChange(Math.min(98, splitPercent + 3));
              }
            }}
            style={{ left: `${splitPercent}%` }}
            className="absolute inset-y-0 -translate-x-1/2 w-10 flex items-center justify-center cursor-ew-resize group focus-visible:outline-none"
          >
            <div className="w-[2px] h-full bg-[#F5A623] shadow-[0_0_12px_rgba(245,166,35,0.85)]" />
            <div className="absolute top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-[#0B0C0E]/90 border-2 border-[#F5A623] text-[#F5A623] flex items-center justify-center shadow-[0_4px_20px_rgba(0,0,0,0.8)] group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-[#22D3EE] transition-transform">
              <MoveHorizontal className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        )}
        </div>
      </div>
    );
  }
);
