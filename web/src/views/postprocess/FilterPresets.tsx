"use client";

import { Filter, Palette } from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  LUT_GROUPS,
  LUT_PRESETS,
  getLutPreset,
  type LutGroupId,
} from "@/data/lut-presets";
import type { LutPresetId } from "@/models/photo.model";
import { StudioAccordionSection } from "./StudioAccordionSection";

interface FilterPresetsProps {
  activeLut: LutPresetId;
  lutIntensity: number;
  open: boolean;
  disabled?: boolean;
  onToggle: (open: boolean) => void;
  onSelectLut: (lut: LutPresetId) => void;
  onStartEdit: () => void;
  onChangeIntensity: (intensity: number) => void;
}

export function FilterPresets({
  activeLut,
  lutIntensity,
  open,
  disabled = false,
  onToggle,
  onSelectLut,
  onStartEdit,
  onChangeIntensity,
}: FilterPresetsProps) {
  const [group, setGroup] = useState<LutGroupId>("all");
  const [mobileGroupsOpen, setMobileGroupsOpen] = useState(false);
  const currentPreset = getLutPreset(activeLut);
  const activeGroupLabel = LUT_GROUPS.find((g) => g.id === group)?.label ?? "Tất cả";

  const visibleLuts = useMemo(() => {
    if (group === "all") return LUT_PRESETS;
    return LUT_PRESETS.filter((lut) => lut.id === "none" || lut.group === group);
  }, [group]);

  return (
    <StudioAccordionSection
      title="28 Bộ màu Film & Hãng máy"
      icon={<Palette className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={activeLut !== "none"}
      badge={activeLut === "none" ? "RAW" : `${currentPreset.tag} · ${lutIntensity}%`}
      onReset={() => {
        onSelectLut("none");
        onChangeIntensity(100);
      }}
      disabled={disabled}
    >
      <div className="space-y-2.5 pt-1">
        {/* Mobile Compact Filter Toggle */}
        <div className="md:hidden flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileGroupsOpen((v) => !v)}
            aria-expanded={mobileGroupsOpen}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
              mobileGroupsOpen || group !== "all"
                ? "border-[#22D3EE] bg-[#22D3EE]/15 text-[#67E8F9]"
                : "border-[#31394A] bg-[#13161C] text-[#CBD5E1]"
            }`}
          >
            <Filter className="w-3 h-3" aria-hidden="true" />
            <span>Nhóm màu: {activeGroupLabel}</span>
          </button>
          <span className="font-mono-tech text-[10px] text-[#98A4B8]">
            {visibleLuts.length} LUT
          </span>
        </div>

        {/* LUT Group Filter Pills (Hidden behind toggle on Mobile, always visible on md+) */}
        <div
          className={`${mobileGroupsOpen ? "flex" : "hidden"} md:flex flex-wrap gap-1`}
          role="tablist"
          aria-label="Nhóm bộ màu Film LUT"
        >
          {LUT_GROUPS.map((g) => {
            const active = group === g.id;
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGroup(g.id)}
                className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[#22D3EE] bg-[#22D3EE]/20 text-[#67E8F9]"
                    : "border-[#31394A] bg-[#13161C] text-[#A8B3C7] hover:border-[#47536B] hover:text-[#F8FAFC]"
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>

        {/* Active LUT Intensity / Strength Slider */}
        {activeLut !== "none" && (
          <div className="rounded-lg border border-[#31394A] bg-[#13161C] px-2.5 py-2 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="lut-intensity-slider" className="text-[#E2E8F0] font-medium truncate">
                Cường độ {currentPreset.name}
              </label>
              <span className="font-mono-tech text-[#F5A623] font-semibold shrink-0">
                {lutIntensity}%
              </span>
            </div>
            <input
              id="lut-intensity-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={lutIntensity}
              aria-valuetext={`${lutIntensity}%`}
              onPointerDown={onStartEdit}
              onChange={(e) => onChangeIntensity(Number(e.target.value))}
              style={
                {
                  "--attr-min": 0,
                  "--attr-max": 100,
                  "--control-value": lutIntensity,
                  "--slider-fill-color": "#22D3EE",
                } as React.CSSProperties
              }
              className="studio-slider"
            />
            <p className="text-[10px] text-[#A8B3C7] leading-snug">{currentPreset.description}</p>
          </div>
        )}

        {/* LUT Swatch Grid (single-layer scroll on mobile; bounded scroll on desktop) */}
        <div className="grid grid-cols-3 gap-1.5 md:max-h-[260px] md:overflow-y-auto studio-scroll pr-0.5">
          {visibleLuts.map((lut) => {
            const active = activeLut === lut.id;
            return (
              <button
                key={lut.id}
                type="button"
                title={lut.description}
                onClick={() => onSelectLut(lut.id)}
                aria-pressed={active}
                className={`rounded-lg border p-1.5 text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#F5A623] bg-[#F5A623]/18 shadow-[0_0_12px_rgba(245,166,35,0.22)]"
                    : "border-[#31394A] bg-[#13161C] hover:border-[#52607A] hover:bg-[#1E2330]"
                }`}
              >
                <div
                  className="h-3.5 w-full rounded-sm mb-1.5 border border-white/15"
                  style={{
                    background: `linear-gradient(90deg, ${lut.swatches[0]} 0%, ${lut.swatches[1]} 52%, ${lut.swatches[2]} 100%)`,
                  }}
                />
                <div className="text-[10px] font-semibold text-[#F8FAFC] truncate leading-tight">
                  {lut.name}
                </div>
                <div className="font-mono-tech text-[9px] text-[#A8B3C7] mt-0.5 truncate">
                  {lut.tag}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </StudioAccordionSection>
  );
}
