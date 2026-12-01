"use client";

import {
  ArrowDown,
  ArrowUp,
  Camera,
  Crop,
  Eye,
  EyeOff,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import React, { useState } from "react";
import type {
  CropAspect,
  OverlayMaskLayer,
  OverlayMaskLayerEffect,
  PhotoboothFrameStyle,
  PhotoboothParams,
} from "@/models/photo.model";
import { StudioSliderRow } from "./ColorSliders";
import { StudioAccordionSection } from "./StudioAccordionSection";

interface PhotoboothPanelProps {
  photobooth: PhotoboothParams;
  cropAspect: CropAspect;
  cropZoom: number;
  cropOffsetX: number;
  cropOffsetY: number;
  open: boolean;
  standalone?: boolean;
  disabled?: boolean;
  onToggle: (open: boolean) => void;
  onStartEdit: () => void;
  onChange: (patch: Partial<PhotoboothParams>) => void;
  onSelectAspect: (aspect: CropAspect) => void;
  onChangeCropZoom: (val: number) => void;
  onChangeCropOffsetX: (val: number) => void;
  onChangeCropOffsetY: (val: number) => void;
  onResetCrop: () => void;
  onReset: () => void;
}

const FRAME_STYLES: {
  id: PhotoboothFrameStyle;
  label: string;
  tag: string;
  suggestedAspect?: CropAspect;
}[] = [
  { id: "none", label: "Không khung", tag: "OFF" },
  { id: "k-booth", label: "K-Booth", tag: "4CUT", suggestedAspect: "3:4" },
  { id: "polaroid", label: "Polaroid", tag: "CLASSIC", suggestedAspect: "4:5" },
  { id: "instax-wide", label: "Instax Wide", tag: "FUJI", suggestedAspect: "4:5" },
  { id: "love-diary", label: "Nhật ký Cute", tag: "PASTEL", suggestedAspect: "3:4" },
  { id: "gallery-mat", label: "Bảo tàng", tag: "GALLERY", suggestedAspect: "4:5" },
  { id: "minimal-line", label: "Viền mảnh", tag: "CLEAN" },
  { id: "film-35mm", label: "Film 35mm", tag: "KODAK", suggestedAspect: "3:4" },
  { id: "film-120", label: "Film 120mm", tag: "6×6", suggestedAspect: "1:1" },
  { id: "magazine", label: "Magazine", tag: "COVER", suggestedAspect: "3:4" },
  { id: "y2k-cam", label: "Y2K Cam", tag: "CCD" },
  { id: "cinema-scope", label: "Điện ảnh", tag: "2.39:1", suggestedAspect: "16:9" },
];

const CROP_ASPECTS: { id: CropAspect; label: string; hint: string }[] = [
  { id: "original", label: "Gốc", hint: "Giữ nguyên" },
  { id: "1:1", label: "1:1", hint: "Vuông" },
  { id: "3:4", label: "3:4", hint: "Chân dung" },
  { id: "4:5", label: "4:5", hint: "Instagram" },
  { id: "9:16", label: "9:16", hint: "Story" },
  { id: "16:9", label: "16:9", hint: "Màn rộng" },
];

const FRAME_COLORS: { hex: string; label: string }[] = [
  { hex: "#F8F6F2", label: "Trắng kem" },
  { hex: "#121418", label: "Đen studio" },
  { hex: "#FCE7F3", label: "Hồng pastel" },
  { hex: "#E6FFFA", label: "Xanh mint" },
  { hex: "#FEF9C3", label: "Vàng bơ" },
  { hex: "#EDE9FE", label: "Tím lavender" },
];

const OVERLAY_MASK_EFFECTS: { id: OverlayMaskLayerEffect; label: string; dot: string }[] = [
  { id: "light-leak", label: "Light Leak", dot: "#FB923C" },
  { id: "prism-rainbow", label: "Cầu vồng", dot: "#38BDF8" },
  { id: "soft-bloom", label: "Pro-Mist", dot: "#FDE68A" },
  { id: "starlight", label: "Sao K-Booth", dot: "#F472B6" },
  { id: "vintage-dust", label: "Bụi phim", dot: "#CBD5E1" },
];

const COLOR_SUPPORTED_FRAMES = new Set<PhotoboothFrameStyle>([
  "polaroid",
  "k-booth",
  "instax-wide",
  "gallery-mat",
  "love-diary",
  "minimal-line",
]);

export function PhotoboothPanel({
  photobooth,
  cropAspect,
  cropZoom,
  cropOffsetX,
  cropOffsetY,
  open,
  standalone = false,
  disabled = false,
  onToggle,
  onStartEdit,
  onChange,
  onSelectAspect,
  onChangeCropZoom,
  onChangeCropOffsetX,
  onChangeCropOffsetY,
  onResetCrop,
  onReset,
}: PhotoboothPanelProps) {
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);

  // Seamlessly support both new multi-layer stack and legacy single-overlay presets
  const effectiveLayers: OverlayMaskLayer[] =
    photobooth.overlayLayers && photobooth.overlayLayers.length > 0
      ? photobooth.overlayLayers
      : photobooth.overlay !== "none"
        ? [
            {
              id: "legacy-overlay",
              effect: photobooth.overlay,
              intensity: photobooth.overlayIntensity ?? 65,
              x: 0,
              y: 0,
              scale: 100,
              visible: true,
            },
          ]
        : [];

  const activeLayer =
    effectiveLayers.find((l) => l.id === selectedLayerId) ??
    effectiveLayers[effectiveLayers.length - 1] ??
    null;

  const commitLayers = (nextLayers: OverlayMaskLayer[], snap = true) => {
    if (snap) onStartEdit();
    onChange({
      overlay: "none",
      overlayLayers: nextLayers,
    });
  };

  const addOverlayLayer = (effect: OverlayMaskLayerEffect) => {
    const newLayer: OverlayMaskLayer = {
      id: `mask-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      effect,
      intensity: 65,
      x: 0,
      y: 0,
      scale: 100,
      visible: true,
    };
    const next = [...effectiveLayers, newLayer];
    setSelectedLayerId(newLayer.id);
    commitLayers(next, true);
  };

  const updateLayer = (id: string, patch: Partial<OverlayMaskLayer>, snap = false) => {
    const next = effectiveLayers.map((l) => (l.id === id ? { ...l, ...patch } : l));
    commitLayers(next, snap);
  };

  const removeLayer = (id: string) => {
    const next = effectiveLayers.filter((l) => l.id !== id);
    if (selectedLayerId === id) {
      setSelectedLayerId(next[next.length - 1]?.id ?? null);
    }
    commitLayers(next, true);
  };

  const moveLayer = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= effectiveLayers.length) return;
    const next = [...effectiveLayers];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    commitLayers(next, true);
  };

  const hasEdits = photobooth.frame !== "none" || effectiveLayers.length > 0;
  const hasCropEdits =
    cropAspect !== "original" || cropZoom !== 100 || cropOffsetX !== 0 || cropOffsetY !== 0;
  const supportsFrameColor = COLOR_SUPPORTED_FRAMES.has(photobooth.frame);

  const innerBody = (
    <div className={`space-y-3 pt-1 ${disabled ? "opacity-50 pointer-events-none" : ""}`}>
      {/* 11 Photobooth & Film Frames */}
      <div>
        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1] mb-1.5">
          11 Khung Photobooth, Film & Gallery
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {FRAME_STYLES.map((item) => {
            const active = photobooth.frame === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onStartEdit();
                  onChange({ frame: item.id });
                }}
                className={`rounded-lg border px-2 py-1.5 text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#F5A623] bg-[#F5A623]/18 text-[#F8FAFC] shadow-[0_0_10px_rgba(245,166,35,0.2)]"
                    : "border-[#31394A] bg-[#13161C] text-[#CBD5E1] hover:border-[#52607A]"
                }`}
              >
                <div className="text-[10px] font-semibold leading-tight truncate">{item.label}</div>
                <div className="font-mono-tech text-[9px] text-[#98A4B8] mt-0.5">{item.tag}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Frame Color Swatches */}
      {supportsFrameColor && (
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1] mb-1.5">
            Màu viền khung
          </span>
          <div className="flex items-center gap-2">
            {FRAME_COLORS.map((col) => {
              const active = photobooth.frameColor === col.hex;
              return (
                <button
                  key={col.hex}
                  type="button"
                  title={col.label}
                  aria-label={`Màu khung ${col.label}`}
                  onClick={() => {
                    onStartEdit();
                    onChange({ frameColor: col.hex });
                  }}
                  className={`h-6 w-6 rounded-full border-2 transition-transform cursor-pointer ${
                    active ? "border-[#F5A623] scale-110 shadow" : "border-white/30 hover:scale-105"
                  }`}
                  style={{ backgroundColor: col.hex }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Easy Frame-Matched Crop & Pan Controls */}
      <div className="space-y-2 rounded-xl border border-[#31394A] bg-[#13161C] p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#67E8F9]">
            <Crop className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cắt & Căn ảnh theo khung</span>
          </span>
          {hasCropEdits && (
            <button
              type="button"
              onClick={onResetCrop}
              className="inline-flex items-center gap-1 rounded border border-[#3B4457] bg-[#1B1F29] px-1.5 py-0.5 text-[9px] font-semibold text-[#CBD5E1] hover:border-[#F5A623] hover:text-[#F5A623] cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
              <span>Căn giữa</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1">
          {CROP_ASPECTS.map((asp) => {
            const active = cropAspect === asp.id;
            return (
              <button
                key={asp.id}
                type="button"
                onClick={() => onSelectAspect(asp.id)}
                className={`rounded-md border px-2 py-1 text-center transition-colors cursor-pointer ${
                  active
                    ? "border-[#22D3EE] bg-[#22D3EE]/20 text-[#67E8F9]"
                    : "border-[#31394A] bg-[#1B1F29] text-[#CBD5E1] hover:border-[#52607A]"
                }`}
              >
                <div className="font-mono-tech text-[10px] font-bold leading-tight">{asp.label}</div>
                <div className="text-[9px] text-[#98A4B8] leading-tight">{asp.hint}</div>
              </button>
            );
          })}
        </div>

        {/* Zoom inside frame + Horizontal / Vertical Pan */}
        <div className="space-y-2 pt-1">
          <StudioSliderRow
            id="pb-crop-zoom"
            label="Phóng to trong khung"
            value={cropZoom}
            min={100}
            max={220}
            defaultValue={100}
            unit="%"
            accentColor="#22D3EE"
            onStartEdit={onStartEdit}
            onChange={onChangeCropZoom}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <label htmlFor="pb-crop-x" className="text-[#CBD5E1]">
                  Dịch Trái / Phải
                </label>
                <span className="font-mono-tech text-[#F5A623]">{cropOffsetX}</span>
              </div>
              <input
                id="pb-crop-x"
                type="range"
                min={-100}
                max={100}
                step={1}
                value={cropOffsetX}
                onPointerDown={onStartEdit}
                onChange={(e) => onChangeCropOffsetX(Number(e.target.value))}
                style={
                  {
                    "--attr-min": -100,
                    "--attr-max": 100,
                    "--control-value": cropOffsetX,
                    "--slider-fill-color": "#F5A623",
                  } as React.CSSProperties
                }
                className="studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <label htmlFor="pb-crop-y" className="text-[#CBD5E1]">
                  Dịch Lên / Xuống
                </label>
                <span className="font-mono-tech text-[#F5A623]">{cropOffsetY}</span>
              </div>
              <input
                id="pb-crop-y"
                type="range"
                min={-100}
                max={100}
                step={1}
                value={cropOffsetY}
                onPointerDown={onStartEdit}
                onChange={(e) => onChangeCropOffsetY(Number(e.target.value))}
                style={
                  {
                    "--attr-min": -100,
                    "--attr-max": 100,
                    "--control-value": cropOffsetY,
                    "--slider-fill-color": "#F5A623",
                  } as React.CSSProperties
                }
                className="studio-slider"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Caption & Date Stamp */}
      {photobooth.frame !== "none" && (
        <div className="space-y-2 rounded-lg border border-[#31394A] bg-[#13161C] p-2.5">
          <div>
            <label
              htmlFor="pb-caption-input"
              className="block text-[10px] font-medium text-[#CBD5E1] mb-1"
            >
              Chữ ký / Chú thích trên khung
            </label>
            <input
              id="pb-caption-input"
              type="text"
              maxLength={32}
              value={photobooth.caption}
              onChange={(e) => onChange({ caption: e.target.value })}
              placeholder="studio AI"
              className="w-full rounded-md border border-[#31394A] bg-[#1B1F29] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:border-[#F5A623] focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-[11px] text-[#E2E8F0]">In ngày chụp (Date Stamp)</span>
            <input
              type="checkbox"
              checked={photobooth.showDate}
              onChange={(e) => {
                onStartEdit();
                onChange({ showDate: e.target.checked });
              }}
              className="h-4 w-4 accent-[#F5A623] rounded cursor-pointer"
            />
          </label>
        </div>
      )}

      {/* Multi-Layer Light Mask Overlays (Stackable, Reorderable, Repositionable, Deletable) */}
      <div className="pt-2 border-t border-[#2E3647] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
              Lớp Mask ánh sáng ({effectiveLayers.length})
            </span>
          </div>
          {effectiveLayers.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedLayerId(null);
                commitLayers([], true);
              }}
              className="text-[10px] font-semibold text-[#F472B6] hover:underline cursor-pointer"
            >
              Xóa hết
            </button>
          )}
        </div>

        {/* Add Layer Chips (tap to stack a new layer!) */}
        <div className="flex flex-wrap gap-1.5">
          {OVERLAY_MASK_EFFECTS.map((ov) => (
            <button
              key={ov.id}
              type="button"
              onClick={() => addOverlayLayer(ov.id)}
              className="inline-flex items-center gap-1 rounded-full border border-[#31394A] bg-[#13161C] hover:border-[#22D3EE] hover:text-[#67E8F9] px-2.5 py-1 text-[10px] font-semibold text-[#E2E8F0] transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#22D3EE]" aria-hidden="true" />
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: ov.dot }}
                aria-hidden="true"
              />
              <span>{ov.label}</span>
            </button>
          ))}
        </div>

        {/* Active Layer Stack List (Reorder Up/Down, Hide/Show, Delete) */}
        {effectiveLayers.length > 0 && (
          <div className="space-y-1.5">
            {effectiveLayers.map((layer, idx) => {
              const meta = OVERLAY_MASK_EFFECTS.find((e) => e.id === layer.effect);
              const selected = activeLayer?.id === layer.id;
              return (
                <div
                  key={layer.id}
                  onClick={() => setSelectedLayerId(layer.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedLayerId(layer.id);
                    }
                  }}
                  className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition-colors cursor-pointer ${
                    selected
                      ? "border-[#22D3EE] bg-[#22D3EE]/12"
                      : "border-[#31394A] bg-[#13161C] hover:border-[#4B566E]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono-tech text-[9px] text-[#98A4B8] shrink-0">
                      #{idx + 1}
                    </span>
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta?.dot ?? "#22D3EE" }}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-[11px] font-semibold truncate ${
                        layer.visible ? "text-[#F8FAFC]" : "text-[#64748B] line-through"
                      }`}
                    >
                      {meta?.label ?? layer.effect}
                    </span>
                    <span className="font-mono-tech text-[9px] text-[#F5A623] shrink-0">
                      {layer.intensity}%
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveLayer(idx, -1);
                      }}
                      title="Đẩy lớp lên trước"
                      aria-label="Đẩy lớp lên"
                      className="p-1 rounded text-[#A8B3C7] hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === effectiveLayers.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveLayer(idx, 1);
                      }}
                      title="Đẩy lớp xuống sau"
                      aria-label="Đẩy lớp xuống"
                      className="p-1 rounded text-[#A8B3C7] hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateLayer(layer.id, { visible: !layer.visible }, true);
                      }}
                      title={layer.visible ? "Ẩn lớp mask" : "Hiện lớp mask"}
                      aria-label={layer.visible ? "Ẩn lớp mask" : "Hiện lớp mask"}
                      className="p-1 rounded text-[#A8B3C7] hover:text-[#67E8F9] hover:bg-white/10 cursor-pointer"
                    >
                      {layer.visible ? (
                        <Eye className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3 h-3" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeLayer(layer.id);
                      }}
                      title="Xóa lớp mask này"
                      aria-label="Xóa lớp mask"
                      className="p-1 rounded text-[#A8B3C7] hover:text-[#F43F5E] hover:bg-[#F43F5E]/15 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Compact Controls for Selected Layer ONLY */}
        {activeLayer && (
          <div className="rounded-xl border border-[#31394A] bg-[#13161C] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-[#67E8F9] truncate">
                Chỉnh lớp: {OVERLAY_MASK_EFFECTS.find((e) => e.id === activeLayer.effect)?.label}
              </span>
              {(activeLayer.x !== 0 || activeLayer.y !== 0 || activeLayer.scale !== 100) && (
                <button
                  type="button"
                  onClick={() => updateLayer(activeLayer.id, { x: 0, y: 0, scale: 100 }, true)}
                  className="inline-flex items-center gap-1 rounded border border-[#3B4457] bg-[#1B1F29] px-1.5 py-0.5 text-[9px] font-semibold text-[#CBD5E1] hover:text-[#F5A623] cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>Căn giữa</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <label htmlFor="mask-layer-intensity" className="text-[#CBD5E1]">
                    Cường độ
                  </label>
                  <span className="font-mono-tech text-[#F472B6] font-semibold">
                    {activeLayer.intensity}%
                  </span>
                </div>
                <input
                  id="mask-layer-intensity"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={activeLayer.intensity}
                  onPointerDown={onStartEdit}
                  onChange={(e) =>
                    updateLayer(activeLayer.id, { intensity: Number(e.target.value) })
                  }
                  style={
                    {
                      "--attr-min": 0,
                      "--attr-max": 100,
                      "--control-value": activeLayer.intensity,
                      "--slider-fill-color": "#F472B6",
                    } as React.CSSProperties
                  }
                  className="studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <label htmlFor="mask-layer-scale" className="text-[#CBD5E1]">
                    Kích cỡ
                  </label>
                  <span className="font-mono-tech text-[#67E8F9] font-semibold">
                    {activeLayer.scale}%
                  </span>
                </div>
                <input
                  id="mask-layer-scale"
                  type="range"
                  min={50}
                  max={180}
                  step={2}
                  value={activeLayer.scale}
                  onPointerDown={onStartEdit}
                  onChange={(e) =>
                    updateLayer(activeLayer.id, { scale: Number(e.target.value) })
                  }
                  style={
                    {
                      "--attr-min": 50,
                      "--attr-max": 180,
                      "--control-value": activeLayer.scale,
                      "--slider-fill-color": "#22D3EE",
                    } as React.CSSProperties
                  }
                  className="studio-slider"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <label htmlFor="mask-layer-x" className="text-[#CBD5E1]">
                    Vị trí Ngang
                  </label>
                  <span className="font-mono-tech text-[#F5A623]">
                    {activeLayer.x > 0 ? `+${activeLayer.x}%` : `${activeLayer.x}%`}
                  </span>
                </div>
                <input
                  id="mask-layer-x"
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={activeLayer.x}
                  onPointerDown={onStartEdit}
                  onChange={(e) => updateLayer(activeLayer.id, { x: Number(e.target.value) })}
                  style={
                    {
                      "--attr-min": -50,
                      "--attr-max": 50,
                      "--control-value": activeLayer.x,
                      "--slider-fill-color": "#F5A623",
                    } as React.CSSProperties
                  }
                  className="studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <label htmlFor="mask-layer-y" className="text-[#CBD5E1]">
                    Vị trí Dọc
                  </label>
                  <span className="font-mono-tech text-[#F5A623]">
                    {activeLayer.y > 0 ? `+${activeLayer.y}%` : `${activeLayer.y}%`}
                  </span>
                </div>
                <input
                  id="mask-layer-y"
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={activeLayer.y}
                  onPointerDown={onStartEdit}
                  onChange={(e) => updateLayer(activeLayer.id, { y: Number(e.target.value) })}
                  style={
                    {
                      "--attr-min": -50,
                      "--attr-max": 50,
                      "--control-value": activeLayer.y,
                      "--slider-fill-color": "#F5A623",
                    } as React.CSSProperties
                  }
                  className="studio-slider"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (standalone) {
    return innerBody;
  }

  return (
    <StudioAccordionSection
      title="Photobooth, Khung & Crop"
      icon={<Camera className="w-3.5 h-3.5 text-[#F472B6]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
      hasEdits={hasEdits || hasCropEdits}
      badge={photobooth.frame !== "none" ? photobooth.frame.toUpperCase() : cropAspect !== "original" ? cropAspect : undefined}
      onReset={() => {
        onReset();
        onResetCrop();
      }}
      disabled={disabled}
    >
      {innerBody}
    </StudioAccordionSection>
  );
}
