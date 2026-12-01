"use client";

import {
  Brush,
  CheckCircle2,
  Focus,
  Image as ImageIcon,
  Loader2,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import React, { useState } from "react";
import type {
  BlurKindType,
  DeblurResponseDTO,
  DeblurScopeType,
} from "@/models/photo.model";

interface AIDeblurPanelProps {
  hasActivePhoto: boolean;
  isDeblurring: boolean;
  lastResult: DeblurResponseDTO | null;
  onRunDeblur: (opts: {
    scope: DeblurScopeType;
    strength: number;
    blurType: BlurKindType;
    useAi: boolean;
  }) => Promise<boolean>;
  onOpenSubjectBrush: () => void;
}

export function AIDeblurPanel({
  hasActivePhoto,
  isDeblurring,
  lastResult,
  onRunDeblur,
  onOpenSubjectBrush,
}: AIDeblurPanelProps) {
  const [scope, setScope] = useState<DeblurScopeType>("auto");
  const [blurType, setBlurType] = useState<BlurKindType>("defocus");
  const [useAi, setUseAi] = useState<boolean>(true);
  const [strength, setStrength] = useState<number>(68);

  const sharpGainPct =
    lastResult && lastResult.blur_score_before > 0
      ? Math.max(
          0,
          Math.round(
            ((lastResult.blur_score_after - lastResult.blur_score_before) /
              lastResult.blur_score_before) *
              100
          )
        )
      : null;

  return (
    <div className="rounded-xl border border-[#31394A] bg-[#191D26] p-3 space-y-3 shadow-[0_4px_14px_rgba(0,0,0,0.28)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Focus className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC] truncate">
            Làm nét ảnh AI · Cứu out nét
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/50 bg-[#10B981]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#6EE7B7] shrink-0">
          <ShieldCheck className="w-2.5 h-2.5" aria-hidden="true" />
          <span>Khóa chi tiết</span>
        </span>
      </div>

      {/* Zero-Hallucination Pipeline Explanation */}
      <p className="text-[11px] text-[#CBD5E1] leading-snug">
        Kết hợp <strong className="text-white">khử mờ quang học Richardson-Lucy</strong> +{" "}
        <strong className="text-white">Tách tần số AI</strong> (chỉ nạp chi tiết siêu nét, giữ nguyên
        100% nét mặt người & lông động vật).
      </p>

      {/* 3 Scope Modes: Auto Subject / Brush Subject / Full Image */}
      <div className="space-y-1.5">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A8B3C7]">
          Phạm vi làm nét
        </span>
        <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Phạm vi làm nét">
          {(
            [
              {
                id: "auto" as const,
                label: "Tự tìm chủ thể",
                icon: ScanSearch,
              },
              {
                id: "brush" as const,
                label: "Tô cọ chủ thể",
                icon: Brush,
              },
              {
                id: "full" as const,
                label: "Toàn ảnh",
                icon: ImageIcon,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = scope === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setScope(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-[10px] font-bold transition-all cursor-pointer ${
                  active
                    ? "border-[#34D399] bg-[#10B981]/20 text-[#6EE7B7]"
                    : "border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#52607A]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-center leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Blur Type & Engine Toggle */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setBlurType("defocus")}
          className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            blurType === "defocus"
              ? "border-[#22D3EE] bg-[#22D3EE]/18 text-[#67E8F9]"
              : "border-[#31394A] bg-[#13161C] text-[#CBD5E1]"
          }`}
        >
          Out nét nhẹ (Defocus)
        </button>
        <button
          type="button"
          onClick={() => setBlurType("motion")}
          className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            blurType === "motion"
              ? "border-[#22D3EE] bg-[#22D3EE]/18 text-[#67E8F9]"
              : "border-[#31394A] bg-[#13161C] text-[#CBD5E1]"
          }`}
        >
          Rung tay nhẹ (Motion)
        </button>
      </div>

      {/* Strength Slider */}
      <div className="rounded-lg border border-[#31394A] bg-[#13161C] p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <label htmlFor="ai-deblur-strength" className="text-[#E2E8F0] font-medium">
            Mức độ phục hồi nét
          </label>
          <span className="font-mono-tech text-[#34D399] font-bold">{strength}%</span>
        </div>
        <input
          id="ai-deblur-strength"
          type="range"
          min={20}
          max={100}
          step={1}
          value={strength}
          aria-valuetext={`${strength}%`}
          onChange={(e) => setStrength(Number(e.target.value))}
          style={
            {
              "--attr-min": 20,
              "--attr-max": 100,
              "--control-value": strength,
              "--slider-fill-color": "#34D399",
            } as React.CSSProperties
          }
          className="studio-slider"
        />

        <label className="flex items-center justify-between gap-2 pt-1 border-t border-[#252C3B] cursor-pointer">
          <div>
            <span className="block text-[11px] font-semibold text-[#F8FAFC]">
              Nạp chi tiết tần số cao AI
            </span>
            <span className="block text-[10px] text-[#98A4B8]">
              {useAi
                ? "AI tái tạo vi chi tiết mắt/lông/tóc · khóa màu & cấu trúc gốc"
                : "Chế độ Quang học thuần (Richardson-Lucy · xử lý tức thì)"}
            </span>
          </div>
          <input
            type="checkbox"
            checked={useAi}
            onChange={(e) => setUseAi(e.target.checked)}
            className="h-4 w-4 accent-[#10B981] rounded cursor-pointer shrink-0"
          />
        </label>
      </div>

      {/* Action CTA */}
      {scope === "brush" ? (
        <button
          type="button"
          disabled={!hasActivePhoto || isDeblurring}
          onClick={onOpenSubjectBrush}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#0B0C0E] font-bold py-2.5 px-3 text-xs shadow-[0_0_18px_rgba(16,185,129,0.28)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Brush className="w-4 h-4" aria-hidden="true" />
          <span>Mở cọ tô chủ thể trên ảnh</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={!hasActivePhoto || isDeblurring}
          onClick={() =>
            void onRunDeblur({
              scope,
              strength,
              blurType,
              useAi,
            })
          }
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#0B0C0E] font-bold py-2.5 px-3 text-xs shadow-[0_0_18px_rgba(16,185,129,0.28)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          {isDeblurring ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {isDeblurring
              ? "Đang phân tích & làm nét ảnh..."
              : scope === "auto"
                ? "Tự tìm chủ thể & Làm nét"
                : "Làm nét toàn bộ ảnh"}
          </span>
        </button>
      )}

      {/* Last Result Summary */}
      {lastResult && (
        <div className="rounded-lg border border-[#31394A] bg-[#13161C] px-2.5 py-2 space-y-1 text-[10px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-[#6EE7B7]">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              <span>
                {lastResult.scope === "auto"
                  ? lastResult.subject_detected
                    ? `Đã tách chủ thể (${lastResult.subject_coverage_pct}%)`
                    : "Chưa tách rõ chủ thể"
                  : lastResult.scope === "brush"
                    ? `Vùng cọ đã tô (${lastResult.subject_coverage_pct}%)`
                    : "Toàn bộ khung ảnh"}
              </span>
            </span>
            {sharpGainPct !== null && (
              <span className="font-mono-tech font-bold text-[#F5A623]">
                +{sharpGainPct}% độ nét
              </span>
            )}
          </div>
          {lastResult.scope === "auto" && !lastResult.subject_detected && (
            <button
              type="button"
              onClick={() => {
                setScope("brush");
                onOpenSubjectBrush();
              }}
              className="text-[#67E8F9] hover:underline font-semibold cursor-pointer"
            >
              → Chuyển sang Tô cọ chủ thể để làm nét chính xác hơn
            </button>
          )}
        </div>
      )}
    </div>
  );
}
