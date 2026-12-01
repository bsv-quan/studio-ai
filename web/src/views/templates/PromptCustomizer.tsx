"use client";

import { Loader2, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import React from "react";
import type { ArtTemplate, FidelityLevel, PromptConfig } from "@/models/template.model";

interface PromptCustomizerProps {
  selectedTemplate: ArtTemplate;
  promptConfig: PromptConfig;
  totalItems: number;
  isProcessingBatch: boolean;
  onFidelityChange: (fidelity: FidelityLevel) => void;
  onCustomPromptChange: (prompt: string) => void;
  onAutoSharpenChange: (enabled: boolean) => void;
  onApplyToAllChange: (applyToAll: boolean) => void;
  onRunAI: (scope: "active" | "all") => void;
}

const FIDELITY_OPTIONS: { id: FidelityLevel; label: string; hint: string }[] = [
  { id: "high", label: "Cao (Khóa nét)", hint: "Giữ sát gương mặt & bố cục gốc" },
  { id: "balanced", label: "Cân bằng", hint: "Ánh sáng & bối cảnh giàu cảm xúc" },
  { id: "creative", label: "Sáng tạo", hint: "Biến đổi chất liệu nghệ thuật mạnh" },
];

export function PromptCustomizer({
  selectedTemplate,
  promptConfig,
  totalItems,
  isProcessingBatch,
  onFidelityChange,
  onCustomPromptChange,
  onAutoSharpenChange,
  onApplyToAllChange,
  onRunAI,
}: PromptCustomizerProps) {
  return (
    <div className="space-y-4">
      {/* Active Template Summary Card */}
      <div className="rounded-xl border border-[#31394A] bg-[#1B1F29] p-3">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#F5A623]">
            Mẫu AI đang chọn
          </span>
          <span className="font-mono-tech text-[10px] uppercase text-[#67E8F9]">
            {selectedTemplate.category}
          </span>
        </div>
        <p className="text-sm font-semibold text-[#F8FAFC]">{selectedTemplate.name}</p>
        <p className="text-[11px] text-[#CBD5E1] mt-1 leading-relaxed">
          {selectedTemplate.description}
        </p>
      </div>

      {/* Subject Fidelity Selector */}
      <div>
        <div className="flex items-center gap-1.5 mb-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
          <span className="text-xs font-semibold text-[#F8FAFC]">Mức độ khóa chủ thể (Fidelity)</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Mức độ khóa chủ thể">
          {FIDELITY_OPTIONS.map((opt) => {
            const active = promptConfig.fidelity === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onFidelityChange(opt.id)}
                className={`rounded-lg border px-2 py-2 text-center transition-all cursor-pointer ${
                  active
                    ? "border-[#F5A623] bg-[#F5A623]/20 text-[#F8FAFC]"
                    : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:border-[#52607A]"
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight">{opt.label}</div>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-[#A8B3C7]">
          {FIDELITY_OPTIONS.find((f) => f.id === promptConfig.fidelity)?.hint}
        </p>
      </div>

      {/* Custom Art Direction Prompt */}
      <div>
        <label
          htmlFor="studio-custom-prompt"
          className="flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC] mb-1.5"
        >
          <Wand2 className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
          <span>Tinh chỉnh Prompt bổ sung (tuỳ chọn)</span>
        </label>
        <textarea
          id="studio-custom-prompt"
          rows={3}
          value={promptConfig.customPrompt}
          onChange={(e) => onCustomPromptChange(e.target.value)}
          placeholder="Ví dụ: thêm tia nắng xiên nhẹ bên phải, giữ tông da tự nhiên, nền tối sâu hơn..."
          className="w-full rounded-xl border border-[#31394A] bg-[#13161C] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#8491A8] focus:border-[#F5A623] focus:outline-none resize-none"
        />
      </div>

      {/* Smart Options */}
      <div className="space-y-2 rounded-xl border border-[#31394A] bg-[#1B1F29] p-3">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <span className="block text-xs font-medium text-[#F8FAFC]">
              Tự động Làm nét thông minh
            </span>
            <span className="block text-[11px] text-[#A8B3C7]">
              Unsharp Mask + CLAHE cân bằng chi tiết vi mô
            </span>
          </div>
          <input
            type="checkbox"
            checked={promptConfig.autoSharpen}
            onChange={(e) => onAutoSharpenChange(e.target.checked)}
            className="h-4 w-4 rounded cursor-pointer"
          />
        </label>

        <div className="h-px bg-[#242832]" />

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <span className="block text-xs font-medium text-[#F5F7FA]">
              Xử lý toàn bộ Batch ({totalItems} ảnh)
            </span>
            <span className="block text-[11px] text-[#7B8599]">
              Chạy đồng thời Semaphore = 3 trên server
            </span>
          </div>
          <input
            type="checkbox"
            checked={promptConfig.applyToAll}
            onChange={(e) => onApplyToAllChange(e.target.checked)}
            className="h-4 w-4 rounded cursor-pointer"
          />
        </label>
      </div>

      {/* Primary AI Run Action */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onRunAI(promptConfig.applyToAll ? "all" : "active")}
          disabled={totalItems === 0 || isProcessingBatch}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#FFB938] hover:brightness-105 text-[#0B0C0E] font-bold text-xs sm:text-sm shadow-[0_8px_24px_rgba(245,166,35,0.28)] disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
        >
          {isProcessingBatch ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {isProcessingBatch
              ? "Đang biến đổi ảnh AI..."
              : promptConfig.applyToAll && totalItems > 1
                ? `Biến đổi toàn bộ ${totalItems} ảnh bằng AI`
                : "Biến đổi ảnh hiện tại bằng AI"}
          </span>
        </button>

        {totalItems > 1 && promptConfig.applyToAll && (
          <button
            type="button"
            onClick={() => onRunAI("active")}
            disabled={isProcessingBatch}
            className="w-full min-h-[36px] rounded-lg border border-[#363D4D] bg-[#181B22] hover:border-[#22D3EE] hover:text-[#22D3EE] text-[#A6B0C3] text-xs font-medium transition-colors cursor-pointer"
          >
            Chỉ chạy thử cho 1 ảnh đang xem
          </button>
        )}
      </div>
    </div>
  );
}
