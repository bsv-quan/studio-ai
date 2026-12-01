"use client";

import {
  Archive,
  ChevronDown,
  Download,
  FilePlus2,
  Images,
  LayoutGrid,
  Loader2,
  MoreVertical,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Upload,
  Wand2,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect, useId, useRef } from "react";
import type {
  BatchItem,
  ExportFormat,
  HealthStatusDTO,
  StudioWorkspaceMode,
} from "@/models/photo.model";
import { EXPORT_FORMAT_META } from "@/services/canvas-engine";
import { BrandLogo } from "./BrandLogo";

interface TopHeaderProps {
  workspaceMode?: StudioWorkspaceMode;
  onChangeWorkspaceMode?: (mode: StudioWorkspaceMode) => void;
  onOpenModeLauncher?: () => void;
  activeItem?: BatchItem | null;
  totalItems?: number;
  canUndo?: boolean;
  canRedo?: boolean;
  undoCount?: number;
  redoCount?: number;
  backendOnline?: boolean;
  health?: HealthStatusDTO | null;
  isProcessingBatch?: boolean;
  isExportingZip?: boolean;
  exportFormat?: ExportFormat;
  onUndo?: () => void;
  onRedo?: () => void;
  onReset?: () => void;
  onNewSession?: () => void;
  onUploadFiles?: (files: FileList) => void;
  onRunAI?: () => void;
  onExportActive?: () => void;
  onExportZip?: () => void;
}

