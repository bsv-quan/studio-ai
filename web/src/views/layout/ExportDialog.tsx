"use client";

import { Archive, Check, Download, FileImage, Loader2, RotateCcw, X } from "lucide-react";
import React, { useEffect, useId, useRef, useState } from "react";
import type { BatchItem, ExportFormat, ExportOptions } from "@/models/photo.model";
import { EXPORT_FORMAT_META } from "@/services/canvas-engine";

interface ExportDialogProps {
  open: boolean;
  activeItem: BatchItem | null;
  totalItems: number;
  options: ExportOptions;
  isExportingZip: boolean;
  onChangeOptions: (patch: Partial<ExportOptions>) => void;
  onExportSingle: (customBaseName?: string) => Promise<void>;
  onExportZip: (customArchiveName?: string) => Promise<void>;
  onClose: () => void;
}

const FORMAT_LIST: ExportFormat[] = ["jpeg", "png", "webp", "avif"];

const RESOLUTION_PRESETS: { value: number; label: string; sub: string }[] = [
  { value: 4096, label: "Gốc (Tối đa)", sub: "≤ 4096px" },
  { value: 2400, label: "Studio HD", sub: "2400px" },
  { value: 1920, label: "Mạng xã hội", sub: "1920px" },
  { value: 1200, label: "Web nhẹ", sub: "1200px" },
];

