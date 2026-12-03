"use client";

import {
  Aperture,
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  GUIDE_CATEGORIES,
  PHOTOGRAPHY_GUIDES,
  type GuideCategory,
  type PhotographyGuideItem,
} from "@/data/photography-guides";
import { TopHeader } from "@/views/layout/TopHeader";

export default function GuidePage() {
  const [category, setCategory] = useState<GuideCategory>("all");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PHOTOGRAPHY_GUIDES.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const activeIndex = useMemo(() => {
    if (!activeId) return -1;
    return filteredGuides.findIndex((g) => g.id === activeId);
  }, [activeId, filteredGuides]);

  const activeGuide: PhotographyGuideItem | null =
    activeIndex >= 0 ? filteredGuides[activeIndex] : null;

  const goPrev = useCallback(() => {
    if (filteredGuides.length <= 1 || activeIndex < 0) return;
    const prevIdx = (activeIndex - 1 + filteredGuides.length) % filteredGuides.length;
    setActiveId(filteredGuides[prevIdx].id);
  }, [activeIndex, filteredGuides]);

  const goNext = useCallback(() => {
    if (filteredGuides.length <= 1 || activeIndex < 0) return;
    const nextIdx = (activeIndex + 1) % filteredGuides.length;
    setActiveId(filteredGuides[nextIdx].id);
  }, [activeIndex, filteredGuides]);

  useEffect(() => {
    if (!activeGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveId(null);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeGuide, goPrev, goNext]);

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F5F7FA] flex flex-col">
      <TopHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Hero / Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#232834]">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F5A623]/35 bg-[#F5A623]/10 px-3 py-1 text-[11px] font-semibold text-[#F5A623]">
              <Aperture className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cẩm nang máy ảnh cơ</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
              Hướng dẫn chụp ảnh <span className="text-[#F5A623]">studio AI</span>
            </h1>
            <p className="text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
              Tra cứu nhanh thông số khẩu độ, tốc độ màn trập, ISO và chế độ chụp cho từng bối cảnh
              thực tế. Bấm vào từng thẻ để xem hướng dẫn chi tiết kích thước đầy đủ.
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-2 self-start md:self-auto rounded-lg border border-[#31394A] bg-[#14171D] hover:bg-[#1E222B] px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
            <span>Quay lại phòng tối</span>
          </Link>
        </div>

        {/* Filter Bar & Search */}
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Phân loại hướng dẫn">
            {GUIDE_CATEGORIES.map((cat) => {
              const count =
                cat.id === "all"
                  ? PHOTOGRAPHY_GUIDES.length
                  : PHOTOGRAPHY_GUIDES.filter((g) => g.category === cat.id).length;
              const isActive = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#F5A623] text-[#0B0C0E] shadow-sm"
                      : "bg-[#14171D] text-[#A8B3C7] border border-[#282F3E] hover:text-[#F8FAFC] hover:border-[#3B4457]"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono-tech ${
                      isActive ? "bg-black/15 text-[#0B0C0E]" : "bg-[#1E2430] text-[#8B95A8]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm chủ đề (bokeh, sao, ISO...)"
              aria-label="Tìm kiếm hướng dẫn chụp ảnh"
              className="w-full rounded-lg border border-[#282F3E] bg-[#14171D] pl-8 pr-3 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#F5A623]/70 transition-colors"
            />
          </div>
        </div>

        {/* Guide Grid */}
        {filteredGuides.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredGuides.map((guide) => (
              <button
                key={guide.id}
                type="button"
                onClick={() => setActiveId(guide.id)}
                className="group text-left rounded-xl border border-[#262C3A] bg-[#12151B] hover:border-[#F5A623]/60 hover:bg-[#161A22] overflow-hidden shadow-lg transition-all duration-200 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A623]"
              >
                {/* Guide Card Image Preview */}
                <div className="relative aspect-[4/5] w-full bg-[#1B1F27] overflow-hidden border-b border-[#232834]">
                  <img
                    src={guide.image.src}
                    alt={guide.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/25 to-transparent pointer-events-none" />
                  <span className="absolute top-2.5 left-2.5 rounded-md bg-[#0B0C0E]/85 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#E2E8F0]">
                    {guide.categoryLabel}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-[#0B0C0E]/85 backdrop-blur-md border border-[#F5A623]/45 px-2 py-1 text-[10px] font-semibold text-[#F5A623] opacity-90 group-hover:opacity-100 group-hover:bg-[#F5A623] group-hover:text-[#0B0C0E] transition-colors">
                    <Maximize2 className="w-3 h-3" aria-hidden="true" />
                    <span>Xem chi tiết</span>
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-3.5 flex-1 flex flex-col gap-2">
                  <h2 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#F5A623] transition-colors">
                    {guide.title}
                  </h2>
                  <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-2">
                    {guide.summary}
                  </p>
                  <div className="mt-auto pt-2 flex flex-wrap gap-1">
                    {guide.highlights.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-[#1C212C] border border-[#2D3546] px-1.5 py-0.5 font-mono-tech text-[10px] text-[#CBD5E1]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-12 rounded-2xl border border-dashed border-[#31394A] bg-[#12151B] p-10 text-center">
            <BookOpen className="w-8 h-8 text-[#64748B] mx-auto mb-3" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#E2E8F0]">
              Không tìm thấy hướng dẫn phù hợp
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Thử xóa từ khóa tìm kiếm hoặc chọn danh mục &ldquo;Tất cả&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory("all");
                setQuery("");
              }}
              className="mt-4 rounded-lg bg-[#F5A623] px-4 py-2 text-xs font-bold text-[#0B0C0E] hover:bg-[#F7B84B] transition-colors cursor-pointer"
            >
              Xem tất cả hướng dẫn
            </button>
          </div>
        )}
      </main>

      {/* Fullscreen Guide Lightbox Viewer */}
      {activeGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeGuide.title}
          onClick={() => setActiveId(null)}
          className="fixed inset-0 z-50 bg-black/88 backdrop-blur-md flex flex-col"
        >
          {/* Lightbox Top Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0B0C0E]/90"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="rounded-md bg-[#F5A623]/15 border border-[#F5A623]/40 px-2 py-0.5 text-[10px] font-semibold text-[#F5A623] shrink-0">
                {activeGuide.categoryLabel}
              </span>
              <h2 className="text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
                {activeGuide.title}
              </h2>
              <span className="hidden sm:inline-block font-mono-tech text-xs text-[#94A3B8]">
                ({activeIndex + 1} / {filteredGuides.length})
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveId(null)}
              aria-label="Đóng hướng dẫn"
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/15 bg-[#161920] text-[#E2E8F0] hover:bg-[#232834] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Lightbox Image Area */}
          <div className="flex-1 min-h-0 relative flex items-center justify-center p-3 sm:p-6">
            {filteredGuides.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label="Hướng dẫn trước"
                className="absolute left-2 sm:left-5 z-10 inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-full border border-white/15 bg-[#0B0C0E]/85 text-[#F8FAFC] hover:border-[#F5A623] hover:text-[#F5A623] shadow-xl transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            )}

            <img
              src={activeGuide.image.src}
              alt={activeGuide.title}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg shadow-[0_24px_80px_rgba(0,0,0,0.85)] ring-1 ring-white/15"
            />

            {filteredGuides.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="Hướng dẫn tiếp theo"
                className="absolute right-2 sm:right-5 z-10 inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-full border border-white/15 bg-[#0B0C0E]/85 text-[#F8FAFC] hover:border-[#F5A623] hover:text-[#F5A623] shadow-xl transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
