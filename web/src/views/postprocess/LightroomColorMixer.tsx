"use client";

import { Blend, Droplets, Sliders } from "lucide-react";
import React, { useState } from "react";
import type {
  ColorGradingParams,
  HslChannelAdjust,
  HslColorKey,
  HslMixerParams,
  PostProcessParams,
} from "@/models/photo.model";
import { hasActiveHsl } from "@/services/canvas-engine";
import { StudioSliderRow } from "./ColorSliders";
import { StudioAccordionSection } from "./StudioAccordionSection";

const HSL_SWATCHES: { key: HslColorKey; label: string; hex: string }[] = [
  { key: "red", label: "Đỏ", hex: "#EF4444" },
  { key: "orange", label: "Cam", hex: "#F97316" },
  { key: "yellow", label: "Vàng", hex: "#EAB308" },
  { key: "green", label: "Lục", hex: "#22C55E" },
  { key: "aqua", label: "Ngọc", hex: "#06B6D4" },
  { key: "blue", label: "Lam", hex: "#3B82F6" },
  { key: "purple", label: "Tím", hex: "#A855F7" },
  { key: "magenta", label: "Hồng", hex: "#EC4899" },
];

interface LightroomColorPanelProps {
  params: PostProcessParams;
  open: boolean;
  disabled?: boolean;
  onToggle: (open: boolean) => void;
  onStartEdit: () => void;
  onChangeParam: <K extends keyof PostProcessParams>(key: K, value: PostProcessParams[K]) => void;
  onResetColor: () => void;
}

export function LightroomColorPanel({
  params,
  open,
  disabled = false,
  onToggle,
  onStartEdit,
  onChangeParam,
  onResetColor,
}: LightroomColorPanelProps) {
  const hasEdits =
    params.temperature !== 0 ||
    params.tint !== 0 ||
    params.vibrance !== 0 ||
    params.saturation !== 0;

  return (
    <StudioAccordionSection
      title="Màu sắc (Color)"
      icon={<Droplets className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={hasEdits}
      onReset={onResetColor}
      disabled={disabled}
    >
      <div className="space-y-2 pt-1">
        <StudioSliderRow
          id="slider-temperature"
          label="Nhiệt độ màu (Temp)"
          value={params.temperature}
          min={-100}
          max={100}
          accentColor={params.temperature < 0 ? "#38BDF8" : "#F5A623"}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("temperature", v)}
        />
        <StudioSliderRow
          id="slider-tint"
          label="Sắc thái (Tint · Lục / Hồng)"
          value={params.tint}
          min={-100}
          max={100}
          accentColor={params.tint < 0 ? "#22C55E" : "#EC4899"}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("tint", v)}
        />
        <StudioSliderRow
          id="slider-vibrance"
          label="Độ rực thông minh (Vibrance)"
          value={params.vibrance}
          min={-100}
          max={100}
          accentColor="#22D3EE"
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("vibrance", v)}
        />
        <StudioSliderRow
          id="slider-saturation"
          label="Độ bão hòa (Saturation)"
          value={params.saturation}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeParam("saturation", v)}
        />
      </div>
    </StudioAccordionSection>
  );
}

interface HslMixerPanelProps {
  hsl: HslMixerParams;
  open: boolean;
  disabled?: boolean;
  onToggle: (open: boolean) => void;
  onStartEdit: () => void;
  onChangeHsl: (colorKey: HslColorKey, patch: Partial<HslChannelAdjust>) => void;
  onResetHsl: () => void;
}

