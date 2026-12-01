"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Unlock,
} from "lucide-react";
import React, { useState } from "react";
import {
  ensureFaceLandmarks,
  rotateFaceWithLandmarks,
  type DetectedFaceDTO,
  type FacePartKey,
} from "@/models/photo.model";

export type FaceAlignTarget = "face" | FacePartKey | "waist";

interface MobileFaceAlignDockProps {
  faces: DetectedFaceDTO[];
  activeFaceIndex: number;
  selectedTarget: FaceAlignTarget;
  bodyAnchorY: number;
  imageAspect: number;
  zoom: number;
  onSelectFaceIndex: (idx: number) => void;
  onSelectTarget: (target: FaceAlignTarget) => void;
  onUpdateFace: (idx: number, next: DetectedFaceDTO) => void;
  onToggleFaceLock: (idx: number) => void;
  onAddFaceAtView: () => void;
  onRemoveFace: (idx: number) => void;
  onChangeBodyAnchorY: (y: number) => void;
  onCommitEdit: () => void;
  onDone: () => void;
}

type ControlMode = "move" | "rotate" | "size";

const TARGET_ITEMS: { id: FaceAlignTarget; label: string; dot: string }[] = [
  { id: "face", label: "Khung mặt", dot: "#34D399" },
  { id: "left_eye", label: "Mắt T", dot: "#22D3EE" },
  { id: "right_eye", label: "Mắt P", dot: "#22D3EE" },
  { id: "mouth", label: "Môi", dot: "#FB7185" },
  { id: "left_cheek", label: "Má T", dot: "#FB923C" },
  { id: "right_cheek", label: "Má P", dot: "#FB923C" },
  { id: "waist", label: "Vùng eo", dot: "#F5A623" },
];

