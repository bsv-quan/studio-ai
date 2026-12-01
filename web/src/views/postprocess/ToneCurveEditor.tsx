"use client";

import { Activity } from "lucide-react";
import React, { useMemo, useRef, useState } from "react";
import {
  createDefaultCurves,
  createDefaultLinearCurve,
  type CurveChannel,
  type CurvePoint,
  type HistogramData,
  type ToneCurvesParams,
} from "@/models/photo.model";
import { buildCurveLut, isCurveModified } from "@/services/canvas-engine";
import { StudioAccordionSection } from "./StudioAccordionSection";

interface ToneCurveEditorProps {
  curves: ToneCurvesParams;
  histogram: HistogramData;
  open: boolean;
  disabled?: boolean;
  onToggle: (open: boolean) => void;
  onStartEdit: () => void;
  onChangeChannel: (channel: CurveChannel, points: CurvePoint[]) => void;
  onResetAll: () => void;
}

const CHANNELS: { id: CurveChannel; label: string; stroke: string; fill: string }[] = [
  { id: "rgb", label: "RGB", stroke: "#F5F7FA", fill: "rgba(245, 247, 250, 0.14)" },
  { id: "red", label: "R", stroke: "#EF4444", fill: "rgba(239, 68, 68, 0.22)" },
  { id: "green", label: "G", stroke: "#22C55E", fill: "rgba(34, 197, 94, 0.20)" },
  { id: "blue", label: "B", stroke: "#38BDF8", fill: "rgba(56, 189, 248, 0.22)" },
];

const CURVE_PRESETS: { id: string; label: string; points: CurvePoint[] }[] = [
  {
    id: "linear",
    label: "Mặc định",
    points: [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ],
  },
  {
    id: "s-soft",
    label: "S-Nhẹ",
    points: [
      { x: 0, y: 0 },
      { x: 64, y: 50 },
      { x: 192, y: 206 },
      { x: 255, y: 255 },
    ],
  },
  {
    id: "s-strong",
    label: "S-Mạnh",
    points: [
      { x: 0, y: 0 },
      { x: 60, y: 36 },
      { x: 195, y: 222 },
      { x: 255, y: 255 },
    ],
  },
  {
    id: "matte",
    label: "Film Matte",
    points: [
      { x: 0, y: 26 },
      { x: 64, y: 66 },
      { x: 192, y: 200 },
      { x: 255, y: 242 },
    ],
  },
  {
    id: "bright",
    label: "Nâng sáng",
    points: [
      { x: 0, y: 0 },
      { x: 115, y: 145 },
      { x: 255, y: 255 },
    ],
  },
];

const BOX = 256;

