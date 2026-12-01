"use client";

import {
  Check,
  Filter,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  INSTANT_FILTER_PRESETS,
  type InstantFilterPreset,
} from "@/data/instant-filters";
import { CATEGORY_META, type CategoryFilter } from "@/models/template.model";

interface InstantFilterPanelProps {
  activeFilterId?: string;
  filterIntensity: number;
  hasActivePhoto: boolean;
  batchCount: number;
  onApplyOne: (preset: InstantFilterPreset, intensity?: number) => void;
  onApplyAll: (preset: InstantFilterPreset, intensity?: number) => void;
  onChangeIntensity: (intensity: number) => void;
  onClearFilter: () => void;
}

export function InstantFilterPanel({
  activeFilterId,
  filterIntensity,
  hasActivePhoto,
  batchCount,
  onApplyOne,
  onApplyAll,
  onChangeIntensity,
  onClearFilter,
}: InstantFilterPanelProps) {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activePreset = useMemo(
    () => INSTANT_FILTER_PRESETS.find((p) => p.id === activeFilterId) ?? null,
    [activeFilterId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSTANT_FILTER_PRESETS.filter((preset) => {
      if (category !== "all" && preset.category !== category) return false;
      if (q) {
        const hay = `${preset.name} ${preset.subtitle} ${preset.tag}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, query]);

  return (
    <div className="space-y-3">
      {/* Mode Explainer Banner */}
      <div className="rounded-xl border border-[#22D3EE]/40 bg-[#17222B] p-2.5 flex items-start gap-2">
        <Sparkles className="w-4 h-4 text-[#67E8F9] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#F8FAFC]">
            Bộ lọc màu trực tiếp · Áp tức thì
          </p>
          <p className="text-[11px] text-[#CBD5E1] leading-snug mt-0.5">
            Chấm màu theo phong cách Fuji, Canon, Sony, Hasselblad & Photobooth ngay trên trình
            duyệt, tùy chỉnh cường độ linh hoạt.
          </p>
        </div>
      </div>

      {/* Active Filter Intensity Slider (Lightroom Preset Amount) */}
      {activePreset && hasActivePhoto && (
        <div className="rounded-xl border border-[#F5A623]/60 bg-[#1F2430] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#F5A623] truncate">
              Đang áp: {activePreset.name}
            </span>
            <button
              type="button"
              onClick={onClearFilter}
              title="Gỡ filter và đưa về ảnh gốc"
              className="inline-flex items-center gap-1 rounded-md border border-[#3B4457] bg-[#13161C] px-2 py-0.5 text-[10px] font-medium text-[#CBD5E1] hover:border-[#F5A623] hover:text-[#F5A623] shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Gỡ</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="filter-amount-slider" className="text-[#E2E8F0]">
              Cường độ Filter (Amount)
            </label>
            <span className="font-mono-tech text-[#F5A623] font-semibold">
              {filterIntensity}%
            </span>
          </div>
          <input
            id="filter-amount-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={filterIntensity}
            aria-valuetext={`${filterIntensity}%`}
            onChange={(e) => onChangeIntensity(Number(e.target.value))}
            style={
              {
                "--attr-min": 0,
                "--attr-max": 100,
                "--control-value": filterIntensity,
              } as React.CSSProperties
            }
            className="studio-slider"
          />
        </div>
      )}

      {/* Mobile Compact Filter Toggle Button */}
      <div className="md:hidden flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          aria-expanded={mobileFiltersOpen}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            mobileFiltersOpen || category !== "all" || Boolean(query.trim())
              ? "border-[#F5A623] bg-[#F5A623]/15 text-[#FCD34D]"
              : "border-[#31394A] bg-[#13161C] text-[#CBD5E1]"
          }`}
        >
          <Filter className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            Lọc
            {category !== "all"
              ? `: ${CATEGORY_META.find((c) => c.id === category)?.shortLabel ?? category}`
              : ""}
          </span>
        </button>
        <span className="font-mono-tech text-[10px] text-[#98A4B8]">{filtered.length} mẫu</span>
      </div>

      {/* Quick Search + Category Filter Pills (Collapsible on Mobile, always visible on md+) */}
      <div className={`${mobileFiltersOpen ? "space-y-2.5" : "hidden"} md:block md:space-y-2.5`}>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#98A4B8]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm Fuji, Canon, Sony, Photobooth..."
            aria-label="Tìm mẫu filter màu"
            className="w-full rounded-lg border border-[#31394A] bg-[#13161C] pl-8 pr-7 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#8491A8] focus:border-[#F5A623] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Xóa từ khóa"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#A8B3C7] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Lọc mẫu filter theo thể loại">
          <button
            type="button"
            role="tab"
            aria-selected={category === "all"}
            onClick={() => setCategory("all")}
            className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
              category === "all"
                ? "border-[#F5A623] bg-[#F5A623] text-[#0B0C0E]"
                : "border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#4B566E] hover:text-[#F8FAFC]"
            }`}
          >
            Tất cả ({INSTANT_FILTER_PRESETS.length})
          </button>

          {CATEGORY_META.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[#F5A623] bg-[#F5A623]/20 text-[#F5A623]"
                    : "border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#4B566E] hover:text-[#F8FAFC]"
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instant Filter Cards */}
      <div className="space-y-2">
        {filtered.map((preset) => {
          const selected = preset.id === activeFilterId;
          const catMeta = CATEGORY_META.find((c) => c.id === preset.category);

          return (
            <div
              key={preset.id}
              onClick={() => onApplyOne(preset, 100)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onApplyOne(preset, 100);
                }
              }}
              role="button"
              tabIndex={0}
              className={`rounded-xl border p-2.5 transition-all cursor-pointer ${
                selected
                  ? "border-[#F5A623] bg-[#222736] shadow-[0_0_18px_rgba(245,166,35,0.18)]"
                  : "border-[#31394A] bg-[#1B1F29] hover:border-[#52607A] hover:bg-[#212633]"
              }`}
            >
              {/* Vivid 3-Tone Color Swatch Bar */}
              <div
                className="h-7 w-full rounded-lg mb-2 flex items-center justify-between px-2 border border-white/15"
                style={{
                  background: `linear-gradient(100deg, ${preset.swatches[0]} 0%, ${preset.swatches[1]} 52%, ${preset.swatches[2]} 100%)`,
                }}
              >
                <div className="flex items-center gap-1">
                  {category === "all" && catMeta && (
                    <span
                      className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#0B0C0E]"
                      style={{ backgroundColor: catMeta.badgeColor }}
                    >
                      {catMeta.shortLabel}
                    </span>
                  )}
                  <span className="rounded bg-black/70 backdrop-blur-xs px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase text-white">
                    {preset.tag}
                  </span>
                </div>
                {selected && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#F5A623] text-[#0B0C0E]">
                    <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F8FAFC] leading-snug">
                    {preset.name}
                  </div>
                  <p className="text-[11px] text-[#B8C2D4] mt-0.5 leading-snug">
                    {preset.subtitle}
                  </p>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] text-[#67E8F9]">
                  Áp ngay · Chỉnh tay tiếp
                </span>
                {batchCount > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onApplyAll(preset, 100);
                    }}
                    title="Áp mẫu Filter này cho tất cả ảnh trong Batch"
                    className="inline-flex items-center gap-1 rounded-md border border-[#47536B] bg-[#252B3B] hover:border-[#22D3EE] hover:text-[#67E8F9] px-2 py-0.5 text-[10px] font-medium text-[#E2E8F0] transition-colors cursor-pointer"
                  >
                    <Layers className="w-3 h-3" aria-hidden="true" />
                    <span>Cả Batch</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#47536B] bg-[#13161C] py-5 text-center text-xs text-[#A8B3C7]">
            Không có mẫu filter khớp từ khóa.
          </div>
        )}
      </div>
    </div>
  );
}
