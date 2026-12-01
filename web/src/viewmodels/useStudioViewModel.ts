"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_TEMPLATES } from "@/data/default-templates";
import {
  INSTANT_FILTER_PRESETS,
  type InstantFilterPreset,
} from "@/data/instant-filters";
import {
  DEFAULT_EXPORT_OPTIONS,
  DEFAULT_POST_PROCESS,
  DEFAULT_RETOUCH_PARAMS,
  buildLandmarksForFace,
  createDefaultFaceMakeup,
  createDefaultPostProcess,
  ensureFaceLandmarks,
  hasFaceMakeupEdits,
  rotateFaceWithLandmarks,
  type BlurKindType,
  type DeblurResponseDTO,
  type DeblurScopeType,
  type DetectedFaceDTO,
  type ExportOptions,
  type FaceAngleMode,
  type FaceMakeupConfig,
  type FacePartKey,
  type HealthStatusDTO,
  type InpaintModeType,
  type PhotoEditSnapshot,
  type PhotoReviewDTO,
  type PostProcessParams,
  type RetouchParams,
  type ReviewFocusType,
  type StudioWorkspaceMode,
} from "@/models/photo.model";
import { dataUrlToFile } from "@/data/sample-photos";
import type {
  ArtTemplate,
  CategoryFilter,
  FidelityFilter,
  FidelityLevel,
  PromptConfig,
} from "@/models/template.model";
import { apiClient, resolveMediaUrl } from "@/services/api-client";
import { useBatchViewModel } from "./useBatchViewModel";
import { useEditorViewModel } from "./useEditorViewModel";

export interface StudioToast {
  id: string;
  message: string;
  tone: "info" | "success" | "warning";
}

