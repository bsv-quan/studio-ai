"use client";

import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Download,
  Images,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { useStudio } from "@/context/StudioContext";
import type { BatchJobStatusDTO, ExportFormat, ServerPhotoItemDTO } from "@/models/photo.model";
import { CATEGORY_META, type CategoryType } from "@/models/template.model";
import { apiClient, resolveMediaUrl } from "@/services/api-client";
import { EXPORT_FORMAT_META } from "@/services/canvas-engine";
import { TopHeader } from "@/views/layout/TopHeader";

type PendingDeleteAction =
  | { kind: "server-photo"; id: string; label: string }
  | { kind: "server-batch"; id: string; label: string }
  | { kind: "clear-all-server"; label: string }
  | null;

export default function GalleryPage() {
  const studio = useStudio();
  const router = useRouter();
  const [photos, setPhotos] = useState<ServerPhotoItemDTO[]>([]);
  const [batches, setBatches] = useState<BatchJobStatusDTO[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<CategoryType | "all">("all");
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [backendOnline, setBackendOnline] = useState(studio.backendOnline);
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteAction>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const confirmTitleId = useId();

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const [photoRows, batchRows] = await Promise.all([
        apiClient.listGalleryPhotos(),
        apiClient.listBatches(),
      ]);
      setPhotos(photoRows);
      setBatches(batchRows);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  // Sync native confirmation <dialog>
  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (pendingDelete) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingDelete]);

  // Safari fallback for closedby="any"
  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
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

  const executePendingDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === "server-photo") {
        await apiClient.deletePhoto(pendingDelete.id);
        setPhotos((prev) => prev.filter((p) => p.id !== pendingDelete.id));
        await loadGallery();
        showFeedback(`Đã xóa ảnh "${pendingDelete.label}" khỏi thư viện.`);
      } else if (pendingDelete.kind === "server-batch") {
        await apiClient.deleteBatch(pendingDelete.id);
        await loadGallery();
        showFeedback(`Đã xóa phiên "${pendingDelete.label}" và toàn bộ ảnh trong phiên.`);
      } else if (pendingDelete.kind === "clear-all-server") {
        await apiClient.clearAllBatches();
        setPhotos([]);
        setBatches([]);
        showFeedback("Đã dọn sạch toàn bộ ảnh và phiên cũ trên server.");
      }
      confirmDialogRef.current?.close();
    } catch {
      showFeedback("Không thể xóa — vui lòng kiểm tra kết nối backend.");
    } finally {
      setDeleting(false);
    }
  };

  const filteredSessionItems =
    categoryFilter === "all"
      ? studio.batch.items
      : studio.batch.items.filter((item) => item.category === categoryFilter);

  const filteredPhotos =
    categoryFilter === "all"
      ? photos
      : photos.filter((p) => p.category === categoryFilter);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#0B0C0E] text-[#F5F7FA]">
      <TopHeader backendOnline={backendOnline} health={studio.health} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#242832] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#A6B0C3] mb-1">
              <Link
                href="/"
                className="inline-flex items-center gap-1 hover:text-[#F5A623] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Quay lại phòng tối Studio
                  {studio.batch.items.length > 0
                    ? ` (đang giữ ${studio.batch.items.length} ảnh)`
                    : ""}
                </span>
              </Link>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F5F7FA]">
              Thư viện ảnh <span className="text-[#F5A623]">studio AI</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#A6B0C3] mt-1">
              Quản lý ảnh đang chỉnh, tải xuống hoặc xóa ảnh và các phiên Batch cũ trên server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-[#242832] bg-[#14171D] p-1"
              role="group"
              aria-label="Định dạng file xuất"
            >
              {(["jpeg", "png", "webp", "avif"] as ExportFormat[]).map((fmt) => {
                const active = studio.exportOptions.format === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => studio.updateExportOptions({ format: fmt })}
                    className={`rounded-md px-2 py-1 font-mono-tech text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#F5A623] text-[#0B0C0E]"
                        : "text-[#A6B0C3] hover:text-[#F5F7FA]"
                    }`}
                  >
                    .{EXPORT_FORMAT_META[fmt].ext.toUpperCase()}
                  </button>
                );
              })}
            </div>

            {backendOnline && (batches.length > 0 || photos.length > 0) && (
              <button
                type="button"
                onClick={() =>
                  setPendingDelete({
                    kind: "clear-all-server",
                    label: `${batches.length} phiên Batch & ${photos.length} ảnh đã lưu`,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 hover:bg-[#EF4444]/20 px-3 py-2 text-xs font-medium text-[#FCA5A5] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xóa lịch sử cũ</span>
              </button>
            )}

            <button
              type="button"
              onClick={loadGallery}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#363D4D] bg-[#14171D] hover:border-[#F5A623] px-3 py-2 text-xs font-medium text-[#F5F7FA] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              categoryFilter === "all"
                ? "border-[#F5A623] bg-[#F5A623] text-[#0B0C0E]"
                : "border-[#242832] bg-[#14171D] text-[#A6B0C3] hover:text-[#F5F7FA]"
            }`}
          >
            Tất cả ({studio.batch.items.length + photos.length})
          </button>

          {CATEGORY_META.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? "border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]"
                  : "border-[#242832] bg-[#14171D] text-[#A6B0C3] hover:text-[#F5F7FA]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Active Studio Session Photos (Persistent in-memory across navigation) */}
        {filteredSessionItems.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F5A623]">
                Phiên Studio đang mở ({filteredSessionItems.length} ảnh)
              </h2>
              {studio.batch.items.length > 1 && (
                <button
                  type="button"
                  onClick={() => studio.handleExportZip()}
                  disabled={studio.batch.isExportingZip}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/12 hover:bg-[#22D3EE]/20 text-[#22D3EE] px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Tải bộ phiên (.ZIP · {EXPORT_FORMAT_META[studio.exportOptions.format].ext.toUpperCase()})
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredSessionItems.map((item) => (
                <article
                  key={item.id}
                  className="group rounded-xl overflow-hidden border border-[#F5A623]/35 bg-[#121418] hover:border-[#F5A623] transition-colors flex flex-col"
                >
                  <div className="relative aspect-[4/5] bg-[#08090B] overflow-hidden">
                    <img
                      src={item.aiOutputUrl || item.originalUrl}
                      alt={item.name}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <span className="absolute top-2 left-2 rounded bg-[#F5A623] px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase text-[#0B0C0E]">
                      Đang chỉnh
                    </span>
                    <span className="absolute top-2 right-2 rounded bg-black/75 backdrop-blur-xs px-2 py-0.5 font-mono-tech text-[10px] text-[#22D3EE]">
                      {item.status}
                    </span>
                  </div>

                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F7FA] truncate">{item.name}</p>
                      <p className="font-mono-tech text-[10px] text-[#7B8599] mt-0.5">
                        {item.width}×{item.height} · LUT {item.postProcess.lut}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          studio.batch.setActiveId(item.id);
                          router.push("/");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                        <span>Chỉnh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => studio.batch.exportSinglePhoto(item, studio.exportOptions)}
                        title={`Tải ảnh định dạng .${EXPORT_FORMAT_META[studio.exportOptions.format].ext.toUpperCase()}`}
                        aria-label={`Tải ảnh ${item.name}`}
                        className="p-1.5 rounded-lg border border-[#363D4D] bg-[#181B22] hover:border-[#F5A623] hover:text-[#F5A623] text-[#F5F7FA] transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          studio.batch.removeItem(item.id);
                          showFeedback(`Đã gỡ ảnh "${item.name}" khỏi phiên hiện tại.`);
                        }}
                        title="Xóa ảnh khỏi phiên đang mở"
                        aria-label={`Xóa ảnh ${item.name} khỏi phiên`}
                        className="p-1.5 rounded-lg border border-[#363D4D] bg-[#181B22] hover:border-[#EF4444] hover:text-[#EF4444] text-[#A6B0C3] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Recent Batch Sessions with Server ZIP Download & Delete */}
        {batches.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#7B8599]">
              Các phiên xử lý hàng loạt đã lưu ({batches.length} phiên)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {batches.map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl border border-[#242832] bg-[#121418] p-3.5 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F5F7FA] truncate">{job.name}</p>
                    <p className="font-mono-tech text-[11px] text-[#7B8599] mt-0.5">
                      {job.completed_count}/{job.total_count} ảnh · {job.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={apiClient.getBatchZipUrl(
                        job.id,
                        studio.exportOptions.format === "png"
                          ? "png"
                          : studio.exportOptions.format === "webp"
                            ? "webp"
                            : "jpg",
                        studio.exportOptions.quality
                      )}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/12 hover:bg-[#22D3EE]/22 text-[#22D3EE] px-2.5 py-1.5 text-xs font-semibold transition-colors"
                    >
                      <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        ZIP (
                        {studio.exportOptions.format === "png"
                          ? "PNG"
                          : studio.exportOptions.format === "webp"
                            ? "WEBP"
                            : "JPG"}
                        )
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          kind: "server-batch",
                          id: job.id,
                          label: job.name,
                        })
                      }
                      title="Xóa phiên Batch này và các ảnh thuộc phiên"
                      aria-label={`Xóa phiên ${job.name}`}
                      className="p-1.5 rounded-lg border border-[#363D4D] bg-[#181B22] hover:border-[#EF4444] hover:text-[#EF4444] text-[#A6B0C3] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Server Completed Photos Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[4/5] rounded-xl bg-[#14171D] border border-[#242832] animate-pulse"
              />
            ))}
          </div>
        ) : filteredPhotos.length === 0 && filteredSessionItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#363D4D] bg-[#121418] py-14 px-6 text-center max-w-lg mx-auto">
            <div className="mx-auto mb-3 h-12 w-12 rounded-xl bg-[#F5A623]/12 border border-[#F5A623]/35 flex items-center justify-center text-[#F5A623]">
              <Images className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-[#F5F7FA]">
              {backendOnline
                ? "Chưa có ảnh nào trong thư viện"
                : "Chưa kết nối được Backend FastAPI (:8009)"}
            </h2>
            <p className="mt-1.5 text-xs text-[#A6B0C3] leading-relaxed">
              {backendOnline
                ? "Hãy quay lại phòng tối Studio, tải lên bộ ảnh và nhấn Chạy AI để lưu kết quả vào thư viện."
                : "Khởi động Docker Compose (docker compose up --build) để kích hoạt lưu trữ PostgreSQL và xử lý AI trên server."}
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#F5A623] hover:bg-[#FFB938] text-[#0B0C0E] font-semibold px-4 py-2 text-xs transition-colors"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Mở Phòng tối Studio</span>
            </Link>
          </div>
        ) : filteredPhotos.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#7B8599]">
              Ảnh đã lưu trên Server ({filteredPhotos.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredPhotos.map((photo) => {
                const outUrl = resolveMediaUrl(photo.output_url || photo.original_url);
                return (
                  <article
                    key={photo.id}
                    className="group rounded-xl overflow-hidden border border-[#242832] bg-[#121418] hover:border-[#F5A623]/70 transition-colors flex flex-col"
                  >
                    <div className="relative aspect-[4/5] bg-[#08090B] overflow-hidden">
                      <img
                        src={outUrl}
                        alt={photo.original_filename}
                        className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 rounded bg-black/75 backdrop-blur-xs px-2 py-0.5 font-mono-tech text-[10px] uppercase text-[#F5A623]">
                        {photo.category}
                      </span>
                      <span className="absolute top-2 right-2 rounded bg-black/75 backdrop-blur-xs px-2 py-0.5 font-mono-tech text-[10px] text-[#22D3EE]">
                        {photo.ai_engine}
                      </span>
                    </div>

                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5F7FA] truncate">
                          {photo.original_filename}
                        </p>
                        <p className="font-mono-tech text-[10px] text-[#7B8599] mt-0.5">
                          {photo.width}×{photo.height} · {photo.fidelity}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={outUrl}
                          download={photo.original_filename}
                          className="p-2 rounded-lg border border-[#363D4D] bg-[#181B22] hover:border-[#F5A623] hover:text-[#F5A623] text-[#F5F7FA] transition-colors"
                          title="Tải ảnh"
                          aria-label={`Tải ảnh ${photo.original_filename}`}
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: "server-photo",
                              id: photo.id,
                              label: photo.original_filename,
                            })
                          }
                          title="Xóa ảnh này khỏi server"
                          aria-label={`Xóa ảnh ${photo.original_filename}`}
                          className="p-2 rounded-lg border border-[#363D4D] bg-[#181B22] hover:border-[#EF4444] hover:text-[#EF4444] text-[#A6B0C3] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}
      </main>

      {/* Native Destructive Confirmation Dialog (Cancel focused by default) */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby={confirmTitleId}
        className="studio-dialog"
        onClose={() => {
          const d = confirmDialogRef.current;
          if (d) d.returnValue = "";
          setPendingDelete(null);
        }}
        {...({ closedby: "any" } as Record<string, string>)}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#242832] bg-[#14171D] rounded-t-2xl">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#EF4444]">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
            <h1 id={confirmTitleId} className="text-sm font-bold text-[#F5F7FA] truncate">
              Xác nhận xóa vĩnh viễn
            </h1>
          </div>
          <button
            type="button"
            onClick={() => confirmDialogRef.current?.close()}
            aria-label="Đóng hộp thoại xác nhận"
            className="p-1.5 rounded-lg text-[#A6B0C3] hover:text-[#F5F7FA] hover:bg-[#1E222B] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 text-xs text-[#CBD5E1] leading-relaxed">
          {pendingDelete && (
            <>
              Bạn có chắc muốn xóa{" "}
              <strong className="text-[#F5F7FA]">{pendingDelete.label}</strong>? Dữ liệu trong
              PostgreSQL và file ảnh lưu trên ổ đĩa server sẽ bị xóa vĩnh viễn và không thể hoàn
              tác.
            </>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#242832] bg-[#14171D] rounded-b-2xl flex items-center justify-end gap-2">
          <button
            type="button"
            autoFocus
            disabled={deleting}
            onClick={() => confirmDialogRef.current?.close()}
            className="min-h-[38px] px-4 rounded-lg border border-[#363D4D] bg-[#181B22] hover:bg-[#222733] text-xs font-semibold text-[#F5F7FA] transition-colors cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={executePendingDelete}
            className="min-h-[38px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-xs font-bold text-white disabled:opacity-50 transition-colors cursor-pointer"
          >
            {deleting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{deleting ? "Đang xóa..." : "Xóa vĩnh viễn"}</span>
          </button>
        </div>
      </dialog>

      {/* Gallery Feedback Toast */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full border border-[#363D4D] bg-[#14171D]/95 backdrop-blur-md px-4 py-2 text-xs font-medium text-[#F5F7FA] shadow-2xl"
        >
          {feedback}
        </div>
      )}
    </div>
  );
}
