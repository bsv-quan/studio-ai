"use client";

import { Contrast, RotateCcw, Sparkles, SunMedium } from "lucide-react";
import React from "react";
import type { PostProcessParams } from "@/models/photo.model";

interface EasyAdjustPanelProps {
  params: PostProcessParams;
  disabled?: boolean;
  onStartEdit: () => void;
  onChangeParam: <K extends keyof PostProcessParams>(key: K, value: PostProcessParams[K]) => void;
  onApplyQuickLook: (patch: Partial<PostProcessParams>, label: string) => void;
  onResetLightColor: () => void;
}

interface EasySliderDef {
  key: "exposure" | "contrast" | "highlights" | "shadows" | "temperature" | "vibrance";
  label: string;
  color: string;
}

const EASY_SLIDERS: EasySliderDef[] = [
  { key: "exposure", label: "Độ sáng (Exposure)", color: "#F5A623" },
  { key: "contrast", label: "Tương phản (Contrast)", color: "#F5A623" },
  { key: "highlights", label: "Vùng sáng (Highlights)", color: "#FCD34D" },
  { key: "shadows", label: "Vùng tối (Shadows)", color: "#67E8F9" },
  { key: "temperature", label: "Độ ấm / Lạnh", color: "#FB923C" },
  { key: "vibrance", label: "Độ tươi màu", color: "#34D399" },
];

const QUICK_LOOKS: { id: string; label: string; patch: Partial<PostProcessParams> }[] = [
  {
    id: "bright-clean",
    label: "Sáng trong",
    patch: { exposure: 16, contrast: 8, highlights: -12, shadows: 24, vibrance: 10 },
  },
  {
    id: "crisp-pop",
    label: "Tương phản rõ",
    patch: { exposure: 4, contrast: 22, highlights: -8, shadows: 12, vibrance: 14, clarity: 16 },
  },
  {
    id: "warm-sun",
    label: "Ấm nắng",
    patch: { exposure: 8, contrast: 10, temperature: 18, shadows: 16, vibrance: 12 },
  },
];

export function EasyAdjustPanel({
  params,
  disabled = false,
  onStartEdit,
  onChangeParam,
  onApplyQuickLook,
  onResetLightColor,
}: EasyAdjustPanelProps) {
  const hasEdits = EASY_SLIDERS.some((s) => params[s.key] !== 0);

  return (
    <div
      className={`rounded-xl border border-[#31394A] bg-[#191D26] p-3 space-y-3 shadow-[0_4px_14px_rgba(0,0,0,0.28)] ${
        disabled ? "opacity-50 pointer-events-none" : ""
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <SunMedium className="w-4 h-4 text-[#F5A623] shrink-0" aria-hidden="true" />
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] truncate">
            Ánh sáng & Tương phản nhanh
          </h3>
        </div>
        {hasEdits && (
          <button
            type="button"
            onClick={onResetLightColor}
            title="Đặt lại ánh sáng & tương phản"
            className="inline-flex items-center gap-1 rounded-md border border-[#3B4457] bg-[#13161C] hover:border-[#F5A623] hover:text-[#F5A623] px-2 py-0.5 text-[10px] font-semibold text-[#CBD5E1] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Đặt lại</span>
          </button>
        )}
      </div>

      {/* 1-Click Quick Auto Pills */}
      <div className="grid grid-cols-3 gap-1.5">
        {QUICK_LOOKS.map((look) => (
          <button
            key={look.id}
            type="button"
            onClick={() => onApplyQuickLook(look.patch, look.label)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#31394A] bg-[#13161C] hover:border-[#34D399] hover:text-[#6EE7B7] px-2 py-1.5 text-[10px] font-semibold text-[#E2E8F0] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-[#34D399] shrink-0" aria-hidden="true" />
            <span className="truncate">{look.label}</span>
          </button>
        ))}
      </div>

      {/* 6 Essential Sliders */}
      <div className="space-y-2.5 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
        {EASY_SLIDERS.map((item) => {
          const val = params[item.key];
          return (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label
                  htmlFor={`easy-${item.key}`}
                  onDoubleClick={() => {
                    onStartEdit();
                    onChangeParam(item.key, 0);
                  }}
                  title="Nhấp đúp để đưa về 0"
                  className="text-[#E2E8F0] font-medium cursor-pointer select-none"
                >
                  {item.label}
                </label>
                <span
                  className={`font-mono-tech text-[11px] font-semibold ${
                    val !== 0 ? "text-[#F5A623]" : "text-[#98A4B8]"
                  }`}
                >
                  {val > 0 ? `+${val}` : val}
                </span>
              </div>
              <input
                id={`easy-${item.key}`}
                type="range"
                min={-100}
                max={100}
                step={1}
                value={val}
                aria-valuetext={val > 0 ? `+${val}` : `${val}`}
                onPointerDown={onStartEdit}
                onChange={(e) => onChangeParam(item.key, Number(e.target.value))}
                style={
                  {
                    "--attr-min": -100,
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

      <p className="text-[10px] text-[#A8B3C7] flex items-center gap-1.5">
        <Contrast className="w-3 h-3 text-[#67E8F9] shrink-0" aria-hidden="true" />
        <span>Nhấp đúp vào tên thanh trượt để đặt lại về 0 · Chuyển Editor Mode để chỉnh nâng cao.</span>
      </p>
    </div>
  );
}
