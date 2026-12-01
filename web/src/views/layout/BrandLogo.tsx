"use client";

import React from "react";

interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <span
      className="inline-flex items-center gap-1.5 select-none tracking-tight"
      aria-label="studio AI"
    >
      <span
        className={`font-semibold tracking-[-0.04em] text-[#F5F7FA] ${
          compact ? "text-base" : "text-[19px]"
        } leading-none`}
      >
        studio
      </span>
      <span
        className={`inline-flex items-center justify-center rounded-[5px] bg-[#F5A623] text-[#0B0C0E] font-extrabold tracking-[0.04em] shadow-[0_0_16px_rgba(245,166,35,0.35)] leading-none ${
          compact ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1 text-[12px]"
        }`}
      >
        AI
      </span>
    </span>
  );
}
