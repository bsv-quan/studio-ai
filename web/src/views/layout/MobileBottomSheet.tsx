"use client";

import { motion } from "framer-motion";
import {
  Brush,
  Camera,
  ChevronDown,
  ChevronUp,
  Images,
  Loader2,
  Palette,
  ScanEye,
  ScanFace,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Wand2,
} from "lucide-react";
import React, { useEffect, useRef } from "react";
import type { StudioWorkspaceMode } from "@/models/photo.model";

export type MobileTabId =
  | "batch"
  | "style"
  | "ai"
  | "brush"
  | "develop"
  | "easy-filters"
  | "easy-light"
  | "easy-makeup"
  | "easy-frame";

interface MobileBottomSheetProps {
  workspaceMode: StudioWorkspaceMode;
  activeTab: MobileTabId;
  onChangeTab: (tab: MobileTabId) => void;
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  totalItems: number;
  isProcessingBatch: boolean;
  onRunAllAI: () => void;
  batchContent: React.ReactNode;
  styleContent: React.ReactNode;
  aiContent: React.ReactNode;
  brushContent: React.ReactNode;
  developContent: React.ReactNode;
  easyFiltersContent: React.ReactNode;
  easyLightContent: React.ReactNode;
  easyMakeupContent: React.ReactNode;
  easyFrameContent: React.ReactNode;
}

