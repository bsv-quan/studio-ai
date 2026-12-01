"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import React from "react";

interface BatchProgressBarProps {
  total: number;
  completed: number;
  overallProgress: number;
  isProcessing: boolean;
}

export function BatchProgressBar({
  total,
  completed,
  overallProgress,
  isProcessing,
}: BatchProgressBarProps) {
  if (total === 0) return null;
  if (!isProcessing && completed === 0) return null;

  return (
    <div className="rounded-xl border border-[#242832] bg-[#0D0F13] p-2.5">
      <div className="flex items-center justify-between text-[11px] mb-1.5">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F7FA]">
          {isProcessing ? (
            <Loader2 className="w-3.5 h-3.5 text-[#22D3EE] animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
          )}
          <span>{isProcessing ? "Đang xử lý Batch AI..." : "Hoàn tất Batch AI"}</span>
        </span>
        <span className="font-mono-tech text-[#A6B0C3]">
          {completed}/{total} ({overallProgress}%)
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-[#242832] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isProcessing
              ? "bg-gradient-to-r from-[#F5A623] to-[#22D3EE]"
              : "bg-[#10B981]"
          }`}
          style={{ width: `${Math.max(4, overallProgress)}%` }}
        />
      </div>
    </div>
  );
}
