"use client";

import {
  Camera,
  Check,
  Download,
  Filter,
  PanelRight,
  RotateCcw,
  ScanFace,
  Sparkles,
  SunMedium,
  Zap,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  INSTANT_FILTER_PRESETS,
  type InstantFilterPreset,
} from "@/data/instant-filters";

export type EasyTabId = "filters" | "light" | "makeup" | "frame";

type QuickFilterGroup = "all" | "camera" | "portrait" | "photobooth" | "street_food";

const QUICK_GROUPS: { id: QuickFilterGroup; label: string }[] = [
  { id: "all", label: "Tất cả (26)" },
  { id: "camera", label: "Hãng máy" },
  { id: "portrait", label: "Chân dung" },
  { id: "photobooth", label: "Photobooth" },
  { id: "street_food", label: "Phố & Đồ ăn" },
];

const CAMERA_FILTER_IDS = new Set([
  "flt-fuji-classic-neg",
  "flt-canon-eos-portrait",
  "flt-sony-creative-fl",
  "flt-hasselblad-hncs",
  "flt-ricoh-gr-positive",
  "flt-leica-m11-chrome",
  "flt-leica-mono",
  "flt-kodak-portra",
  "flt-clear-fuji-street",
]);

const PHOTOBOOTH_FILTER_IDS = new Set([
  "flt-life4cuts-pink",
  "flt-ccd-digicam-2004",
  "flt-haru-film-mint",
  "flt-polaroid-memories",
  "flt-magazine-cover",
  "flt-35mm-film-strip",
]);

interface EasyQuickFiltersViewProps {
  hasActivePhoto: boolean;
  activeFilterId?: string;
  filterIntensity: number;
  onApplyFilter: (preset: InstantFilterPreset, intensity?: number) => void;
  onChangeFilterIntensity: (intensity: number) => void;
  onClearFilter: () => void;
}

