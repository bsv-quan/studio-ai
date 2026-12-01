"use client";

import {
  Columns2,
  Crop,
  Eye,
  Maximize2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type {
  BatchItem,
  CompareViewMode,
  CropAspect,
  DetectedFaceDTO,
  HistogramData,
} from "@/models/photo.model";
import { BeforeAfterViewer, type BeforeAfterViewerHandle } from "./BeforeAfterViewer";
import { CropRotateTool } from "./CropRotateTool";
import { MobileFaceAlignDock, type FaceAlignTarget } from "./MobileFaceAlignDock";

export interface ZoomStageHandle {
  clearMask: () => void;
  exportMaskBlob: () => Promise<Blob | null>;
  getViewportFaceHint: () => { cx: number; cy: number; w: number; h: number } | undefined;
}

interface ZoomStageProps {
  activeItem: BatchItem | null;
  viewMode: CompareViewMode;
  splitPercent: number;
  zoom: number;
  pan: { x: number; y: number };
  cropToolOpen: boolean;
  brushActive: boolean;
  brushSize: number;
  brushTool: "paint" | "erase";
  brushColor: string;
  brushHint: string;
  onMaskStrokeChange: (hasStrokes: boolean) => void;
  onExitBrush?: () => void;
  onResetToOriginal?: () => void;
  onViewModeChange: (mode: CompareViewMode) => void;
  onSplitChange: (pct: number) => void;
  onZoomChange: (zoom: number) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onResetView: () => void;
  onToggleCropTool: () => void;
  onSelectAspect: (aspect: CropAspect) => void;
  onRotate: (delta: 90 | -90) => void;
  onFlipH: () => void;
  onFlipV: () => void;
  onHistogramUpdate: (hist: HistogramData) => void;
  onUploadFiles: (files: FileList) => void;
  detectedFaces?: DetectedFaceDTO[];
  selectedFaceIndex?: number;
  showFaceOverlay?: boolean;
  bodyAnchorY?: number;
  onSelectFaceIndex?: (index: number) => void;
  onUpdateFace?: (index: number, next: DetectedFaceDTO) => void;
  onToggleFaceLock?: (index: number) => void;
  onAddFaceAtView?: () => void;
  onRemoveFace?: (index: number) => void;
  onChangeBodyAnchorY?: (y: number) => void;
  onFinishFaceEdit?: () => void;
  onDoneFaceAlign?: () => void;
}

export const ZoomStage = forwardRef<ZoomStageHandle, ZoomStageProps>(function ZoomStage(
  {
    activeItem,
    viewMode,
    splitPercent,
    zoom,
    pan,
    cropToolOpen,
    brushActive,
    brushSize,
    brushTool,
    brushColor,
    brushHint,
    onMaskStrokeChange,
    onExitBrush,
    onResetToOriginal,
    onViewModeChange,
    onSplitChange,
    onZoomChange,
    onPanChange,
    onResetView,
    onToggleCropTool,
    onSelectAspect,
    onRotate,
    onFlipH,
    onFlipV,
    onHistogramUpdate,
    onUploadFiles,
    detectedFaces = [],
    selectedFaceIndex = 0,
    showFaceOverlay = false,
    bodyAnchorY = 0.58,
    onSelectFaceIndex,
    onUpdateFace,
    onToggleFaceLock,
    onAddFaceAtView,
    onRemoveFace,
    onChangeBodyAnchorY,
    onFinishFaceEdit,
    onDoneFaceAlign,
  },
  ref
) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isGestureActive, setIsGestureActive] = useState(false);
  const [multiTouchActive, setMultiTouchActive] = useState(false);
  const [selectedFaceTarget, setSelectedFaceTarget] = useState<FaceAlignTarget>("face");

  const emptyUploadRef = useRef<HTMLInputElement | null>(null);
  const viewerRef = useRef<BeforeAfterViewerHandle | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const imageAspect =
    activeItem && activeItem.height > 0 ? activeItem.width / activeItem.height : 1;
  const imageAspectRef = useRef<number>(imageAspect);
  useEffect(() => {
    imageAspectRef.current = imageAspect;
  }, [imageAspect]);

  // Live refs for 60fps zoom & pan calculations without stale closures
  const zoomRef = useRef<number>(zoom);
  const panRef = useRef<{ x: number; y: number }>(pan);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  // Multi-pointer map for 2-finger pinch-to-zoom + simultaneous pan & 1-finger drag pan
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchPrevRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const singlePanRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      clearMask: () => viewerRef.current?.clearMask(),
      exportMaskBlob: async () => (await viewerRef.current?.exportMaskBlob()) ?? null,
      getViewportFaceHint: () => {
        const stageRect = stageRef.current?.getBoundingClientRect();
        const imgRect = viewerRef.current?.getContainerRect();
        if (!stageRect || !imgRect || imgRect.width < 10 || imgRect.height < 10) {
          return undefined;
        }
        const stageCx = stageRect.left + stageRect.width * 0.5;
        const stageCy = stageRect.top + stageRect.height * 0.5;
        const cx = Math.max(0.05, Math.min(0.95, (stageCx - imgRect.left) / imgRect.width));
        const cy = Math.max(0.05, Math.min(0.95, (stageCy - imgRect.top) / imgRect.height));
        const curZoom = Math.max(1, zoomRef.current);
        const aspect = imageAspectRef.current || 1;
        const w = Math.max(0.035, Math.min(0.32, Number((0.26 / curZoom).toFixed(4))));
        const h = Math.max(0.035, Math.min(0.46, Number((w * 1.22 * aspect).toFixed(4))));
        return {
          cx: Number(cx.toFixed(4)),
          cy: Number(cy.toFixed(4)),
          w,
          h,
        };
      },
    }),
    []
  );

  // Clamp pan within stage bounds so zoomed photo never disappears off-screen
  const clampPan = useCallback((px: number, py: number, targetZoom: number) => {
    if (targetZoom <= 1.01) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 360;
    const h = rect?.height ?? 360;
    const maxX = Math.max(48, w * (targetZoom - 1) * 0.56 + 36);
    const maxY = Math.max(48, h * (targetZoom - 1) * 0.56 + 36);
    return {
      x: Math.round(Math.max(-maxX, Math.min(maxX, px))),
      y: Math.round(Math.max(-maxY, Math.min(maxY, py))),
    };
  }, []);

  const applyFocalZoomAndPan = useCallback(
    (nextZoomRaw: number, focalClientX: number, focalClientY: number, panDeltaX = 0, panDeltaY = 0) => {
      const rect = stageRef.current?.getBoundingClientRect();
      const prevZoom = zoomRef.current;
      const prevPan = panRef.current;
      const nextZoom = Math.max(0.5, Math.min(6, Number(nextZoomRaw.toFixed(3))));

      let nextPan = { x: 0, y: 0 };
      if (nextZoom > 1.01 && rect) {
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const ox = focalClientX - cx;
        const oy = focalClientY - cy;
        const scaleRatio = nextZoom / Math.max(0.1, prevZoom);
        const rawX = ox + panDeltaX - (ox - prevPan.x) * scaleRatio;
        const rawY = oy + panDeltaY - (oy - prevPan.y) * scaleRatio;
        nextPan = clampPan(rawX, rawY, nextZoom);
      }

      zoomRef.current = nextZoom;
      panRef.current = nextPan;
      onZoomChange(nextZoom);
      onPanChange(nextPan);
    },
    [clampPan, onPanChange, onZoomChange]
  );

  // Pro Trackpad & Mouse Wheel Handler:
  // - Trackpad Pinch (ctrlKey/metaKey) OR discrete Mouse Wheel -> Focal-Point Zoom
  // - Trackpad 2-Finger Slide while zoomed -> Smooth 2D Pan!
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !activeItem) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const curZoom = zoomRef.current;
      const isPinchOrMod = e.ctrlKey || e.metaKey;
      const isTrackpadPan =
        !isPinchOrMod &&
        curZoom > 1.01 &&
        e.deltaMode === 0 &&
        (Math.abs(e.deltaX) > 0.5 || Math.abs(e.deltaY) < 48);

      if (isTrackpadPan) {
        const nextPan = clampPan(
          panRef.current.x - e.deltaX,
          panRef.current.y - e.deltaY,
          curZoom
        );
        panRef.current = nextPan;
        onPanChange(nextPan);
        return;
      }

      const sensitivity = isPinchOrMod ? 0.011 : 0.0024;
      const factor = Math.exp(-e.deltaY * sensitivity);
      applyFocalZoomAndPan(curZoom * factor, e.clientX, e.clientY);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
    };
  }, [activeItem, applyFocalZoomAndPan, clampPan, onPanChange]);

  // Capture-phase multi-touch tracker so 2-finger pinch & pan ALWAYS overrides single-finger tools seamlessly!
  const handleStagePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      pinchPrevRef.current = { dist: Math.max(10, dist), midX, midY };
      singlePanRef.current = null;
      setMultiTouchActive(true);
      setIsGestureActive(true);
    }
  };

  const handleStagePointerMoveCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch" || !activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2 && pinchPrevRef.current) {
      e.preventDefault();
      e.stopPropagation();
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;

      const ratio = dist / pinchPrevRef.current.dist;
      const mdx = midX - pinchPrevRef.current.midX;
      const mdy = midY - pinchPrevRef.current.midY;

      applyFocalZoomAndPan(zoomRef.current * ratio, midX, midY, mdx, mdy);
      pinchPrevRef.current = { dist, midX, midY };
    }
  };

  const releaseTouchPointer = (pointerId: number) => {
    if (!activePointersRef.current.has(pointerId)) return;
    activePointersRef.current.delete(pointerId);
    if (activePointersRef.current.size < 2) {
      pinchPrevRef.current = null;
      setMultiTouchActive(false);
      if (!singlePanRef.current) {
        setIsGestureActive(false);
      }
    }
  };

  // 1-Finger / Mouse Pan when zoomed in (only runs if event wasn't consumed by Face Overlay / Brush / Split Handle)
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.size >= 2) return;
    if (zoomRef.current <= 1.01 || brushActive) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    singlePanRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: panRef.current.x,
      origPanY: panRef.current.y,
    };
    setIsGestureActive(true);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = singlePanRef.current;
    if (!drag || drag.pointerId !== e.pointerId || activePointersRef.current.size >= 2) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextPan = clampPan(drag.origPanX + dx, drag.origPanY + dy, zoomRef.current);
    panRef.current = nextPan;
    onPanChange(nextPan);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    releaseTouchPointer(e.pointerId);
    if (singlePanRef.current && singlePanRef.current.pointerId === e.pointerId) {
      singlePanRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (activePointersRef.current.size < 2) {
        setIsGestureActive(false);
      }
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onUploadFiles(e.dataTransfer.files);
        }
      }}
      className={`relative flex-1 min-h-0 flex flex-col darkroom-stage-bg overflow-hidden transition-colors ${
        isDragOver ? "ring-2 ring-inset ring-[#F5A623]" : ""
      }`}
    >
      {/* Top Floating Canvas HUD — Ultra-clean single horizontal row */}
      {activeItem && (
        <div className="shrink-0 z-10 px-2 sm:px-3 pt-1.5 sm:pt-2.5 pb-1 sm:pb-1.5 flex flex-nowrap sm:flex-wrap items-center justify-between gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          {/* Compare View Segmented Control (Icon-only compact on Mobile + Reset icon beside Gốc!) */}
          <div className="inline-flex shrink-0 items-center gap-1">
            <div
              className="inline-flex items-center rounded-lg border border-[#242832] bg-[#121418]/90 backdrop-blur-md p-0.5"
              role="group"
              aria-label="Chế độ xem ảnh"
            >
              {(
                [
                  { id: "split", label: "So sánh", icon: Columns2 },
                  { id: "after", label: "Sau", icon: Sparkles },
                  { id: "before", label: "Gốc", icon: Eye },
                ] as const
              ).map((mode) => {
                const Icon = mode.icon;
                const active = !brushActive && viewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    title={mode.label}
                    aria-label={mode.label}
                    onClick={() => {
                      if (brushActive) onExitBrush?.();
                      onViewModeChange(mode.id);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[30px] sm:min-h-0 ${
                      active
                        ? "bg-[#F5A623] text-[#0B0C0E] font-semibold"
                        : "text-[#A6B0C3] hover:text-[#F5F7FA]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">{mode.label}</span>
                  </button>
                );
              })}

              {/* Mobile Compact Reset Icon directly beside Gốc button */}
              {onResetToOriginal && (
                <>
                  <span className="sm:hidden h-4 w-px bg-[#2C3446] mx-0.5" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={onResetToOriginal}
                    title="Khôi phục về ảnh gốc"
                    aria-label="Khôi phục về ảnh gốc"
                    className="sm:hidden inline-flex items-center justify-center px-2 py-1 rounded-md text-[#F5A623] hover:bg-[#1E222B] min-h-[30px] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {brushActive && (
              <button
                type="button"
                onClick={onExitBrush}
                className="inline-flex items-center gap-1 rounded-lg border border-[#34D399]/60 bg-[#10B981]/20 px-2 py-1 text-[10px] font-bold text-[#6EE7B7] min-h-[30px] cursor-pointer whitespace-nowrap"
              >
                <span>Đang tô Cọ AI</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Crop + Zoom HUD */}
          <div className="inline-flex shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg border border-[#31394A] bg-[#13161C]/95 backdrop-blur-md p-0.5">
            <button
              type="button"
              onClick={() => {
                if (brushActive) onExitBrush?.();
                onToggleCropTool();
              }}
              aria-pressed={cropToolOpen && !brushActive}
              aria-label="Cắt và xoay ảnh"
              title="Cắt & Xoay"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer min-h-[30px] sm:min-h-0 ${
                cropToolOpen && !brushActive
                  ? "bg-[#22D3EE]/20 text-[#22D3EE]"
                  : "text-[#A6B0C3] hover:text-[#F5F7FA]"
              }`}
            >
              <Crop className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Cắt & Xoay</span>
            </button>

            <div className="h-4 w-px bg-[#242832]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.25).toFixed(2))))}
              aria-label="Thu nhỏ"
              className="p-1 rounded text-[#A6B0C3] hover:text-[#F5F7FA] hover:bg-[#1E222B] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetView}
              title="Đưa về vừa khung (100%)"
              className="px-1.5 py-0.5 rounded font-mono-tech text-[11px] text-[#F5F7FA] hover:bg-[#1E222B] min-w-[40px] sm:min-w-[44px] text-center cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(6, Number((zoom + 0.25).toFixed(2))))}
              aria-label="Phóng to"
              title="Phóng to tới 600% (chụm 2 ngón hoặc Trackpad)"
              className="p-1 rounded text-[#A6B0C3] hover:text-[#F5F7FA] hover:bg-[#1E222B] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={onResetView}
                title="Khớp khung hình"
                aria-label="Khớp khung hình"
                className="p-1 rounded text-[#F5A623] hover:bg-[#1E222B] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Expandable Crop & Geometry Bar */}
      {activeItem && cropToolOpen && !brushActive && (
        <div className="shrink-0 px-3 pb-2 z-10">
          <CropRotateTool
            params={activeItem.postProcess}
            onSelectAspect={onSelectAspect}
            onRotate={onRotate}
            onFlipH={onFlipH}
            onFlipV={onFlipV}
          />
        </div>
      )}

      {/* Main Canvas Stage (60fps Multi-Touch Pinch-Zoom + 2-Finger Pan + Trackpad 2D Pan!) */}
      <div
        ref={stageRef}
        style={{ touchAction: "none" }}
        onPointerDownCapture={handleStagePointerDownCapture}
        onPointerMoveCapture={handleStagePointerMoveCapture}
        onPointerUpCapture={(e) => releaseTouchPointer(e.pointerId)}
        onPointerCancelCapture={(e) => releaseTouchPointer(e.pointerId)}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onLostPointerCapture={handleStagePointerUp}
        onDoubleClick={(e) => {
          if (!activeItem || brushActive || showFaceOverlay) return;
          if ((e.target as HTMLElement).closest("button")) return;
          if (zoom > 1.15) {
            onResetView();
          } else {
            applyFocalZoomAndPan(2, e.clientX, e.clientY);
          }
        }}
        className={`flex-1 min-h-0 flex items-center justify-center p-2 sm:p-5 overflow-hidden ${
          !brushActive && zoom > 1 ? (isGestureActive ? "cursor-grabbing" : "cursor-grab") : ""
        }`}
      >
        {activeItem ? (
          <div className="w-full h-full [container-type:size] flex items-center justify-center overflow-hidden">
            <div
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className={`${
                isGestureActive ? "" : "transition-transform duration-150 ease-out"
              } max-w-full max-h-full flex items-center justify-center`}
            >
              <BeforeAfterViewer
                ref={viewerRef}
                originalUrl={activeItem.originalUrl}
                processedSourceUrl={activeItem.aiOutputUrl}
                postProcess={activeItem.postProcess}
                viewMode={viewMode}
                splitPercent={splitPercent}
                onSplitChange={onSplitChange}
                onHistogramUpdate={onHistogramUpdate}
                showCropGrid={cropToolOpen}
                brushModeActive={brushActive}
                brushSize={brushSize}
                brushTool={brushTool}
                brushColor={brushColor}
                brushHint={brushHint}
                onMaskStrokeChange={onMaskStrokeChange}
                detectedFaces={detectedFaces}
                showFaceOverlay={showFaceOverlay}
                zoom={zoom}
                multiTouchActive={multiTouchActive}
                activeFaceIndex={selectedFaceIndex}
                selectedFaceTarget={selectedFaceTarget}
                onSelectFaceTarget={(target, idx) => {
                  setSelectedFaceTarget(target);
                  if (typeof idx === "number") onSelectFaceIndex?.(idx);
                }}
                bodyAnchorY={bodyAnchorY}
                onUpdateFace={onUpdateFace}
                onRemoveFace={onRemoveFace}
                onChangeBodyAnchorY={onChangeBodyAnchorY}
                onFinishFaceEdit={onFinishFaceEdit}
              />
            </div>
          </div>
        ) : (
          <div className="max-w-md w-full rounded-2xl border border-dashed border-[#363D4D] bg-[#121418]/90 backdrop-blur-md p-4 sm:p-8 text-center shadow-2xl">
            <input
              ref={emptyUploadRef}
              type="file"
              accept="image/*,.heic"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadFiles(e.target.files);
                  e.target.value = "";
                }
              }}
            />

            <div className="mx-auto mb-2.5 sm:mb-4 h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-[#F5A623]/15 border border-[#F5A623]/40 flex items-center justify-center text-[#F5A623]">
              <Upload className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>

            <h1 className="text-base sm:text-xl font-semibold text-[#F5F7FA] tracking-tight">
              Phòng tối nhiếp ảnh <span className="text-[#F5A623]">studio AI</span>
            </h1>
            <p className="hidden sm:block mt-2 text-xs sm:text-sm text-[#A6B0C3] leading-relaxed">
              Kéo thả nhiều ảnh (JPG, PNG, WEBP, HEIC) để chỉnh màu Lightroom, áp khung Photobooth,
              xóa vật thể bằng AI và so sánh Before/After ngay trên trình duyệt.
            </p>

            <div className="mt-3 sm:mt-5 flex items-center justify-center">
              <button
                type="button"
                onClick={() => emptyUploadRef.current?.click()}
                className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] font-semibold px-5 py-2 text-xs sm:text-sm shadow-[0_0_24px_rgba(245,166,35,0.3)] transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Chọn ảnh từ máy</span>
              </button>
            </div>

            <div className="hidden sm:grid mt-5 pt-4 border-t border-[#242832] grid-cols-3 gap-2 text-[11px] font-mono-tech text-[#7B8599]">
              <div>23 AI Templates</div>
              <div>20 Film LUTs</div>
              <div>Cọ AI Studio</div>
            </div>
          </div>
        )}
      </div>

      {/* External Mobile Face Alignment Dock (Outside scaled canvas — crisp & never zooms!) */}
      {activeItem &&
        showFaceOverlay &&
        !brushActive &&
        onUpdateFace &&
        onRemoveFace &&
        onChangeBodyAnchorY && (
          <MobileFaceAlignDock
            faces={detectedFaces}
            activeFaceIndex={selectedFaceIndex}
            selectedTarget={selectedFaceTarget}
            bodyAnchorY={bodyAnchorY}
            imageAspect={imageAspect}
            zoom={zoom}
            onSelectFaceIndex={(idx) => onSelectFaceIndex?.(idx)}
            onSelectTarget={setSelectedFaceTarget}
            onUpdateFace={onUpdateFace}
            onToggleFaceLock={(idx) => onToggleFaceLock?.(idx)}
            onAddFaceAtView={() => onAddFaceAtView?.()}
            onRemoveFace={onRemoveFace}
            onChangeBodyAnchorY={onChangeBodyAnchorY}
            onCommitEdit={() => onFinishFaceEdit?.()}
            onDone={() => onDoneFaceAlign?.()}
          />
        )}

      {/* Drag Overlay Indicator */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 bg-[#0B0C0E]/80 backdrop-blur-xs flex items-center justify-center z-20">
          <div className="rounded-xl border-2 border-[#F5A623] bg-[#121418] px-6 py-4 text-center shadow-2xl">
            <p className="text-sm font-semibold text-[#F5A623]">Thả ảnh vào đây để nhập Batch</p>
            <p className="text-xs text-[#A6B0C3] mt-1">Hỗ trợ nhiều ảnh cùng lúc</p>
          </div>
        </div>
      )}
    </div>
  );
});