export function MobileFaceAlignDock({
  faces,
  activeFaceIndex,
  selectedTarget,
  bodyAnchorY,
  imageAspect,
  zoom,
  onSelectFaceIndex,
  onSelectTarget,
  onUpdateFace,
  onToggleFaceLock,
  onAddFaceAtView,
  onRemoveFace,
  onChangeBodyAnchorY,
  onCommitEdit,
  onDone,
}: MobileFaceAlignDockProps) {
  const [controlMode, setControlMode] = useState<ControlMode>("move");

  const safeIdx = faces.length > 0 ? Math.min(activeFaceIndex, faces.length - 1) : 0;
  const activeFace = faces[safeIdx] ? ensureFaceLandmarks(faces[safeIdx]) : null;
  const isFaceLocked = Boolean(activeFace?.locked) && selectedTarget !== "waist";
  const targetMeta = TARGET_ITEMS.find((t) => t.id === selectedTarget) ?? TARGET_ITEMS[0];
  // Scale nudge step inversely with zoom so high-zoom distant faces can be aligned pixel-accurately!
  const nudgeStep = Math.max(0.0015, Number((0.008 / Math.max(1, zoom)).toFixed(4)));

  const isPartKey = (t: FaceAlignTarget): t is FacePartKey =>
    t === "left_eye" ||
    t === "right_eye" ||
    t === "mouth" ||
    t === "left_cheek" ||
    t === "right_cheek";

  const clamp01 = (v: number) => Math.max(0.01, Math.min(0.99, Number(v.toFixed(4))));

  // Single-pointer fine nudge alternative to dragging (WCAG 2.2 AA & UI UX Pro Max)
  const nudgeSelected = (dx: number, dy: number) => {
    if (selectedTarget === "waist") {
      const nextY = Math.max(0.28, Math.min(0.84, Number((bodyAnchorY + dy).toFixed(3))));
      onChangeBodyAnchorY(nextY);
      onCommitEdit();
      return;
    }
    if (!activeFace || activeFace.locked) return;
    if (selectedTarget === "face") {
      const nextX = Math.max(0, Math.min(1 - activeFace.w, activeFace.x + dx));
      const nextY = Math.max(0, Math.min(1 - activeFace.h, activeFace.y + dy));
      const sx = nextX - activeFace.x;
      const sy = nextY - activeFace.y;
      onUpdateFace(safeIdx, {
        ...activeFace,
        x: Number(nextX.toFixed(4)),
        y: Number(nextY.toFixed(4)),
        left_eye: { ...activeFace.left_eye, x: clamp01(activeFace.left_eye.x + sx), y: clamp01(activeFace.left_eye.y + sy) },
        right_eye: { ...activeFace.right_eye, x: clamp01(activeFace.right_eye.x + sx), y: clamp01(activeFace.right_eye.y + sy) },
        mouth: { ...activeFace.mouth, x: clamp01(activeFace.mouth.x + sx), y: clamp01(activeFace.mouth.y + sy) },
        left_cheek: { ...activeFace.left_cheek, x: clamp01(activeFace.left_cheek.x + sx), y: clamp01(activeFace.left_cheek.y + sy) },
        right_cheek: { ...activeFace.right_cheek, x: clamp01(activeFace.right_cheek.x + sx), y: clamp01(activeFace.right_cheek.y + sy) },
      });
      onCommitEdit();
      return;
    }
    if (isPartKey(selectedTarget)) {
      const prev = activeFace[selectedTarget];
      onUpdateFace(safeIdx, {
        ...activeFace,
        [selectedTarget]: {
          ...prev,
          x: clamp01(prev.x + dx),
          y: clamp01(prev.y + dy),
        },
      });
      onCommitEdit();
    }
  };

  // Rotation value & setter (Face Roll -60..60 OR per-part tilt -45..45)
  const canRotate = selectedTarget !== "waist" && Boolean(activeFace) && !activeFace?.locked;
  const rotMin = selectedTarget === "face" ? -60 : -45;
  const rotMax = selectedTarget === "face" ? 60 : 45;
  const currentRot = !activeFace
    ? 0
    : selectedTarget === "face"
      ? Math.round(activeFace.roll)
      : isPartKey(selectedTarget)
        ? Math.round(activeFace[selectedTarget].tilt ?? 0)
        : 0;

  const setRotation = (val: number, commit = false) => {
    if (!activeFace || activeFace.locked) return;
    const clamped = Math.max(rotMin, Math.min(rotMax, Math.round(val)));
    if (selectedTarget === "face") {
      onUpdateFace(safeIdx, rotateFaceWithLandmarks(activeFace, clamped, imageAspect));
    } else if (isPartKey(selectedTarget)) {
      onUpdateFace(safeIdx, {
        ...activeFace,
        [selectedTarget]: {
          ...activeFace[selectedTarget],
          tilt: clamped,
        },
      });
    }
    if (commit) onCommitEdit();
  };

  // Size value & setter (Supports distant tiny faces down to 10% = 2.8% image width!)
  const canResize = selectedTarget !== "waist" && Boolean(activeFace) && !activeFace?.locked;
  const getSizePct = (): number => {
    if (!activeFace) return 100;
    if (selectedTarget === "face") {
      return Math.max(10, Math.min(250, Math.round((activeFace.w / 0.28) * 100)));
    }
    if (selectedTarget === "mouth") {
      const baseRx = Math.max(0.006, activeFace.w * 0.19);
      return Math.max(30, Math.min(200, Math.round((activeFace.mouth.rx / baseRx) * 100)));
    }
    if (selectedTarget === "left_eye" || selectedTarget === "right_eye") {
      const baseR = Math.max(0.004, activeFace.w * 0.1);
      return Math.max(30, Math.min(200, Math.round((activeFace[selectedTarget].r / baseR) * 100)));
    }
    if (selectedTarget === "left_cheek" || selectedTarget === "right_cheek") {
      const baseR = Math.max(0.006, activeFace.w * 0.15);
      return Math.max(30, Math.min(200, Math.round((activeFace[selectedTarget].r / baseR) * 100)));
    }
    return 100;
  };

  const setSizePct = (pct: number, commit = false) => {
    if (!activeFace || activeFace.locked) return;
    if (selectedTarget === "face") {
      const nextW = Math.max(0.02, Math.min(0.88, Number(((0.28 * pct) / 100).toFixed(4))));
      const ratio = nextW / Math.max(0.015, activeFace.w);
      const nextH = Math.max(0.02, Math.min(0.92, Number((activeFace.h * ratio).toFixed(4))));
      const cx = activeFace.x + activeFace.w * 0.5;
      const cy = activeFace.y + activeFace.h * 0.5;
      const nextX = Math.max(0, Math.min(1 - nextW, Number((cx - nextW * 0.5).toFixed(4))));
      const nextY = Math.max(0, Math.min(1 - nextH, Number((cy - nextH * 0.5).toFixed(4))));
      const scalePt = (pt: typeof activeFace.left_eye) => ({
        ...pt,
        x: clamp01(cx + (pt.x - cx) * ratio),
        y: clamp01(cy + (pt.y - cy) * ratio),
        r: Math.max(0.003, Number((pt.r * ratio).toFixed(4))),
      });
      onUpdateFace(safeIdx, {
        ...activeFace,
        x: nextX,
        y: nextY,
        w: nextW,
        h: nextH,
        left_eye: scalePt(activeFace.left_eye),
        right_eye: scalePt(activeFace.right_eye),
        mouth: {
          ...activeFace.mouth,
          x: clamp01(cx + (activeFace.mouth.x - cx) * ratio),
          y: clamp01(cy + (activeFace.mouth.y - cy) * ratio),
          rx: Math.max(0.005, Number((activeFace.mouth.rx * ratio).toFixed(4))),
          ry: Math.max(0.003, Number((activeFace.mouth.ry * ratio).toFixed(4))),
        },
        left_cheek: scalePt(activeFace.left_cheek),
        right_cheek: scalePt(activeFace.right_cheek),
      });
    } else if (selectedTarget === "mouth") {
      const scale = pct / 100;
      const baseRx = Math.max(0.006, activeFace.w * 0.19);
      const baseRy = Math.max(0.004, activeFace.h * 0.072);
      onUpdateFace(safeIdx, {
        ...activeFace,
        mouth: {
          ...activeFace.mouth,
          rx: Math.max(0.005, Number((baseRx * scale).toFixed(4))),
          ry: Math.max(0.003, Number((baseRy * scale).toFixed(4))),
        },
      });
    } else if (isPartKey(selectedTarget)) {
      const scale = pct / 100;
      const baseR =
        selectedTarget === "left_eye" || selectedTarget === "right_eye"
          ? Math.max(0.004, activeFace.w * 0.1)
          : Math.max(0.006, activeFace.w * 0.15);
      onUpdateFace(safeIdx, {
        ...activeFace,
        [selectedTarget]: {
          ...activeFace[selectedTarget],
          r: Math.max(0.003, Number((baseR * scale).toFixed(4))),
        },
      });
    }
    if (commit) onCommitEdit();
  };

  const togglePartEnabled = () => {
    if (!activeFace || activeFace.locked || !isPartKey(selectedTarget)) return;
    const prev = activeFace[selectedTarget];
    onUpdateFace(safeIdx, {
      ...activeFace,
      [selectedTarget]: { ...prev, enabled: !prev.enabled },
    });
    onCommitEdit();
  };

  const sizePct = getSizePct();
  const sizeMin = selectedTarget === "face" ? 10 : 30;
  const sizeMax = selectedTarget === "face" ? 250 : 200;
  const partEnabled = activeFace && isPartKey(selectedTarget) ? activeFace[selectedTarget].enabled : true;

  return (
    <div
      aria-label="Bảng căn chỉnh gương mặt ngoài khung ảnh"
      className="md:hidden shrink-0 border-t border-[#34D399]/40 bg-[#12161F]/98 backdrop-blur-md px-2.5 pt-2 pb-2 space-y-2 z-20 shadow-[0_-8px_24px_rgba(0,0,0,0.55)]"
    >
      {/* Top Row: Multi-Person Switcher + Add At View + Lock/Unlock + Delete + Done */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
          {faces.length > 0 ? (
            faces.map((f, idx) => (
              <button
                key={f.id ?? `dock-face-${idx}`}
                type="button"
                onClick={() => onSelectFaceIndex(idx)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold min-h-[32px] cursor-pointer ${
                  idx === safeIdx
                    ? "bg-[#10B981] text-[#0B0C0E]"
                    : "bg-[#1E2432] text-[#CBD5E1] border border-[#31394A]"
                }`}
              >
                {f.locked && <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />}
                <span>#{idx + 1}</span>
              </button>
            ))
          ) : (
            <span className="text-[11px] font-semibold text-[#98A4B8] truncate">Chưa có khung</span>
          )}

          <button
            type="button"
            onClick={onAddFaceAtView}
            title="Đặt thêm khung gương mặt ngay giữa vùng đang zoom"
            className="shrink-0 inline-flex items-center gap-0.5 rounded-md border border-[#22D3EE]/55 bg-[#22D3EE]/15 px-2 py-1 text-[10px] font-bold text-[#67E8F9] min-h-[32px] cursor-pointer"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            <span>Thêm</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeFace && selectedTarget !== "waist" && (
            <button
              type="button"
              onClick={() => onToggleFaceLock(safeIdx)}
              aria-pressed={Boolean(activeFace.locked)}
              title={activeFace.locked ? "Mở khóa để chỉnh lại" : "Chốt khóa khung mặt bám theo ảnh"}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold min-h-[34px] cursor-pointer ${
                activeFace.locked
                  ? "border-[#10B981] bg-[#10B981]/25 text-[#6EE7B7]"
                  : "border-[#F5A623]/60 bg-[#F5A623]/15 text-[#FCD34D]"
              }`}
            >
              {activeFace.locked ? (
                <>
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mở</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Chốt</span>
                </>
              )}
            </button>
          )}

          {isPartKey(selectedTarget) && activeFace && !activeFace.locked && (
            <button
              type="button"
              onClick={togglePartEnabled}
              aria-pressed={partEnabled}
              aria-label={partEnabled ? "Ẩn bộ phận này" : "Hiện bộ phận này"}
              className={`inline-flex items-center justify-center rounded-lg border min-h-[34px] min-w-[34px] cursor-pointer ${
                partEnabled
                  ? "border-[#3B4457] bg-[#1B202C] text-[#34D399]"
                  : "border-[#F43F5E]/60 bg-[#F43F5E]/15 text-[#FDA4AF]"
              }`}
            >
              {partEnabled ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {activeFace && (
            <button
              type="button"
              onClick={() => onRemoveFace(safeIdx)}
              aria-label="Xóa khung gương mặt này"
              className="inline-flex items-center justify-center rounded-lg border border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#FDA4AF] min-h-[34px] min-w-[34px] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onDone}
            className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#0B0C0E] font-bold px-2.5 py-1 text-[11px] min-h-[34px] cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>Xong</span>
          </button>
        </div>
      </div>

      {/* Locked State Banner OR Active Precision Controls */}
      {!activeFace && selectedTarget !== "waist" ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-2.5 py-2">
          <span className="text-[11px] text-[#E2E8F0]">
            Zoom tới mặt người cần makeup rồi bấm <strong className="text-[#67E8F9]">+ Thêm</strong>
          </span>
          <button
            type="button"
            onClick={onAddFaceAtView}
            className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#22D3EE] text-[#0B0C0E] font-bold px-2.5 py-1 text-[11px] min-h-[34px] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đặt khung</span>
          </button>
        </div>
      ) : isFaceLocked ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#10B981]/50 bg-[#10B981]/15 px-2.5 py-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#6EE7B7] truncate">
              Đã chốt khóa {activeFace?.label || `Người #${safeIdx + 1}`}
            </p>
            <p className="text-[10px] text-[#CBD5E1] leading-snug">
              Zoom/kéo ảnh tự do — khung bám sát tọa độ. Bấm <strong className="text-[#67E8F9]">+ Thêm</strong> cho người khác.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleFaceLock(safeIdx)}
            className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#F5A623]/60 bg-[#F5A623]/15 px-2.5 py-1 text-[10px] font-bold text-[#FCD34D] min-h-[34px] cursor-pointer"
          >
            <Unlock className="w-3 h-3" aria-hidden="true" />
            <span>Mở khóa</span>
          </button>
        </div>
      ) : (
        <>
          {/* Row 2: Horizontally Swipeable Target Chips (External, Never Scales with Zoom!) */}
          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
            role="tablist"
            aria-label="Chọn bộ phận gương mặt cần chỉnh"
          >
            {TARGET_ITEMS.map((item) => {
              const active = selectedTarget === item.id;
              const disabledPart =
                activeFace && isPartKey(item.id) ? !activeFace[item.id].enabled : false;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectTarget(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold min-h-[36px] transition-colors cursor-pointer ${
                    active
                      ? "border-[#34D399] bg-[#10B981]/22 text-[#F8FAFC]"
                      : disabledPart
                        ? "border-[#252C3B] bg-[#0D1016] text-[#64748B] line-through"
                        : "border-[#31394A] bg-[#181C26] text-[#CBD5E1]"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: disabledPart ? "#475569" : item.dot }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Row 3: Tool Selector (Di chuyển / Xoay / To-Nhỏ) + Large Touch Control */}
          <div className="flex items-center gap-2">
            <div className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0B0D12] p-0.5 border border-[#2C3446]">
              <button
                type="button"
                onClick={() => setControlMode("move")}
                aria-pressed={controlMode === "move"}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-bold min-h-[36px] cursor-pointer ${
                  controlMode === "move"
                    ? "bg-[#22293A] text-[#6EE7B7]"
                    : "text-[#98A4B8]"
                }`}
              >
                <Move className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vị trí</span>
              </button>
              {canRotate && (
                <button
                  type="button"
                  onClick={() => setControlMode("rotate")}
                  aria-pressed={controlMode === "rotate"}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-bold min-h-[36px] cursor-pointer ${
                    controlMode === "rotate"
                      ? "bg-[#22293A] text-[#F5A623]"
                      : "text-[#98A4B8]"
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Xoay</span>
                </button>
              )}
              {canResize && (
                <button
                  type="button"
                  onClick={() => setControlMode("size")}
                  aria-pressed={controlMode === "size"}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-bold min-h-[36px] cursor-pointer ${
                    controlMode === "size"
                      ? "bg-[#22293A] text-[#67E8F9]"
                      : "text-[#98A4B8]"
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cỡ</span>
                </button>
              )}
            </div>

            {/* Active Precision Control Area */}
            <div className="flex-1 min-w-0">
              {controlMode === "move" || (!canRotate && !canResize) ? (
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => nudgeSelected(-nudgeStep, 0)}
                    disabled={selectedTarget === "waist"}
                    aria-label="Dịch sang trái"
                    className="inline-flex items-center justify-center rounded-lg border border-[#3B4457] bg-[#1B202C] active:bg-[#2B3347] text-[#F8FAFC] min-h-[38px] min-w-[38px] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelected(0, -nudgeStep)}
                    aria-label="Dịch lên trên"
                    className="inline-flex items-center justify-center rounded-lg border border-[#3B4457] bg-[#1B202C] active:bg-[#2B3347] text-[#F8FAFC] min-h-[38px] min-w-[38px] cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelected(0, nudgeStep)}
                    aria-label="Dịch xuống dưới"
                    className="inline-flex items-center justify-center rounded-lg border border-[#3B4457] bg-[#1B202C] active:bg-[#2B3347] text-[#F8FAFC] min-h-[38px] min-w-[38px] cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelected(nudgeStep, 0)}
                    disabled={selectedTarget === "waist"}
                    aria-label="Dịch sang phải"
                    className="inline-flex items-center justify-center rounded-lg border border-[#3B4457] bg-[#1B202C] active:bg-[#2B3347] text-[#F8FAFC] min-h-[38px] min-w-[38px] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ) : controlMode === "rotate" ? (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    aria-label={`Xoay ${targetMeta.label}`}
                    min={rotMin}
                    max={rotMax}
                    step={1}
                    value={currentRot}
                    onChange={(e) => setRotation(Number(e.target.value), false)}
                    onPointerUp={() => onCommitEdit()}
                    style={
                      {
                        "--attr-min": rotMin,
                        "--attr-max": rotMax,
                        "--control-value": currentRot,
                        "--slider-fill-color": "#F5A623",
                      } as React.CSSProperties
                    }
                    className="studio-slider flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setRotation(0, true)}
                    title="Đưa về 0 độ"
                    className="shrink-0 inline-flex items-center gap-0.5 rounded-md border border-[#3B4457] bg-[#1B202C] px-1.5 py-1 font-mono-tech text-[10px] font-bold text-[#F5A623] min-h-[32px] cursor-pointer"
                  >
                    <span>{currentRot > 0 ? `+${currentRot}°` : `${currentRot}°`}</span>
                    {currentRot !== 0 && <RotateCcw className="w-2.5 h-2.5 ml-0.5" aria-hidden="true" />}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    aria-label={`Độ lớn ${targetMeta.label}`}
                    min={sizeMin}
                    max={sizeMax}
                    step={2}
                    value={sizePct}
                    onChange={(e) => setSizePct(Number(e.target.value), false)}
                    onPointerUp={() => onCommitEdit()}
                    style={
                      {
                        "--attr-min": sizeMin,
                        "--attr-max": sizeMax,
                        "--control-value": sizePct,
                        "--slider-fill-color": "#22D3EE",
                      } as React.CSSProperties
                    }
                    className="studio-slider flex-1"
                  />
                  <span className="shrink-0 font-mono-tech text-[11px] font-bold text-[#67E8F9] w-10 text-right">
                    {sizePct}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Helpful Micro-Hint (1 line) */}
          <p className="text-[10px] text-[#98A4B8] leading-none">
            1 ngón kéo dịch <strong className="text-[#E2E8F0]">{targetMeta.label}</strong> · 2 ngón zoom (tới 600%) · xong bấm <strong className="text-[#FCD34D]">Chốt</strong>
          </p>
        </>
      )}
    </div>
  );
}
