"use client";

import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from "lucide-react";
import React from "react";
import type { CropAspect, PostProcessParams } from "@/models/photo.model";

interface CropRotateToolProps {
  params: PostProcessParams;
  onSelectAspect: (aspect: CropAspect) => void;
  onRotate: (delta: 90 | -90) => void;
  onFlipH: () => void;
  onFlipV: () => void;
}

const ASPECTS: { id: CropAspect; label: string }[] = [
  { id: "original", label: "Gốc" },
  { id: "1:1", label: "1:1" },
  { id: "3:4", label: "3:4" },
  { id: "4:5", label: "4:5" },
  { id: "9:16", label: "9:16" },
  { id: "16:9", label: "16:9" },
];

export function CropRotateTool({
  params,
  onSelectAspect,
  onRotate,
  onFlipH,
  onFlipV,
}: CropRotateToolProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#242832] bg-[#14171D] px-2.5 py-2">
      <div className="flex items-center gap-1" role="group" aria-label="Tỷ lệ khung hình">
        {ASPECTS.map((aspect) => {
          const active = params.cropAspect === aspect.id;
          return (
            <button
              key={aspect.id}
              type="button"
              onClick={() => onSelectAspect(aspect.id)}
              className={`px-2 py-1 rounded text-[11px] font-mono-tech font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[#F5A623] text-[#0B0C0E] font-bold"
                  : "bg-[#1C2029] text-[#A6B0C3] hover:text-[#F5F7FA]"
              }`}
            >
              {aspect.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onRotate(-90)}
          title="Xoay trái 90°"
          aria-label="Xoay trái 90 độ"
          className="p-1.5 rounded bg-[#1C2029] text-[#A6B0C3] hover:text-[#F5F7FA] hover:bg-[#252B37] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onRotate(90)}
          title="Xoay phải 90°"
          aria-label="Xoay phải 90 độ"
          className="p-1.5 rounded bg-[#1C2029] text-[#A6B0C3] hover:text-[#F5F7FA] hover:bg-[#252B37] transition-colors cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onFlipH}
          title="Lật ngang"
          aria-label="Lật ngang"
          aria-pressed={params.flipH}
          className={`p-1.5 rounded transition-colors cursor-pointer ${
            params.flipH
              ? "bg-[#22D3EE]/20 text-[#22D3EE]"
              : "bg-[#1C2029] text-[#A6B0C3] hover:text-[#F5F7FA]"
          }`}
        >
          <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onFlipV}
          title="Lật dọc"
          aria-label="Lật dọc"
          aria-pressed={params.flipV}
          className={`p-1.5 rounded transition-colors cursor-pointer ${
            params.flipV
              ? "bg-[#22D3EE]/20 text-[#22D3EE]"
              : "bg-[#1C2029] text-[#A6B0C3] hover:text-[#F5F7FA]"
          }`}
        >
          <FlipVertical2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
