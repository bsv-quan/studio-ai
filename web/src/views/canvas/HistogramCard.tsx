"use client";

import { BarChart3 } from "lucide-react";
import React from "react";
import { getLutPreset } from "@/data/lut-presets";
import type { BatchItem, HistogramData } from "@/models/photo.model";
import { StudioAccordionSection } from "@/views/postprocess/StudioAccordionSection";

interface HistogramCardProps {
  histogram: HistogramData;
  activeItem: BatchItem | null;
  zoom: number;
  open: boolean;
  onToggle: (open: boolean) => void;
}

function toAreaPath(bins: number[], width: number, height: number): string {
  if (bins.length === 0) return "";
  const step = width / Math.max(bins.length - 1, 1);
  let d = `M 0 ${height}`;
  bins.forEach((val, idx) => {
    const x = idx * step;
    const y = height - Math.max(0, Math.min(1, val)) * (height - 4);
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  d += ` L ${width} ${height} Z`;
  return d;
}

export function HistogramCard({
  histogram,
  activeItem,
  zoom,
  open,
  onToggle,
}: HistogramCardProps) {
  const W = 280;
  const H = 64;
  const lut = activeItem ? getLutPreset(activeItem.postProcess.lut) : null;

  return (
    <StudioAccordionSection
      title="Histogram RGB"
      icon={<BarChart3 className="w-3.5 h-3.5 text-[#A6B0C3]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      badge={activeItem ? `${activeItem.width}×${activeItem.height}` : "—"}
    >
      <div className="pt-1">
        {/* Live RGB SVG Histogram */}
        <div className="relative h-16 w-full rounded-md bg-[#08090B] border border-[#1E222B] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 grid grid-cols-4">
            <div className="border-r border-white/[0.05]" />
            <div className="border-r border-white/[0.05]" />
            <div className="border-r border-white/[0.05]" />
            <div />
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="w-full h-full block"
            aria-hidden="true"
          >
            <path d={toAreaPath(histogram.luma, W, H)} fill="rgba(244, 244, 245, 0.16)" />
            <path d={toAreaPath(histogram.r, W, H)} fill="rgba(239, 68, 68, 0.34)" />
            <path d={toAreaPath(histogram.g, W, H)} fill="rgba(34, 197, 94, 0.30)" />
            <path d={toAreaPath(histogram.b, W, H)} fill="rgba(56, 189, 248, 0.36)" />
          </svg>
        </div>

        {/* Technical EXIF Strip */}
        <div className="mt-2 flex items-center justify-between gap-2 font-mono-tech text-[10px] text-[#7B8599]">
          <span>Tỷ lệ: {activeItem?.postProcess.cropAspect ?? "original"}</span>
          <span>LUT: {lut?.tag ?? "RAW"}</span>
          <span>Zoom: {Math.round(zoom * 100)}%</span>
        </div>
      </div>
    </StudioAccordionSection>
  );
}