export function HslMixerPanel({
  hsl,
  open,
  disabled = false,
  onToggle,
  onStartEdit,
  onChangeHsl,
  onResetHsl,
}: HslMixerPanelProps) {
  const [selectedColor, setSelectedColor] = useState<HslColorKey>("orange");
  const swatch = HSL_SWATCHES.find((s) => s.key === selectedColor) ?? HSL_SWATCHES[0];
  const current = hsl[selectedColor];
  const edited = hasActiveHsl(hsl);

  return (
    <StudioAccordionSection
      title="Color Mixer (HSL)"
      icon={<Sliders className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={edited}
      badge={swatch.label}
      onReset={onResetHsl}
      disabled={disabled}
    >
      <div className="space-y-3 pt-1">
        {/* 8 Lightroom Circular Color Swatches */}
        <div
          className="grid grid-cols-8 gap-1.5"
          role="radiogroup"
          aria-label="Chọn dải màu HSL"
        >
          {HSL_SWATCHES.map((item) => {
            const active = item.key === selectedColor;
            const ch = hsl[item.key];
            const isChModified = ch.h !== 0 || ch.s !== 0 || ch.l !== 0;
            return (
              <button
                key={item.key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`Dải màu ${item.label}`}
                title={item.label}
                onClick={() => setSelectedColor(item.key)}
                className={`relative flex flex-col items-center justify-center py-1 rounded-md transition-all cursor-pointer ${
                  active ? "bg-[#1E222B] ring-1 ring-[#F5A623]" : "hover:bg-white/5"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full border ${
                    active ? "border-white scale-110" : "border-white/25"
                  } transition-transform`}
                  style={{ backgroundColor: item.hex }}
                />
                {isChModified && (
                  <span className="mt-1 h-1 w-1 rounded-full bg-[#F5A623]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {/* Hue / Saturation / Luminance Sliders for Selected Channel */}
        <div className="rounded-lg border border-[#1E222B] bg-[#0D0F13] p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F5F7FA]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: swatch.hex }}
                aria-hidden="true"
              />
              <span>Dải màu {swatch.label}</span>
            </span>
            {(current.h !== 0 || current.s !== 0 || current.l !== 0) && (
              <button
                type="button"
                onClick={() => {
                  onStartEdit();
                  onChangeHsl(selectedColor, { h: 0, s: 0, l: 0 });
                }}
                className="text-[10px] text-[#7B8599] hover:text-[#F5A623] cursor-pointer"
              >
                Reset {swatch.label}
              </button>
            )}
          </div>

          <StudioSliderRow
            id={`hsl-${selectedColor}-h`}
            label="Sắc độ (Hue)"
            value={current.h}
            min={-100}
            max={100}
            accentColor={swatch.hex}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeHsl(selectedColor, { h: v })}
          />
          <StudioSliderRow
            id={`hsl-${selectedColor}-s`}
            label="Bão hòa (Saturation)"
            value={current.s}
            min={-100}
            max={100}
            accentColor={swatch.hex}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeHsl(selectedColor, { s: v })}
          />
          <StudioSliderRow
            id={`hsl-${selectedColor}-l`}
            label="Độ sáng (Luminance)"
            value={current.l}
            min={-100}
            max={100}
            accentColor={swatch.hex}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeHsl(selectedColor, { l: v })}
          />
        </div>
      </div>
    </StudioAccordionSection>
  );
}

interface ColorGradingPanelProps {
  grading: ColorGradingParams;
  open: boolean;
  disabled?: boolean;
  onToggle: (open: boolean) => void;
  onStartEdit: () => void;
  onChangeGrading: (patch: Partial<ColorGradingParams>) => void;
  onResetGrading: () => void;
}

const GRADING_PRESETS: { label: string; patch: ColorGradingParams }[] = [
  {
    label: "Teal / Amber",
    patch: { shadowsHue: 198, shadowsSat: 34, highlightsHue: 36, highlightsSat: 28, balance: 0 },
  },
  {
    label: "Warm Vintage",
    patch: { shadowsHue: 28, shadowsSat: 20, highlightsHue: 45, highlightsSat: 30, balance: 15 },
  },
  {
    label: "Cyber Night",
    patch: { shadowsHue: 225, shadowsSat: 40, highlightsHue: 318, highlightsSat: 32, balance: -10 },
  },
];

export function ColorGradingPanel({
  grading,
  open,
  disabled = false,
  onToggle,
  onStartEdit,
  onChangeGrading,
  onResetGrading,
}: ColorGradingPanelProps) {
  const edited = grading.shadowsSat > 0 || grading.highlightsSat > 0 || grading.balance !== 0;

  return (
    <StudioAccordionSection
      title="Color Grading (Split Tone)"
      icon={<Blend className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={edited}
      onReset={onResetGrading}
      disabled={disabled}
    >
      <div className="space-y-3 pt-1">
        {/* Quick Cinematic Split Tone Chips */}
        <div className="flex flex-wrap gap-1">
          {GRADING_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onStartEdit();
                onChangeGrading(preset.patch);
              }}
              className="rounded-md border border-[#242832] bg-[#0D0F13] hover:border-[#F5A623] hover:text-[#F5A623] px-2 py-1 text-[10px] font-medium text-[#A6B0C3] transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Shadows Tint */}
        <div className="rounded-lg border border-[#1E222B] bg-[#0D0F13] p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#CBD5E1]">Vùng tối (Shadows)</span>
            <span
              className="h-3.5 w-8 rounded-full border border-white/20"
              style={{
                backgroundColor: `hsl(${grading.shadowsHue} ${Math.max(15, grading.shadowsSat)}% 48%)`,
              }}
            />
          </div>
          <StudioSliderRow
            id="cg-shadow-hue"
            label="Màu vùng tối (Hue)"
            value={grading.shadowsHue}
            min={0}
            max={360}
            defaultValue={210}
            unit="°"
            accentColor={`hsl(${grading.shadowsHue} 85% 55%)`}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeGrading({ shadowsHue: v })}
          />
          <StudioSliderRow
            id="cg-shadow-sat"
            label="Cường độ Shadows"
            value={grading.shadowsSat}
            min={0}
            max={100}
            accentColor={`hsl(${grading.shadowsHue} 85% 55%)`}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeGrading({ shadowsSat: v })}
          />
        </div>

        {/* Highlights Tint */}
        <div className="rounded-lg border border-[#1E222B] bg-[#0D0F13] p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#CBD5E1]">Vùng sáng (Highlights)</span>
            <span
              className="h-3.5 w-8 rounded-full border border-white/20"
              style={{
                backgroundColor: `hsl(${grading.highlightsHue} ${Math.max(15, grading.highlightsSat)}% 56%)`,
              }}
            />
          </div>
          <StudioSliderRow
            id="cg-highlight-hue"
            label="Màu vùng sáng (Hue)"
            value={grading.highlightsHue}
            min={0}
            max={360}
            defaultValue={38}
            unit="°"
            accentColor={`hsl(${grading.highlightsHue} 85% 58%)`}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeGrading({ highlightsHue: v })}
          />
          <StudioSliderRow
            id="cg-highlight-sat"
            label="Cường độ Highlights"
            value={grading.highlightsSat}
            min={0}
            max={100}
            accentColor={`hsl(${grading.highlightsHue} 85% 58%)`}
            onStartEdit={onStartEdit}
            onChange={(v) => onChangeGrading({ highlightsSat: v })}
          />
        </div>

        {/* Balance */}
        <StudioSliderRow
          id="cg-balance"
          label="Cân bằng (Shadows ↔ Highlights)"
          value={grading.balance}
          min={-100}
          max={100}
          onStartEdit={onStartEdit}
          onChange={(v) => onChangeGrading({ balance: v })}
        />
      </div>
    </StudioAccordionSection>
  );
}
