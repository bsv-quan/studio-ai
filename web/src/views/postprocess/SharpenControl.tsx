"use client";

import { CopyCheck, Loader2, Sparkles, Zap } from "lucide-react";
import React from "react";
import type { PostProcessParams } from "@/models/photo.model";
import { StudioSliderRow } from "./ColorSliders";
import { StudioAccordionSection } from "./StudioAccordionSection";

interface SharpenControlProps {
  params: PostProcessParams;
  open: boolean;
  disabled?: boolean;
  batchCount: number;
  isSharpening: boolean;
  onToggle: (open: boolean) => void;
  onStartEdit: () => void;
  onChangeParam: <K extends keyof PostProcessParams>(key: K, value: PostProcessParams[K]) => void;
  onResetEffects: () => void;
  onSyncBatch: () => void;
  onServerSharpen: () => void;
}

export function SharpenControl({
  params,
  open,
  disabled = false,
  batchCount,
  isSharpening,
  onToggle,
  onStartEdit,
  onChangeParam,
  onResetEffects,
  onSyncBatch,
  onServerSharpen,
}: SharpenControlProps) {
  const hasEdits =
    params.sharpen !== 0 ||
    params.clarity !== 0 ||
    params.grain !== 0 ||
    params.vignette !== 0;

  return (
    <StudioAccordionSection
      title="Độ nét & Hiệu ứng"
      icon={<Sparkles className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={hasEdits}
      onReset={onResetEffects}
      disabled={disabled}
    >
      <div className="space-y-3 pt-1">
        <div className="space-y-2">
          <StudioSliderRow
            id="slider-sharpen"
            label="Làm nét (Sharpen)"
            value={params.sharpen}
            min={0}
            max={100}
            accentColor="#22D3EE"
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeParam("sharpen", v)}
          />
          <StudioSliderRow
            id="slider-clarity"
            label="Độ trong chi tiết (Clarity)"
            value={params.clarity}
            min={-50}
            max={100}
            accentColor="#22D3EE"
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeParam("clarity", v)}
          />
          <StudioSliderRow
            id="slider-grain"
            label="Hạt phim (Film Grain)"
            value={params.grain}
            min={0}
            max={100}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeParam("grain", v)}
          />
          <StudioSliderRow
            id="slider-vignette"
            label="Tối 4 góc (Vignette)"
            value={params.vignette}
            min={0}
            max={100}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeParam("vignette", v)}
          />
        </div>

        {/* Studio Pro Actions: Smart Sharpen & Lightroom Batch Sync */}
        <div className="pt-2 border-t border-[#242832] space-y-2">
          <button
            type="button"
            onClick={onServerSharpen}
            disabled={disabled || isSharpening}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#22D3EE]/45 bg-[#22D3EE]/12 hover:bg-[#22D3EE]/20 text-[#22D3EE] text-xs font-semibold transition-colors cursor-pointer"
          >
            {isSharpening ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isSharpening ? "Đang làm nét vi mô..." : "Làm nét AI (Unsharp + CLAHE)"}</span>
          </button>

          <button
            type="button"
            onClick={onSyncBatch}
            disabled={disabled || batchCount < 2}
            title="Áp dụng toàn bộ thông số hậu kì của ảnh này cho tất cả ảnh trong Batch (giống Lightroom Sync)"
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F5A623]/45 bg-[#F5A623]/12 hover:bg-[#F5A623]/22 text-[#F5A623] text-xs font-semibold disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <CopyCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đồng bộ hậu kì cho cả Batch ({batchCount})</span>
          </button>
        </div>
      </div>
    </StudioAccordionSection>
  );
}