export function useStudioViewModel() {
  const [workspaceMode, setWorkspaceModeState] = useState<StudioWorkspaceMode>("editor");
  const [modeChooserOpen, setModeChooserOpen] = useState<boolean>(false);
  const [templates, setTemplates] = useState<ArtTemplate[]>(DEFAULT_TEMPLATES);

  // Restore saved workspace mode & open the 3-mode launcher on fresh web open
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("studio-ai-workspace-mode");
      if (saved === "easy" || saved === "ai" || saved === "editor") {
        setWorkspaceModeState(saved);
      }
      const chosenThisSession = window.sessionStorage.getItem("studio-ai-mode-chosen");
      if (!chosenThisSession) {
        setModeChooserOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setWorkspaceMode = useCallback((mode: StudioWorkspaceMode) => {
    setWorkspaceModeState(mode);
    try {
      window.localStorage.setItem("studio-ai-workspace-mode", mode);
      window.sessionStorage.setItem("studio-ai-mode-chosen", "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const dismissModeChooser = useCallback(() => {
    setModeChooserOpen(false);
    try {
      window.sessionStorage.setItem("studio-ai-mode-chosen", "1");
    } catch {
      // Ignore storage errors
    }
  }, []);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [fidelityFilter, setFidelityFilter] = useState<FidelityFilter>("all");
  const [templateSearch, setTemplateSearch] = useState<string>("");
  const [health, setHealth] = useState<HealthStatusDTO | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [toast, setToast] = useState<StudioToast | null>(null);
  const [isSharpening, setIsSharpening] = useState<boolean>(false);
  const [exportOptions, setExportOptions] = useState<ExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [reviewFocus, setReviewFocus] = useState<ReviewFocusType>("overall");
  const [reviewsByPhotoId, setReviewsByPhotoId] = useState<Record<string, PhotoReviewDTO>>({});
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [isInpainting, setIsInpainting] = useState<boolean>(false);

  // Face, Makeup & Body Retouch state (Zero-Hallucination deterministic CV)
  const [retouchParams, setRetouchParams] = useState<RetouchParams>(DEFAULT_RETOUCH_PARAMS);
  const [detectedFacesByPhotoId, setDetectedFacesByPhotoId] = useState<
    Record<string, DetectedFaceDTO[]>
  >({});
  const detectedFacesRef = useRef<Record<string, DetectedFaceDTO[]>>({});
  useEffect(() => {
    detectedFacesRef.current = detectedFacesByPhotoId;
  }, [detectedFacesByPhotoId]);
  const [showFaceOverlay, setShowFaceOverlay] = useState<boolean>(false);
  const [selectedFaceIndex, setSelectedFaceIndex] = useState<number>(0);
  const [autoApplyRetouch, setAutoApplyRetouch] = useState<boolean>(true);
  const [isDetectingFaces, setIsDetectingFaces] = useState<boolean>(false);
  const [isRetouching, setIsRetouching] = useState<boolean>(false);
  const retouchBaseRef = useRef<Record<string, string>>({});
  const retouchSeqRef = useRef<number>(0);

  // Subject-Locked AI Background Swap & AI Deblur state
  const [isReplacingBg, setIsReplacingBg] = useState<boolean>(false);
  const [isDeblurring, setIsDeblurring] = useState<boolean>(false);
  const [lastDeblurInfo, setLastDeblurInfo] = useState<DeblurResponseDTO | null>(null);
  const [openSharpenBrushTick, setOpenSharpenBrushTick] = useState<number>(0);

  const updateExportOptions = useCallback((patch: Partial<ExportOptions>) => {
    setExportOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const [promptConfig, setPromptConfig] = useState<PromptConfig>({
    templateId: DEFAULT_TEMPLATES[0].id,
    category: "portrait",
    fidelity: "high",
    customPrompt: "",
    autoSharpen: true,
    applyToAll: true,
  });

  const notify = useCallback((message: string, tone: StudioToast["tone"] = "info") => {
    const id = `${Date.now()}`;
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3600);
  }, []);

  // Load templates & backend health non-blockingly on mount
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const [healthRes, tplRes] = await Promise.all([
          apiClient.checkHealth(),
          apiClient.listTemplates(),
        ]);
        if (!active) return;
        setHealth(healthRes);
        setBackendOnline(true);
        if (tplRes.length > 0) {
          setTemplates(tplRes);
        }
      } catch {
        if (!active) return;
        setBackendOnline(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const batch = useBatchViewModel(templates);

  // Updates global body params AND writes per-face makeup into the currently selected face!
  const updateRetouchParams = useCallback(
    (patch: Partial<RetouchParams>) => {
      setRetouchParams((prev) => ({ ...prev, ...patch }));

      const itemId = batch.activeItem?.id;
      if (!itemId) return;
      const faces = detectedFacesRef.current[itemId] ?? [];
      if (faces.length === 0) return;

      const faceMakeupKeys: (keyof FaceMakeupConfig)[] = [
        "skinSmooth",
        "faceBrighten",
        "faceSlim",
        "eyeEnhance",
        "lipTint",
        "lipColor",
        "blush",
        "blushColor",
        "eyeMakeup",
        "contourHighlight",
        "browDefine",
        "browShape",
        "browColor",
        "browThickness",
        "browArch",
      ];
      const faceMakeupPatch: Partial<FaceMakeupConfig> = {};
      let hasFaceKey = false;
      for (const k of faceMakeupKeys) {
        if (k in patch) {
          (faceMakeupPatch as Record<string, unknown>)[k] = patch[k];
          hasFaceKey = true;
        }
      }
      if (!hasFaceKey) return;

      const safeIdx = Math.max(0, Math.min(selectedFaceIndex, faces.length - 1));
      const nextList = faces.map((raw, idx) => {
        if (idx !== safeIdx) return raw;
        const full = ensureFaceLandmarks(raw);
        return {
          ...full,
          makeup: { ...full.makeup, ...faceMakeupPatch },
        };
      });
      detectedFacesRef.current = { ...detectedFacesRef.current, [itemId]: nextList };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [itemId]: nextList }));
    },
    [batch.activeItem?.id, selectedFaceIndex]
  );

  const currentSnapshot = useMemo<PhotoEditSnapshot>(
    () => ({
      postProcess: batch.activeItem?.postProcess ?? DEFAULT_POST_PROCESS,
      aiOutputUrl: batch.activeItem?.aiOutputUrl,
      activeFilterId: batch.activeItem?.activeFilterId,
      filterIntensity: batch.activeItem?.filterIntensity ?? 100,
    }),
    [batch.activeItem]
  );

  const commitActiveParams = useCallback(
    (next: PostProcessParams) => {
      if (!batch.activeItem) return;
      batch.updateItemPostProcess(batch.activeItem.id, next);
    },
    [batch]
  );

  const restoreActiveSnapshot = useCallback(
    (snap: PhotoEditSnapshot) => {
      if (!batch.activeItem) return;
      batch.restoreItemSnapshot(batch.activeItem.id, snap);
    },
    [batch]
  );

  const editor = useEditorViewModel(
    batch.activeItem?.id ?? null,
    currentSnapshot,
    commitActiveParams,
    restoreActiveSnapshot
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: templates.length,
      portrait: 0,
      street: 0,
      botanical: 0,
      wildlife: 0,
      food: 0,
    };
    for (const tpl of templates) {
      counts[tpl.category] = (counts[tpl.category] ?? 0) + 1;
    }
    return counts;
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return templates.filter((t) => {
      if (activeCategory !== "all" && t.category !== activeCategory) return false;
      if (fidelityFilter !== "all" && t.default_fidelity !== fidelityFilter) return false;
      if (q) {
        const haystack = `${t.name} ${t.subtitle} ${t.description} ${t.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [templates, activeCategory, fidelityFilter, templateSearch]);

  const resetTemplateFilters = useCallback(() => {
    setActiveCategory("all");
    setFidelityFilter("all");
    setTemplateSearch("");
  }, []);

  const selectedTemplate = useMemo(
    () =>
      templates.find((t) => t.id === (batch.activeItem?.templateId ?? promptConfig.templateId)) ??
      templates[0],
    [templates, batch.activeItem?.templateId, promptConfig.templateId]
  );

  const selectTemplate = useCallback(
    (template: ArtTemplate, applyToBatch = false) => {
      setActiveCategory((prev) => (prev === "all" ? "all" : template.category));
      setPromptConfig((prev) => ({
        ...prev,
        templateId: template.id,
        category: template.category,
        fidelity: template.default_fidelity,
      }));

      if (applyToBatch) {
        batch.assignTemplateToAll(template.id);
        notify(`Đã gán mẫu "${template.name}" cho toàn bộ ${batch.items.length} ảnh`, "success");
      } else if (batch.activeItem) {
        batch.assignTemplateToItem(batch.activeItem.id, template.id);
        notify(`Đã chọn mẫu "${template.name}" cho ảnh hiện tại`, "info");
      }
    },
    [batch, notify]
  );

  const handleUploadFiles = useCallback(
    async (files: FileList | File[]) => {
      const added = await batch.addFiles(files, promptConfig.templateId, promptConfig.fidelity);
      if (added.length > 0) {
        notify(`Đã thêm ${added.length} ảnh vào phòng tối Studio`, "success");
      }
    },
    [batch, notify, promptConfig.fidelity, promptConfig.templateId]
  );

  const handleResetToOriginal = useCallback(() => {
    if (!batch.activeItem) return;
    editor.snapshotHistory();
    delete retouchBaseRef.current[batch.activeItem.id];
    batch.resetItemToOriginal(batch.activeItem.id);
    setRetouchParams(DEFAULT_RETOUCH_PARAMS);
    setShowFaceOverlay(false);
    editor.resetViewTransform();
    notify("Đã khôi phục hoàn toàn về ảnh gốc ban đầu (bấm ⌘Z để hoàn tác)", "info");
  }, [batch, editor, notify]);

  const handleNewSession = useCallback(() => {
    retouchBaseRef.current = {};
    batch.clearAllItems();
    editor.clearHistory();
    editor.resetViewTransform();
    editor.setCropToolOpen(false);
    editor.setViewMode("split");
    setReviewsByPhotoId({});
    setDetectedFacesByPhotoId({});
    setShowFaceOverlay(false);
    setRetouchParams(DEFAULT_RETOUCH_PARAMS);
    setPromptConfig((prev) => ({
      ...prev,
      customPrompt: "",
    }));
    notify("Đã tạo mới — sẵn sàng tải ảnh lên!", "success");
  }, [batch, editor, notify]);

  const handleRunAI = useCallback(
    async (scope: "active" | "all" = promptConfig.applyToAll ? "all" : "active") => {
      if (batch.items.length === 0) {
        notify("Vui lòng tải ảnh lên trước.", "warning");
        return;
      }

      const targetIds =
        scope === "all"
          ? batch.items.map((i) => i.id)
          : batch.activeItem
            ? [batch.activeItem.id]
            : [];

      if (targetIds.length === 0) return;

      if (batch.activeItem && targetIds.includes(batch.activeItem.id)) {
        editor.snapshotHistory();
      }

      const result = await batch.processItemsWithAI({
        targetIds,
        defaultTemplateId: promptConfig.templateId,
        fidelity: promptConfig.fidelity,
        autoSharpen: promptConfig.autoSharpen,
        customPrompt: promptConfig.customPrompt,
      });

      if (result.mode === "server") {
        const openaiEngine = result.engines.find((e) => e.startsWith("openai"));
        if (openaiEngine) {
          notify(
            `Hoàn tất biến đổi AI thật (${openaiEngine}) cho ${result.count} ảnh!`,
            "success"
          );
        } else if (health?.ai_mode === "openai") {
          notify(
            `OpenAI trả lỗi và đã fallback sang Studio Local Filter (${result.count} ảnh) — xem log server để kiểm tra.`,
            "warning"
          );
        } else {
          notify(
            `Hoàn tất xử lý ${result.count} ảnh bằng Studio Local Engine (OpenCV).`,
            "info"
          );
        }
      } else {
        notify(
          `Đã áp dụng giả lập màu Studio cho ${result.count} ảnh (Chế độ Offline Preview)`,
          "info"
        );
      }
    },
    [batch, editor, health?.ai_mode, notify, promptConfig]
  );

  const handleSyncBatchSettings = useCallback(() => {
    if (!batch.activeItem || batch.items.length < 2) {
      notify("Cần ít nhất 2 ảnh trong Batch để đồng bộ thông số hậu kì.", "warning");
      return;
    }
    batch.syncPostProcessToAll(batch.activeItem.postProcess);
    notify(`Đã đồng bộ toàn bộ thông số hậu kì cho ${batch.items.length} ảnh!`, "success");
  }, [batch, notify]);

  const handleApplyFilter = useCallback(
    (preset: InstantFilterPreset, intensity = 100) => {
      if (!batch.activeItem) {
        notify("Vui lòng chọn hoặc tải ảnh lên trước để gắn Filter.", "warning");
        return;
      }
      editor.snapshotHistory();
      batch.applyFilterPresetToItem(batch.activeItem.id, preset, intensity);
      notify(`Đã gắn Filter "${preset.name}" tức thì — bạn có thể kéo chỉnh tay thêm!`, "success");
    },
    [batch, editor, notify]
  );

  const handleApplyFilterAll = useCallback(
    (preset: InstantFilterPreset, intensity = 100) => {
      if (batch.items.length === 0) {
        notify("Chưa có ảnh trong Batch để áp dụng Filter.", "warning");
        return;
      }
      editor.snapshotHistory();
      batch.applyFilterPresetToAll(preset, intensity);
      notify(`Đã gắn Filter "${preset.name}" cho toàn bộ ${batch.items.length} ảnh!`, "success");
    },
    [batch, editor, notify]
  );

  const handleChangeFilterIntensity = useCallback(
    (intensity: number) => {
      if (!batch.activeItem?.activeFilterId) return;
      const preset = INSTANT_FILTER_PRESETS.find((p) => p.id === batch.activeItem?.activeFilterId);
      if (!preset) return;
      batch.applyFilterPresetToItem(batch.activeItem.id, preset, intensity);
    },
    [batch]
  );

  const handleClearFilter = useCallback(() => {
    if (!batch.activeItem) return;
    editor.snapshotHistory();
    batch.clearFilterOnItem(batch.activeItem.id);
    notify("Đã gỡ Filter và đưa màu ảnh về nguyên bản", "info");
  }, [batch, editor, notify]);

  const activeReview = batch.activeItem ? reviewsByPhotoId[batch.activeItem.id] ?? null : null;
  const activeDetectedFaces = batch.activeItem
    ? detectedFacesByPhotoId[batch.activeItem.id] ?? []
    : [];

  // Merge currently selected face's individual makeup with global body retouch params
  const activeFaceRetouchParams = useMemo<RetouchParams>(() => {
    if (activeDetectedFaces.length === 0) return retouchParams;
    const safeIdx = Math.max(0, Math.min(selectedFaceIndex, activeDetectedFaces.length - 1));
    const face = ensureFaceLandmarks(activeDetectedFaces[safeIdx]);
    return {
      ...retouchParams,
      ...face.makeup,
    };
  }, [activeDetectedFaces, retouchParams, selectedFaceIndex]);

  const handleRunPhotoReview = useCallback(
    async (focusOverride?: ReviewFocusType) => {
      if (!batch.activeItem) {
        notify("Vui lòng chọn hoặc tải ảnh lên trước khi phân tích AI Review.", "warning");
        return;
      }
      const focusToUse = focusOverride ?? reviewFocus;
      setIsReviewing(true);
      try {
        const item = batch.activeItem;
        const file = item.file ?? (await dataUrlToFile(item.originalUrl, item.name));
        const review = await apiClient.reviewPhoto(file, focusToUse);
        setReviewsByPhotoId((prev) => ({ ...prev, [item.id]: review }));
        notify(
          `AI Review hoàn tất (${review.overall_score}/100 · ${review.engine})!`,
          "success"
        );
      } catch {
        notify("Không thể kết nối API AI Review trên backend (:8009).", "warning");
      } finally {
        setIsReviewing(false);
      }
    },
    [batch.activeItem, notify, reviewFocus]
  );

  const handleApplyReviewSliders = useCallback(
    (review: PhotoReviewDTO) => {
      if (!batch.activeItem) return;
      editor.snapshotHistory();
      const s = review.recommended_sliders;
      batch.updateItemPostProcess(batch.activeItem.id, (prev) => ({
        ...createDefaultPostProcess(),
        cropAspect: prev.cropAspect,
        rotation: prev.rotation,
        flipH: prev.flipH,
        flipV: prev.flipV,
        exposure: s.exposure,
        contrast: s.contrast,
        highlights: s.highlights,
        shadows: s.shadows,
        whites: s.whites,
        blacks: s.blacks,
        temperature: s.temperature,
        tint: s.tint,
        vibrance: s.vibrance,
        saturation: s.saturation,
        clarity: s.clarity,
        sharpen: s.sharpen,
        vignette: s.vignette,
      }));
      notify("Đã áp dụng bộ thông số Lightroom do AI Review đề xuất!", "success");
    },
    [batch, editor, notify]
  );

  const handleApplyReviewFilter = useCallback(
    (review: PhotoReviewDTO) => {
      if (!review.recommended_filter_id) return;
      const preset = INSTANT_FILTER_PRESETS.find((f) => f.id === review.recommended_filter_id);
      if (preset) {
        handleApplyFilter(preset, 100);
      }
    },
    [handleApplyFilter]
  );

  const handleSendReviewToAI = useCallback(
    (review: PhotoReviewDTO) => {
      if (review.recommended_template_id) {
        const tpl = templates.find((t) => t.id === review.recommended_template_id);
        if (tpl) selectTemplate(tpl, false);
      }
      setPromptConfig((prev) => ({
        ...prev,
        customPrompt: review.suggested_ai_prompt,
      }));
      notify("Đã điền Prompt AI & mẫu gợi ý sang tab AI Studio!", "success");
    },
    [notify, selectTemplate, templates]
  );

  const handleRunInpaint = useCallback(
    async (maskBlob: Blob, mode: InpaintModeType, prompt: string): Promise<boolean> => {
      if (!batch.activeItem) return false;
      setIsInpainting(true);
      try {
        const item = batch.activeItem;
        editor.snapshotHistory();
        const sourceUrl = item.aiOutputUrl || item.originalUrl;
        const sourceFile = await dataUrlToFile(sourceUrl, item.name);
        const res = await apiClient.inpaintPhoto({
          image: sourceFile,
          mask: maskBlob,
          mode,
          prompt,
          filename: item.name,
        });
        const outputUrl = `${resolveMediaUrl(res.output_url)}?t=${Date.now()}`;
        batch.setItemAiOutput(item.id, outputUrl, res.width, res.height, res.engine);
        editor.setViewMode("split");
        notify(
          mode === "fill"
            ? `Đã bổ sung chi tiết AI (${res.engine}) — chỉ thay đổi đúng vùng vẽ!`
            : `Đã xóa vật thể thừa (${res.engine}) — giữ nguyên 100% cấu trúc ảnh ngoài vùng vẽ!`,
          "success"
        );
        return true;
      } catch (err) {
        notify(
          err instanceof Error && err.message
            ? `Không thể xử lý xóa/bổ sung AI: ${err.message}`
            : "Lỗi kết nối API Xóa/Bổ sung AI (:8009).",
          "warning"
        );
        return false;
      } finally {
        setIsInpainting(false);
      }
    },
    [batch, editor, notify]
  );

  const hasAnyRetouchChange = (p: RetouchParams, faces: DetectedFaceDTO[] = []) => {
    const bodyOrGlobal =
      p.skinSmooth > 0 ||
      p.faceBrighten > 0 ||
      p.faceSlim > 0 ||
      p.eyeEnhance > 0 ||
      p.waistSlim > 0 ||
      p.armSlim > 0 ||
      p.legLengthen > 0 ||
      p.lipTint > 0 ||
      p.blush > 0 ||
      p.eyeMakeup > 0 ||
      p.contourHighlight > 0 ||
      p.browDefine > 0;
    if (bodyOrGlobal) return true;
    return faces.some((f) => hasFaceMakeupEdits(f.makeup));
  };

  const handleDetectFaces = useCallback(async () => {
    if (!batch.activeItem) {
      notify("Vui lòng chọn ảnh trước khi dò tìm gương mặt.", "warning");
      return;
    }
    setIsDetectingFaces(true);
    try {
      const item = batch.activeItem;
      const sourceUrl = retouchBaseRef.current[item.id] || item.aiOutputUrl || item.originalUrl;
      const sourceFile = await dataUrlToFile(sourceUrl, item.name);
      const res = await apiClient.detectFaces(sourceFile, item.name);
      const normalized = res.faces.map((f, idx) =>
        ensureFaceLandmarks({
          ...f,
          label: f.label || `Người ${idx + 1}`,
        })
      );
      detectedFacesRef.current = { ...detectedFacesRef.current, [item.id]: normalized };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [item.id]: normalized }));
      setSelectedFaceIndex(0);
      setRetouchParams((prev) => ({ ...prev, bodyAnchorY: res.suggested_waist_y }));
      setShowFaceOverlay(true);
      editor.setViewMode("after");
      if (normalized.length > 0) {
        notify(
          `Đã định vị ${normalized.length} gương mặt + điểm Mắt/Môi/Má — kéo chỉnh từng điểm trực tiếp trên ảnh!`,
          "success"
        );
      } else {
        notify(
          "Chưa tự nhận diện được gương mặt — hãy bấm '+ Đặt khung' để tự căn chỉnh!",
          "warning"
        );
      }
    } catch {
      notify("Không thể kết nối API nhận diện gương mặt (:8009).", "warning");
    } finally {
      setIsDetectingFaces(false);
    }
  }, [batch.activeItem, editor, notify]);

  const updateDetectedFace = useCallback(
    (index: number, nextFace: DetectedFaceDTO) => {
      const itemId = batch.activeItem?.id;
      if (!itemId) return;
      const list = [...(detectedFacesRef.current[itemId] ?? [])];
      if (index < 0 || index >= list.length) return;
      list[index] = ensureFaceLandmarks(nextFace);
      detectedFacesRef.current = { ...detectedFacesRef.current, [itemId]: list };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [itemId]: list }));
    },
    [batch.activeItem?.id]
  );

  const addManualFace = useCallback(
    (viewportHint?: { cx: number; cy: number; w: number; h: number }) => {
      const item = batch.activeItem;
      if (!item) return;
      const existing = detectedFacesRef.current[item.id] ?? [];
      const nextNum = existing.length + 1;
      const imgAspect = item.height > 0 ? item.width / item.height : 1;

      let fw = 0.24;
      let fh = Math.min(0.46, Math.max(0.06, fw * 1.22 * imgAspect));
      let fx = Math.min(0.7, 0.38 + ((existing.length % 3) - 1) * 0.06);
      let fy = Math.min(0.65, 0.2 + ((existing.length % 3) * 0.05));

      if (viewportHint) {
        fw = Math.max(0.03, Math.min(0.6, Number(viewportHint.w.toFixed(4))));
        fh = Math.max(0.03, Math.min(0.7, Number(viewportHint.h.toFixed(4))));
        fx = Math.max(0.01, Math.min(1 - fw - 0.01, Number((viewportHint.cx - fw * 0.5).toFixed(4))));
        fy = Math.max(0.01, Math.min(1 - fh - 0.01, Number((viewportHint.cy - fh * 0.5).toFixed(4))));
      }

      const nextBox = buildLandmarksForFace(fx, fy, fw, fh, "front", 0, {
        label: `Người ${nextNum}`,
        locked: false,
      });
      const nextList = [...existing, nextBox];
      detectedFacesRef.current = { ...detectedFacesRef.current, [item.id]: nextList };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [item.id]: nextList }));
      setSelectedFaceIndex(nextList.length - 1);
      setShowFaceOverlay(true);
      editor.setViewMode("after");
      notify(
        `Đã đặt khung Người #${nextNum} — căn chỉnh rồi bấm Chốt khóa để bám sát ảnh khi zoom!`,
        "info"
      );
    },
    [batch.activeItem, editor, notify]
  );

  const toggleFaceLock = useCallback(
    (index: number) => {
      const itemId = batch.activeItem?.id;
      if (!itemId) return;
      const existing = detectedFacesRef.current[itemId] ?? [];
      const target = existing[index];
      if (!target) return;
      const full = ensureFaceLandmarks(target);
      const nextLocked = !full.locked;
      const nextList = existing.map((f, i) =>
        i === index ? { ...ensureFaceLandmarks(f), locked: nextLocked } : f
      );
      detectedFacesRef.current = { ...detectedFacesRef.current, [itemId]: nextList };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [itemId]: nextList }));
      notify(
        nextLocked
          ? `Đã chốt khóa khung ${full.label || `Người #${index + 1}`} — tự bám sát tọa độ khi zoom!`
          : `Đã mở khóa khung ${full.label || `Người #${index + 1}`} để chỉnh lại`,
        "info"
      );
    },
    [batch.activeItem?.id, notify]
  );

  const handleApplyRetouch = useCallback(
    async (overrideParams?: RetouchParams, silent = false) => {
      if (!batch.activeItem) return;
      const paramsToUse = overrideParams ?? retouchParams;
      const item = batch.activeItem;
      const facesForPhoto = detectedFacesRef.current[item.id] ?? [];

      if (!hasAnyRetouchChange(paramsToUse, facesForPhoto)) {
        // Restore pre-retouch base cleanly if all sliders were dragged back to 0
        const prevBase = retouchBaseRef.current[item.id];
        if (prevBase) {
          delete retouchBaseRef.current[item.id];
          batch.restoreItemSnapshot(item.id, {
            postProcess: item.postProcess,
            aiOutputUrl: prevBase === item.originalUrl ? undefined : prevBase,
            activeFilterId: item.activeFilterId,
            filterIntensity: item.filterIntensity,
          });
        } else if (!silent) {
          notify("Hãy kéo ít nhất một thanh Makeup, gương mặt hoặc vóc dáng trước khi áp dụng.", "warning");
        }
        return;
      }

      const seq = ++retouchSeqRef.current;
      setIsRetouching(true);
      try {
        // Lock base image for this retouch session so repeated slider adjustments never compound blur!
        if (!retouchBaseRef.current[item.id]) {
          editor.snapshotHistory();
          retouchBaseRef.current[item.id] = item.aiOutputUrl || item.originalUrl;
        }
        const baseSourceUrl = retouchBaseRef.current[item.id];
        const sourceFile = await dataUrlToFile(baseSourceUrl, item.name);
        const currentFaces = detectedFacesRef.current[item.id] ?? [];

        const res = await apiClient.applyRetouch(
          sourceFile,
          paramsToUse,
          item.name,
          currentFaces.length > 0 ? currentFaces : undefined
        );
        if (seq !== retouchSeqRef.current) return;

        const outputUrl = `${resolveMediaUrl(res.output_url)}?t=${Date.now()}`;
        batch.setItemAiOutput(item.id, outputUrl, res.width, res.height, res.engine);
        editor.setViewMode("after");
        if (!silent) {
          notify(
            `Đã cập nhật Makeup & Retouch (${res.faces_detected} gương mặt · không ảo giác AI)!`,
            "success"
          );
        }
      } catch (err) {
        if (seq !== retouchSeqRef.current) return;
        notify(
          err instanceof Error && err.message
            ? `Lỗi chỉnh mặt & Makeup: ${err.message}`
            : "Không thể kết nối API Retouch (:8009).",
          "warning"
        );
      } finally {
        if (seq === retouchSeqRef.current) {
          setIsRetouching(false);
        }
      }
    },
    [batch, detectedFacesByPhotoId, editor, notify, retouchParams]
  );

  const removeDetectedFace = useCallback(
    (index: number) => {
      const itemId = batch.activeItem?.id;
      if (!itemId) return;
      const existing = detectedFacesRef.current[itemId] ?? [];
      const removed = existing[index];
      const nextList = existing.filter((_, idx) => idx !== index);
      detectedFacesRef.current = { ...detectedFacesRef.current, [itemId]: nextList };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [itemId]: nextList }));
      setSelectedFaceIndex((prev) =>
        nextList.length === 0 ? 0 : Math.min(prev, nextList.length - 1)
      );
      if (removed) {
        notify(`Đã xóa khung ${removed.label || `Người #${index + 1}`}`, "info");
      }
      if (retouchBaseRef.current[itemId]) {
        void handleApplyRetouch(undefined, true);
      }
    },
    [batch.activeItem?.id, handleApplyRetouch, notify]
  );

  const resetRetouchParams = useCallback(() => {
    const item = batch.activeItem;
    if (item) {
      const faces = detectedFacesRef.current[item.id] ?? [];
      if (faces.length > 0) {
        // Reset ONLY the currently selected face's makeup if multi-face, or restore base if none left
        const safeIdx = Math.max(0, Math.min(selectedFaceIndex, faces.length - 1));
        const nextList = faces.map((f, idx) =>
          idx === safeIdx ? { ...ensureFaceLandmarks(f), makeup: createDefaultFaceMakeup() } : f
        );
        detectedFacesRef.current = { ...detectedFacesRef.current, [item.id]: nextList };
        setDetectedFacesByPhotoId((prev) => ({ ...prev, [item.id]: nextList }));
        const nextGlobal = {
          ...retouchParams,
          ...createDefaultFaceMakeup(),
        };
        setRetouchParams(nextGlobal);
        void handleApplyRetouch(nextGlobal, true);
        notify(`Đã gỡ lớp Makeup của ${faces[safeIdx]?.label || `Người #${safeIdx + 1}`}`, "info");
        return;
      }
    }
    setRetouchParams(DEFAULT_RETOUCH_PARAMS);
    if (item && retouchBaseRef.current[item.id]) {
      const prevBase = retouchBaseRef.current[item.id];
      delete retouchBaseRef.current[item.id];
      batch.restoreItemSnapshot(item.id, {
        postProcess: item.postProcess,
        aiOutputUrl: prevBase === item.originalUrl ? undefined : prevBase,
        activeFilterId: item.activeFilterId,
        filterIntensity: item.filterIntensity,
      });
      notify("Đã gỡ toàn bộ lớp Makeup & chỉnh mặt/vóc dáng", "info");
    }
  }, [batch, handleApplyRetouch, notify, retouchParams, selectedFaceIndex]);

  const applyMakeupPreset = useCallback(
    (patch: Partial<RetouchParams>, label: string) => {
      updateRetouchParams(patch);
      const next: RetouchParams = { ...retouchParams, ...patch };
      void handleApplyRetouch(next, false);
      const itemId = batch.activeItem?.id;
      const faces = itemId ? detectedFacesRef.current[itemId] ?? [] : [];
      const safeIdx = faces.length > 0 ? Math.max(0, Math.min(selectedFaceIndex, faces.length - 1)) : -1;
      const who = safeIdx >= 0 ? ` cho ${faces[safeIdx]?.label || `Người #${safeIdx + 1}`}` : "";
      notify(`Đang áp phong cách Makeup "${label}"${who}...`, "info");
    },
    [batch.activeItem?.id, handleApplyRetouch, notify, retouchParams, selectedFaceIndex, updateRetouchParams]
  );

  const handleCommitRetouchSlider = useCallback(
    (nextParams?: RetouchParams) => {
      if (autoApplyRetouch) {
        void handleApplyRetouch(nextParams, true);
      }
    },
    [autoApplyRetouch, handleApplyRetouch]
  );

  const setFaceAnglePreset = useCallback(
    (faceIndex: number, angle: FaceAngleMode) => {
      const itemId = batch.activeItem?.id;
      if (!itemId) return;
      const list = [...(detectedFacesRef.current[itemId] ?? [])];
      const target = list[faceIndex];
      if (!target) return;
      const currentRoll = typeof target.roll === "number" ? target.roll : 0;
      const aspect =
        batch.activeItem && batch.activeItem.height > 0
          ? batch.activeItem.width / batch.activeItem.height
          : 1;
      const base = buildLandmarksForFace(target.x, target.y, target.w, target.h, angle, 0, {
        id: target.id,
        label: target.label,
        locked: target.locked,
        makeup: target.makeup,
      });
      list[faceIndex] = currentRoll !== 0 ? rotateFaceWithLandmarks(base, currentRoll, aspect) : base;
      detectedFacesRef.current = { ...detectedFacesRef.current, [itemId]: list };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [itemId]: list }));
      setShowFaceOverlay(true);
      if (autoApplyRetouch && hasAnyRetouchChange(retouchParams)) {
        void handleApplyRetouch(retouchParams, true);
      }
    },
    [autoApplyRetouch, batch.activeItem, handleApplyRetouch, retouchParams]
  );

  const setFaceRoll = useCallback(
    (faceIndex: number, nextRoll: number) => {
      const item = batch.activeItem;
      if (!item) return;
      const list = [...(detectedFacesRef.current[item.id] ?? [])];
      const target = list[faceIndex];
      if (!target) return;
      const aspect = item.height > 0 ? item.width / item.height : 1;
      list[faceIndex] = rotateFaceWithLandmarks(target, nextRoll, aspect);
      detectedFacesRef.current = { ...detectedFacesRef.current, [item.id]: list };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [item.id]: list }));
      setShowFaceOverlay(true);
    },
    [batch.activeItem]
  );

  const toggleFacePart = useCallback(
    (faceIndex: number, part: FacePartKey) => {
      const itemId = batch.activeItem?.id;
      if (!itemId) return;
      const list = [...(detectedFacesRef.current[itemId] ?? [])];
      const raw = list[faceIndex];
      if (!raw) return;
      const full = ensureFaceLandmarks(raw);
      const updated: Required<DetectedFaceDTO> = {
        ...full,
        [part]: {
          ...full[part],
          enabled: !full[part].enabled,
        },
      };
      list[faceIndex] = updated;
      detectedFacesRef.current = { ...detectedFacesRef.current, [itemId]: list };
      setDetectedFacesByPhotoId((prev) => ({ ...prev, [itemId]: list }));
      setShowFaceOverlay(true);
      if (autoApplyRetouch && hasAnyRetouchChange(retouchParams)) {
        void handleApplyRetouch(retouchParams, true);
      }
    },
    [autoApplyRetouch, batch.activeItem?.id, handleApplyRetouch, retouchParams]
  );

  const handleReplaceBackground = useCallback(
    async (presetId: string, customPrompt: string): Promise<boolean> => {
      if (!batch.activeItem) {
        notify("Vui lòng chọn ảnh trước khi thay Background.", "warning");
        return false;
      }
      setIsReplacingBg(true);
      try {
        const item = batch.activeItem;
        editor.snapshotHistory();
        const sourceUrl = item.aiOutputUrl || item.originalUrl;
        const sourceFile = await dataUrlToFile(sourceUrl, item.name);
        const res = await apiClient.replaceBackground({
          image: sourceFile,
          presetId,
          customPrompt,
          filename: item.name,
        });
        const outputUrl = `${resolveMediaUrl(res.output_url)}?t=${Date.now()}`;
        batch.setItemAiOutput(item.id, outputUrl, res.width, res.height, res.engine);
        editor.setViewMode("split");
        notify(
          `Đã thay Background (${res.engine}) — khóa nguyên 100% chủ thể & trang phục!`,
          "success"
        );
        return true;
      } catch (err) {
        notify(
          err instanceof Error && err.message
            ? `Lỗi thay Background AI: ${err.message}`
            : "Không thể kết nối API thay Background (:8009).",
          "warning"
        );
        return false;
      } finally {
        setIsReplacingBg(false);
      }
    },
    [batch, editor, notify]
  );

  const requestOpenSharpenBrush = useCallback(() => {
    setOpenSharpenBrushTick((t) => t + 1);
    notify("Hãy tô màu xanh lên chủ thể (người, động vật...) rồi bấm 'Làm nét vùng đã tô'!", "info");
  }, [notify]);

  const handleRunDeblur = useCallback(
    async (opts: {
      scope: DeblurScopeType;
      strength: number;
      blurType: BlurKindType;
      useAi: boolean;
      maskBlob?: Blob | null;
    }): Promise<boolean> => {
      if (!batch.activeItem) {
        notify("Vui lòng chọn ảnh trước khi làm nét AI.", "warning");
        return false;
      }
      setIsDeblurring(true);
      try {
        const item = batch.activeItem;
        editor.snapshotHistory();
        delete retouchBaseRef.current[item.id];
        const sourceUrl = item.aiOutputUrl || item.originalUrl;
        const sourceFile = await dataUrlToFile(sourceUrl, item.name);
        const res = await apiClient.deblurPhoto({
          image: sourceFile,
          mask: opts.maskBlob ?? null,
          scope: opts.scope,
          strength: opts.strength,
          blurType: opts.blurType,
          useAi: opts.useAi,
          filename: item.name,
        });
        setLastDeblurInfo(res);
        const outputUrl = `${resolveMediaUrl(res.output_url)}?t=${Date.now()}`;
        batch.setItemAiOutput(item.id, outputUrl, res.width, res.height, res.engine);
        editor.setViewMode("split");

        if (opts.scope === "auto" && !res.subject_detected) {
          notify(
            "Chưa tự tách rõ chủ thể (đã làm nét nhẹ trung tâm) — bạn có thể chọn 'Tô cọ chủ thể' để khoanh chính xác!",
            "warning"
          );
        } else {
          const scopeLabel =
            opts.scope === "brush"
              ? "chủ thể đã tô"
              : opts.scope === "auto"
                ? `chủ thể tự động (${res.subject_coverage_pct}%)`
                : "toàn bộ ảnh";
          notify(
            `Đã làm nét ${scopeLabel} (${res.engine}) — giữ nguyên chi tiết gốc!`,
            "success"
          );
        }
        return true;
      } catch (err) {
        notify(
          err instanceof Error && err.message
            ? `Lỗi làm nét AI: ${err.message}`
            : "Không thể kết nối API Làm nét AI (:8009).",
          "warning"
        );
        return false;
      } finally {
        setIsDeblurring(false);
      }
    },
    [batch, editor, notify]
  );

  const handleServerSharpen = useCallback(async () => {
    if (!batch.activeItem) return;
    editor.snapshotHistory();
    setIsSharpening(true);
    try {
      const usedServer = await batch.applyServerSharpen(batch.activeItem.id);
      notify(
        usedServer
          ? "Đã chạy Unsharp Mask + CLAHE trên Python Server!"
          : "Đã tăng cường độ nét vi mô trên Canvas Engine!",
        "success"
      );
    } finally {
      setIsSharpening(false);
    }
  }, [batch, editor, notify]);

  const handleExportActive = useCallback(
    async (customBaseName?: string, overrideOptions?: ExportOptions) => {
      if (!batch.activeItem) return;
      const opts = overrideOptions ?? exportOptions;
      const res = await batch.exportSinglePhoto(batch.activeItem, opts, customBaseName);
      notify(
        res.fellBack
          ? `Trình duyệt chưa hỗ trợ mã hóa ${opts.format.toUpperCase()} — đã xuất "${res.filename}"`
          : `Đã xuất file "${res.filename}" thành công`,
        res.fellBack ? "warning" : "success"
      );
    },
    [batch, exportOptions, notify]
  );

  const handleExportZip = useCallback(
    async (customArchiveName?: string, overrideOptions?: ExportOptions) => {
      if (batch.items.length === 0) return;
      const opts = overrideOptions ?? exportOptions;
      notify(
        `Đang nén ${batch.items.length} ảnh (.${opts.format.toUpperCase()}) thành file .zip...`,
        "info"
      );
      const res = await batch.exportAllAsZip(opts, customArchiveName);
      notify(`Đã tải xuống "${res.filename}" (${batch.items.length} ảnh)!`, "success");
    },
    [batch, exportOptions, notify]
  );

  // Global studio keyboard shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, \ for Before/After toggle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) editor.redo();
        else editor.undo();
      } else if (e.key === "\\") {
        e.preventDefault();
        editor.setViewMode((prev) => (prev === "before" ? "split" : "before"));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor]);

  const setFidelity = useCallback((fidelity: FidelityLevel) => {
    setPromptConfig((prev) => ({ ...prev, fidelity }));
  }, []);

  const setCustomPrompt = useCallback((customPrompt: string) => {
    setPromptConfig((prev) => ({ ...prev, customPrompt }));
  }, []);

  const setAutoSharpen = useCallback((autoSharpen: boolean) => {
    setPromptConfig((prev) => ({ ...prev, autoSharpen }));
  }, []);

  const setApplyToAll = useCallback((applyToAll: boolean) => {
    setPromptConfig((prev) => ({ ...prev, applyToAll }));
  }, []);

  return {
    workspaceMode,
    setWorkspaceMode,
    modeChooserOpen,
    setModeChooserOpen,
    dismissModeChooser,
    templates,
    filteredTemplates,
    categoryCounts,
    activeCategory,
    fidelityFilter,
    templateSearch,
    selectedTemplate,
    promptConfig,
    health,
    backendOnline,
    toast,
    isSharpening,
    exportOptions,
    reviewFocus,
    activeReview,
    isReviewing,
    isInpainting,
    retouchParams: activeFaceRetouchParams,
    activeDetectedFaces,
    selectedFaceIndex,
    setSelectedFaceIndex,
    showFaceOverlay,
    autoApplyRetouch,
    isDetectingFaces,
    isRetouching,
    isReplacingBg,
    isDeblurring,
    lastDeblurInfo,
    openSharpenBrushTick,
    batch,
    editor,
    updateExportOptions,
    updateRetouchParams,
    resetRetouchParams,
    setShowFaceOverlay,
    setAutoApplyRetouch,
    updateDetectedFace,
    addManualFace,
    toggleFaceLock,
    removeDetectedFace,
    setFaceAnglePreset,
    setFaceRoll,
    toggleFacePart,
    handleDetectFaces,
    handleApplyRetouch,
    applyMakeupPreset,
    handleCommitRetouchSlider,
    handleReplaceBackground,
    handleRunDeblur,
    requestOpenSharpenBrush,
    handleResetToOriginal,
    handleNewSession,
    setReviewFocus,
    handleRunPhotoReview,
    handleApplyReviewSliders,
    handleApplyReviewFilter,
    handleSendReviewToAI,
    handleRunInpaint,
    setActiveCategory,
    setFidelityFilter,
    setTemplateSearch,
    resetTemplateFilters,
    selectTemplate,
    setFidelity,
    setCustomPrompt,
    setAutoSharpen,
    setApplyToAll,
    handleUploadFiles,
    handleRunAI,
    handleSyncBatchSettings,
    handleApplyFilter,
    handleApplyFilterAll,
    handleChangeFilterIntensity,
    handleClearFilter,
    handleServerSharpen,
    handleExportActive,
    handleExportZip,
    notify,
  };
}