export function TopHeader({
  workspaceMode = "editor",
  onChangeWorkspaceMode,
  onOpenModeLauncher,
  activeItem,
  totalItems = 0,
  canUndo = false,
  canRedo = false,
  undoCount = 0,
  redoCount = 0,
  backendOnline = false,
  health,
  isProcessingBatch = false,
  isExportingZip = false,
  exportFormat = "jpeg",
  onUndo,
  onRedo,
  onReset,
  onNewSession,
  onUploadFiles,
  onRunAI,
  onExportActive,
  onExportZip,
}: TopHeaderProps) {
  const pathname = usePathname();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuPopoverRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuId = useId();
  const isGallery = pathname === "/gallery";

  // Anchor-positioning JS fallback when CSS position-area is unsupported
  useEffect(() => {
    const pop = mobileMenuPopoverRef.current;
    if (!pop) return;
    const onBeforeToggle = (evt: Event) => {
      const te = evt as ToggleEvent;
      if (te.newState !== "open") return;
      if (typeof CSS !== "undefined" && CSS.supports("position-area: block-end")) return;
      const trigger = mobileMenuTriggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      pop.style.top = `${Math.round(rect.bottom + 6)}px`;
      pop.style.right = `${Math.max(10, Math.round(window.innerWidth - rect.right))}px`;
      pop.style.left = "auto";
    };
    pop.addEventListener("beforetoggle", onBeforeToggle);
    return () => pop.removeEventListener("beforetoggle", onBeforeToggle);
  }, []);

  const closeMobileActions = () => {
    const pop = mobileMenuPopoverRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
    try {
      pop?.hidePopover?.();
    } catch {
      // Ignore if already closed
    }
  };

  const mobileModeMeta =
    workspaceMode === "easy"
      ? { label: "Easy", dotCls: "bg-[#10B981]", borderCls: "border-[#34D399]/60 text-[#6EE7B7] bg-[#10B981]/15" }
      : workspaceMode === "ai"
        ? { label: "AI", dotCls: "bg-[#22D3EE]", borderCls: "border-[#22D3EE]/60 text-[#67E8F9] bg-[#22D3EE]/15" }
        : { label: "Editor", dotCls: "bg-[#F5A623]", borderCls: "border-[#F5A623]/60 text-[#FCD34D] bg-[#F5A623]/15" };

  return (
    <header className="safe-pt shrink-0 border-b border-[#242832] bg-[#101216]/95 backdrop-blur-md z-30">
      <div className="min-h-[48px] md:h-[52px] px-2.5 sm:px-3 lg:px-4 flex items-center justify-between gap-1.5 sm:gap-2">
      {/* Left: Brand Logo & Studio/Gallery Switch + Compact Mobile Mode Selector */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md px-0.5 py-1 focus-visible:outline-2 focus-visible:outline-[#F5A623] focus-visible:outline-offset-2 shrink-0"
        >
          <BrandLogo />
        </Link>

        <div className="hidden sm:block h-5 w-px bg-[#242832]" aria-hidden="true" />

        {/* Mobile Compact Mode Switcher Pill (replaces bulky second row strip!) */}
        {!isGallery && onOpenModeLauncher && (
          <button
            type="button"
            onClick={onOpenModeLauncher}
            aria-label={`Đang ở chế độ ${mobileModeMeta.label} — bấm để đổi chế độ`}
            className={`md:hidden inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer shrink-0 min-h-[34px] ${mobileModeMeta.borderCls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${mobileModeMeta.dotCls}`} aria-hidden="true" />
            <span>{mobileModeMeta.label}</span>
            <ChevronDown className="w-3 h-3 opacity-80" aria-hidden="true" />
          </button>
        )}

        <nav className="hidden sm:flex items-center gap-1 rounded-lg bg-[#0B0C0E] p-0.5 border border-[#31394A]" aria-label="Điều hướng chính">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              !isGallery
                ? "bg-[#1E222B] text-[#F8FAFC] shadow-xs"
                : "text-[#A8B3C7] hover:text-[#F8FAFC]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
            <span>Studio</span>
          </Link>
          <Link
            href="/gallery"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              isGallery
                ? "bg-[#1E222B] text-[#F8FAFC] shadow-xs"
                : "text-[#A8B3C7] hover:text-[#F8FAFC]"
            }`}
          >
            <Images className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
            <span>Thư viện</span>
          </Link>
        </nav>

        {/* On Gallery page mobile (< sm), keep quick Back-to-Studio link */}
        {isGallery && (
          <Link
            href="/"
            aria-label="Quay lại Studio"
            className="sm:hidden inline-flex items-center gap-1 rounded-lg border border-[#31394A] bg-[#13161C] text-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold min-h-[36px]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
            <span>Studio</span>
          </Link>
        )}

        {/* 3-Mode Workspace Switcher: Easy / AI / Editor + Mode Overview Button */}
        {!isGallery && onChangeWorkspaceMode && (
          <div className="hidden md:inline-flex items-center gap-1">
            <div
              className="inline-flex items-center gap-0.5 rounded-xl bg-[#0D0F14] p-0.5 border border-[#3B4457] shadow-inner"
              role="tablist"
              aria-label="Chế độ không gian làm việc"
            >
              {(
                [
                  {
                    id: "easy" as const,
                    label: "Easy Mode",
                    shortLabel: "Easy",
                    title: "Easy Mode: Bộ lọc màu, Makeup, Sáng/Tối & Tương phản nhanh",
                    icon: Zap,
                    activeCls: "bg-[#10B981] text-[#0B0C0E] shadow-[0_0_14px_rgba(16,185,129,0.45)]",
                  },
                  {
                    id: "ai" as const,
                    label: "AI Mode",
                    shortLabel: "AI",
                    title: "AI Mode: Mẫu AI, Thay Background, Xóa vật thể & AI Review",
                    icon: Wand2,
                    activeCls: "bg-[#22D3EE] text-[#0B0C0E] shadow-[0_0_14px_rgba(34,211,238,0.45)]",
                  },
                  {
                    id: "editor" as const,
                    label: "Editor Mode",
                    shortLabel: "Editor",
                    title: "Editor Mode: Đầy đủ tính năng Lightroom Pro + AI + Makeup",
                    icon: SlidersHorizontal,
                    activeCls: "bg-[#F5A623] text-[#0B0C0E] shadow-[0_0_14px_rgba(245,166,35,0.45)]",
                  },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = workspaceMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    title={m.title}
                    onClick={() => onChangeWorkspaceMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? m.activeCls
                        : "text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2330]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden 2xl:inline">{m.label}</span>
                    <span className="2xl:hidden">{m.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {onOpenModeLauncher && (
              <button
                type="button"
                onClick={onOpenModeLauncher}
                title="Mở bảng giới thiệu & chọn 1 trong 3 chế độ"
                aria-label="Mở bảng chọn chế độ"
                className="p-1.5 rounded-lg border border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#F5A623] hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Center: Active File Info + History Controls (Visible on md+ screens) */}
      {!isGallery && (
        <div className="hidden md:flex items-center gap-2.5 min-w-0">
          {activeItem ? (
            <div className="hidden xl:flex items-center gap-2 rounded-md bg-[#13161C] border border-[#31394A] px-2.5 py-1 max-w-[280px]">
              <span className="text-xs font-medium text-[#F8FAFC] truncate">
                {activeItem.name}
              </span>
              <span className="font-mono-tech text-[11px] text-[#98A4B8] shrink-0">
                {activeItem.width}×{activeItem.height}
              </span>
            </div>
          ) : (
            <span className="hidden xl:inline text-xs text-[#98A4B8]">
              Phòng tối nhiếp ảnh AI · Kéo thả ảnh hoặc bấm Thêm ảnh
            </span>
          )}

          <div className="flex items-center gap-1 rounded-lg border border-[#31394A] bg-[#13161C] p-0.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title={`Hoàn tác (⌘Z) — còn ${undoCount} bước`}
              aria-label={`Hoàn tác (${undoCount} bước)`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#232938] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              {undoCount > 0 && (
                <span className="font-mono-tech text-[10px] text-[#67E8F9] font-semibold">
                  {undoCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title={`Làm lại (⌘⇧Z) — còn ${redoCount} bước`}
              aria-label={`Làm lại (${redoCount} bước)`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#232938] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              {redoCount > 0 && (
                <span className="font-mono-tech text-[10px] text-[#F5A623] font-semibold">
                  {redoCount}
                </span>
              )}
            </button>
            <span className="h-4 w-px bg-[#31394A] mx-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={onReset}
              disabled={!activeItem}
              title="Khôi phục hoàn toàn về ảnh gốc ban đầu (xóa cả lớp AI & bộ lọc — có thể bấm ⌘Z để hoàn tác)"
              aria-label="Khôi phục về ảnh gốc"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold text-[#F8FAFC] hover:text-[#F5A623] hover:bg-[#232938] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
              <span>Ảnh gốc</span>
            </button>
          </div>
        </div>
      )}

      {/* Right: Engine Status & Primary Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Server Status Indicator */}
        <div
          className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#242832] bg-[#0B0C0E] px-2.5 py-1 text-[11px]"
          title={
            backendOnline
              ? `Backend FastAPI trực tuyến (${health?.ai_mode ?? "studio-local-demo"})`
              : "Chế độ Canvas trực tiếp (Backend chưa bật)"
          }
        >
          <span
            className={`h-2 w-2 rounded-full ${
              backendOnline ? "bg-[#10B981] shadow-[0_0_8px_#10B981]" : "bg-[#F5A623]"
            }`}
            aria-hidden="true"
          />
          <span className="font-mono-tech text-[#A6B0C3]">
            {backendOnline
              ? health?.ai_mode === "openai"
                ? "OpenAI Live"
                : "Studio Engine"
              : "Canvas Mode"}
          </span>
        </div>

        {!isGallery && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.heic"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0 && onUploadFiles) {
                  onUploadFiles(e.target.files);
                  e.target.value = "";
                }
              }}
            />

            {/* MOBILE (< md): Single Consolidated Actions Menu Button (Gallery, Upload, Download, Undo, Redo, Tạo mới) */}
            <div className="md:hidden relative">
              <button
                ref={mobileMenuTriggerRef}
                type="button"
                popoverTarget={mobileMenuId}
                aria-label="Mở menu thao tác (Tải ảnh, Xuất, Hoàn tác, Thư viện)"
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#3B4457] bg-[#181B22] hover:border-[#F5A623] text-[#F8FAFC] min-h-[38px] min-w-[38px] px-2.5 text-xs font-semibold transition-colors cursor-pointer"
              >
                <MoreVertical className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
              </button>

              <div
                id={mobileMenuId}
                ref={mobileMenuPopoverRef}
                popover="auto"
                className="studio-mobile-actions-popover"
              >
                <div className="space-y-1">
                  {/* Undo / Redo Row */}
                  <div className="grid grid-cols-2 gap-1 pb-1 border-b border-[#2A3244]">
                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={() => {
                        onUndo?.();
                        closeMobileActions();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B202C] hover:bg-[#252C3D] py-2 px-2 text-xs font-semibold text-[#F8FAFC] disabled:opacity-35 cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5 text-[#67E8F9]" aria-hidden="true" />
                      <span>Hoàn tác{undoCount > 0 ? ` (${undoCount})` : ""}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!canRedo}
                      onClick={() => {
                        onRedo?.();
                        closeMobileActions();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B202C] hover:bg-[#252C3D] py-2 px-2 text-xs font-semibold text-[#F8FAFC] disabled:opacity-35 cursor-pointer"
                    >
                      <Redo2 className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
                      <span>Làm lại</span>
                    </button>
                  </div>

                  {/* Upload */}
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileActions();
                      fileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-lg hover:bg-[#1E2433] px-2.5 py-2.5 text-xs font-semibold text-[#F8FAFC] cursor-pointer text-left"
                  >
                    <Upload className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
                    <span>Thêm ảnh từ máy</span>
                  </button>

                  {/* Download / Export */}
                  <button
                    type="button"
                    disabled={!activeItem}
                    onClick={() => {
                      closeMobileActions();
                      onExportActive?.();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-lg hover:bg-[#1E2433] px-2.5 py-2.5 text-xs font-semibold text-[#6EE7B7] disabled:opacity-35 cursor-pointer text-left"
                  >
                    <Download className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
                    <span>
                      Tải xuống (.{EXPORT_FORMAT_META[exportFormat].ext.toUpperCase()})
                    </span>
                  </button>

                  {/* Gallery */}
                  <Link
                    href="/gallery"
                    onClick={closeMobileActions}
                    className="w-full flex items-center gap-2.5 rounded-lg hover:bg-[#1E2433] px-2.5 py-2.5 text-xs font-semibold text-[#F8FAFC]"
                  >
                    <Images className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
                    <span>Thư viện ảnh</span>
                  </Link>

                  {/* Tạo mới (New Session) */}
                  {onNewSession && (
                    <button
                      type="button"
                      disabled={totalItems === 0}
                      onClick={() => {
                        closeMobileActions();
                        onNewSession();
                      }}
                      className="w-full flex items-center gap-2.5 rounded-lg border-t border-[#2A3244] pt-2 hover:bg-[#1E2433] px-2.5 py-2 text-xs font-semibold text-[#F5A623] disabled:opacity-35 cursor-pointer text-left"
                    >
                      <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Tạo mới</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* DESKTOP / TABLET (md+): Full Direct Action Buttons */}
            {onNewSession && (
              <button
                type="button"
                onClick={onNewSession}
                disabled={totalItems === 0}
                title="Tạo mới (Reset toàn bộ danh sách ảnh & thông số phiên hiện tại)"
                aria-label="Tạo mới"
                className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-[#3B4457] bg-[#181B22] hover:border-[#F5A623] hover:text-[#F5A623] text-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
                <span>Tạo mới</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Thêm ảnh từ máy"
              className="hidden md:inline-flex items-center justify-center gap-1.5 rounded-md border border-[#3B4457] bg-[#181B22] hover:bg-[#222733] text-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
              <span>Thêm ảnh</span>
            </button>

            {workspaceMode !== "easy" && (
              <button
                type="button"
                onClick={onRunAI}
                disabled={totalItems === 0 || isProcessingBatch}
                className="hidden md:inline-flex items-center gap-1.5 rounded-md bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] font-semibold px-3 py-1.5 text-xs shadow-[0_0_20px_rgba(245,166,35,0.28)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                {isProcessingBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isProcessingBatch ? "Đang xử lý..." : `Chạy AI (${totalItems})`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportActive}
              disabled={!activeItem}
              aria-label="Xuất ảnh"
              title="Chọn định dạng file (JPG, PNG, WebP, AVIF) & xuất ảnh"
              className="hidden md:inline-flex items-center justify-center gap-1.5 rounded-md border border-[#363D4D] bg-[#181B22] hover:border-[#F5A623] hover:text-[#F5A623] text-[#F5F7FA] px-2.5 py-1.5 text-xs font-medium disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">
                Xuất .{EXPORT_FORMAT_META[exportFormat].ext.toUpperCase()}
              </span>
            </button>

            {totalItems > 1 && (
              <button
                type="button"
                onClick={onExportZip}
                disabled={isExportingZip}
                title="Xuất tất cả ảnh đã chỉnh sửa thành file .ZIP"
                className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-[#22D3EE]/40 bg-[#22D3EE]/10 hover:bg-[#22D3EE]/20 text-[#22D3EE] px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 transition-colors cursor-pointer"
              >
                {isExportingZip ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>ZIP ({totalItems})</span>
              </button>
            )}
          </>
        )}
      </div>
      </div>
    </header>
  );
}