export function ExportDialog({
  open,
  activeItem,
  totalItems,
  options,
  isExportingZip,
  onChangeOptions,
  onExportSingle,
  onExportZip,
  onClose,
}: ExportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const defaultBaseName = activeItem
    ? `${activeItem.name.replace(/\.[^.]+$/, "")}_studio-ai`
    : "studio-ai-photo";
  const [fileBaseName, setFileBaseName] = useState(defaultBaseName);

  // Sync default filename when dialog opens or active photo changes
  useEffect(() => {
    if (open) {
      setFileBaseName(defaultBaseName);
    }
  }, [open, defaultBaseName]);

  // Sync React open prop to native <dialog>.showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any" light-dismiss (requires pointerdown & pointerup outside rect)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const currentMeta = EXPORT_FORMAT_META[options.format];
  const sanitizedBaseName = fileBaseName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\.+$/, "");
  const effectiveBaseName = sanitizedBaseName || defaultBaseName;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="studio-dialog"
      onClose={() => {
        const dialog = dialogRef.current;
        if (dialog) dialog.returnValue = "";
        onClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#242832] bg-[#14171D] rounded-t-2xl">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F5A623]/15 text-[#F5A623]">
            <FileImage className="w-4 h-4" aria-hidden="true" />
          </span>
          <h1 id={titleId} className="text-sm font-bold text-[#F5F7FA] truncate">
            Xuất ảnh · Chọn định dạng file
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Đóng hộp thoại xuất ảnh"
          className="p-1.5 rounded-lg text-[#A6B0C3] hover:text-[#F5F7FA] hover:bg-[#1E222B] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4 overflow-y-auto studio-scroll">
        {/* Format Cards */}
        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#A6B0C3] mb-2">
            Định dạng tập tin
          </span>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Chọn định dạng ảnh xuất">
            {FORMAT_LIST.map((fmt) => {
              const meta = EXPORT_FORMAT_META[fmt];
              const selected = options.format === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  autoFocus={selected}
                  onClick={() => onChangeOptions({ format: fmt })}
                  className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                    selected
                      ? "border-[#F5A623] bg-[#F5A623]/14 shadow-[0_0_16px_rgba(245,166,35,0.16)]"
                      : "border-[#242832] bg-[#0D0F13] hover:border-[#3A4152]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-[#F5F7FA]">{meta.label}</span>
                    {selected ? (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#F5A623] text-[#0B0C0E]">
                        <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="font-mono-tech text-[9px] text-[#7B8599]">
                        {meta.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[10px] text-[#A6B0C3] leading-snug">{meta.hint}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality Slider (for lossy formats JPEG, WebP, AVIF) */}
        {currentMeta.lossy ? (
          <div className="rounded-xl border border-[#242832] bg-[#0D0F13] p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="export-quality-slider" className="text-xs font-medium text-[#CBD5E1]">
                Chất lượng nén ({currentMeta.ext.toUpperCase()})
              </label>
              <span className="font-mono-tech text-xs font-semibold text-[#F5A623]">
                {options.quality}%
              </span>
            </div>
            <input
              id="export-quality-slider"
              type="range"
              min={60}
              max={100}
              step={1}
              value={options.quality}
              aria-valuetext={`${options.quality}%`}
              onChange={(e) => onChangeOptions({ quality: Number(e.target.value) })}
              style={
                {
                  "--attr-min": 60,
                  "--attr-max": 100,
                  "--control-value": options.quality,
                } as React.CSSProperties
              }
              className="studio-slider"
            />
            <div className="flex justify-between font-mono-tech text-[10px] text-[#7B8599]">
              <span>60% (Nhẹ nhất)</span>
              <span>95% (Khuyên dùng)</span>
              <span>100%</span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#22D3EE]/30 bg-[#22D3EE]/8 px-3 py-2 text-[11px] text-[#A6B0C3]">
            Định dạng <strong className="text-[#22D3EE]">PNG</strong> xuất ảnh không nén mất dữ
            liệu (Lossless 100%).
          </div>
        )}

        {/* Resolution / Max Edge */}
        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#A6B0C3] mb-2">
            Độ phân giải (cạnh dài tối đa)
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {RESOLUTION_PRESETS.map((res) => {
              const active = options.maxEdge === res.value;
              return (
                <button
                  key={res.value}
                  type="button"
                  onClick={() => onChangeOptions({ maxEdge: res.value })}
                  className={`rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                    active
                      ? "border-[#22D3EE] bg-[#22D3EE]/15 text-[#F5F7FA]"
                      : "border-[#242832] bg-[#0D0F13] text-[#A6B0C3] hover:border-[#3A4152]"
                  }`}
                >
                  <div className="text-[11px] font-semibold leading-tight">{res.label}</div>
                  <div className="font-mono-tech text-[9px] text-[#7B8599] mt-0.5">{res.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Output Filename */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="export-filename-input"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#A6B0C3]"
            >
              Tên file xuất
            </label>
            {fileBaseName !== defaultBaseName && (
              <button
                type="button"
                onClick={() => setFileBaseName(defaultBaseName)}
                className="inline-flex items-center gap-1 text-[10px] text-[#7B8599] hover:text-[#F5A623] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Mặc định</span>
              </button>
            )}
          </div>
          <div className="flex items-center rounded-lg border border-[#363D4D] bg-[#08090B] focus-within:border-[#F5A623] overflow-hidden">
            <input
              id="export-filename-input"
              type="text"
              value={fileBaseName}
              onChange={(e) => setFileBaseName(e.target.value)}
              placeholder={defaultBaseName}
              spellCheck={false}
              className="flex-1 min-w-0 bg-transparent px-3 py-2 font-mono-tech text-[#F5F7FA] placeholder:text-[#636C7E] focus:outline-none"
            />
            <span className="shrink-0 px-2.5 py-2 border-l border-[#242832] bg-[#14171D] font-mono-tech text-xs font-semibold text-[#F5A623] select-none">
              .{currentMeta.ext}
            </span>
          </div>
          <p className="font-mono-tech text-[10px] text-[#7B8599] truncate">
            Lưu thành: {effectiveBaseName}.{currentMeta.ext}
            {totalItems > 1 ? ` (hoặc ${effectiveBaseName}.zip)` : ""}
          </p>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-4 py-3 border-t border-[#242832] bg-[#14171D] rounded-b-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <button
          type="button"
          disabled={!activeItem}
          onClick={async () => {
            await onExportSingle(effectiveBaseName);
            dialogRef.current?.close();
          }}
          className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] font-bold text-xs shadow-[0_0_20px_rgba(245,166,35,0.28)] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Xuất ảnh này (.{currentMeta.ext.toUpperCase()})</span>
        </button>

        {totalItems > 1 && (
          <button
            type="button"
            disabled={isExportingZip}
            onClick={async () => {
              await onExportZip(
                fileBaseName !== defaultBaseName ? effectiveBaseName : undefined
              );
              dialogRef.current?.close();
            }}
            className="min-h-[42px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#22D3EE]/45 bg-[#22D3EE]/12 hover:bg-[#22D3EE]/22 text-[#22D3EE] font-semibold text-xs disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isExportingZip ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Archive className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Xuất {totalItems} ảnh (.ZIP)</span>
          </button>
        )}
      </div>
    </dialog>
  );
}