export function EasyQuickFiltersView({
  hasActivePhoto,
  activeFilterId,
  filterIntensity,
  onApplyFilter,
  onChangeFilterIntensity,
  onClearFilter,
}: EasyQuickFiltersViewProps) {
  const [group, setGroup] = useState<QuickFilterGroup>("all");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeGroupLabel = QUICK_GROUPS.find((g) => g.id === group)?.label ?? "Tất cả";

  const activePreset = useMemo(
    () => INSTANT_FILTER_PRESETS.find((p) => p.id === activeFilterId) ?? null,
    [activeFilterId]
  );

  const visibleFilters = useMemo(() => {
    if (group === "all") return INSTANT_FILTER_PRESETS;
    if (group === "camera") return INSTANT_FILTER_PRESETS.filter((p) => CAMERA_FILTER_IDS.has(p.id));
    if (group === "photobooth")
      return INSTANT_FILTER_PRESETS.filter((p) => PHOTOBOOTH_FILTER_IDS.has(p.id));
    if (group === "portrait")
      return INSTANT_FILTER_PRESETS.filter(
        (p) => p.category === "portrait" && !PHOTOBOOTH_FILTER_IDS.has(p.id)
      );
    return INSTANT_FILTER_PRESETS.filter(
      (p) => p.category === "street" || p.category === "food" || p.category === "botanical" || p.category === "wildlife"
    );
  }, [group]);

  return (
    <div className="space-y-3">
      {/* Active Filter Amount Bar */}
      {activePreset && hasActivePhoto && (
        <div className="rounded-xl border border-[#22D3EE]/55 bg-[#192330] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#67E8F9] truncate">
              Đang chọn: {activePreset.name}
            </span>
            <button
              type="button"
              onClick={onClearFilter}
              className="rounded-md border border-[#3B4457] bg-[#13161C] px-2 py-0.5 text-[10px] font-semibold text-[#CBD5E1] hover:text-[#F5A623] cursor-pointer"
            >
              Gỡ màu
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="easy-filter-amount" className="text-[#E2E8F0]">
              Độ đậm màu lọc
            </label>
            <span className="font-mono-tech text-[#F5A623] font-bold">{filterIntensity}%</span>
          </div>
          <input
            id="easy-filter-amount"
            type="range"
            min={0}
            max={100}
            step={1}
            value={filterIntensity}
            onChange={(e) => onChangeFilterIntensity(Number(e.target.value))}
            style={
              {
                "--attr-min": 0,
                "--attr-max": 100,
                "--control-value": filterIntensity,
                "--slider-fill-color": "#22D3EE",
              } as React.CSSProperties
            }
            className="studio-slider"
          />
        </div>
      )}

      {/* Mobile Compact Filter Toggle Button (Desktop shows pills inline) */}
      <div className="md:hidden flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          aria-expanded={mobileFiltersOpen}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            mobileFiltersOpen || group !== "all"
              ? "border-[#22D3EE] bg-[#22D3EE]/15 text-[#67E8F9]"
              : "border-[#31394A] bg-[#13161C] text-[#CBD5E1]"
          }`}
        >
          <Filter className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Lọc: {activeGroupLabel}</span>
        </button>
        <span className="font-mono-tech text-[10px] text-[#98A4B8]">
          {visibleFilters.length} mẫu
        </span>
      </div>

      {/* Simple Filter Group Pills (Hidden behind toggle on Mobile, always visible on md+) */}
      <div className={`${mobileFiltersOpen ? "flex" : "hidden"} md:flex flex-wrap gap-1.5`}>
        {QUICK_GROUPS.map((g) => {
          const active = group === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                active
                  ? "border-[#22D3EE] bg-[#22D3EE] text-[#0B0C0E]"
                  : "border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#52607A]"
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      {/* Clean 2-Column Visual Filter Cards */}
      <div className="grid grid-cols-2 gap-2">
        {visibleFilters.map((preset) => {
          const selected = preset.id === activeFilterId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyFilter(preset, 100)}
              className={`rounded-xl border p-2 text-left transition-all cursor-pointer ${
                selected
                  ? "border-[#F5A623] bg-[#232838] shadow-[0_0_16px_rgba(245,166,35,0.22)]"
                  : "border-[#31394A] bg-[#1B1F29] hover:border-[#52607A] hover:bg-[#212633]"
              }`}
            >
              <div
                className="h-8 w-full rounded-lg mb-1.5 flex items-center justify-between px-1.5 border border-white/15"
                style={{
                  background: `linear-gradient(110deg, ${preset.swatches[0]} 0%, ${preset.swatches[1]} 52%, ${preset.swatches[2]} 100%)`,
                }}
              >
                <span className="rounded bg-black/70 px-1.5 py-0.5 font-mono-tech text-[8px] font-bold uppercase text-white">
                  {preset.tag}
                </span>
                {selected && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#F5A623] text-[#0B0C0E]">
                    <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="text-[11px] font-bold text-[#F8FAFC] leading-tight truncate">
                {preset.name}
              </div>
              <div className="text-[10px] text-[#A8B3C7] leading-tight truncate mt-0.5">
                {preset.subtitle}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface EasyModePanelProps {
  hasActivePhoto: boolean;
  activeFilterId?: string;
  filterIntensity: number;
  activeTab?: EasyTabId;
  embedded?: boolean;
  onChangeTab?: (tab: EasyTabId) => void;
  onCollapse?: () => void;
  onApplyFilter: (preset: InstantFilterPreset, intensity?: number) => void;
  onChangeFilterIntensity: (intensity: number) => void;
  onClearFilter: () => void;
  onResetToOriginal: () => void;
  onOpenExport: () => void;
  lightContent: React.ReactNode;
  makeupContent: React.ReactNode;
  frameContent: React.ReactNode;
}

export function EasyModePanel({
  hasActivePhoto,
  activeFilterId,
  filterIntensity,
  activeTab: controlledTab,
  embedded = false,
  onChangeTab,
  onCollapse,
  onApplyFilter,
  onChangeFilterIntensity,
  onClearFilter,
  onResetToOriginal,
  onOpenExport,
  lightContent,
  makeupContent,
  frameContent,
}: EasyModePanelProps) {
  const [internalTab, setInternalTab] = useState<EasyTabId>("filters");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: EasyTabId) => {
    setInternalTab(tab);
    onChangeTab?.(tab);
  };

  return (
    <div className={embedded ? "flex flex-col min-h-full" : "flex flex-col h-full min-h-0"}>
      {/* Top Friendly Header */}
      <div
        className={`shrink-0 px-3 pt-2.5 pb-2 border-b border-[#31394A] bg-[#161A24] space-y-2.5 ${
          embedded ? "sticky top-0 z-10" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {onCollapse && (
              <button
                type="button"
                onClick={onCollapse}
                title="Thu gọn thanh công cụ phải"
                aria-label="Thu gọn thanh công cụ phải"
                className="p-1 rounded-md text-[#98A4B8] hover:text-[#F8FAFC] hover:bg-[#1E222B] cursor-pointer shrink-0"
              >
                <PanelRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6EE7B7] truncate">
              <Zap className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
              <span className="truncate">Easy Mode · 4 Bước</span>
            </span>
          </div>
          <button
            type="button"
            disabled={!hasActivePhoto}
            onClick={onResetToOriginal}
            title="Khôi phục về ảnh gốc ban đầu"
            className="inline-flex items-center gap-1 rounded-lg border border-[#3B4457] bg-[#13161C] hover:border-[#F5A623] hover:text-[#F5A623] px-2.5 py-1 text-[11px] font-semibold text-[#E2E8F0] disabled:opacity-35 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
            <span>Ảnh gốc</span>
          </button>
        </div>

        {/* 4 Big Intuitive Icon Tabs */}
        <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Công cụ Easy Mode">
          {(
            [
              { id: "filters" as const, label: "Bộ lọc", icon: Sparkles, activeCls: "border-[#22D3EE] bg-[#22D3EE]/18 text-[#67E8F9]" },
              { id: "light" as const, label: "Ánh sáng", icon: SunMedium, activeCls: "border-[#F5A623] bg-[#F5A623]/18 text-[#FCD34D]" },
              { id: "makeup" as const, label: "Makeup", icon: ScanFace, activeCls: "border-[#34D399] bg-[#10B981]/18 text-[#6EE7B7]" },
              { id: "frame" as const, label: "Khung ảnh", icon: Camera, activeCls: "border-[#F472B6] bg-[#F472B6]/18 text-[#F9A8D4]" },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 px-1 text-[11px] font-bold transition-all cursor-pointer ${
                  active
                    ? tab.activeCls
                    : "border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#4B566E] hover:text-[#F8FAFC]"
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clean Body — single scroll layer when embedded inside TabletDrawer */}
      <div className={embedded ? "flex-1 p-3" : "flex-1 overflow-y-auto studio-scroll p-3"}>
        {activeTab === "filters" && (
          <EasyQuickFiltersView
            hasActivePhoto={hasActivePhoto}
            activeFilterId={activeFilterId}
            filterIntensity={filterIntensity}
            onApplyFilter={onApplyFilter}
            onChangeFilterIntensity={onChangeFilterIntensity}
            onClearFilter={onClearFilter}
          />
        )}

        {activeTab === "light" && lightContent}
        {activeTab === "makeup" && makeupContent}
        {activeTab === "frame" && frameContent}
      </div>

      {/* Sticky Bottom Export CTA */}
      <div
        className={`shrink-0 p-3 border-t border-[#31394A] bg-[#161A24] ${
          embedded ? "sticky bottom-0 z-10" : ""
        }`}
      >
        <button
          type="button"
          disabled={!hasActivePhoto}
          onClick={onOpenExport}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#0B0C0E] font-bold py-2.5 px-4 text-xs shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Lưu & Xuất ảnh đẹp</span>
        </button>
      </div>
    </div>
  );
}
