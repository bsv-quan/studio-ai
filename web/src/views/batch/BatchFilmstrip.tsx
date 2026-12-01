"use client";

import { AlertCircle, CheckCircle2, Clock, Loader2, Plus, Trash2 } from "lucide-react";
import React, { useRef } from "react";
import type { BatchItem } from "@/models/photo.model";
import type { ArtTemplate } from "@/models/template.model";

interface BatchFilmstripProps {
  items: BatchItem[];
  activeId: string | null;
  templates: ArtTemplate[];
  variant: "list" | "ribbon";
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onUploadFiles?: (files: FileList) => void;
}

function StatusIcon({ status }: { status: BatchItem["status"] }) {
  if (status === "completed") {
    return <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />;
  }
  if (status === "processing") {
    return <Loader2 className="w-3.5 h-3.5 text-[#22D3EE] animate-spin" aria-hidden="true" />;
  }
  if (status === "queued") {
    return <Clock className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />;
  }
  if (status === "failed") {
    return <AlertCircle className="w-3.5 h-3.5 text-[#EF4444]" aria-hidden="true" />;
  }
  return null;
}

export function BatchFilmstrip({
  items,
  activeId,
  templates,
  variant,
  onSelect,
  onRemove,
  onUploadFiles,
}: BatchFilmstripProps) {
  const addInputRef = useRef<HTMLInputElement | null>(null);

  const getTemplateName = (id: string) =>
    templates.find((t) => t.id === id)?.name ?? "Studio Preset";

  if (variant === "ribbon") {
    return (
      <div className="shrink-0 h-[86px] border-t border-[#242832] bg-[#101216] px-3 py-2 flex items-center gap-2 overflow-x-auto studio-scroll">
        <input
          ref={addInputRef}
          type="file"
          accept="image/*,.heic"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0 && onUploadFiles) {
              onUploadFiles(e.target.files);
              e.target.value = "";
            }
          }}
        />

        {onUploadFiles && (
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            title="Thêm ảnh vào dải phim Batch"
            aria-label="Thêm ảnh vào Batch"
            className="h-[66px] w-[54px] shrink-0 rounded-lg border border-dashed border-[#363D4D] hover:border-[#F5A623] bg-[#161920] text-[#A6B0C3] hover:text-[#F5A623] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span className="text-[10px] font-medium">Thêm</span>
          </button>
        )}

        {items.map((item, idx) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`group relative h-[66px] w-[86px] shrink-0 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                active
                  ? "border-[#F5A623] shadow-[0_0_16px_rgba(245,166,35,0.3)]"
                  : "border-[#242832] hover:border-[#4B5568]"
              }`}
            >
              <img
                src={item.aiOutputUrl || item.originalUrl}
                alt={item.name}
                className="h-full w-full object-cover"
              />
              <span className="absolute top-1 left-1 rounded bg-black/70 px-1 py-0.5 font-mono-tech text-[9px] text-white">
                {String(idx + 1).padStart(2, "0")}
              </span>
              {item.status !== "idle" && (
                <span className="absolute top-1 right-1 rounded-full bg-black/75 p-0.5">
                  <StatusIcon status={item.status} />
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-1.5 py-0.5 text-[9px] text-[#E5E7EB] truncate text-left">
                {item.name}
              </span>
            </button>
          );
        })}

        {items.length === 0 && (
          <span className="text-xs text-[#98A4B8] px-2">
            Dải phim Batch trống · Bấm + Thêm hoặc kéo thả ảnh vào vùng chỉnh sửa
          </span>
        )}
      </div>
    );
  }

  // Vertical Sidebar Queue List
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-[#242832] bg-[#0D0F13] px-3 py-6 text-center">
        <p className="text-xs font-medium text-[#A6B0C3]">Chưa có ảnh trong hàng đợi</p>
        <p className="text-[11px] text-[#7B8599] mt-1">
          Tải nhiều ảnh cùng lúc để gán mẫu AI chung hoặc riêng từng ảnh.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-1.5" aria-label="Danh sách ảnh Batch">
      {items.map((item, idx) => {
        const active = item.id === activeId;
        return (
          <li key={item.id}>
            <div
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
              role="button"
              tabIndex={0}
              className={`group flex items-center gap-2.5 rounded-xl border p-2 transition-all cursor-pointer ${
                active
                  ? "border-[#F5A623] bg-[#F5A623]/14"
                  : "border-[#31394A] bg-[#1B1F29] hover:border-[#52607A]"
              }`}
            >
              <div className="relative h-12 w-12 shrink-0 rounded-lg overflow-hidden bg-[#08090B] border border-white/10">
                <img
                  src={item.aiOutputUrl || item.originalUrl}
                  alt={item.name}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 font-mono-tech text-[9px] text-[#E5E7EB]">
                  #{idx + 1}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-medium text-[#F5F7FA] truncate">{item.name}</p>
                  <StatusIcon status={item.status} />
                </div>

                <p className="text-[11px] text-[#22D3EE] truncate mt-0.5">
                  {getTemplateName(item.templateId)}
                </p>

                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] text-[#7B8599]">
                    {item.width}×{item.height}
                  </span>
                  {item.status === "processing" ? (
                    <span className="font-mono-tech text-[10px] text-[#22D3EE]">
                      {item.progress}%
                    </span>
                  ) : item.aiEngine ? (
                    <span
                      className={`font-mono-tech text-[9px] rounded px-1 py-0.5 truncate max-w-[110px] ${
                        item.aiEngine.startsWith("openai")
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : "bg-[#F5A623]/15 text-[#F5A623]"
                      }`}
                      title={`Engine đã xử lý: ${item.aiEngine}`}
                    >
                      {item.aiEngine}
                    </span>
                  ) : null}
                </div>

                {item.status === "processing" && (
                  <div className="mt-1 h-1 w-full rounded-full bg-[#242832] overflow-hidden">
                    <div
                      className="h-full bg-[#22D3EE] transition-all duration-300"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(item.id);
                }}
                aria-label={`Xóa ảnh ${item.name}`}
                title="Xóa khỏi Batch"
                className="p-1.5 rounded-md text-[#7B8599] hover:text-[#EF4444] hover:bg-[#EF4444]/10 opacity-70 group-hover:opacity-100 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
