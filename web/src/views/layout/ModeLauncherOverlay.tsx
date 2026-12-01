"use client";

import {
  ArrowRight,
  Check,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import React, { useEffect, useId, useRef } from "react";
import type { StudioWorkspaceMode } from "@/models/photo.model";
import { BrandLogo } from "./BrandLogo";

interface ModeLauncherOverlayProps {
  open: boolean;
  currentMode: StudioWorkspaceMode;
  onSelectMode: (mode: StudioWorkspaceMode) => void;
  onClose: () => void;
}

const MODE_CARDS: {
  id: StudioWorkspaceMode;
  title: string;
  badge: string;
  tagline: string;
  accentHex: string;
  ringCls: string;
  badgeCls: string;
  ctaCls: string;
  icon: React.ComponentType<{ className?: string }>;
  highlights: string[];
}[] = [
  {
    id: "easy",
    title: "Easy Mode",
    badge: "Nhanh · 1 chạm",
    tagline: "Gọn nhẹ cho nhu cầu chỉnh ảnh đẹp tức thì mà không cần thông số phức tạp.",
    accentHex: "#34D399",
    ringCls: "hover:border-[#34D399] focus-visible:border-[#34D399]",
    badgeCls: "border-[#34D399]/50 bg-[#10B981]/15 text-[#6EE7B7]",
    ctaCls: "bg-[#10B981] group-hover:bg-[#34D399] text-[#0B0C0E]",
    icon: Zap,
    highlights: [
      "26 Bộ lọc màu hãng máy (Fuji, Canon, Sony, Hasselblad, Photobooth)",
      "Makeup & Chỉnh gương mặt / vóc dáng không ảo giác AI",
      "6 thanh Sáng / Tối / Tương phản cơ bản + 3 nút làm đẹp nhanh",
    ],
  },
  {
    id: "ai",
    title: "AI Mode",
    badge: "Trí tuệ nhân tạo",
    tagline: "Tập trung toàn bộ công cụ AI hiện đại cho sáng tạo bối cảnh & xử lý ảnh thông minh.",
    accentHex: "#22D3EE",
    ringCls: "hover:border-[#22D3EE] focus-visible:border-[#22D3EE]",
    badgeCls: "border-[#22D3EE]/50 bg-[#22D3EE]/15 text-[#67E8F9]",
    ctaCls: "bg-[#22D3EE] group-hover:bg-[#67E8F9] text-[#0B0C0E]",
    icon: Wand2,
    highlights: [
      "23 Mẫu Prompt AI (Chân dung, Đường phố, Hoa cỏ, Động vật, Đồ ăn)",
      "Thay Background AI khóa nguyên chủ thể & trang phục 100%",
      "Xóa vật thể thừa / Bổ sung chi tiết & AI Review đánh giá ảnh",
    ],
  },
  {
    id: "editor",
    title: "Editor Mode",
    badge: "Full Studio Pro",
    tagline: "Phòng tối toàn năng kết hợp đầy đủ Lightroom chuyên sâu, Makeup & toàn bộ AI.",
    accentHex: "#F5A623",
    ringCls: "hover:border-[#F5A623] focus-visible:border-[#F5A623]",
    badgeCls: "border-[#F5A623]/50 bg-[#F5A623]/15 text-[#FCD34D]",
    ctaCls: "bg-[#F5A623] group-hover:bg-[#FFB938] text-[#0B0C0E]",
    icon: SlidersHorizontal,
    highlights: [
      "Đầy đủ Histogram RGB, Tone Curve, HSL 8 kênh, Color Grading",
      "28 Film & Hãng máy LUTs + Photobooth + Makeup điểm mốc xoay",
      "Toàn bộ công cụ AI (Mẫu AI, Thay nền, Magic Brush, AI Review)",
    ],
  },
];

export function ModeLauncherOverlay({
  open,
  currentMode,
  onSelectMode,
  onClose,
}: ModeLauncherOverlayProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari light-dismiss fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby="any"
      onClose={onClose}
      className="m-auto w-[min(920px,94vw)] max-h-[92dvh] overflow-y-auto studio-scroll rounded-2xl border border-[#3B4457] bg-[#12151D] text-[#F8FAFC] p-0 shadow-[0_30px_90px_rgba(0,0,0,0.85)] backdrop:bg-black/80 backdrop:backdrop-blur-md"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-[#2B3242] px-5 py-4 bg-[#161A24]">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo />
          <span className="hidden sm:inline-block h-4 w-px bg-[#3B4457]" aria-hidden="true" />
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
            <Sparkles className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
            <span>Chọn không gian làm việc phù hợp nhu cầu</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng chọn chế độ"
          className="p-1.5 rounded-lg text-[#A8B3C7] hover:text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Main Content */}
      <div className="p-5 sm:p-6 space-y-5">
        <div className="text-center max-w-xl mx-auto space-y-1.5">
          <h2 id={titleId} className="text-lg sm:text-xl font-bold text-[#F8FAFC] tracking-tight">
            Bạn muốn chỉnh ảnh theo chế độ nào hôm nay?
          </h2>
          <p className="text-xs sm:text-sm text-[#B8C2D4]">
            Bạn có thể chuyển đổi qua lại giữa 3 chế độ bất cứ lúc nào ngay trên thanh công cụ mà không
            mất ảnh hay dữ liệu đang chỉnh.
          </p>
        </div>

        {/* 3 Mode Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {MODE_CARDS.map((card) => {
            const Icon = card.icon;
            const isCurrent = currentMode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  onSelectMode(card.id);
                  onClose();
                }}
                className={`group relative flex flex-col justify-between text-left rounded-2xl border p-4 bg-[#191E29] hover:bg-[#1F2533] transition-all duration-200 cursor-pointer shadow-lg hover:-translate-y-0.5 ${
                  isCurrent
                    ? "border-white/50 ring-1 ring-white/25"
                    : "border-[#31394A]"
                } ${card.ringCls}`}
              >
                <div className="space-y-3">
                  {/* Top Icon + Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15"
                      style={{
                        backgroundColor: `${card.accentHex}22`,
                        color: card.accentHex,
                      }}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${card.badgeCls}`}
                    >
                      {card.badge}
                    </span>
                  </div>

                  {/* Title & Tagline */}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[#F8FAFC]">{card.title}</h3>
                      {isCurrent && (
                        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#E2E8F0]">
                          Đang chọn
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">{card.tagline}</p>
                  </div>

                  {/* Feature Checklist */}
                  <ul className="space-y-1.5 pt-1 border-t border-[#2D3546]">
                    {card.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-[11px] text-[#B8C2D4] leading-snug"
                      >
                        <Check
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: card.accentHex }}
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Enter Mode CTA */}
                <div
                  className={`mt-4 w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-bold transition-colors ${card.ctaCls}`}
                >
                  <span>Vào {card.title}</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
