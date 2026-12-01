"use client";

import { Upload } from "lucide-react";
import React, { useRef, useState } from "react";

interface MultiUploadZoneProps {
  onUploadFiles: (files: FileList) => void;
  compact?: boolean;
}

export function MultiUploadZone({
  onUploadFiles,
  compact = false,
}: MultiUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onUploadFiles(e.dataTransfer.files);
        }
      }}
      className={`rounded-xl border border-dashed transition-colors ${
        dragActive
          ? "border-[#F5A623] bg-[#F5A623]/10"
          : "border-[#3B4457] bg-[#13161C] hover:border-[#52607A]"
      } ${compact ? "p-2.5" : "p-3.5"}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E222B] hover:bg-[#272D39] border border-[#47536B] text-xs font-semibold text-[#F8FAFC] px-3 py-1.5 transition-colors cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
        <span>Tải ảnh từ máy</span>
      </button>

      {!compact && (
        <p className="mt-2 text-[11px] text-[#98A4B8] text-center">
          Kéo thả JPG, PNG, WEBP, HEIC · Chọn nhiều ảnh cùng lúc
        </p>
      )}
    </div>
  );
}