function buildHistogramUnderlay(bins: number[]): string {
  if (!bins || bins.length === 0) return "";
  const step = BOX / Math.max(bins.length - 1, 1);
  let d = `M 0 ${BOX}`;
  bins.forEach((v, i) => {
    const x = i * step;
    const y = BOX - Math.max(0, Math.min(1, v)) * (BOX * 0.72);
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  d += ` L ${BOX} ${BOX} Z`;
  return d;
}

export function ToneCurveEditor({
  curves,
  histogram,
  open,
  disabled = false,
  onToggle,
  onStartEdit,
  onChangeChannel,
  onResetAll,
}: ToneCurveEditorProps) {
  const [activeChannel, setActiveChannel] = useState<CurveChannel>("rgb");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const channelMeta = CHANNELS.find((c) => c.id === activeChannel) ?? CHANNELS[0];
  const points = curves[activeChannel];

  const anyCurveEdited =
    isCurveModified(curves.rgb) ||
    isCurveModified(curves.red) ||
    isCurveModified(curves.green) ||
    isCurveModified(curves.blue);

  const curvePathD = useMemo(() => {
    const lut = buildCurveLut(points);
    let d = `M 0 ${255 - lut[0]}`;
    for (let x = 2; x < 256; x += 2) {
      d += ` L ${x} ${255 - lut[x]}`;
    }
    d += ` L 255 ${255 - lut[255]}`;
    return d;
  }, [points]);

  const activeHistBins =
    activeChannel === "red"
      ? histogram.r
      : activeChannel === "green"
        ? histogram.g
        : activeChannel === "blue"
          ? histogram.b
          : histogram.luma;

  const clientToCurveCoords = (clientX: number, clientY: number): CurvePoint => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 128, y: 128 };
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    return {
      x: Math.round(nx * 255),
      y: Math.round(ny * 255),
    };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const coord = clientToCurveCoords(e.clientX, e.clientY);

    // Check if user grabbed an existing control point (within 18px radius in 256 space)
    let hitIndex = -1;
    let bestDist = 20;
    points.forEach((pt, idx) => {
      const dist = Math.hypot(pt.x - coord.x, pt.y - coord.y);
      if (dist < bestDist) {
        bestDist = dist;
        hitIndex = idx;
      }
    });

    onStartEdit();
    e.currentTarget.setPointerCapture(e.pointerId);

    if (hitIndex >= 0) {
      setDragIndex(hitIndex);
      return;
    }

    // Add a new control point if below 7 points and not overlapping endpoints
    if (points.length < 7) {
      const clampedX = Math.max(8, Math.min(247, coord.x));
      const next = [...points, { x: clampedX, y: coord.y }].sort((a, b) => a.x - b.x);
      const insertedIdx = next.findIndex((p) => p.x === clampedX && p.y === coord.y);
      onChangeChannel(activeChannel, next);
      setDragIndex(insertedIdx >= 0 ? insertedIdx : null);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIndex === null || disabled) return;
    const coord = clientToCurveCoords(e.clientX, e.clientY);
    const next = points.map((p) => ({ ...p }));
    const isFirst = dragIndex === 0;
    const isLast = dragIndex === next.length - 1;

    if (isFirst) {
      next[0] = { x: 0, y: coord.y };
    } else if (isLast) {
      next[next.length - 1] = { x: 255, y: coord.y };
    } else {
      const minX = next[dragIndex - 1].x + 6;
      const maxX = next[dragIndex + 1].x - 6;
      next[dragIndex] = {
        x: Math.max(minX, Math.min(maxX, coord.x)),
        y: coord.y,
      };
    }

    onChangeChannel(activeChannel, next);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIndex === null) return;
    setDragIndex(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleRemovePoint = (idx: number) => {
    if (idx === 0 || idx === points.length - 1) return;
    onStartEdit();
    onChangeChannel(
      activeChannel,
      points.filter((_, i) => i !== idx)
    );
  };

  const draggedPt = dragIndex !== null ? points[dragIndex] : null;

  return (
    <StudioAccordionSection
      title="Biểu đồ Curves"
      icon={<Activity className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={anyCurveEdited}
      badge={draggedPt ? `${draggedPt.x} → ${draggedPt.y}` : channelMeta.label}
      onReset={() => {
        onStartEdit();
        onResetAll();
      }}
      disabled={disabled}
    >
      <div className="space-y-2.5 pt-1">
        {/* Channel Selector (RGB / R / G / B) */}
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-4 gap-1 flex-1" role="tablist" aria-label="Kênh biểu đồ Curves">
            {CHANNELS.map((ch) => {
              const selected = ch.id === activeChannel;
              const modified = isCurveModified(curves[ch.id]);
              return (
                <button
                  key={ch.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveChannel(ch.id)}
                  className={`relative flex items-center justify-center gap-1 rounded-md border py-1 text-[11px] font-mono-tech font-semibold transition-colors cursor-pointer ${
                    selected
                      ? "border-[#F5A623] bg-[#1E222B] text-[#F5F7FA]"
                      : "border-[#242832] bg-[#0D0F13] text-[#7B8599] hover:text-[#F5F7FA]"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ch.stroke }}
                    aria-hidden="true"
                  />
                  <span>{ch.label}</span>
                  {modified && (
                    <span className="h-1 w-1 rounded-full bg-[#F5A623]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onStartEdit();
              onChangeChannel(activeChannel, createDefaultLinearCurve());
            }}
            className="text-[10px] text-[#7B8599] hover:text-[#F5A623] px-1.5 py-1 cursor-pointer"
            title={`Đặt lại kênh ${channelMeta.label}`}
          >
            Reset {channelMeta.label}
          </button>
        </div>

        {/* Interactive Spline Canvas */}
        <div className="relative rounded-lg border border-[#242832] bg-[#08090B] overflow-hidden select-none">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${BOX} ${BOX}`}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
            className="block w-full aspect-square cursor-crosshair"
            style={{ touchAction: "none" }}
            role="application"
            aria-label={`Biểu đồ Tone Curve kênh ${channelMeta.label}. Nhấn để thêm điểm, kéo để chỉnh sáng tối, nhấp đúp điểm để xóa.`}
          >
            {/* 4x4 Exposure Grid */}
            {[64, 128, 192].map((pos) => (
              <g key={pos}>
                <line x1={pos} y1={0} x2={pos} y2={BOX} stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
                <line x1={0} y1={pos} x2={BOX} y2={pos} stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
              </g>
            ))}

            {/* Diagonal Identity Reference */}
            <line
              x1={0}
              y1={BOX}
              x2={BOX}
              y2={0}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />

            {/* Live Channel Histogram Underlay */}
            <path d={buildHistogramUnderlay(activeHistBins)} fill={channelMeta.fill} />

            {/* Ghost curves for other modified channels */}
            {CHANNELS.filter((c) => c.id !== activeChannel && isCurveModified(curves[c.id])).map(
              (other) => {
                const lut = buildCurveLut(curves[other.id]);
                let d = `M 0 ${255 - lut[0]}`;
                for (let x = 4; x < 256; x += 4) d += ` L ${x} ${255 - lut[x]}`;
                d += ` L 255 ${255 - lut[255]}`;
                return (
                  <path
                    key={other.id}
                    d={d}
                    fill="none"
                    stroke={other.stroke}
                    strokeOpacity={0.32}
                    strokeWidth="1.5"
                  />
                );
              }
            )}

            {/* Active Monotone Spline Curve */}
            <path
              d={curvePathD}
              fill="none"
              stroke={channelMeta.stroke}
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Draggable Control Points */}
            {points.map((pt, idx) => {
              const isDragging = dragIndex === idx;
              const isEndpoint = idx === 0 || idx === points.length - 1;
              return (
                <g
                  key={`${idx}-${pt.x}`}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    handleRemovePoint(idx);
                  }}
                >
                  <circle
                    cx={pt.x}
                    cy={255 - pt.y}
                    r={isDragging ? 8.5 : 6.5}
                    fill={isDragging ? "#F5A623" : "#0B0C0E"}
                    stroke={isDragging ? "#FFFFFF" : channelMeta.stroke}
                    strokeWidth={isEndpoint ? 2 : 2.4}
                    className="cursor-grab active:cursor-grabbing"
                  />
                </g>
              );
            })}
          </svg>

          {/* Subtle corner zone hints */}
          <span className="pointer-events-none absolute bottom-1.5 left-2 font-mono-tech text-[9px] text-[#7B8599]">
            Blacks
          </span>
          <span className="pointer-events-none absolute top-1.5 right-2 font-mono-tech text-[9px] text-[#7B8599]">
            Whites
          </span>
        </div>

        {/* Quick Curve Presets */}
        <div className="flex flex-wrap gap-1">
          {CURVE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onStartEdit();
                onChangeChannel(activeChannel, preset.points);
              }}
              className="rounded-md border border-[#242832] bg-[#0D0F13] hover:border-[#F5A623] hover:text-[#F5A623] px-2 py-1 text-[10px] font-medium text-[#A6B0C3] transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <p className="text-[10px] text-[#7B8599]">
          Nhấn trên đường cong để thêm điểm · Kéo để chỉnh · Nhấp đúp điểm để xóa.
        </p>
      </div>
    </StudioAccordionSection>
  );
}

export { createDefaultCurves };
