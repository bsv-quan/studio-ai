"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Focus,
  Loader2,
  Palette,
  ScanEye,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Thermometer,
  Wand2,
} from "lucide-react";
import React from "react";
import { INSTANT_FILTER_PRESETS } from "@/data/instant-filters";
import type { PhotoReviewDTO, ReviewFocusType } from "@/models/photo.model";

interface AIReviewPanelProps {
  hasActivePhoto: boolean;
  focus: ReviewFocusType;
  review: PhotoReviewDTO | null;
  isReviewing: boolean;
  onChangeFocus: (focus: ReviewFocusType) => void;
  onRunReview: () => void;
  onApplySliders: (review: PhotoReviewDTO) => void;
  onApplyFilter: (review: PhotoReviewDTO) => void;
  onSendToAI: (review: PhotoReviewDTO) => void;
}

const FOCUS_OPTIONS: {
  id: ReviewFocusType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "overall",
    label: "Tổng thể",
    desc: "Đánh giá toàn diện ánh sáng, màu & nét",
    icon: ScanEye,
  },
  {
    id: "subject",
    label: "Tập trung chủ thể",
    desc: "Tách nền, độ nét & dẫn sáng vào chủ thể",
    icon: Focus,
  },
  {
    id: "white_balance",
    label: "Cân bằng trắng",
    desc: "Khử ám vàng/xanh/lục, chuẩn sắc trắng",
    icon: Thermometer,
  },
  {
    id: "color",
    label: "Màu sắc",
    desc: "Hài hòa dải màu, vibrance & phối màu",
    icon: Palette,
  },
  {
    id: "lighting",
    label: "Ánh sáng",
    desc: "Phơi sáng, cứu vùng sáng/tối, tương phản",
    icon: SunMedium,
  },
];

const SLIDER_LABELS: Record<string, string> = {
  exposure: "Phơi sáng",
  contrast: "Tương phản",
  highlights: "Vùng sáng",
  shadows: "Vùng tối",
  whites: "Điểm trắng",
  blacks: "Điểm đen",
  temperature: "Nhiệt độ",
  tint: "Sắc thái",
  vibrance: "Vibrance",
  saturation: "Bão hòa",
  clarity: "Clarity",
  sharpen: "Làm nét",
  vignette: "Vignette",
};

const SCORE_LABELS: { key: string; label: string; color: string }[] = [
  { key: "lighting", label: "Ánh sáng", color: "#F5A623" },
  { key: "white_balance", label: "Cân bằng trắng", color: "#38BDF8" },
  { key: "color", label: "Màu sắc", color: "#EC4899" },
  { key: "subject_focus", label: "Chủ thể", color: "#10B981" },
];

