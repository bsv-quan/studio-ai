"use client";

import JSZip from "jszip";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_TEMPLATES } from "@/data/default-templates";
import {
  buildPostProcessFromFilter,
  type InstantFilterPreset,
} from "@/data/instant-filters";
import { dataUrlToFile } from "@/data/sample-photos";
import {
  DEFAULT_EXPORT_OPTIONS,
  clonePostProcess,
  createDefaultPostProcess,
  type BatchItem,
  type ExportOptions,
  type PhotoEditSnapshot,
  type PostProcessParams,
} from "@/models/photo.model";
import type { ArtTemplate, CategoryType, FidelityLevel } from "@/models/template.model";
import { apiClient, resolveMediaUrl } from "@/services/api-client";
import { exportPhotoBlob } from "@/services/canvas-engine";

function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 1200, height: 800 });
    img.src = url;
  });
}

function mapTemplateToFallbackLut(templateId: string): PostProcessParams {
  const base = createDefaultPostProcess();
  if (templateId.includes("airy") || templateId.includes("clear-daylight")) {
    return { ...base, lut: "nordic-cool", exposure: 16, shadows: 28, highlights: -8, temperature: -10, vibrance: 8 };
  }
  if (templateId.includes("korean-clean")) {
    return { ...base, exposure: 14, shadows: 22, contrast: 6, vibrance: 6 };
  }
  if (templateId.includes("subject-pop")) {
    return { ...base, clarity: 24, sharpen: 26, contrast: 14, vignette: 32 };
  }
  if (templateId.includes("environmental")) {
    return { ...base, contrast: 10, clarity: 16, vibrance: 14, vignette: 16 };
  }
  if (templateId.includes("food-michelin")) {
    return { ...base, lut: "golden-warm", exposure: -8, contrast: 18, clarity: 22, vignette: 42 };
  }
  if (templateId.includes("food-")) {
    return { ...base, lut: "fuji-velvia", exposure: 8, temperature: 10, vibrance: 18, sharpen: 20 };
  }
  if (templateId.includes("portra")) return { ...base, lut: "kodak-portra", grain: 18, vignette: 18 };
  if (templateId.includes("cyberpunk")) return { ...base, lut: "cyber-neon", contrast: 18, clarity: 22 };
  if (templateId.includes("tokyo")) return { ...base, lut: "teal-orange", contrast: 16, vignette: 24 };
  if (templateId.includes("monochrome")) return { ...base, lut: "leica-mono", contrast: 22, grain: 25 };
  if (templateId.includes("golden")) return { ...base, lut: "golden-warm", exposure: 6, vignette: 15 };
  if (templateId.includes("dark-moody")) return { ...base, lut: "matte-cinema", exposure: -12, contrast: 20, vignette: 42 };
  if (templateId.includes("morning-dew")) return { ...base, lut: "nordic-cool", exposure: 10, highlights: 14 };
  if (templateId.includes("natgeo")) return { ...base, lut: "fuji-velvia", sharpen: 38, clarity: 24 };
  if (templateId.includes("royal")) return { ...base, lut: "golden-warm", contrast: 14, vignette: 35 };
  return { ...base, lut: "golden-warm", contrast: 12, clarity: 16, vignette: 22 };
}