export function MobileBottomSheet({
  workspaceMode,
  activeTab,
  onChangeTab,
  isOpen,
  onToggleOpen,
  totalItems,
  isProcessingBatch,
  onRunAllAI,
  batchContent,
  styleContent,
  aiContent,
  brushContent,
  developContent,
  easyFiltersContent,
  easyLightContent,
  easyMakeupContent,
  easyFrameContent,
}: MobileBottomSheetProps) {
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const swipeStartYRef = useRef<number | null>(null);

  // Scroll to top when switching tab
  useEffect(() => {
    scrollBodyRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  const tabs: {
    id: MobileTabId;
    label: string;
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    accentCls: string;
  }[] =
    workspaceMode === "easy"
      ? [
          { id: "easy-filters", label: "Bộ lọc", title: "Bộ lọc màu", icon: Sparkles, accentCls: "text-[#67E8F9]" },
          { id: "easy-light", label: "Ánh sáng", title: "Ánh sáng & Tương phản", icon: SunMedium, accentCls: "text-[#FCD34D]" },
          { id: "easy-makeup", label: "Makeup", title: "Makeup & Gương mặt", icon: ScanFace, accentCls: "text-[#6EE7B7]" },
          { id: "easy-frame", label: "Khung", title: "Khung & Lớp Mask", icon: Camera, accentCls: "text-[#F9A8D4]" },
          { id: "batch", label: "Ảnh", title: `Danh sách ảnh (${totalItems})`, icon: Images, accentCls: "text-[#F8FAFC]" },
        ]
      : workspaceMode === "ai"
        ? [
            { id: "ai", label: "AI Studio", title: "Làm nét AI · Nền · Prompt", icon: Wand2, accentCls: "text-[#67E8F9]" },
            { id: "brush", label: "Cọ AI", title: "Cọ AI · Xóa / Thêm / Nét", icon: Brush, accentCls: "text-[#F472B6]" },
            { id: "style", label: "Mẫu AI", title: "23 Mẫu Prompt AI", icon: Palette, accentCls: "text-[#F5A623]" },
            { id: "develop", label: "Review", title: "AI Review & Gợi ý", icon: ScanEye, accentCls: "text-[#6EE7B7]" },
            { id: "batch", label: "Ảnh", title: `Hàng đợi (${totalItems})`, icon: Images, accentCls: "text-[#F8FAFC]" },
          ]
        : [
            { id: "develop", label: "Hậu kì", title: "Lightroom Develop", icon: SlidersHorizontal, accentCls: "text-[#F5A623]" },
            { id: "style", label: "Style", title: "Bộ lọc & Mẫu AI", icon: Palette, accentCls: "text-[#67E8F9]" },
            { id: "ai", label: "AI Edit", title: "Làm nét AI · Nền · Review", icon: Wand2, accentCls: "text-[#6EE7B7]" },
            { id: "brush", label: "Cọ AI", title: "Cọ AI · Xóa / Thêm / Nét", icon: Brush, accentCls: "text-[#F472B6]" },
            { id: "batch", label: "Ảnh", title: `Hàng đợi (${totalItems})`, icon: Images, accentCls: "text-[#F8FAFC]" },
          ];

  const activeTabMeta = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    swipeStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (swipeStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? swipeStartYRef.current;
    const deltaY = endY - swipeStartYRef.current;
    swipeStartYRef.current = null;
    if (Math.abs(deltaY) < 26) return;
    onToggleOpen(deltaY < 0);
  };

  const handleSelectTab = (tabId: MobileTabId) => {
    if (!isOpen) {
      onChangeTab(tabId);
      onToggleOpen(true);
      return;
    }
    if (activeTab === tabId) {
      onToggleOpen(false);
      return;
    }
    onChangeTab(tabId);
  };

  return (
    <section
      aria-label="Bảng công cụ di động"
      className="md:hidden shrink-0 flex flex-col bg-[#121418] border-t border-[#364055] rounded-t-2xl shadow-[0_-10px_32px_rgba(0,0,0,0.55)] overflow-hidden"
    >
      {/* Slim Handle & Single Expand/Collapse Toggle Bar (Smooth 2-State within Bottom Half!) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="shrink-0 bg-[#171B24] border-b border-[#2C3446] px-3 pt-1.5 pb-1.5 select-none"
      >
        <button
          type="button"
          onClick={() => onToggleOpen(!isOpen)}
          aria-label={isOpen ? "Thu hẹp bảng công cụ" : "Mở rộng bảng công cụ"}
          className="mx-auto mb-1 flex w-24 justify-center py-0.5 cursor-pointer"
        >
          <span className="h-1 w-10 rounded-full bg-[#56637D]" aria-hidden="true" />
        </button>

        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs font-bold truncate ${activeTabMeta.accentCls}`}>
            {activeTabMeta.title}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {workspaceMode !== "easy" && (
              <button
                type="button"
                onClick={onRunAllAI}
                disabled={totalItems === 0 || isProcessingBatch}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] font-bold px-2.5 py-1 text-[11px] min-h-[30px] disabled:opacity-35 cursor-pointer"
              >
                {isProcessingBatch ? (
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{isProcessingBatch ? "AI..." : `Chạy AI (${totalItems})`}</span>
              </button>
            )}

            {/* Single Clean Toggle Button: Mở rộng (nửa màn hình) <-> Thu hẹp */}
            <button
              type="button"
              onClick={() => onToggleOpen(!isOpen)}
              aria-expanded={isOpen}
              aria-label={isOpen ? "Thu hẹp bảng công cụ" : "Mở rộng bảng công cụ"}
              className="inline-flex items-center gap-1 rounded-lg border border-[#3B4457] bg-[#13161C] hover:border-[#22D3EE] px-2.5 py-1 text-[10px] font-semibold text-[#E2E8F0] min-h-[30px] transition-colors cursor-pointer"
            >
              {isOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-[#67E8F9]" aria-hidden="true" />
                  <span>Thu hẹp</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
                  <span>Mở rộng</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Smooth Animated Single-Scroll Body (Never unmounts — zero flicker, capped at 46dvh <= half screen!) */}
      <motion.div
        initial={false}
        animate={{
          height: isOpen ? "46dvh" : "0px",
          opacity: isOpen ? 1 : 0,
        }}
        transition={{
          height: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
          opacity: { duration: 0.2, ease: "easeOut" },
        }}
        style={{ pointerEvents: isOpen ? "auto" : "none" }}
        aria-hidden={!isOpen}
        className="overflow-hidden flex flex-col"
      >
        <div
          ref={scrollBodyRef}
          className="flex-1 min-h-0 overflow-y-auto studio-scroll studio-scroll-shadows px-3 pt-3 pb-6"
        >
          {activeTab === "batch" && batchContent}
          {activeTab === "style" && styleContent}
          {activeTab === "ai" && aiContent}
          {activeTab === "brush" && brushContent}
          {activeTab === "develop" && developContent}
          {activeTab === "easy-filters" && easyFiltersContent}
          {activeTab === "easy-light" && easyLightContent}
          {activeTab === "easy-makeup" && easyMakeupContent}
          {activeTab === "easy-frame" && easyFrameContent}
        </div>
      </motion.div>

      {/* Thumb-Zone Bottom Tab Bar (Always reachable, includes Cọ AI tab cleanly) */}
      <nav
        aria-label="Thanh chọn công cụ di động"
        className="shrink-0 border-t border-[#2E3648] bg-[#0E1015] px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]"
      >
        <div className="grid grid-cols-5 gap-1" role="tablist">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id && isOpen;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-0.5 rounded-xl text-[10px] font-bold transition-colors cursor-pointer min-h-[44px] ${
                  active
                    ? "bg-[#1F2534] text-[#F8FAFC] ring-1 ring-[#F5A623]/55"
                    : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? tab.accentCls : ""}`}
                  aria-hidden="true"
                />
                <span className="truncate max-w-full leading-tight">
                  {tab.label}
                  {tab.id === "batch" && totalItems > 0 ? ` (${totalItems})` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </section>
  );
}
