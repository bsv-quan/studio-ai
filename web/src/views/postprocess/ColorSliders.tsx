"use client";

import { SunMedium } from "lucide-react";
import React from "react";
import type { PostProcessParams } from "@/models/photo.model";
import { StudioAccordionSection } from "./StudioAccordionSection";

export interface StudioSliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  unit?: string;
  accentColor?: string;
  onStartEdit: () => void;
  onChange: (value: number) => void;
}

export function StudioSliderRow({
  id,
  label,
  value,
  min,
  max,
  defaultValue = 0,
  unit = "",
  accentColor,
  onStartEdit,
  onChange,
}: StudioSliderRowProps) {
  const formatted = `${value > 0 && min < 0 ? "+" : ""}${value}${unit}`;
  const isModified = value !== defaultValue;

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          onDoubleClick={() => {
            onStartEdit();
            onChange(defaultValue);
          }}
          title="Nhấp đúp để đặt lại về mặc định"
          className="text-[11px] font-medium text-[#CBD5E1] select-none cursor-pointer hover:text-[#F5F7FA]"
        >
          {label}
        </label>
        <button
          type="button"
          onClick={() => {
            if (!isModified) return;
            onStartEdit();
            onChange(defaultValue);
          }}
          title={isModified ? "Nhấn để đặt lại giá trị mặc định" : undefined}
          className={`font-mono-tech text-[11px] px-1.5 py-0.5 rounded transition-colors ${
            isModified
              ? "text-[#F5A623] bg-[#F5A623]/12 hover:bg-[#F5A623]/20 cursor-pointer"
              : "text-[#7B8599]"
          }`}
        >
          {formatted}
        </button>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-valuetext={formatted}
        onPointerDown={onStartEdit}
        onChange={(e) => onChange(Number(e.target.value))}
        style={
          {
            "--attr-min": min,
            "--attr-max": max,
            "--control-value": value,
            ...(accentColor ? { "--slider-fill-color": accentColor } : {}),
          } as React.CSSProperties
        }
        className="studio-slider"
      />
    </div>
  );
}

interface ColorSlidersProps {
  params: PostProcessParams;
  open: boolean;
  disabled?: boolean;
  onToggle: (open: boolean) => void;
  onStartEdit: () => void;
  onChangeParam: <K extends keyof PostProcessParams>(key: K, value: PostProcessParams[K]) => void;
  onResetLight: () => void;
}

export function ColorSliders({
  params,
  open,
  disabled = false,
  onToggle,
  onStartEdit,
  onChangeParam,
  onResetLight,
}: ColorSlidersProps) {
  const hasEdits =
    params.exposure !== 0 ||
    params.contrast !== 0 ||
    params.highlights !== 0 ||
    params.shadows !== 0 ||
    params.whites !== 0 ||
    params.blacks !== 0;

  return (
    <StudioAccordionSection
      title="Ánh sáng (Light)"
      icon={<SunMedium className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={hasEdits}
      onReset={onResetLight}
      disabled={disabled}
    >
      <div className="space-y-2 pt-1">
        <StudioSliderRow
          id="slider-exposure"
          label="Phơi sáng (Exposure)"
          value={params.exposure}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("exposure", v)}
        />
        <StudioSliderRow
          id="slider-contrast"
          label="Tương phản (Contrast)"
          value={params.contrast}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("contrast", v)}
        />
        <StudioSliderRow
          id="slider-highlights"
          label="Vùng sáng (Highlights)"
          value={params.highlights}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("highlights", v)}
        />
        <StudioSliderRow
          id="slider-shadows"
          label="Vùng tối (Shadows)"
          value={params.shadows}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("shadows", v)}
        />
        <StudioSliderRow
          id="slider-whites"
          label="Điểm trắng (Whites)"
          value={params.whites}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("whites", v)}
        />
        <StudioSliderRow
          id="slider-blacks"
          label="Điểm đen (Blacks)"
          value={params.blacks}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("blacks", v)}
        />
      </div>
    </StudioAccordionSection>
  );
}
