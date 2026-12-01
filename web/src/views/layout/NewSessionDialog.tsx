"use client";

import { FilePlus2, FolderUp, RotateCcw, ShieldCheck, X } from "lucide-react";
import React, { useEffect, useId, useRef } from "react";

interface NewSessionDialogProps {
  open: boolean;
  totalItems: number;
  onConfirmClear: () => void;
  onConfirmAndUpload: (files: FileList) => void;
  onClose: () => void;
}

export function NewSessionDialog({
  open,
  totalItems,
  onConfirmClear,
  onConfirmAndUpload,
  onClose,
}: NewSessionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari light-dismiss fallback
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
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby="any"
      onClose={onClose}
      className="m-auto w-[min(440px,92vw)] rounded-2xl border border-[#3B4457] bg-[#161922] text-[#F8FAFC] p-0 shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-xs"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.heic"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onConfirmAndUpload(e.target.files);
            e.target.value = "";
            onClose();
          }
        }}
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#31394A] px-4 py-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5A623]/20 text-[#F5A623]">
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id={titleId} className="text-sm font-bold text-[#F8FAFC]">
              Tạo mới
            </h2>
            <p className="text-[11px] text-[#A8B3C7]">
              Reset toàn bộ phòng tối & bắt đầu đợt ảnh mới
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại"
          className="p-1.5 rounded-lg text-[#A8B3C7] hover:text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3.5">
        <p className="text-xs text-[#CBD5E1] leading-relaxed">
          Phiên hiện tại đang có{" "}
          <strong className="text-[#F5A623]">{totalItems} ảnh</strong>. Tạo mới sẽ xóa danh
          sách ảnh đang làm việc, lịch sử hoàn tác, kết quả AI Review và đưa toàn bộ thanh chỉnh về
          mặc định.
        </p>

        <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-2.5 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[11px] text-[#D1FAE5] leading-snug">
            Các ảnh đã xử lý AI trước đó vẫn được giữ nguyên trong tab{" "}
            <strong className="text-white">Thư viện</strong> (chỉ làm sạch không gian làm việc hiện
            tại).
          </p>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] font-bold py-2.5 px-3 text-xs shadow-[0_0_20px_rgba(245,166,35,0.25)] transition-colors cursor-pointer"
          >
            <FolderUp className="w-4 h-4" aria-hidden="true" />
            <span>Tạo mới & chọn ảnh ngay</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onConfirmClear();
              onClose();
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#47536B] bg-[#1F2430] hover:border-[#22D3EE] hover:text-[#67E8F9] text-[#F8FAFC] font-semibold py-2.5 px-3 text-xs transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tạo mới trống (Xóa danh sách hiện tại)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl py-2 text-xs font-medium text-[#A8B3C7] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            Hủy, tiếp tục sửa phiên hiện tại
          </button>
        </div>
      </div>
    </dialog>
  );
}
