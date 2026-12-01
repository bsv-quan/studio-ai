"use client";

import {
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import React, { useState } from "react";
import {
  ensureFaceLandmarks,
  hasFaceMakeupEdits,
  type BlushColorId,
  type BrowColorId,
  type BrowShapeId,
  type DetectedFaceDTO,
  type FaceAngleMode,
  type FacePartKey,
  type LipColorId,
  type RetouchParams,
} from "@/models/photo.model";
import { StudioAccordionSection } from "./StudioAccordionSection";

interface RetouchPanelProps {
  params: RetouchParams;
  detectedFaces: DetectedFaceDTO[];
  selectedFaceIndex: number;
  showFaceOverlay: boolean;
  autoApply: boolean;
  open: boolean;
  standalone?: boolean;
  disabled?: boolean;
  isDetecting: boolean;
  isApplying: boolean;
  onToggle: (open: boolean) => void;
  onToggleFaceOverlay: (show: boolean) => void;
  onToggleAutoApply: (enabled: boolean) => void;
  onSelectFaceIndex: (index: number) => void;
  onToggleFaceLock: (index: number) => void;
  onRemoveFace: (index: number) => void;
  onEditFaceOnCanvas?: (index: number) => void;
  onChange: (patch: Partial<RetouchParams>) => void;
  onCommitSlider: (nextParams?: RetouchParams) => void;
  onReset: () => void;
  onDetectFaces: () => void;
  onAddManualFace: () => void;
  onSetFaceAngle: (faceIndex: number, angle: FaceAngleMode) => void;
  onSetFaceRoll: (faceIndex: number, roll: number) => void;
  onToggleFacePart: (faceIndex: number, part: FacePartKey) => void;
  onUpdateFace?: (faceIndex: number, next: DetectedFaceDTO) => void;
  onApplyPreset: (patch: Partial<RetouchParams>, label: string) => void;
  onApply: () => void;
}

const LIP_SWATCHES: { id: LipColorId; label: string; hex: string }[] = [
  { id: "rose", label: "Đỏ hồng", hex: "#CE4862" },
  { id: "coral", label: "Cam san hô", hex: "#E87656" },
  { id: "cherry", label: "Đỏ cherry", hex: "#C42444" },
  { id: "crimson", label: "Đỏ thuần", hex: "#D61F3C" },
  { id: "brick", label: "Đỏ gạch", hex: "#A8322D" },
  { id: "terracotta", label: "Cam đất", hex: "#C45B3E" },
  { id: "peach_nude", label: "Đào sữa", hex: "#E28C7B" },
  { id: "nude", label: "Hồng đất", hex: "#B2767A" },
  { id: "mauve", label: "Tím mận", hex: "#A8557A" },
  { id: "berry", label: "Đỏ rượu", hex: "#8A225C" },
];

const BLUSH_SWATCHES: { id: BlushColorId; label: string; hex: string }[] = [
  { id: "peach", label: "Cam đào", hex: "#F29476" },
  { id: "pink", label: "Hồng baby", hex: "#F686A6" },
  { id: "rose", label: "Hồng đất", hex: "#C6727C" },
  { id: "apricot", label: "Mơ chín", hex: "#F5A462" },
  { id: "coral_blush", label: "Cam san hô", hex: "#F2796B" },
  { id: "berry_blush", label: "Dâu mọng", hex: "#D1587A" },
  { id: "lavender", label: "Tím sữa", hex: "#D4A5E8" },
  { id: "terracotta_blush", label: "Nâu cam tây", hex: "#CC7358" },
];

const BROW_SHAPES: { id: BrowShapeId; label: string }[] = [
  { id: "natural", label: "Tự nhiên" },
  { id: "korean", label: "Ngang Hàn" },
  { id: "arched", label: "Vòng cung" },
  { id: "soft", label: "Mảnh nhẹ" },
];

const BROW_SWATCHES: { id: BrowColorId; label: string; hex: string }[] = [
  { id: "black", label: "Đen khói", hex: "#26262A" },
  { id: "dark_brown", label: "Nâu đen", hex: "#3E2C20" },
  { id: "ash_brown", label: "Nâu khói", hex: "#564A42" },
  { id: "warm_brown", label: "Hạt dẻ", hex: "#66422A" },
];

// Makeup-only presets: strictly apply makeup layers, never alter user's face structure/skin retouch!
const MAKEUP_PRESETS: {
  id: string;
  label: string;
  subtitle: string;
  colors: [string, string];
  patch: Partial<RetouchParams>;
}[] = [
  {
    id: "k-natural",
    label: "Hàn Quốc",
    subtitle: "Trong trẻo · Tự nhiên",
    colors: ["#FBCFE8", "#F59E8B"],
    patch: {
      lipTint: 48,
      lipColor: "coral",
      blush: 38,
      blushColor: "peach",
      eyeMakeup: 26,
      contourHighlight: 22,
      browDefine: 38,
      browShape: "korean",
      browColor: "ash_brown",
      browThickness: 6,
      browArch: -8,
    },
  },
  {
    id: "douyin",
    label: "Douyin",
    subtitle: "Mắt long lanh · Môi cherry",
    colors: ["#FB7185", "#F9A8D4"],
    patch: {
      lipTint: 65,
      lipColor: "cherry",
      blush: 52,
      blushColor: "pink",
      eyeMakeup: 48,
      contourHighlight: 38,
      browDefine: 45,
      browShape: "soft",
      browColor: "dark_brown",
      browThickness: -8,
      browArch: 10,
    },
  },
  {
    id: "editorial",
    label: "Editorial",
    subtitle: "Tạo khối · Đỏ rượu sang",
    colors: ["#9D174D", "#B45309"],
    patch: {
      lipTint: 70,
      lipColor: "berry",
      blush: 34,
      blushColor: "rose",
      eyeMakeup: 58,
      contourHighlight: 54,
      browDefine: 62,
      browShape: "arched",
      browColor: "black",
      browThickness: 12,
      browArch: 24,
    },
  },
];

interface SliderDef {
  key: keyof Pick<
    RetouchParams,
    | "skinSmooth"
    | "faceBrighten"
    | "faceSlim"
    | "eyeEnhance"
    | "waistSlim"
    | "armSlim"
    | "legLengthen"
    | "eyeMakeup"
    | "contourHighlight"
    | "browDefine"
  >;
  label: string;
  hint: string;
  color: string;
}

const FACE_SLIDERS: SliderDef[] = [
  { key: "skinSmooth", label: "Làm mịn da tự nhiên", hint: "Giữ lỗ chân lông & nét mắt môi", color: "#34D399" },
  { key: "faceBrighten", label: "Làm sáng da mặt", hint: "Nâng sáng vùng da không cháy nền", color: "#34D399" },
  { key: "faceSlim", label: "Thon gọn mặt V-Line", hint: "Bóp hàm mượt bằng lưới biến dạng", color: "#34D399" },
  { key: "eyeEnhance", label: "Mắt sáng & sắc nét", hint: "Tăng độ trong tròng mắt nhẹ nhàng", color: "#22D3EE" },
];

const BODY_SLIDERS: SliderDef[] = [
  { key: "waistSlim", label: "Thon gọn eo / người", hint: "Bóp hông eo theo trục cơ thể", color: "#F5A623" },
  { key: "armSlim", label: "Thon gọn bắp tay / vai", hint: "Thu gọn 2 bên vai & bắp tay", color: "#F5A623" },
  { key: "legLengthen", label: "Kéo dài chân / vóc dáng", hint: "Kéo nhẹ tỉ lệ thân dưới cân đối", color: "#F5A623" },
];

const MAKEUP_EXTRA_SLIDERS: SliderDef[] = [
  { key: "eyeMakeup", label: "Phấn mắt & Nhấn mí", hint: "Tán phấn mắt ấm & nhấn đường mi trên", color: "#F472B6" },
  { key: "contourHighlight", label: "Tạo khối & Bắt sáng", hint: "Highlight sống mũi/trán + shading má", color: "#F5A623" },
];

export function RetouchPanel({
  params,
  detectedFaces,
  selectedFaceIndex,
  showFaceOverlay,
  autoApply,
  open,
  standalone = false,
  disabled = false,
  isDetecting,
  isApplying,
  onToggle,
  onToggleFaceOverlay,
  onToggleAutoApply,
  onSelectFaceIndex,
  onToggleFaceLock,
  onRemoveFace,
  onEditFaceOnCanvas,
  onChange,
  onCommitSlider,
  onReset,
  onDetectFaces,
  onAddManualFace,
  onSetFaceAngle,
  onSetFaceRoll,
  onToggleFacePart,
  onUpdateFace,
  onApplyPreset,
}: RetouchPanelProps) {
  const [subTab, setSubTab] = useState<"makeup" | "face" | "body">("makeup");
  const [selectedPart, setSelectedPart] = useState<FacePartKey>("left_eye");

  const safeFaceIdx =
    detectedFaces.length > 0 ? Math.min(selectedFaceIndex, detectedFaces.length - 1) : 0;
  const activeFace = detectedFaces[safeFaceIdx]
    ? ensureFaceLandmarks(detectedFaces[safeFaceIdx])
    : null;
  const activeFaceName = activeFace?.label || `Người #${safeFaceIdx + 1}`;
  const isFaceLocked = Boolean(activeFace?.locked);

  const hasEdits =
    params.skinSmooth > 0 ||
    params.faceBrighten > 0 ||
    params.faceSlim > 0 ||
    params.eyeEnhance > 0 ||
    params.waistSlim > 0 ||
    params.armSlim > 0 ||
    params.legLengthen > 0 ||
    params.lipTint > 0 ||
    params.blush > 0 ||
    params.eyeMakeup > 0 ||
    params.contourHighlight > 0 ||
    params.browDefine > 0 ||
    detectedFaces.some((f) => hasFaceMakeupEdits(f.makeup));

  const commitChange = (patch: Partial<RetouchParams>, triggerNow = false) => {
    const next = { ...params, ...patch };
    onChange(patch);
    if (triggerNow) {
      onCommitSlider(next);
    }
  };

  const innerBody = (
      <div className={`space-y-3 pt-1 ${disabled ? "opacity-50 pointer-events-none" : ""}`}>
        {/* Zero-Hallucination Note */}
        <div className="rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 p-2 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[11px] text-[#D1FAE5] leading-snug">
            Định vị khung xanh trực tiếp trên ảnh & xử lý bằng OpenCV —{" "}
            <strong className="text-white">không vẽ lại mặt</strong>, không gây ảo giác AI.
          </p>
        </div>

        {/* Face Detection & Re-Localization Toolbar */}
        <div className="space-y-1.5 rounded-lg border border-[#31394A] bg-[#13161C] p-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onDetectFaces}
              disabled={disabled || isDetecting}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#34D399]/55 bg-[#10B981]/15 hover:bg-[#10B981]/25 px-2.5 py-1.5 text-[11px] font-bold text-[#6EE7B7] disabled:opacity-45 transition-colors cursor-pointer"
            >
              {isDetecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : detectedFaces.length > 0 ? (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ScanFace className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isDetecting
                  ? "Đang định vị..."
                  : detectedFaces.length > 0
                    ? "Định vị lại"
                    : "Tìm gương mặt"}
              </span>
            </button>

            <button
              type="button"
              onClick={onAddManualFace}
              disabled={disabled}
              title="Đặt thêm khung gương mặt thủ công để tự kéo căn chỉnh"
              className="inline-flex items-center gap-1 rounded-lg border border-[#47536B] bg-[#1B1F29] hover:border-[#22D3EE] hover:text-[#67E8F9] px-2 py-1.5 text-[11px] font-semibold text-[#E2E8F0] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đặt khung</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFaceOverlay(!showFaceOverlay)}
              disabled={disabled}
              title={showFaceOverlay ? "Ẩn khung định vị trên ảnh" : "Hiện khung định vị trên ảnh"}
              aria-pressed={showFaceOverlay}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                showFaceOverlay
                  ? "border-[#34D399] bg-[#34D399]/20 text-[#6EE7B7]"
                  : "border-[#47536B] bg-[#1B1F29] text-[#A8B3C7] hover:text-[#F8FAFC]"
              }`}
            >
              {showFaceOverlay ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-[10px] px-0.5">
            {detectedFaces.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-[#6EE7B7] font-medium">
                <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {detectedFaces.length} gương mặt · mỗi người có khung & Makeup riêng
                </span>
              </span>
            ) : (
              <span className="text-[#A8B3C7]">
                Zoom tới chủ thể rồi bấm &ldquo;+ Đặt khung&rdquo; hoặc &ldquo;Tìm gương mặt&rdquo;
              </span>
            )}
          </div>

          {/* Multi-Person Face Manager List (Select, Lock/Unlock, Edit Frame, Delete) */}
          {detectedFaces.length > 0 && (
            <div className="space-y-1 pt-1.5 border-t border-[#2A3140]">
              {detectedFaces.map((face, idx) => {
                const isSelected = idx === safeFaceIdx;
                const locked = Boolean(face.locked);
                const hasMakeup = hasFaceMakeupEdits(face.makeup);
                const label = face.label || `Người #${idx + 1}`;
                return (
                  <div
                    key={face.id ?? `face-mgr-${idx}`}
                    className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                      isSelected
                        ? "border-[#34D399]/70 bg-[#10B981]/14"
                        : "border-[#2B3345] bg-[#181C26] hover:border-[#47536B]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFaceIndex(idx)}
                      className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                    >
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          isSelected ? "bg-[#34D399]" : "bg-[#64748B]"
                        }`}
                      />
                      <span
                        className={`text-[11px] font-bold truncate ${
                          isSelected ? "text-[#F8FAFC]" : "text-[#CBD5E1]"
                        }`}
                      >
                        {label}
                      </span>
                      {locked && (
                        <span className="shrink-0 inline-flex items-center gap-0.5 rounded bg-[#10B981]/20 px-1 py-0.5 text-[9px] font-bold text-[#6EE7B7]">
                          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>Đã khóa</span>
                        </span>
                      )}
                      {hasMakeup && (
                        <span className="shrink-0 rounded bg-[#F472B6]/20 px-1 py-0.5 text-[9px] font-bold text-[#F9A8D4]">
                          Makeup
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFaceLock(idx)}
                        title={locked ? "Mở khóa để chỉnh lại khung" : "Chốt khóa khung bám sát ảnh khi zoom"}
                        aria-label={locked ? `Mở khóa ${label}` : `Chốt khóa ${label}`}
                        className={`inline-flex items-center justify-center rounded-md border p-1 cursor-pointer transition-colors ${
                          locked
                            ? "border-[#10B981]/60 bg-[#10B981]/20 text-[#6EE7B7]"
                            : "border-[#3B4457] bg-[#13161C] text-[#FCD34D] hover:border-[#F5A623]"
                        }`}
                      >
                        {locked ? (
                          <Lock className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Unlock className="w-3 h-3" aria-hidden="true" />
                        )}
                      </button>

                      {onEditFaceOnCanvas && (
                        <button
                          type="button"
                          onClick={() => onEditFaceOnCanvas(idx)}
                          title="Căn chỉnh khung gương mặt trên ảnh"
                          aria-label={`Chỉnh khung ${label}`}
                          className="inline-flex items-center justify-center rounded-md border border-[#3B4457] bg-[#13161C] hover:border-[#22D3EE] text-[#67E8F9] p-1 cursor-pointer transition-colors"
                        >
                          <Crosshair className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onRemoveFace(idx)}
                        title="Xóa khung gương mặt này"
                        aria-label={`Xóa ${label}`}
                        className="inline-flex items-center justify-center rounded-md border border-[#F43F5E]/40 bg-[#F43F5E]/10 hover:bg-[#F43F5E]/25 text-[#FDA4AF] p-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Per-Face Angle, Roll & Part Tuning (Disabled when locked to prevent accidental drift!) */}
          {activeFace && (
            <div className="mt-1.5 pt-2 border-t border-[#2A3140] space-y-2">
              {isFaceLocked ? (
                <div className="flex items-center justify-between gap-2 rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1.5">
                  <span className="text-[10px] text-[#D1FAE5] leading-snug">
                    Khung <strong className="text-white">{activeFaceName}</strong> đã chốt khóa — tự bám sát tọa độ khi zoom ảnh.
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleFaceLock(safeFaceIdx)}
                    className="shrink-0 inline-flex items-center gap-1 rounded border border-[#F5A623]/60 bg-[#F5A623]/15 px-2 py-0.5 text-[10px] font-bold text-[#FCD34D] cursor-pointer"
                  >
                    <Unlock className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>Mở khóa</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Quick Angle Selector (handles 1-eye side profiles in 1 tap!) */}
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "front", label: "Chính diện" },
                        { id: "left_profile", label: "Nghiêng T (1 mắt)" },
                        { id: "right_profile", label: "Nghiêng P (1 mắt)" },
                      ] as const
                    ).map((ang) => {
                      const active = activeFace.angle === ang.id;
                      return (
                        <button
                          key={ang.id}
                          type="button"
                          onClick={() => onSetFaceAngle(safeFaceIdx, ang.id)}
                          className={`rounded-md border px-1.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? "border-[#22D3EE] bg-[#22D3EE]/20 text-[#67E8F9]"
                              : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:border-[#4B566E]"
                          }`}
                        >
                          {ang.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Independent Part ON/OFF Chips (Eyes, Mouth, Cheeks) */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {(
                      [
                        { key: "left_eye", label: "Mắt T", dot: "#22D3EE" },
                        { key: "right_eye", label: "Mắt P", dot: "#22D3EE" },
                        { key: "mouth", label: "Môi", dot: "#FB7185" },
                        { key: "left_cheek", label: "Má T", dot: "#FB923C" },
                        { key: "right_cheek", label: "Má P", dot: "#FB923C" },
                      ] as const
                    ).map((part) => {
                      const enabled = activeFace[part.key].enabled;
                      return (
                        <button
                          key={part.key}
                          type="button"
                          aria-pressed={enabled}
                          onClick={() => onToggleFacePart(safeFaceIdx, part.key)}
                          title={`Bật / tắt vùng ${part.label} (tắt nếu góc máy bị khuất)`}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-all cursor-pointer ${
                            enabled
                              ? "border-[#4B566E] bg-[#222736] text-[#F8FAFC]"
                              : "border-[#2A3140] bg-[#0F1117] text-[#64748B] line-through"
                          }`}
                        >
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: enabled ? part.dot : "#475569" }}
                          />
                          <span>{part.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Face Roll / Tilt Rotation Slider (synced with canvas rotate knob!) */}
                  <div className="space-y-1 pt-1 border-t border-[#252C3B]">
                    <div className="flex items-center justify-between text-[10px]">
                      <label htmlFor="face-roll-slider" className="text-[#CBD5E1] font-medium">
                        Xoay mặt nghiêng / xéo (Roll)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-tech text-[#6EE7B7] font-bold">
                          {activeFace.roll > 0 ? `+${activeFace.roll}°` : `${activeFace.roll}°`}
                        </span>
                        {activeFace.roll !== 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onSetFaceRoll(safeFaceIdx, 0);
                              onCommitSlider();
                            }}
                            className="rounded border border-[#3B4457] bg-[#1B1F29] px-1.5 py-0.5 text-[9px] text-[#CBD5E1] hover:border-[#F5A623] hover:text-[#F5A623] cursor-pointer"
                          >
                            0°
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      id="face-roll-slider"
                      type="range"
                      min={-60}
                      max={60}
                      step={1}
                      value={activeFace.roll}
                      aria-valuetext={`${activeFace.roll} độ`}
                      onChange={(e) => onSetFaceRoll(safeFaceIdx, Number(e.target.value))}
                      onPointerUp={() => onCommitSlider()}
                      onKeyUp={() => onCommitSlider()}
                      style={
                        {
                          "--attr-min": -60,
                          "--attr-max": 60,
                          "--control-value": activeFace.roll,
                          "--slider-fill-color": "#34D399",
                        } as React.CSSProperties
                      }
                      className="studio-slider"
                    />
                  </div>

                  {/* Per-Part Independent Size (30%..200% for distant faces!) & Independent Tilt */}
                  {onUpdateFace && (
                    <div className="space-y-2 pt-1.5 border-t border-[#252C3B]">
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <span className="text-[10px] font-semibold text-[#CBD5E1]">
                          Cỡ & góc nghiêng từng điểm
                        </span>
                        <div className="flex items-center gap-1 flex-wrap">
                          {(
                            [
                              { key: "left_eye", label: "Mắt T" },
                              { key: "right_eye", label: "Mắt P" },
                              { key: "mouth", label: "Môi" },
                              { key: "left_cheek", label: "Má T" },
                              { key: "right_cheek", label: "Má P" },
                            ] as const
                          ).map((p) => (
                            <button
                              key={`tune-${p.key}`}
                              type="button"
                              onClick={() => setSelectedPart(p.key)}
                              className={`rounded px-1.5 py-0.5 text-[9px] font-bold transition-colors cursor-pointer ${
                                selectedPart === p.key
                                  ? "bg-[#22D3EE] text-[#0B0C0E]"
                                  : "bg-[#1B1F29] text-[#A8B3C7] border border-[#31394A] hover:text-white"
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {(() => {
                        const isMouth = selectedPart === "mouth";
                        const partTilt = Math.round(activeFace[selectedPart].tilt ?? 0);
                        const baseR =
                          selectedPart === "left_eye" || selectedPart === "right_eye"
                            ? Math.max(0.004, activeFace.w * 0.1)
                            : selectedPart === "left_cheek" || selectedPart === "right_cheek"
                              ? Math.max(0.006, activeFace.w * 0.15)
                              : Math.max(0.006, activeFace.w * 0.19);
                        const curSizePct = isMouth
                          ? Math.round((activeFace.mouth.rx / baseR) * 100)
                          : Math.round((activeFace[selectedPart].r / baseR) * 100);
                        const clampedSizePct = Math.max(30, Math.min(200, curSizePct));

                        const updateSelectedSize = (pct: number) => {
                          const scale = pct / 100;
                          if (isMouth) {
                            const baseRy = Math.max(0.004, activeFace.h * 0.072);
                            onUpdateFace(safeFaceIdx, {
                              ...activeFace,
                              mouth: {
                                ...activeFace.mouth,
                                rx: Math.max(0.005, Number((baseR * scale).toFixed(4))),
                                ry: Math.max(0.003, Number((baseRy * scale).toFixed(4))),
                              },
                            });
                          } else {
                            const pt = activeFace[selectedPart];
                            onUpdateFace(safeFaceIdx, {
                              ...activeFace,
                              [selectedPart]: {
                                ...pt,
                                r: Math.max(0.003, Number((baseR * scale).toFixed(4))),
                              },
                            });
                          }
                        };

                        const updateSelectedTilt = (nextTilt: number) => {
                          onUpdateFace(safeFaceIdx, {
                            ...activeFace,
                            [selectedPart]: {
                              ...activeFace[selectedPart],
                              tilt: Math.max(-45, Math.min(45, nextTilt)),
                            },
                          });
                        };

                        return (
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px]">
                                <label htmlFor="face-part-size" className="text-[#B8C2D4]">
                                  Độ lớn
                                </label>
                                <span className="font-mono-tech text-[#67E8F9] font-semibold">
                                  {clampedSizePct}%
                                </span>
                              </div>
                              <input
                                id="face-part-size"
                                type="range"
                                min={30}
                                max={200}
                                step={2}
                                value={clampedSizePct}
                                onChange={(e) => updateSelectedSize(Number(e.target.value))}
                                onPointerUp={() => onCommitSlider()}
                                onKeyUp={() => onCommitSlider()}
                                style={
                                  {
                                    "--attr-min": 30,
                                    "--attr-max": 200,
                                    "--control-value": clampedSizePct,
                                    "--slider-fill-color": "#22D3EE",
                                  } as React.CSSProperties
                                }
                                className="studio-slider"
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px]">
                                <label htmlFor="face-part-tilt" className="text-[#B8C2D4]">
                                  Nghiêng riêng
                                </label>
                                <span className="font-mono-tech text-[#F5A623] font-semibold">
                                  {partTilt > 0 ? `+${partTilt}°` : `${partTilt}°`}
                                </span>
                              </div>
                              <input
                                id="face-part-tilt"
                                type="range"
                                min={-45}
                                max={45}
                                step={1}
                                value={partTilt}
                                onChange={(e) => updateSelectedTilt(Number(e.target.value))}
                                onPointerUp={() => onCommitSlider()}
                                onKeyUp={() => onCommitSlider()}
                                style={
                                  {
                                    "--attr-min": -45,
                                    "--attr-max": 45,
                                    "--control-value": partTilt,
                                    "--slider-fill-color": "#F5A623",
                                  } as React.CSSProperties
                                }
                                className="studio-slider"
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Active-Person Makeup Context Bar (Clear indication when editing multi-person photos!) */}
        {detectedFaces.length > 0 && subTab !== "body" && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#F472B6]/40 bg-[#F472B6]/10 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FCE7F3] min-w-0 truncate">
              <Users className="w-3.5 h-3.5 text-[#F472B6] shrink-0" aria-hidden="true" />
              <span className="truncate">
                Đang chỉnh riêng cho: <strong className="text-white">{activeFaceName}</strong>
              </span>
            </span>
            {detectedFaces.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                {detectedFaces.map((_, idx) => (
                  <button
                    key={`ctx-person-${idx}`}
                    type="button"
                    onClick={() => onSelectFaceIndex(idx)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                      idx === safeFaceIdx
                        ? "bg-[#F472B6] text-[#0B0C0E]"
                        : "bg-[#1B1F29] text-[#CBD5E1] border border-[#3B4457]"
                    }`}
                  >
                    #{idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sub-Tabs: Makeup / Gương mặt / Vóc dáng */}
        <div
          className="grid grid-cols-3 gap-1 rounded-lg border border-[#31394A] bg-[#0F1117] p-0.5"
          role="tablist"
          aria-label="Nhóm công cụ chỉnh mặt và Makeup"
        >
          {(
            [
              { id: "makeup", label: "Makeup" },
              { id: "face", label: "Gương mặt" },
              { id: "body", label: "Vóc dáng" },
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`rounded-md py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? tab.id === "makeup"
                      ? "bg-[#F472B6]/20 text-[#F9A8D4] border border-[#F472B6]/50"
                      : tab.id === "face"
                        ? "bg-[#10B981]/20 text-[#6EE7B7] border border-[#10B981]/50"
                        : "bg-[#F5A623]/20 text-[#FCD34D] border border-[#F5A623]/50"
                    : "text-[#A8B3C7] hover:text-[#F8FAFC] border border-transparent"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* SUB-TAB 1: VIRTUAL MAKEUP */}
        {subTab === "makeup" && (
          <div className="space-y-2.5">
            {/* Quick Makeup Looks */}
            <div className="grid grid-cols-3 gap-1.5">
              {MAKEUP_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset.patch, preset.label)}
                  disabled={disabled || isApplying}
                  className="rounded-lg border border-[#31394A] bg-[#13161C] hover:border-[#F472B6] p-1.5 text-left transition-all cursor-pointer disabled:opacity-40"
                >
                  <div
                    className="h-2.5 w-full rounded-sm mb-1"
                    style={{
                      background: `linear-gradient(90deg, ${preset.colors[0]}, ${preset.colors[1]})`,
                    }}
                  />
                  <div className="text-[10px] font-bold text-[#F8FAFC] leading-tight">
                    {preset.label}
                  </div>
                  <div className="text-[9px] text-[#A8B3C7] truncate mt-0.5">{preset.subtitle}</div>
                </button>
              ))}
            </div>

            {/* Lipstick Controls */}
            <div className="space-y-2 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="makeup-lip-tint" className="text-[#F8FAFC] font-semibold">
                  Son môi (Lipstick)
                </label>
                <span className="font-mono-tech text-[#F472B6] font-bold">{params.lipTint}%</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {LIP_SWATCHES.map((sw) => {
                  const active = params.lipColor === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() =>
                        commitChange(
                          { lipColor: sw.id, lipTint: params.lipTint === 0 ? 50 : params.lipTint },
                          true
                        )
                      }
                      title={sw.label}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-all cursor-pointer ${
                        active
                          ? "border-white bg-white/15 text-white"
                          : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:border-[#64748B]"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
              <input
                id="makeup-lip-tint"
                type="range"
                min={0}
                max={100}
                step={1}
                value={params.lipTint}
                aria-valuetext={`${params.lipTint}%`}
                onChange={(e) => onChange({ lipTint: Number(e.target.value) })}
                onPointerUp={() => onCommitSlider()}
                onKeyUp={() => onCommitSlider()}
                style={
                  {
                    "--attr-min": 0,
                    "--attr-max": 100,
                    "--control-value": params.lipTint,
                    "--slider-fill-color": "#F472B6",
                  } as React.CSSProperties
                }
                className="studio-slider"
              />
            </div>

            {/* Blush Controls */}
            <div className="space-y-2 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="makeup-blush" className="text-[#F8FAFC] font-semibold">
                  Má hồng (Blush)
                </label>
                <span className="font-mono-tech text-[#FB7185] font-bold">{params.blush}%</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {BLUSH_SWATCHES.map((sw) => {
                  const active = params.blushColor === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() =>
                        commitChange(
                          { blushColor: sw.id, blush: params.blush === 0 ? 40 : params.blush },
                          true
                        )
                      }
                      title={sw.label}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-all cursor-pointer ${
                        active
                          ? "border-white bg-white/15 text-white"
                          : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:border-[#64748B]"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
              <input
                id="makeup-blush"
                type="range"
                min={0}
                max={100}
                step={1}
                value={params.blush}
                aria-valuetext={`${params.blush}%`}
                onChange={(e) => onChange({ blush: Number(e.target.value) })}
                onPointerUp={() => onCommitSlider()}
                onKeyUp={() => onCommitSlider()}
                style={
                  {
                    "--attr-min": 0,
                    "--attr-max": 100,
                    "--control-value": params.blush,
                    "--slider-fill-color": "#FB7185",
                  } as React.CSSProperties
                }
                className="studio-slider"
              />
            </div>

            {/* Dedicated Studio Eyebrow Controls (Shape, Color, Intensity, Thickness, Arch) */}
            <div className="space-y-2 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="makeup-brow-define" className="text-[#F8FAFC] font-semibold">
                  Lông mày (Dáng, Màu & Độ dày)
                </label>
                <span className="font-mono-tech text-[#CBD5E1] font-bold">{params.browDefine}%</span>
              </div>

              {/* 4 Eyebrow Shapes */}
              <div className="grid grid-cols-4 gap-1">
                {BROW_SHAPES.map((sh) => {
                  const active = params.browShape === sh.id;
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() =>
                        commitChange(
                          { browShape: sh.id, browDefine: params.browDefine === 0 ? 45 : params.browDefine },
                          true
                        )
                      }
                      className={`rounded-md border px-1 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? "border-[#34D399] bg-[#10B981]/20 text-[#6EE7B7]"
                          : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:border-[#52607A]"
                      }`}
                    >
                      {sh.label}
                    </button>
                  );
                })}
              </div>

              {/* 4 Eyebrow Pigment Swatches */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {BROW_SWATCHES.map((sw) => {
                  const active = params.browColor === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() =>
                        commitChange(
                          { browColor: sw.id, browDefine: params.browDefine === 0 ? 45 : params.browDefine },
                          true
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-all cursor-pointer ${
                        active
                          ? "border-white bg-white/15 text-white"
                          : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:border-[#64748B]"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-white/35"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Brow Define Intensity */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#CBD5E1]">Độ đậm lông mày</span>
                  <span className="font-mono-tech text-[#F5A623]">{params.browDefine}%</span>
                </div>
                <input
                  id="makeup-brow-define"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={params.browDefine}
                  aria-valuetext={`${params.browDefine}%`}
                  onChange={(e) => onChange({ browDefine: Number(e.target.value) })}
                  onPointerUp={() => onCommitSlider()}
                  onKeyUp={() => onCommitSlider()}
                  style={
                    {
                      "--attr-min": 0,
                      "--attr-max": 100,
                      "--control-value": params.browDefine,
                      "--slider-fill-color": "#CBD5E1",
                    } as React.CSSProperties
                  }
                  className="studio-slider"
                />
              </div>

              {/* Brow Thickness & Arch Sliders */}
              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <label htmlFor="makeup-brow-thick" className="text-[#B8C2D4]">
                      Độ dày
                    </label>
                    <span className="font-mono-tech text-[#67E8F9]">
                      {params.browThickness > 0 ? `+${params.browThickness}` : params.browThickness}
                    </span>
                  </div>
                  <input
                    id="makeup-brow-thick"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={params.browThickness}
                    onChange={(e) => onChange({ browThickness: Number(e.target.value) })}
                    onPointerUp={() => onCommitSlider()}
                    onKeyUp={() => onCommitSlider()}
                    style={
                      {
                        "--attr-min": -50,
                        "--attr-max": 50,
                        "--control-value": params.browThickness,
                        "--slider-fill-color": "#22D3EE",
                      } as React.CSSProperties
                    }
                    className="studio-slider"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <label htmlFor="makeup-brow-arch" className="text-[#B8C2D4]">
                      Độ cong / nâng
                    </label>
                    <span className="font-mono-tech text-[#6EE7B7]">
                      {params.browArch > 0 ? `+${params.browArch}` : params.browArch}
                    </span>
                  </div>
                  <input
                    id="makeup-brow-arch"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={params.browArch}
                    onChange={(e) => onChange({ browArch: Number(e.target.value) })}
                    onPointerUp={() => onCommitSlider()}
                    onKeyUp={() => onCommitSlider()}
                    style={
                      {
                        "--attr-min": -50,
                        "--attr-max": 50,
                        "--control-value": params.browArch,
                        "--slider-fill-color": "#34D399",
                      } as React.CSSProperties
                    }
                    className="studio-slider"
                  />
                </div>
              </div>
            </div>

            {/* Eye Makeup & Contour/Highlight Sliders */}
            <div className="space-y-2 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
              {MAKEUP_EXTRA_SLIDERS.map((item) => {
                const val = params[item.key];
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <label
                        htmlFor={`retouch-${item.key}`}
                        title={item.hint}
                        className="text-[#E2E8F0] font-medium"
                      >
                        {item.label}
                      </label>
                      <span className="font-mono-tech text-[#F5A623] font-semibold">{val}</span>
                    </div>
                    <input
                      id={`retouch-${item.key}`}
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={val}
                      aria-valuetext={`${val}%`}
                      onChange={(e) => onChange({ [item.key]: Number(e.target.value) })}
                      onPointerUp={() => onCommitSlider()}
                      onKeyUp={() => onCommitSlider()}
                      style={
                        {
                          "--attr-min": 0,
                          "--attr-max": 100,
                          "--control-value": val,
                          "--slider-fill-color": item.color,
                        } as React.CSSProperties
                      }
                      className="studio-slider"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SUB-TAB 2: FACE RETOUCH */}
        {subTab === "face" && (
          <div className="space-y-2 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
            {FACE_SLIDERS.map((item) => {
              const val = params[item.key];
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor={`retouch-${item.key}`}
                      title={item.hint}
                      className="text-[#E2E8F0] font-medium"
                    >
                      {item.label}
                    </label>
                    <span className="font-mono-tech text-[#6EE7B7] font-semibold">{val}</span>
                  </div>
                  <input
                    id={`retouch-${item.key}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={val}
                    aria-valuetext={`${val}%`}
                    onChange={(e) => onChange({ [item.key]: Number(e.target.value) })}
                    onPointerUp={() => onCommitSlider()}
                    onKeyUp={() => onCommitSlider()}
                    style={
                      {
                        "--attr-min": 0,
                        "--attr-max": 100,
                        "--control-value": val,
                        "--slider-fill-color": item.color,
                      } as React.CSSProperties
                    }
                    className="studio-slider"
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* SUB-TAB 3: BODY RESHAPE */}
        {subTab === "body" && (
          <div className="space-y-2 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
            {BODY_SLIDERS.map((item) => {
              const val = params[item.key];
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor={`retouch-${item.key}`}
                      title={item.hint}
                      className="text-[#E2E8F0] font-medium"
                    >
                      {item.label}
                    </label>
                    <span className="font-mono-tech text-[#F5A623] font-semibold">{val}</span>
                  </div>
                  <input
                    id={`retouch-${item.key}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={val}
                    aria-valuetext={`${val}%`}
                    onChange={(e) => onChange({ [item.key]: Number(e.target.value) })}
                    onPointerUp={() => onCommitSlider()}
                    onKeyUp={() => onCommitSlider()}
                    style={
                      {
                        "--attr-min": 0,
                        "--attr-max": 100,
                        "--control-value": val,
                        "--slider-fill-color": item.color,
                      } as React.CSSProperties
                    }
                    className="studio-slider"
                  />
                </div>
              );
            })}

            <div className="space-y-1 pt-1.5 border-t border-[#2A3140]">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="retouch-body-anchor" className="text-[#CBD5E1]">
                  Vị trí vùng eo (hoặc kéo đường vàng trên ảnh)
                </label>
                <span className="font-mono-tech text-[#67E8F9] font-semibold">
                  {Math.round(params.bodyAnchorY * 100)}%
                </span>
              </div>
              <input
                id="retouch-body-anchor"
                type="range"
                min={30}
                max={80}
                step={1}
                value={Math.round(params.bodyAnchorY * 100)}
                aria-valuetext={`${Math.round(params.bodyAnchorY * 100)}%`}
                onChange={(e) => onChange({ bodyAnchorY: Number(e.target.value) / 100 })}
                onPointerUp={() => onCommitSlider()}
                onKeyUp={() => onCommitSlider()}
                style={
                  {
                    "--attr-min": 30,
                    "--attr-max": 80,
                    "--control-value": Math.round(params.bodyAnchorY * 100),
                    "--slider-fill-color": "#22D3EE",
                  } as React.CSSProperties
                }
                className="studio-slider"
              />
            </div>
          </div>
        )}

        {/* Live Auto-Sync Status Strip (No redundant Apply button needed!) */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#31394A] bg-[#13161C] px-2.5 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-[#CBD5E1] min-w-0">
            {isApplying ? (
              <>
                <Loader2 className="w-3.5 h-3.5 text-[#34D399] animate-spin shrink-0" aria-hidden="true" />
                <span className="truncate text-[#6EE7B7] font-medium">Đang cập nhật trực tiếp lên ảnh...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
                <span className="truncate">Tự cập nhật ngay khi kéo chỉnh</span>
              </>
            )}
          </span>
          {hasEdits && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-md border border-[#3B4457] bg-[#1B1F29] hover:border-[#F5A623] hover:text-[#F5A623] px-2 py-0.5 text-[10px] font-semibold text-[#CBD5E1] shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Gỡ lớp</span>
            </button>
          )}
        </div>
      </div>
  );

  if (standalone) {
    return innerBody;
  }

  return (
    <StudioAccordionSection
      title="Makeup, Gương mặt & Vóc dáng"
      icon={<ScanFace className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={hasEdits}
      badge={
        isApplying
          ? "Đang cập nhật..."
          : detectedFaces.length > 0
            ? `${detectedFaces.length} mặt`
            : "CV Chính xác"
      }
      onReset={onReset}
      disabled={disabled}
    >
      {innerBody}
    </StudioAccordionSection>
  );
}
