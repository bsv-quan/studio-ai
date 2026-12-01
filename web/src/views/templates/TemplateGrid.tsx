"use client";

import { Check, Layers, RotateCcw } from "lucide-react";
import React from "react";
import { CATEGORY_META, type ArtTemplate } from "@/models/template.model";

interface TemplateGridProps {
  templates: ArtTemplate[];
  selectedTemplateId: string;
  batchCount: number;
  showCategoryBadge?: boolean;
  onSelectOne: (template: ArtTemplate) => void;
  onApplyToAll: (template: ArtTemplate) => void;
  onResetFilters?: () => void;
}

const FIDELITY_BADGE: Record<string, { label: string; color: string }> = {
  high: { label: "Khóa nét cao", color: "text-[#10B981] bg-[#10B981]/15 border-[#10B981]/35" },
  balanced: { label: "Cân bằng", color: "text-[#22D3EE] bg-[#22D3EE]/15 border-[#22D3EE]/35" },
  creative: { label: "Sáng tạo", color: "text-[#F5A623] bg-[#F5A623]/15 border-[#F5A623]/35" },
};

export function TemplateGrid({
  templates,
  selectedTemplateId,
  batchCount,
  showCategoryBadge = false,
  onSelectOne,
  onApplyToAll,
  onResetFilters,
}: TemplateGridProps) {
  if (templates.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#363D4D] bg-[#0D0F13] px-3 py-6 text-center space-y-2">
        <p className="text-xs font-medium text-[#A6B0C3]">
          Không tìm thấy mẫu phù hợp với bộ lọc
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#363D4D] bg-[#181B22] hover:border-[#F5A623] hover:text-[#F5A623] px-3 py-1.5 text-[11px] font-medium text-[#F5F7FA] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Xóa bộ lọc</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {templates.map((tpl) => {
        const selected = tpl.id === selectedTemplateId;
        const badge = FIDELITY_BADGE[tpl.default_fidelity] ?? FIDELITY_BADGE.high;
        const catMeta = CATEGORY_META.find((c) => c.id === tpl.category);

        return (
          <div
            key={tpl.id}
            onClick={() => onSelectOne(tpl)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectOne(tpl);
              }
            }}
            role="button"
            tabIndex={0}
            className={`group relative rounded-xl border p-2.5 transition-all cursor-pointer ${
              selected
                ? "border-[#F5A623] bg-[#222736] shadow-[0_0_20px_rgba(245,166,35,0.18)]"
                : "border-[#31394A] bg-[#1B1F29] hover:border-[#52607A] hover:bg-[#212633]"
            }`}
          >
            {/* Visual Tone Preview Strip */}
            <div
              className="h-9 w-full rounded-lg mb-2 flex items-center justify-between px-2.5 border border-white/15"
              style={{
                background: `linear-gradient(120deg, ${tpl.accent_to} 0%, ${tpl.accent_from} 100%)`,
              }}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {showCategoryBadge && catMeta && (
                  <span
                    className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#0B0C0E] shrink-0"
                    style={{ backgroundColor: catMeta.badgeColor }}
                  >
                    {catMeta.shortLabel}
                  </span>
                )}
                <span className="rounded bg-black/70 backdrop-blur-xs px-1.5 py-0.5 font-mono-tech text-[9px] uppercase tracking-wider text-white truncate">
                  {tpl.filter_profile.replace(/_/g, " ")}
                </span>
              </div>
              {selected && (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F5A623] text-[#0B0C0E]">
                  <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                </span>
              )}
            </div>

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-[#F8FAFC] leading-snug">{tpl.name}</h3>
                <p className="text-[11px] text-[#CBD5E1] mt-0.5 leading-snug">{tpl.subtitle}</p>
              </div>
            </div>

            <p className="mt-1.5 text-[11px] text-[#A8B3C7] leading-relaxed line-clamp-2">
              {tpl.description}
            </p>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${badge.color}`}
              >
                {badge.label}
              </span>

              {batchCount > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onApplyToAll(tpl);
                  }}
                  title="Áp dụng mẫu này cho toàn bộ ảnh trong Batch"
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
    </div>
  );
}
