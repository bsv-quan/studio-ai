"use client";

import React from "react";
import type { PoseOverlayDTO } from "@/models/director.model";

interface PoseSilhouetteOverlayProps {
  poseId: string;
  overlay: PoseOverlayDTO;
  showPose: boolean;
  showGrid: boolean;
  showLight: boolean;
  lightAngleDeg: number;
  compositionRule: string;
}

export function PoseSilhouetteOverlay({
  overlay,
  showPose,
  showGrid,
  showLight,
  lightAngleDeg,
  compositionRule,
}: PoseSilhouetteOverlayProps) {
  const leftPct = Math.max(18, Math.min(82, overlay.anchor_x * 100));
  const topPct = Math.max(24, Math.min(76, overlay.anchor_y * 100));
  const boxWidthPct = Math.max(26, Math.min(44, Math.round(34 * overlay.scale)));
  const boxHeightPct = Math.max(42, Math.min(68, Math.round(58 * overlay.scale)));

  const lightFromLeft = lightAngleDeg < 0;
  const lightFromTop = Math.abs(lightAngleDeg) >= 150;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Crisp Rule-of-Thirds / Symmetry Grid */}
      {showGrid && (
        <div className="absolute inset-0">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
          {compositionRule === "center_symmetry" && (
            <div className="absolute inset-y-0 left-1/2 w-px border-l border-dashed border-[#F5A623]/60" />
          )}
          {/* Subtle Power Points */}
          <span className="absolute left-1/3 top-1/3 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-[#F5A623]/75" />
          <span className="absolute left-2/3 top-1/3 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-[#F5A623]/75" />
        </div>
      )}

      {/* Sleek Directional Light Badge */}
      {showLight && (
        <div
          className={`absolute top-2.5 flex items-center gap-1.5 rounded-full border border-[#F5A623]/60 bg-[#0B0C0E]/80 backdrop-blur-xs px-2.5 py-1 text-[10px] font-mono-tech text-[#F5A623] ${
            lightFromTop
              ? "left-1/2 -translate-x-1/2"
              : lightFromLeft
                ? "left-2.5"
                : "right-2.5"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5A623] shadow-[0_0_8px_#F5A623]" />
          <span>{lightFromTop ? "NGƯỢC SÁNG" : lightFromLeft ? "ÁNH SÁNG TRÁI ↘" : "↙ ÁNH SÁNG PHẢI"}</span>
        </div>
      )}

      {/* Pro Camera Viewfinder Subject Focus Zone (replaces stick figure) */}
      {showPose && (
        <div
          style={{
            left: `${leftPct}%`,
            top: `${topPct}%`,
            width: `${boxWidthPct}%`,
            height: `${boxHeightPct}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2"
        >
          {/* Subtle tinted focus area */}
          <div className="absolute inset-0 rounded-lg bg-[#22D3EE]/[0.06] border border-[#22D3EE]/30" />

          {/* 4 Corner Viewfinder Brackets */}
          <span className="absolute -top-0.5 -left-0.5 h-4 w-4 border-t-2 border-l-2 border-[#22D3EE] rounded-tl-sm" />
          <span className="absolute -top-0.5 -right-0.5 h-4 w-4 border-t-2 border-r-2 border-[#22D3EE] rounded-tr-sm" />
          <span className="absolute -bottom-0.5 -left-0.5 h-4 w-4 border-b-2 border-l-2 border-[#22D3EE] rounded-bl-sm" />
          <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 border-b-2 border-r-2 border-[#22D3EE] rounded-br-sm" />

          {/* Center AF Crosshair */}
          <div className="absolute left-1/2 top-[28%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
            <span className="h-3 w-px bg-[#F5A623]/80" />
            <span className="absolute h-px w-3 bg-[#F5A623]/80" />
          </div>

          {/* Label Pill */}
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0B0C0E]/85 border border-[#22D3EE]/50 px-2 py-0.5 text-[10px] font-mono-tech font-semibold text-[#22D3EE] shadow-sm">
            VỊ TRÍ CHỦ THỂ
          </div>
        </div>
      )}
    </div>
  );
}
