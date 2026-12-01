"use client";

import {
  Building2,
  Filter,
  Flower2,
  LayoutGrid,
  PawPrint,
  Search,
  UserRound,
  UtensilsCrossed,
  X,
} from "lucide-react";
import React, { useState } from "react";
import {
  CATEGORY_META,
  type CategoryFilter,
  type CategoryType,
  type FidelityFilter,
} from "@/models/template.model";

interface CategoryTabsProps {
  activeCategory: CategoryFilter;
  fidelityFilter: FidelityFilter;
  searchQuery: string;
  categoryCounts: Record<CategoryFilter, number>;
  filteredCount: number;
  onChangeCategory: (category: CategoryFilter) => void;
  onChangeFidelity: (fidelity: FidelityFilter) => void;
  onChangeSearch: (query: string) => void;
}

const CATEGORY_ICONS: Record<CategoryType, React.ComponentType<{ className?: string }>> = {
  portrait: UserRound,
  street: Building2,
  botanical: Flower2,
  wildlife: PawPrint,
  food: UtensilsCrossed,
};

const FIDELITY_PILLS: { id: FidelityFilter; label: string }[] = [
  { id: "all", label: "Mọi mức" },
  { id: "high", label: "Khóa nét" },
  { id: "balanced", label: "Cân bằng" },
  { id: "creative", label: "Sáng tạo" },
];

export function CategoryTabs({
  activeCategory,
  fidelityFilter,
  searchQuery,
  categoryCounts,
  filteredCount,
  onChangeCategory,
  onChangeFidelity,
  onChangeSearch,
}: CategoryTabsProps) {
  const isAll = activeCategory === "all";
  const [mobileOpen, setMobileOpen] = useState(false);
  const hasActiveFilter = !isAll || fidelityFilter !== "all" || Boolean(searchQuery.trim());

  return (
    <div className="space-y-2.5">
      {/* Mobile Compact Filter Button */}
      <div className="md:hidden flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            mobileOpen || hasActiveFilter
              ? "border-[#F5A623] bg-[#F5A623]/15 text-[#FCD34D]"
              : "border-[#31394A] bg-[#13161C] text-[#CBD5E1]"
          }`}
        >
          <Filter className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            Lọc mẫu
            {!isAll
              ? `: ${CATEGORY_META.find((c) => c.id === activeCategory)?.shortLabel ?? activeCategory}`
              : ""}
          </span>
        </button>
        <span className="font-mono-tech text-[10px] text-[#A8B3C7]">{filteredCount} mẫu</span>
      </div>

      {/* Collapsible Filter Controls on Mobile, always visible on md+ */}
      <div className={`${mobileOpen ? "space-y-2.5" : "hidden"} md:block md:space-y-2.5`}>
      {/* Quick Search Input */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#98A4B8]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
          placeholder="Tìm mẫu phong cách AI..."
          aria-label="Tìm mẫu phong cách AI"
          className="w-full rounded-lg border border-[#31394A] bg-[#13161C] pl-8 pr-7 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#8491A8] focus:border-[#F5A623] focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onChangeSearch("")}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#A8B3C7] hover:text-[#F8FAFC] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Category Filter Grid: All + Categories */}
      <div className="space-y-1.5" role="tablist" aria-label="Bộ lọc thể loại nhiếp ảnh">
        <button
          type="button"
          role="tab"
          aria-selected={isAll}
          onClick={() => onChangeCategory("all")}
          className={`w-full flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
            isAll
              ? "border-[#F5A623] bg-[#F5A623]/18 text-[#F8FAFC] shadow-[inset_0_0_0_1px_rgba(245,166,35,0.25)]"
              : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:text-[#F8FAFC] hover:border-[#4B566E]"
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                isAll ? "bg-[#F5A623]/25 text-[#F5A623]" : "bg-[#252B3B] text-[#CBD5E1]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="truncate">Tất cả thể loại</span>
          </span>
          <span
            className={`font-mono-tech text-[10px] rounded px-1.5 py-0.5 ${
              isAll ? "bg-[#F5A623] text-[#0B0C0E] font-bold" : "bg-[#13161C] text-[#A8B3C7]"
            }`}
          >
            {categoryCounts.all}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          {CATEGORY_META.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeCategory(cat.id)}
                className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "border-[#F5A623] bg-[#F5A623]/18 text-[#F8FAFC] shadow-[inset_0_0_0_1px_rgba(245,166,35,0.25)]"
                    : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:text-[#F8FAFC] hover:border-[#4B566E]"
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md"
                    style={{
                      backgroundColor: active ? `${cat.badgeColor}30` : "#252B3B",
                      color: active ? cat.badgeColor : "#CBD5E1",
                    }}
                  >
                    <Icon className="w-3 h-3" aria-hidden="true" />
                  </span>
                  <span className="truncate">{cat.shortLabel}</span>
                </span>
                <span className="font-mono-tech text-[10px] text-[#A8B3C7] shrink-0">
                  {categoryCounts[cat.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Secondary Fidelity Filter Pills */}
      <div className="flex items-center justify-between gap-1 pt-0.5">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lọc theo độ khóa nét">
          {FIDELITY_PILLS.map((pill) => {
            const active = fidelityFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeFidelity(pill.id)}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[#22D3EE] bg-[#22D3EE]/20 text-[#67E8F9]"
                    : "border-[#31394A] bg-[#13161C] text-[#A8B3C7] hover:border-[#4B566E] hover:text-[#F8FAFC]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono-tech text-[10px] text-[#A8B3C7] shrink-0">
          {filteredCount} mẫu
        </span>
      </div>
      </div>
    </div>
  );
}
