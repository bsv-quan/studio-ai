"use client";

import React from "react";
import type { TopDownMapDTO } from "@/models/director.model";

interface TopDownMapCardProps {
  map: TopDownMapDTO;
  distanceMeters: number;
  lightLabel: string;
}

export function TopDownMapCard({ map, distanceMeters, lightLabel }: TopDownMapCardProps) {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const cx = 110;
  const cy = 62;

  // Light position on outer ring
  const lightR = 46;
  const lx = cx + Math.cos(rad(map.light_angle_deg)) * lightR;
  const ly = cy + Math.sin(rad(map.light_angle_deg)) * lightR;

  // Camera position at bottom arc
  const camR = 44;
  const camDeg = 180 + map.camera_angle_deg;
  const camX = cx + Math.cos(rad(camDeg)) * camR;
  const camY = cy + Math.sin(rad(camDeg)) * camR;

  return (
    <div className="rounded-xl border border-[#242832] bg-[#0D0F14] p-3">
      <div className="mb-2 flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[#E2E8F0]">Sơ đồ vị trí (Top-Down)</span>
        <span className="font-mono-tech text-[#F5A623]">{distanceMeters.toFixed(1)}m</span>
      </div>
      <svg viewBox="0 0 220 124" className="h-[116px] w-full" role="img" aria-label={`Sơ đồ vị trí chụp, khoảng cách ${distanceMeters} mét`}>
        {/* Distance rings */}
        <circle cx={cx} cy={cy} r="24" fill="none" stroke="#1E222B" strokeWidth="1" strokeDasharray="3 3" />
        <circle cx={cx} cy={cy} r="46" fill="none" stroke="#242832" strokeWidth="1" />

        {/* Light ray to subject */}
        <line x1={lx} y1={ly} x2={cx} y2={cy} stroke="#F5A623" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.75" />
        <circle cx={lx} cy={ly} r="7" fill="rgba(245,166,35,0.2)" stroke="#F5A623" strokeWidth="1.5" />
        <text x={lx} y={ly + 3} textAnchor="middle" fontSize="8" fill="#F5A623" fontWeight="700">
          L
        </text>

        {/* Camera line to subject */}
        <line x1={camX} y1={camY} x2={cx} y2={cy} stroke="#22D3EE" strokeWidth="1.2" opacity="0.85" />
        <rect x={camX - 8} y={camY - 6} width="16" height="12" rx="3" fill="#0B0C0E" stroke="#22D3EE" strokeWidth="1.5" />
        <circle cx={camX} cy={camY} r="2.5" fill="#22D3EE" />

        {/* Subject center node */}
        <circle cx={cx} cy={cy} r="9" fill="#181C24" stroke="#F8FAFC" strokeWidth="1.8" />
        <text x={cx} y={cy + 3} textAnchor="middle" fontSize="8" fill="#F8FAFC" fontWeight="700">
          M
        </text>

        {/* Legend */}
        <g fontSize="8.5" fill="#94A3B8">
          <circle cx="14" cy="112" r="3" fill="#F5A623" />
          <text x="21" y="115">L: Ánh sáng</text>
          <circle cx="88" cy="112" r="3" fill="#F8FAFC" />
          <text x="95" y="115">M: Mẫu</text>
          <rect x="142" y="109" width="6" height="6" rx="1" fill="#22D3EE" />
          <text x="152" y="115">Máy ảnh</text>
        </g>
      </svg>
      <p className="mt-1 text-[11px] text-[#94A3B8]">{lightLabel}</p>
    </div>
  );
}