export function useBatchViewModel(templates: ArtTemplate[]) {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeBatchJobId, setActiveBatchJobId] = useState<string | null>(null);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, [stopPolling]);

  const activeItem = items.find((item) => item.id === activeId) ?? items[0] ?? null;

  const findTemplate = useCallback(
    (templateId: string) =>
      templates.find((t) => t.id === templateId) ??
      DEFAULT_TEMPLATES.find((t) => t.id === templateId) ??
      DEFAULT_TEMPLATES[0],
    [templates]
  );

  const addFiles = useCallback(
    async (fileList: FileList | File[], defaultTemplateId: string, fidelity: FidelityLevel) => {
      const incoming = Array.from(fileList).filter((f) =>
        f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/i.test(f.name)
      );
      if (incoming.length === 0) return [];

      const tpl = findTemplate(defaultTemplateId);
      const created: BatchItem[] = await Promise.all(
        incoming.map(async (file, idx) => {
          const objectUrl = URL.createObjectURL(file);
          const dims = await readImageDimensions(objectUrl);
          return {
            id: `local-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            name: file.name,
            originalUrl: objectUrl,
            templateId: tpl.id,
            category: tpl.category,
            fidelity,
            customPrompt: "",
            status: "idle",
            progress: 0,
            width: dims.width,
            height: dims.height,
            postProcess: createDefaultPostProcess(),
          };
        })
      );

      setItems((prev) => [...prev, ...created]);
      setActiveId((prev) => prev ?? created[0]?.id ?? null);
      return created;
    },
    [findTemplate]
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.originalUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.originalUrl);
      }
      const next = prev.filter((i) => i.id !== id);
      setActiveId((current) => (current === id ? next[0]?.id ?? null : current));
      return next;
    });
  }, []);

  const clearAllItems = useCallback(() => {
    stopPolling();
    setItems((prev) => {
      for (const item of prev) {
        if (item.originalUrl.startsWith("blob:")) {
          URL.revokeObjectURL(item.originalUrl);
        }
      }
      return [];
    });
    setActiveId(null);
    setActiveBatchJobId(null);
    setIsProcessingBatch(false);
  }, [stopPolling]);

  const assignTemplateToItem = useCallback(
    (itemId: string, templateId: string) => {
      const tpl = findTemplate(templateId);
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                templateId: tpl.id,
                category: tpl.category as CategoryType,
                fidelity: tpl.default_fidelity,
              }
            : item
        )
      );
    },
    [findTemplate]
  );

  const assignTemplateToAll = useCallback(
    (templateId: string) => {
      const tpl = findTemplate(templateId);
      setItems((prev) =>
        prev.map((item) => ({
          ...item,
          templateId: tpl.id,
          category: tpl.category as CategoryType,
          fidelity: tpl.default_fidelity,
        }))
      );
    },
    [findTemplate]
  );

  const updateItemPostProcess = useCallback(
    (itemId: string, updater: PostProcessParams | ((prev: PostProcessParams) => PostProcessParams)) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          const nextParams =
            typeof updater === "function" ? updater(item.postProcess) : updater;
          return { ...item, postProcess: nextParams };
        })
      );
    },
    []
  );

  const setItemAiOutput = useCallback(
    (itemId: string, outputUrl: string, width: number, height: number, aiEngine: string) => {
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                aiOutputUrl: outputUrl,
                width: width || item.width,
                height: height || item.height,
                aiEngine,
                status: "completed",
                progress: 100,
              }
            : item
        )
      );
    },
    []
  );

  const syncPostProcessToAll = useCallback((sourceParams: PostProcessParams) => {
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        postProcess: clonePostProcess(sourceParams),
      }))
    );
  }, []);

  const applyFilterPresetToItem = useCallback(
    (itemId: string, preset: InstantFilterPreset, intensity = 100) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            activeFilterId: preset.id,
            filterIntensity: intensity,
            postProcess: buildPostProcessFromFilter(preset, intensity, item.postProcess),
          };
        })
      );
    },
    []
  );

  const applyFilterPresetToAll = useCallback(
    (preset: InstantFilterPreset, intensity = 100) => {
      setItems((prev) =>
        prev.map((item) => ({
          ...item,
          activeFilterId: preset.id,
          filterIntensity: intensity,
          postProcess: buildPostProcessFromFilter(preset, intensity, item.postProcess),
        }))
      );
    },
    []
  );

  const clearFilterOnItem = useCallback((itemId: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const fresh = createDefaultPostProcess();
        return {
          ...item,
          activeFilterId: undefined,
          filterIntensity: 100,
          postProcess: {
            ...fresh,
            cropAspect: item.postProcess.cropAspect,
            rotation: item.postProcess.rotation,
            flipH: item.postProcess.flipH,
            flipV: item.postProcess.flipV,
          },
        };
      })
    );
  }, []);

  const restoreItemSnapshot = useCallback((itemId: string, snap: PhotoEditSnapshot) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              postProcess: clonePostProcess(snap.postProcess),
              aiOutputUrl: snap.aiOutputUrl,
              activeFilterId: snap.activeFilterId,
              filterIntensity: snap.filterIntensity ?? 100,
              status: snap.aiOutputUrl ? "completed" : "idle",
              progress: snap.aiOutputUrl ? 100 : 0,
            }
          : item
      )
    );
  }, []);

  const resetItemToOriginal = useCallback((itemId: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              postProcess: createDefaultPostProcess(),
              aiOutputUrl: undefined,
              aiEngine: undefined,
              activeFilterId: undefined,
              filterIntensity: 100,
              status: "idle",
              progress: 0,
              errorMessage: undefined,
            }
          : item
      )
    );
  }, []);

  const processItemsWithAI = useCallback(
    async (options: {
      targetIds: string[];
      defaultTemplateId: string;
      fidelity: FidelityLevel;
      autoSharpen: boolean;
      customPrompt: string;
    }): Promise<{ mode: "server" | "client-fallback"; count: number; engines: string[] }> => {
      const targets = items.filter((item) => options.targetIds.includes(item.id));
      if (targets.length === 0) return { mode: "client-fallback", count: 0, engines: [] };

      setIsProcessingBatch(true);
      setItems((prev) =>
        prev.map((item) =>
          options.targetIds.includes(item.id)
            ? { ...item, status: "queued", progress: 10, errorMessage: undefined }
            : item
        )
      );

      try {
        const filesToUpload: File[] = [];
        const templateMap: Record<string, string> = {};
        for (let i = 0; i < targets.length; i++) {
          const item = targets[i];
          const file = item.file ?? (await dataUrlToFile(item.originalUrl, item.name));
          filesToUpload.push(file);
          templateMap[String(i)] = item.templateId || options.defaultTemplateId;
        }

        const job = await apiClient.uploadAndProcessBatch({
          files: filesToUpload,
          defaultTemplateId: options.defaultTemplateId,
          fidelity: options.fidelity,
          autoSharpen: options.autoSharpen,
          customPrompt: options.customPrompt,
          templateMap,
          batchName: `studio-ai Batch (${targets.length} ảnh)`,
        });

        setActiveBatchJobId(job.id);

        // Link local IDs to server photo IDs in positional order
        const localToServer = new Map<string, string>();
        targets.forEach((localItem, idx) => {
          const serverItem = job.items[idx];
          if (serverItem) localToServer.set(localItem.id, serverItem.id);
        });

        setItems((prev) =>
          prev.map((item) => {
            const serverId = localToServer.get(item.id);
            if (!serverId) return item;
            return { ...item, serverPhotoId: serverId, status: "processing", progress: 25 };
          })
        );

        // Poll server status until finished
        stopPolling();
        let finalEngines: string[] = [];
        await new Promise<void>((resolve) => {
          const poll = async () => {
            try {
              const latest = await apiClient.getBatchStatus(job.id);
              const byServerId = new Map(latest.items.map((s) => [s.id, s]));

              setItems((prev) =>
                prev.map((item) => {
                  if (!item.serverPhotoId) return item;
                  const s = byServerId.get(item.serverPhotoId);
                  if (!s) return item;
                  return {
                    ...item,
                    status: s.status as BatchItem["status"],
                    progress: s.progress,
                    width: s.width || item.width,
                    height: s.height || item.height,
                    aiEngine: s.ai_engine,
                    errorMessage: s.error_message ?? undefined,
                    aiOutputUrl: s.output_url ? resolveMediaUrl(s.output_url) : item.aiOutputUrl,
                  };
                })
              );

              if (
                latest.status === "completed" ||
                latest.status === "failed" ||
                latest.status === "partial"
              ) {
                finalEngines = Array.from(
                  new Set(latest.items.map((s) => s.ai_engine).filter(Boolean))
                );
                stopPolling();
                setIsProcessingBatch(false);
                resolve();
              }
            } catch {
              stopPolling();
              setIsProcessingBatch(false);
              resolve();
            }
          };

          void poll();
          pollTimerRef.current = setInterval(() => {
            void poll();
          }, 900);
        });

        return { mode: "server", count: targets.length, engines: finalEngines };
      } catch {
        // Offline / preview fallback: apply deterministic Studio LUT look locally so UX remains seamless
        setItems((prev) =>
          prev.map((item) => {
            if (!options.targetIds.includes(item.id)) return item;
            return {
              ...item,
              status: "completed",
              progress: 100,
              aiEngine: "client-canvas-preview",
              postProcess: mapTemplateToFallbackLut(item.templateId || options.defaultTemplateId),
            };
          })
        );
        setIsProcessingBatch(false);
        return { mode: "client-fallback", count: targets.length, engines: ["client-canvas-preview"] };
      }
    },
    [items, stopPolling]
  );

  const applyServerSharpen = useCallback(
    async (itemId: string): Promise<boolean> => {
      const target = items.find((i) => i.id === itemId);
      if (!target) return false;

      if (target.serverPhotoId) {
        try {
          const updated = await apiClient.sharpenPhoto(target.serverPhotoId);
          setItems((prev) =>
            prev.map((item) =>
              item.id === itemId
                ? {
                    ...item,
                    aiOutputUrl: updated.output_url
                      ? `${resolveMediaUrl(updated.output_url)}?t=${Date.now()}`
                      : item.aiOutputUrl,
                    width: updated.width || item.width,
                    height: updated.height || item.height,
                  }
                : item
            )
          );
          return true;
        } catch {
          // Fallback to client sharpen bump
        }
      }

      updateItemPostProcess(itemId, (prev) => ({
        ...prev,
        sharpen: Math.min(100, prev.sharpen + 30),
        clarity: Math.min(100, prev.clarity + 12),
      }));
      return false;
    },
    [items, updateItemPostProcess]
  );

  const exportSinglePhoto = useCallback(
    async (
      item: BatchItem,
      options: ExportOptions = DEFAULT_EXPORT_OPTIONS,
      customBaseName?: string
    ) => {
      const sourceUrl = item.aiOutputUrl || item.originalUrl;
      const result = await exportPhotoBlob(sourceUrl, item.postProcess, options);
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      const stem = item.name.replace(/\.[^.]+$/, "");
      const safeCustom = customBaseName
        ?.trim()
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\.+$/, "");
      const downloadName = `${safeCustom || `${stem}_studio-ai`}.${result.ext}`;
      a.href = url;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return { ...result, filename: downloadName };
    },
    []
  );

  const exportAllAsZip = useCallback(
    async (
      options: ExportOptions = DEFAULT_EXPORT_OPTIONS,
      customArchiveName?: string
    ) => {
      if (items.length === 0) return { ext: "jpg", fellBack: false, filename: "" };
      setIsExportingZip(true);
      let usedExt = "jpg";
      let anyFallback = false;
      const safeArchive = customArchiveName
        ?.trim()
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\.+$/, "");
      try {
        const zip = new JSZip();
        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const sourceUrl = item.aiOutputUrl || item.originalUrl;
          const res = await exportPhotoBlob(sourceUrl, item.postProcess, options);
          usedExt = res.ext;
          if (res.fellBack) anyFallback = true;
          const stem = item.name.replace(/\.[^.]+$/, "");
          const entryBase = safeArchive
            ? `${String(idx + 1).padStart(2, "0")}_${safeArchive}`
            : `${String(idx + 1).padStart(2, "0")}_${stem}_studio-ai`;
          zip.file(`${entryBase}.${res.ext}`, res.blob);
        }
        const content = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(content);
        const a = document.createElement("a");
        const zipName = safeArchive
          ? `${safeArchive}.zip`
          : `studio-ai-batch-${items.length}-photos-${usedExt}.zip`;
        a.href = url;
        a.download = zipName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        return { ext: usedExt, fellBack: anyFallback, filename: zipName };
      } finally {
        setIsExportingZip(false);
      }
    },
    [items]
  );

  const completedCount = items.filter((i) => i.status === "completed").length;
  const overallProgress =
    items.length === 0
      ? 0
      : Math.round(items.reduce((acc, item) => acc + item.progress, 0) / items.length);

  return {
    items,
    activeId: activeItem?.id ?? null,
    activeItem,
    activeBatchJobId,
    isProcessingBatch,
    isExportingZip,
    completedCount,
    overallProgress,
    setActiveId,
    addFiles,
    removeItem,
    clearAllItems,
    assignTemplateToItem,
    assignTemplateToAll,
    updateItemPostProcess,
    setItemAiOutput,
    syncPostProcessToAll,
    applyFilterPresetToItem,
    applyFilterPresetToAll,
    clearFilterOnItem,
    restoreItemSnapshot,
    resetItemToOriginal,
    processItemsWithAI,
    applyServerSharpen,
    exportSinglePhoto,
    exportAllAsZip,
  };
}
