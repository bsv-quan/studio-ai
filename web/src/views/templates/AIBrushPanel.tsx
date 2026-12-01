"use client";

import {
  Brush,
  Eraser,
  Focus,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import React from "react";
import type { BlurKindType, InpaintModeType } from "@/models/photo.model";

export type CanvasBrushAction = InpaintModeType | "sharpen";

interface AIBrushPanelProps {
  hasActivePhoto: boolean;
  brushActive: boolean;
  brushAction: CanvasBrushAction;
  brushTool: "paint" | "erase";
  brushSize: number;
  hasMaskStrokes: boolean;
  inpaintPrompt: string;
  deblurStrength: number;
  deblurBlurType: BlurKindType;
  deblurUseAi: boolean;
  isBusy: boolean;
  onToggleBrushActive: (active: boolean) => void;
  onSelectAction: (action: CanvasBrushAction) => void;
  onSelectTool: (tool: "paint" | "erase") => void;
  onChangeBrushSize: (size: number) => void;
  onClearMask: () => void;
  onChangePrompt: (prompt: string) => void;
  onChangeDeblurStrength: (val: number) => void;
  onChangeDeblurBlurType: (kind: BlurKindType) => void;
  onChangeDeblurUseAi: (useAi: boolean) => void;
  onExecute: () => void;
}

export function AIBrushPanel({
  hasActivePhoto,
  brushActive,
  brushAction,
  brushTool,
  brushSize,
  hasMaskStrokes,
  inpaintPrompt,
  deblurStrength,
  deblurBlurType,
  deblurUseAi,
  isBusy,
  onToggleBrushActive,
  onSelectAction,
  onSelectTool,
  onChangeBrushSize,
  onClearMask,
  onChangePrompt,
  onChangeDeblurStrength,
  onChangeDeblurBlurType,
  onChangeDeblurUseAi,
  onExecute,
}: AIBrushPanelProps) {
  const isSharpen = brushAction === "sharpen";
  const accentHex = isSharpen ? "#10B981" : brushAction === "fill" ? "#22D3EE" : "#F43F5E";

  return (
    <div className="space-y-3">
      {/* Main Header Card */}
      <div className="rounded-xl border border-[#31394A] bg-[#191D26] p-3 space-y-3 shadow-[0_4px_14px_rgba(0,0,0,0.28)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {isSharpen ? (
              <Focus className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
            ) : (
              <Brush className="w-4 h-4 text-[#F472B6] shrink-0" aria-hidden="true" />
            )}
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC] truncate">
              Cọ AI · Xóa, Thêm & Làm nét
            </h3>
          </div>
          <button
            type="button"
            disabled={!hasActivePhoto}
            onClick={() => onToggleBrushActive(!brushActive)}
            aria-pressed={brushActive}
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-40 ${
              brushActive
                ? isSharpen
                  ? "border-[#34D399] bg-[#10B981]/20 text-[#6EE7B7]"
                  : "border-[#F43F5E] bg-[#F43F5E]/20 text-[#FDA4AF]"
                : "border-[#47536B] bg-[#13161C] text-[#CBD5E1] hover:text-white"
            }`}
          >
            {brushActive ? "Đang bật tô" : "Bật cọ tô"}
          </button>
        </div>

        <p className="text-[11px] text-[#CBD5E1] leading-snug">
          Tô trực tiếp lên ảnh bằng ngón tay hoặc chuột để chọn vùng cần xóa, bổ sung chi tiết hoặc
          làm nét chủ thể.
        </p>

        {/* 3 Brush Modes */}
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Chế độ Cọ AI">
          {(
            [
              {
                id: "remove" as const,
                label: "Xóa vật thể",
                icon: Eraser,
                activeCls: "border-[#F43F5E] bg-[#F43F5E]/20 text-[#FDA4AF]",
              },
              {
                id: "fill" as const,
                label: "Bổ sung AI",
                icon: Sparkles,
                activeCls: "border-[#22D3EE] bg-[#22D3EE]/20 text-[#67E8F9]",
              },
              {
                id: "sharpen" as const,
                label: "Làm nét nét",
                icon: Focus,
                activeCls: "border-[#34D399] bg-[#10B981]/20 text-[#6EE7B7]",
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = brushAction === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  onSelectAction(item.id);
                  if (hasActivePhoto && !brushActive) onToggleBrushActive(true);
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-[10px] font-bold transition-all cursor-pointer ${
                  active
                    ? item.activeCls
                    : "border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#52607A]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-center leading-tight">
                  {item.id === "sharpen" ? "Làm nét chủ thể" : item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Paint / Erase + Brush Size + Clear */}
        <div className="rounded-lg border border-[#31394A] bg-[#13161C] p-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#0B0C0E] p-0.5 border border-[#242832]">
              <button
                type="button"
                onClick={() => {
                  onSelectTool("paint");
                  if (hasActivePhoto && !brushActive) onToggleBrushActive(true);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  brushTool === "paint"
                    ? isSharpen
                      ? "bg-[#1E222B] text-[#34D399]"
                      : "bg-[#1E222B] text-[#F472B6]"
                    : "text-[#8C97AB] hover:text-[#F8FAFC]"
                }`}
              >
                <Brush className="w-3 h-3" aria-hidden="true" />
                <span>Tô vùng</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTool("erase");
                  if (hasActivePhoto && !brushActive) onToggleBrushActive(true);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  brushTool === "erase"
                    ? "bg-[#1E222B] text-[#F8FAFC]"
                    : "text-[#8C97AB] hover:text-[#F8FAFC]"
                }`}
              >
                <Eraser className="w-3 h-3" aria-hidden="true" />
                <span>Tẩy nét</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClearMask}
              disabled={!hasMaskStrokes}
              className="inline-flex items-center gap-1 rounded-lg border border-[#363D4D] bg-[#1B1F29] hover:border-[#F5A623] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC] disabled:opacity-35 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Xóa nét</span>
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="ai-brush-panel-size" className="text-[#E2E8F0] font-medium">
                Kích cỡ đầu cọ
              </label>
              <span className="font-mono-tech font-bold text-[#F8FAFC]">{brushSize}px</span>
            </div>
            <input
              id="ai-brush-panel-size"
              type="range"
              min={10}
              max={110}
              step={2}
              value={brushSize}
              onChange={(e) => onChangeBrushSize(Number(e.target.value))}
              style={
                {
                  "--attr-min": 10,
                  "--attr-max": 110,
                  "--control-value": brushSize,
                  "--slider-fill-color": accentHex,
                } as React.CSSProperties
              }
              className="studio-slider"
            />
          </div>
        </div>

        {/* Mode-Specific Options */}
        {isSharpen ? (
          <div className="rounded-lg border border-[#31394A] bg-[#13161C] p-2.5 space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeDeblurBlurType("defocus")}
                className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold cursor-pointer ${
                  deblurBlurType === "defocus"
                    ? "border-[#22D3EE] bg-[#22D3EE]/18 text-[#67E8F9]"
                    : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1]"
                }`}
              >
                Out nét nhẹ
              </button>
              <button
                type="button"
                onClick={() => onChangeDeblurBlurType("motion")}
                className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold cursor-pointer ${
                  deblurBlurType === "motion"
                    ? "border-[#22D3EE] bg-[#22D3EE]/18 text-[#67E8F9]"
                    : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1]"
                }`}
              >
                Rung tay nhẹ
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="ai-brush-deblur-strength" className="text-[#E2E8F0] font-medium">
                  Mức độ phục hồi nét
                </label>
                <span className="font-mono-tech text-[#34D399] font-bold">{deblurStrength}%</span>
              </div>
              <input
                id="ai-brush-deblur-strength"
                type="range"
                min={20}
                max={100}
                step={2}
                value={deblurStrength}
                onChange={(e) => onChangeDeblurStrength(Number(e.target.value))}
                style={
                  {
                    "--attr-min": 20,
                    "--attr-max": 100,
                    "--control-value": deblurStrength,
                    "--slider-fill-color": "#10B981",
                  } as React.CSSProperties
                }
                className="studio-slider"
              />
            </div>

            <label className="flex items-center justify-between gap-2 pt-1 border-t border-[#252C3B] cursor-pointer">
              <span className="text-[11px] font-medium text-[#CBD5E1]">
                Tách tần số AI (khóa chi tiết gốc)
              </span>
              <input
                type="checkbox"
                checked={deblurUseAi}
                onChange={(e) => onChangeDeblurUseAi(e.target.checked)}
                className="h-4 w-4 accent-[#10B981] rounded cursor-pointer shrink-0"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="ai-brush-prompt" className="block text-[11px] font-medium text-[#CBD5E1]">
              {brushAction === "fill"
                ? "Mô tả chi tiết muốn thêm vào vùng tô"
                : "Ghi chú nền muốn bù vào (tùy chọn)"}
            </label>
            <textarea
              id="ai-brush-prompt"
              rows={2}
              value={inpaintPrompt}
              onChange={(e) => onChangePrompt(e.target.value)}
              placeholder={
                brushAction === "fill"
                  ? "vd: thêm bó hoa tulip trắng, thêm ly cà phê latte..."
                  : "vd: nền cỏ xanh, mặt đường đá sạch..."
              }
              className="w-full rounded-lg border border-[#31394A] bg-[#13161C] px-2.5 py-2 text-xs text-[#F8FAFC] placeholder:text-[#7B8599] focus:border-[#F5A623] focus:outline-none resize-none"
            />
          </div>
        )}

        {/* Execute CTA */}
        <button
          type="button"
          disabled={
            !hasActivePhoto ||
            !hasMaskStrokes ||
            isBusy ||
            (brushAction === "fill" && !inpaintPrompt.trim())
          }
          onClick={onExecute}
          className={`w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg font-bold py-2.5 px-3 text-xs transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${
            isSharpen
              ? "bg-[#10B981] hover:bg-[#34D399] text-[#0B0C0E] shadow-[0_0_18px_rgba(16,185,129,0.28)]"
              : "bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] shadow-[0_0_18px_rgba(245,166,35,0.28)]"
          }`}
        >
          {isBusy ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : isSharpen ? (
            <Focus className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Wand2 className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {isBusy
              ? isSharpen
                ? "Đang làm nét chủ thể..."
                : "AI đang xử lý..."
              : !hasMaskStrokes
                ? "Hãy tô vùng cần xử lý trên ảnh trước"
                : isSharpen
                  ? "Làm nét vùng đã tô"
                  : brushAction === "fill"
                    ? "Bổ sung chi tiết bằng AI"
                    : "Xóa vật thể bằng AI"}
          </span>
        </button>
      </div>
    </div>
  );
}
