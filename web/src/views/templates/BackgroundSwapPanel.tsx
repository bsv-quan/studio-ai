"use client";

import { Check, ImagePlus, Loader2, Lock, Sparkles } from "lucide-react";
import React, { useState } from "react";

interface BackgroundSwapPanelProps {
  hasActivePhoto: boolean;
  isReplacing: boolean;
  onReplaceBackground: (presetId: string, customPrompt: string) => Promise<boolean>;
}

interface BgPresetItem {
  id: string;
  name: string;
  subtitle: string;
  gradient: string;
}

const BG_PRESETS: BgPresetItem[] = [
  {
    id: "studio-grey",
    name: "Studio xám ấm",
    subtitle: "Phông nền chân dung Leica tối giản",
    gradient: "linear-gradient(135deg, #3B4252 0%, #1B1F29 100%)",
  },
  {
    id: "paris-cafe",
    name: "Café Paris",
    subtitle: "Nắng sáng ấm áp · Bokeh 85mm f/1.4",
    gradient: "linear-gradient(135deg, #9A6B42 0%, #2D221A 100%)",
  },
  {
    id: "tokyo-night",
    name: "Phố đêm Tokyo",
    subtitle: "Đèn neon xanh-hổ phách điện ảnh",
    gradient: "linear-gradient(135deg, #0E7490 0%, #3B0764 100%)",
  },
  {
    id: "golden-beach",
    name: "Biển hoàng hôn",
    subtitle: "Chân trời nắng vàng dịu nhẹ",
    gradient: "linear-gradient(135deg, #EA580C 0%, #431407 100%)",
  },
  {
    id: "kyoto-garden",
    name: "Vườn Kyoto",
    subtitle: "Sân vườn Nhật Bản trong trẻo",
    gradient: "linear-gradient(135deg, #059669 0%, #14362B 100%)",
  },
  {
    id: "luxury-interior",
    name: "Nội thất tối giản",
    subtitle: "Tường đá travertine ánh sáng cửa sổ",
    gradient: "linear-gradient(135deg, #A89F91 0%, #36302B 100%)",
  },
];

export function BackgroundSwapPanel({
  hasActivePhoto,
  isReplacing,
  onReplaceBackground,
}: BackgroundSwapPanelProps) {
  const [selectedPreset, setSelectedPreset] = useState<string>("studio-grey");
  const [customPrompt, setCustomPrompt] = useState<string>("");

  const handleSubmit = async () => {
    await onReplaceBackground(selectedPreset, customPrompt.trim());
  };

  return (
    <div className="rounded-xl border border-[#31394A] bg-[#191D26] p-3 space-y-3 shadow-[0_4px_14px_rgba(0,0,0,0.28)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ImagePlus className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC] truncate">
            Thay Background AI
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/50 bg-[#10B981]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#34D399] shrink-0">
          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
          <span>Khóa chủ thể</span>
        </span>
      </div>

      <p className="text-[11px] text-[#CBD5E1] leading-snug">
        Tự động tách chủ thể (người + quần áo) bằng mặt nạ Alpha, chỉ vẽ lại phần hậu cảnh rồi ghép
        nguyên pixel gốc — <strong className="text-white">không biến đổi gương mặt hay trang phục</strong>.
      </p>

      {/* Preset Scene Cards */}
      <div className="grid grid-cols-2 gap-1.5">
        {BG_PRESETS.map((preset) => {
          const active = selectedPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedPreset(preset.id)}
              aria-pressed={active}
              className={`rounded-lg border p-2 text-left transition-all cursor-pointer ${
                active
                  ? "border-[#22D3EE] bg-[#172634] shadow-[0_0_12px_rgba(34,211,238,0.2)]"
                  : "border-[#31394A] bg-[#13161C] hover:border-[#52607A]"
              }`}
            >
              <div
                className="h-5 w-full rounded mb-1.5 border border-white/15 flex items-center justify-end px-1"
                style={{ background: preset.gradient }}
              >
                {active && (
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#22D3EE] text-[#0B0C0E]">
                    <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-[#F8FAFC] leading-tight truncate">
                {preset.name}
              </div>
              <div className="text-[10px] text-[#A8B3C7] leading-tight truncate mt-0.5">
                {preset.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Custom Background Description */}
      <div className="space-y-1">
        <label htmlFor="bg-custom-prompt" className="text-[11px] font-medium text-[#E2E8F0]">
          Hoặc mô tả bối cảnh nền tùy chỉnh (tùy chọn)
        </label>
        <textarea
          id="bg-custom-prompt"
          rows={2}
          value={customPrompt}
          onChange={(e) => setCustomPrompt(e.target.value)}
          placeholder="VD: Quán cà phê kính nhìn ra biển Đà Nẵng lúc hoàng hôn, bokeh mịn..."
          className="w-full rounded-lg border border-[#31394A] bg-[#13161C] px-2.5 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#8491A8] focus:border-[#22D3EE] focus:outline-none resize-none"
        />
      </div>

      {/* Submit CTA */}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!hasActivePhoto || isReplacing}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#22D3EE] hover:bg-[#67E8F9] text-[#0B0C0E] font-bold py-2.5 px-3 text-xs shadow-[0_0_18px_rgba(34,211,238,0.28)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
      >
        {isReplacing ? (
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        ) : (
          <Sparkles className="w-4 h-4" aria-hidden="true" />
        )}
        <span>
          {isReplacing ? "Đang tách chủ thể & thay nền..." : "Thay Background (Giữ nguyên người & đồ)"}
        </span>
      </button>
    </div>
  );
}