export function AIReviewPanel({
  hasActivePhoto,
  focus,
  review,
  isReviewing,
  onChangeFocus,
  onRunReview,
  onApplySliders,
  onApplyFilter,
  onSendToAI,
}: AIReviewPanelProps) {
  const nonZeroSliders = review
    ? Object.entries(review.recommended_sliders).filter(([, val]) => val !== 0)
    : [];

  const recommendedFilter = review?.recommended_filter_id
    ? INSTANT_FILTER_PRESETS.find((f) => f.id === review.recommended_filter_id)
    : null;

  return (
    <div className="space-y-3.5">
      {/* Intro & Focus Mode Selector */}
      <div className="rounded-xl border border-[#242832] bg-[#14171D] p-3 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <ScanEye className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#F5F7FA]">
            Chọn trọng tâm AI Review
          </span>
        </div>

        <div className="grid grid-cols-1 gap-1.5" role="radiogroup" aria-label="Trọng tâm đánh giá ảnh">
          {FOCUS_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = focus === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeFocus(opt.id)}
                className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#22D3EE] bg-[#22D3EE]/12 text-[#F5F7FA]"
                    : "border-[#242832] bg-[#0D0F13] text-[#A6B0C3] hover:border-[#3A4152] hover:text-[#F5F7FA]"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                    active ? "bg-[#22D3EE]/20 text-[#22D3EE]" : "bg-[#1A1E27] text-[#7B8599]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                  <div className="text-[10px] text-[#7B8599] truncate mt-0.5">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onRunReview}
          disabled={!hasActivePhoto || isReviewing}
          className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#38BDF8] hover:brightness-105 text-[#0B0C0E] font-bold text-xs shadow-[0_6px_22px_rgba(34,211,238,0.25)] disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
        >
          {isReviewing ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <ScanEye className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{isReviewing ? "AI đang chấm điểm & phân tích..." : "Phân tích & Đề xuất sửa ảnh"}</span>
        </button>
      </div>

      {/* Review Output Card */}
      {review ? (
        <div className="space-y-3">
          {/* Score Overview */}
          <div className="rounded-xl border border-[#242832] bg-[#14171D] p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="h-12 w-12 rounded-xl border-2 border-[#F5A623] bg-[#F5A623]/12 flex flex-col items-center justify-center shrink-0">
                  <span className="font-mono-tech text-base font-extrabold text-[#F5A623] leading-none">
                    {review.overall_score}
                  </span>
                  <span className="font-mono-tech text-[9px] text-[#A6B0C3]">/100</span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F5F7FA]">Đánh giá từ Studio Critic</div>
                  <span
                    className={`inline-block mt-0.5 rounded px-1.5 py-0.5 font-mono-tech text-[9px] ${
                      review.engine.startsWith("openai")
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : "bg-[#F5A623]/15 text-[#F5A623]"
                    }`}
                  >
                    {review.engine}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#CBD5E1] leading-relaxed">{review.summary}</p>

            {/* 4 Sub-score Bars */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {SCORE_LABELS.map((item) => {
                const val = review.scores[item.key] ?? 0;
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[#A6B0C3]">{item.label}</span>
                      <span className="font-mono-tech font-semibold text-[#F5F7FA]">{val}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#08090B] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${val}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Strengths & Detected Issues */}
          <div className="rounded-xl border border-[#242832] bg-[#14171D] p-3 space-y-2.5">
            {review.strengths.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#10B981]">
                  Điểm mạnh
                </span>
                <ul className="space-y-1">
                  {review.strengths.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-1.5 text-[11px] text-[#CBD5E1]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {review.issues.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[#1E222B]">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F5A623]">
                  Đề xuất cải thiện
                </span>
                <ul className="space-y-1.5">
                  {review.issues.map((issue, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-[#1E222B] bg-[#0D0F13] p-2 space-y-0.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${
                            issue.severity === "high"
                              ? "text-[#EF4444]"
                              : issue.severity === "medium"
                                ? "text-[#F5A623]"
                                : "text-[#22D3EE]"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-semibold text-[#F5F7FA]">
                          {issue.title}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#A6B0C3] leading-relaxed pl-5">
                        {issue.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* 1-Click Auto-Fix Actions */}
          <div className="rounded-xl border border-[#F5A623]/40 bg-[#191D26] p-3 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#F5A623]">
                Thông số Lightroom đề xuất
              </span>
            </div>

            {nonZeroSliders.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {nonZeroSliders.map(([key, val]) => (
                  <span
                    key={key}
                    className="rounded-md border border-[#363D4D] bg-[#0D0F13] px-2 py-0.5 font-mono-tech text-[10px] text-[#F5F7FA]"
                  >
                    {SLIDER_LABELS[key] ?? key}{" "}
                    <strong className="text-[#F5A623]">
                      {val > 0 ? `+${val}` : val}
                    </strong>
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                onClick={() => onApplySliders(review)}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] font-bold text-xs transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Áp dụng thông số Lightroom đề xuất</span>
              </button>

              {recommendedFilter && (
                <button
                  type="button"
                  onClick={() => onApplyFilter(review)}
                  className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#22D3EE]/45 bg-[#22D3EE]/12 hover:bg-[#22D3EE]/20 text-[#22D3EE] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Áp Filter gợi ý: {recommendedFilter.name}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onSendToAI(review)}
                className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#363D4D] bg-[#14171D] hover:border-[#F5A623] hover:text-[#F5A623] text-[#CBD5E1] text-xs font-medium transition-colors cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Điền Prompt đề xuất sang AI Studio</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#363D4D] bg-[#0D0F13] p-4 text-center space-y-1.5">
          <p className="text-xs font-medium text-[#A6B0C3]">
            Chưa có kết quả đánh giá cho ảnh này
          </p>
          <p className="text-[11px] text-[#7B8599] leading-relaxed">
            Chọn trọng tâm phía trên (Chủ thể, Cân bằng trắng, Màu sắc, Ánh sáng...) rồi nhấn phân
            tích để AI chấm điểm và đề xuất thanh chỉnh Lightroom tự động.
          </p>
        </div>
      )}
    </div>
  );
}
