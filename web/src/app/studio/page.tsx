"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Brush,
  Camera,
  ChevronsDownUp,
  ChevronsUpDown,
  FilePlus2,
  Images,
  Palette,
  PanelLeft,
  PanelRight,
  RotateCcw,
  ScanEye,
  ScanFace,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Wand2,
  Zap,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { useStudio } from "@/context/StudioContext";
import { INSTANT_FILTER_PRESETS } from "@/data/instant-filters";
import {
  DEFAULT_POST_PROCESS,
  createDefaultColorGrading,
  createDefaultCurves,
  createDefaultHsl,
  createDefaultPhotobooth,
  type BlurKindType,
  type PostProcessParams,
  type StudioWorkspaceMode,
} from "@/models/photo.model";
import { BatchFilmstrip } from "@/views/batch/BatchFilmstrip";
import { BatchProgressBar } from "@/views/batch/BatchProgressBar";
import { MultiUploadZone } from "@/views/batch/MultiUploadZone";
import { HistogramCard } from "@/views/canvas/HistogramCard";
import { ZoomStage, type ZoomStageHandle } from "@/views/canvas/ZoomStage";
import {
  EasyModePanel,
  EasyQuickFiltersView,
  type EasyTabId,
} from "@/views/layout/EasyModePanel";
import { ExportDialog } from "@/views/layout/ExportDialog";
import {
  MobileBottomSheet,
  type MobileTabId,
} from "@/views/layout/MobileBottomSheet";
import { ModeLauncherOverlay } from "@/views/layout/ModeLauncherOverlay";
import { NewSessionDialog } from "@/views/layout/NewSessionDialog";
import { TabletDrawer } from "@/views/layout/TabletDrawer";
import { TopHeader } from "@/views/layout/TopHeader";
import { ColorSliders } from "@/views/postprocess/ColorSliders";
import { EasyAdjustPanel } from "@/views/postprocess/EasyAdjustPanel";
import { FilterPresets } from "@/views/postprocess/FilterPresets";
import { InstantFilterPanel } from "@/views/postprocess/InstantFilterPanel";
import {
  ColorGradingPanel,
  HslMixerPanel,
  LightroomColorPanel,
} from "@/views/postprocess/LightroomColorMixer";
import { PhotoboothPanel } from "@/views/postprocess/PhotoboothPanel";
import { RetouchPanel } from "@/views/postprocess/RetouchPanel";
import { SharpenControl } from "@/views/postprocess/SharpenControl";
import { ToneCurveEditor } from "@/views/postprocess/ToneCurveEditor";
import { AIBrushPanel, type CanvasBrushAction } from "@/views/templates/AIBrushPanel";
import { AIDeblurPanel } from "@/views/templates/AIDeblurPanel";
import { AIReviewPanel } from "@/views/templates/AIReviewPanel";
import { BackgroundSwapPanel } from "@/views/templates/BackgroundSwapPanel";
import { CategoryTabs } from "@/views/templates/CategoryTabs";
import { PromptCustomizer } from "@/views/templates/PromptCustomizer";
import { TemplateGrid } from "@/views/templates/TemplateGrid";

export default function StudioWorkspacePage() {
  const vm = useStudio();
  const zoomStageRef = useRef<ZoomStageHandle | null>(null);
  const [leftTab, setLeftTab] = useState<"filters" | "templates" | "batch">("filters");
  const [mobileStyleMode, setMobileStyleMode] = useState<"filters" | "templates">("filters");
  const [mobileAiMode, setMobileAiMode] = useState<"ai" | "review">("ai");
  const [rightTab, setRightTab] = useState<"develop" | "ai" | "brush" | "review">("develop");
  const [easyTab, setEasyTab] = useState<EasyTabId>("filters");
  const [mobileTab, setMobileTab] = useState<MobileTabId>("easy-filters");
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(true);
  const [tabletDrawer, setTabletDrawer] = useState<"left" | "right" | null>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(true);
  const [rightCollapsed, setRightCollapsed] = useState(true);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [newSessionDialogOpen, setNewSessionDialogOpen] = useState(false);

  // Unified AI Brush State (Shared across Desktop Tab, Tablet Drawer Tab, Mobile Tab & Canvas!)
  const [brushActive, setBrushActive] = useState(false);
  const [brushAction, setBrushAction] = useState<CanvasBrushAction>("remove");
  const [brushTool, setBrushTool] = useState<"paint" | "erase">("paint");
  const [brushSize, setBrushSize] = useState<number>(38);
  const [hasMaskStrokes, setHasMaskStrokes] = useState<boolean>(false);
  const [inpaintPrompt, setInpaintPrompt] = useState<string>("");
  const [deblurStrength, setDeblurStrength] = useState<number>(68);
  const [deblurBlurType, setDeblurBlurType] = useState<BlurKindType>("defocus");
  const [deblurUseAi, setDeblurUseAi] = useState<boolean>(true);

  const mode = vm.workspaceMode;
  const isEasyMode = mode === "easy";
  const isAiMode = mode === "ai";

  // Keep active tabs valid whenever workspaceMode changes
  useEffect(() => {
    if (mode === "easy") {
      setLeftTab((prev) => (prev === "templates" ? "filters" : prev));
      setRightTab("develop");
      setBrushActive(false);
      setMobileTab((prev) => (prev.startsWith("easy-") || prev === "batch" ? prev : "easy-filters"));
    } else if (mode === "ai") {
      setLeftTab((prev) => (prev === "filters" ? "templates" : prev));
      setRightTab((prev) => (prev === "develop" ? "ai" : prev));
      setMobileTab((prev) =>
        prev === "ai" || prev === "brush" || prev === "style" || prev === "develop" || prev === "batch"
          ? prev
          : "ai"
      );
    } else {
      setMobileTab((prev) =>
        prev === "develop" || prev === "style" || prev === "ai" || prev === "brush" || prev === "batch"
          ? prev
          : "develop"
      );
    }
  }, [mode]);

  const handleSelectRightTab = (next: "develop" | "ai" | "brush" | "review") => {
    setRightTab(next);
    if (next === "brush" && vm.batch.activeItem) {
      setBrushActive(true);
      if (vm.editor.cropToolOpen) vm.editor.setCropToolOpen(false);
    } else if (next !== "brush") {
      setBrushActive(false);
    }
  };

  const handleSelectMobileTab = (next: MobileTabId) => {
    setMobileTab(next);
    if (next === "brush" && vm.batch.activeItem) {
      setBrushActive(true);
      if (vm.editor.cropToolOpen) vm.editor.setCropToolOpen(false);
    } else if (next !== "brush") {
      setBrushActive(false);
    }
  };

  const handleSelectBrushAction = (next: CanvasBrushAction) => {
    const switchingDomain = (brushAction === "sharpen") !== (next === "sharpen");
    if (switchingDomain) {
      zoomStageRef.current?.clearMask();
    }
    setBrushAction(next);
  };

  const openMobileFaceAlignFlow = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setMobileSheetOpen(false);
    }
  };

  const handleToggleFaceOverlayWithMobileFocus = (show: boolean) => {
    vm.setShowFaceOverlay(show);
    if (show) {
      openMobileFaceAlignFlow();
    }
  };

  const handleDetectFacesWithMobileFocus = async () => {
    await vm.handleDetectFaces();
    openMobileFaceAlignFlow();
  };

  const handleAddManualFaceWithMobileFocus = () => {
    const viewportHint = zoomStageRef.current?.getViewportFaceHint();
    vm.addManualFace(viewportHint);
    openMobileFaceAlignFlow();
  };

  const handleEditFaceOnCanvas = (idx: number) => {
    vm.setSelectedFaceIndex(idx);
    if (vm.activeDetectedFaces[idx]?.locked) {
      vm.toggleFaceLock(idx);
    }
    handleToggleFaceOverlayWithMobileFocus(true);
  };

  const handleExecuteBrushAction = async () => {
    const maskBlob = await zoomStageRef.current?.exportMaskBlob();
    if (!maskBlob) return;
    if (brushAction === "sharpen") {
      const ok = await vm.handleRunDeblur({
        scope: "brush",
        strength: deblurStrength,
        blurType: deblurBlurType,
        useAi: deblurUseAi,
        maskBlob,
      });
      if (ok) {
        zoomStageRef.current?.clearMask();
        setBrushActive(false);
      }
      return;
    }
    const ok = await vm.handleRunInpaint(maskBlob, brushAction, inpaintPrompt);
    if (ok) {
      zoomStageRef.current?.clearMask();
      setBrushActive(false);
      setInpaintPrompt("");
    }
  };

  const handleChangeWorkspaceMode = (nextMode: StudioWorkspaceMode) => {
    vm.setWorkspaceMode(nextMode);
    if (nextMode === "easy") {
      setLeftTab("filters");
      setRightTab("develop");
      vm.editor.setSectionOpen("retouch", true);
      vm.notify("Đã chuyển sang Easy Mode · Bộ lọc màu, Makeup & Ánh sáng nhanh", "info");
    } else if (nextMode === "ai") {
      setLeftTab("templates");
      setRightTab("ai");
      vm.notify("Đã chuyển sang AI Mode · Mẫu AI, Thay Background, Xóa vật thể & AI Review", "info");
    } else {
      vm.notify("Đã chuyển sang Editor Mode · Đầy đủ tính năng Lightroom Pro + AI", "info");
    }
  };

  const applyEasyQuickLook = (patch: Partial<PostProcessParams>, label: string) => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      ...patch,
    }));
    vm.notify(`Đã áp nhanh phong cách "${label}"`, "success");
  };

  const resetEasyLightColor = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      temperature: 0,
      vibrance: 0,
    }));
  };

  const activeParams = vm.batch.activeItem?.postProcess ?? DEFAULT_POST_PROCESS;

  const resetLight = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      whites: 0,
      blacks: 0,
    }));
  };

  const resetColor = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      temperature: 0,
      tint: 0,
      vibrance: 0,
      saturation: 0,
    }));
  };

  const resetCurves = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      curves: createDefaultCurves(),
    }));
  };

  const resetHsl = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      hsl: createDefaultHsl(),
    }));
  };

  const resetGrading = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      colorGrading: createDefaultColorGrading(),
    }));
  };

  const resetEffects = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      sharpen: 0,
      clarity: 0,
      grain: 0,
      vignette: 0,
    }));
  };

  const resetPhotobooth = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      photobooth: createDefaultPhotobooth(),
    }));
  };

  const resetFrameCrop = () => {
    if (!vm.batch.activeItem) return;
    vm.editor.snapshotHistory();
    vm.batch.updateItemPostProcess(vm.batch.activeItem.id, (prev) => ({
      ...prev,
      cropAspect: "original",
      cropZoom: 100,
      cropOffsetX: 0,
      cropOffsetY: 0,
    }));
  };

  // Reusable Panel Contents across Desktop, Tablet Drawer, and Mobile BottomSheet
  const batchPanelContent = (
    <div className="space-y-3">
      {vm.batch.items.length > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#31394A] bg-[#191D26] px-2.5 py-2">
          <span className="text-[11px] font-semibold text-[#CBD5E1]">
            Phiên hiện tại: <strong className="text-[#F5A623]">{vm.batch.items.length} ảnh</strong>
          </span>
          <button
            type="button"
            onClick={() => setNewSessionDialogOpen(true)}
            className="inline-flex items-center gap-1 rounded-md border border-[#F5A623]/50 bg-[#F5A623]/15 hover:bg-[#F5A623] hover:text-[#0B0C0E] px-2 py-1 text-[10px] font-bold text-[#F5A623] transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-3 h-3" aria-hidden="true" />
            <span>Tạo mới</span>
          </button>
        </div>
      )}
      <MultiUploadZone onUploadFiles={vm.handleUploadFiles} />
      <BatchProgressBar
        total={vm.batch.items.length}
        completed={vm.batch.completedCount}
        overallProgress={vm.batch.overallProgress}
        isProcessing={vm.batch.isProcessingBatch}
      />
      <BatchFilmstrip
        items={vm.batch.items}
        activeId={vm.batch.activeId}
        templates={vm.templates}
        variant="list"
        onSelect={vm.batch.setActiveId}
        onRemove={vm.batch.removeItem}
      />
    </div>
  );

  const filtersPanelContent = (
    <InstantFilterPanel
      activeFilterId={vm.batch.activeItem?.activeFilterId}
      filterIntensity={vm.batch.activeItem?.filterIntensity ?? 100}
      hasActivePhoto={Boolean(vm.batch.activeItem)}
      batchCount={vm.batch.items.length}
      onApplyOne={vm.handleApplyFilter}
      onApplyAll={vm.handleApplyFilterAll}
      onChangeIntensity={vm.handleChangeFilterIntensity}
      onClearFilter={vm.handleClearFilter}
    />
  );

  const templatesPanelContent = (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#F5A623]/30 bg-[#F5A623]/8 p-2.5 flex items-start gap-2">
        <Wand2 className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#F5F7FA]">
            Mẫu Prompt AI (OpenAI Image Edit)
          </p>
          <p className="text-[10px] text-[#A6B0C3] leading-snug mt-0.5">
            Chọn mẫu prompt rồi nhấn “Chạy AI” để tái tạo ánh sáng, bối cảnh & chất liệu ảnh.
          </p>
        </div>
      </div>
      <CategoryTabs
        activeCategory={vm.activeCategory}
        fidelityFilter={vm.fidelityFilter}
        searchQuery={vm.templateSearch}
        categoryCounts={vm.categoryCounts}
        filteredCount={vm.filteredTemplates.length}
        onChangeCategory={vm.setActiveCategory}
        onChangeFidelity={vm.setFidelityFilter}
        onChangeSearch={vm.setTemplateSearch}
      />
      <TemplateGrid
        templates={vm.filteredTemplates}
        selectedTemplateId={vm.selectedTemplate.id}
        batchCount={vm.batch.items.length}
        showCategoryBadge={vm.activeCategory === "all"}
        onSelectOne={(tpl) => vm.selectTemplate(tpl, false)}
        onApplyToAll={(tpl) => vm.selectTemplate(tpl, true)}
        onResetFilters={vm.resetTemplateFilters}
      />
    </div>
  );

  const developPanelContent = (
    <div className="space-y-2.5">
      {/* Expand All / Collapse All + Quick Reset to Original Bar */}
      <div className="flex items-center justify-between gap-1.5 px-0.5">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#A8B3C7]">
          Lightroom Develop
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!vm.batch.activeItem}
            onClick={vm.handleResetToOriginal}
            title="Khôi phục hoàn toàn về ảnh gốc ban đầu (có thể bấm ⌘Z để hoàn tác)"
            className="inline-flex items-center gap-1 rounded-md border border-[#31394A] bg-[#13161C] hover:border-[#F5A623] hover:text-[#F5A623] px-2 py-1 text-[10px] font-semibold text-[#E2E8F0] disabled:opacity-35 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
            <span>Ảnh gốc</span>
          </button>
          <button
            type="button"
            aria-expanded={vm.editor.allSectionsExpanded}
            onClick={() => vm.editor.setAllSectionsOpen(!vm.editor.allSectionsExpanded)}
            className="inline-flex items-center gap-1 rounded-md border border-[#31394A] bg-[#13161C] hover:border-[#22D3EE] hover:text-[#67E8F9] px-2 py-1 text-[10px] font-semibold text-[#CBD5E1] transition-colors cursor-pointer"
          >
            {vm.editor.allSectionsExpanded ? (
              <>
                <ChevronsDownUp className="w-3 h-3" aria-hidden="true" />
                <span>Thu gọn</span>
              </>
            ) : (
              <>
                <ChevronsUpDown className="w-3 h-3" aria-hidden="true" />
                <span>Mở tất cả</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 1. Live RGB Histogram */}
      <HistogramCard
        histogram={vm.editor.histogram}
        activeItem={vm.batch.activeItem}
        zoom={vm.editor.zoom}
        open={vm.editor.sectionsOpen.histogram}
        onToggle={(open) => vm.editor.setSectionOpen("histogram", open)}
      />

      {/* 2. Quick Film & Camera Brand LUT Presets (28 LUTs + Group Filter + Intensity) */}
      <FilterPresets
        activeLut={activeParams.lut}
        lutIntensity={activeParams.lutIntensity ?? 100}
        open={vm.editor.sectionsOpen.luts}
        disabled={!vm.batch.activeItem}
        onToggle={(open) => vm.editor.setSectionOpen("luts", open)}
        onSelectLut={vm.editor.setLut}
        onStartEdit={vm.editor.snapshotHistory}
        onChangeIntensity={(v) => vm.editor.setParam("lutIntensity", v)}
      />

      {/* 2a. Zero-Hallucination Makeup, Face & Body Retouch */}
      <RetouchPanel
        params={vm.retouchParams}
        detectedFaces={vm.activeDetectedFaces}
        selectedFaceIndex={vm.selectedFaceIndex}
        showFaceOverlay={vm.showFaceOverlay}
        autoApply={vm.autoApplyRetouch}
        open={vm.editor.sectionsOpen.retouch}
        disabled={!vm.batch.activeItem}
        isDetecting={vm.isDetectingFaces}
        isApplying={vm.isRetouching}
        onToggle={(open) => vm.editor.setSectionOpen("retouch", open)}
        onToggleFaceOverlay={handleToggleFaceOverlayWithMobileFocus}
        onToggleAutoApply={vm.setAutoApplyRetouch}
        onSelectFaceIndex={vm.setSelectedFaceIndex}
        onToggleFaceLock={vm.toggleFaceLock}
        onRemoveFace={vm.removeDetectedFace}
        onEditFaceOnCanvas={handleEditFaceOnCanvas}
        onChange={vm.updateRetouchParams}
        onCommitSlider={vm.handleCommitRetouchSlider}
        onReset={vm.resetRetouchParams}
        onDetectFaces={handleDetectFacesWithMobileFocus}
        onAddManualFace={handleAddManualFaceWithMobileFocus}
        onSetFaceAngle={vm.setFaceAnglePreset}
        onSetFaceRoll={vm.setFaceRoll}
        onToggleFacePart={vm.toggleFacePart}
        onUpdateFace={vm.updateDetectedFace}
        onApplyPreset={vm.applyMakeupPreset}
        onApply={() => vm.handleApplyRetouch()}
      />

      {/* 2b. Photobooth Frames, Crop & Light Masks */}
      <PhotoboothPanel
        photobooth={activeParams.photobooth ?? createDefaultPhotobooth()}
        cropAspect={activeParams.cropAspect}
        cropZoom={activeParams.cropZoom ?? 100}
        cropOffsetX={activeParams.cropOffsetX ?? 0}
        cropOffsetY={activeParams.cropOffsetY ?? 0}
        open={vm.editor.sectionsOpen.photobooth}
        disabled={!vm.batch.activeItem}
        onToggle={(open) => vm.editor.setSectionOpen("photobooth", open)}
        onStartEdit={vm.editor.snapshotHistory}
        onChange={vm.editor.setPhotobooth}
        onSelectAspect={vm.editor.setCropAspect}
        onChangeCropZoom={(v) => vm.editor.setParam("cropZoom", v)}
        onChangeCropOffsetX={(v) => vm.editor.setParam("cropOffsetX", v)}
        onChangeCropOffsetY={(v) => vm.editor.setParam("cropOffsetY", v)}
        onResetCrop={resetFrameCrop}
        onReset={resetPhotobooth}
      />

      {/* 3. Lightroom Light Panel (Exposure, Contrast, Highlights, Shadows, Whites, Blacks) */}
      <ColorSliders
        params={activeParams}
        open={vm.editor.sectionsOpen.light}
        disabled={!vm.batch.activeItem}
        onToggle={(open) => vm.editor.setSectionOpen("light", open)}
        onStartEdit={vm.editor.snapshotHistory}
        onChangeParam={vm.editor.setParam}
        onResetLight={resetLight}
      />

      {/* 4. Interactive Tone Curve (RGB / R / G / B) */}
      <ToneCurveEditor
        curves={activeParams.curves}
        histogram={vm.editor.histogram}
        open={vm.editor.sectionsOpen.curves}
        disabled={!vm.batch.activeItem}
        onToggle={(open) => vm.editor.setSectionOpen("curves", open)}
        onStartEdit={vm.editor.snapshotHistory}
        onChangeChannel={vm.editor.setCurveChannel}
        onResetAll={resetCurves}
      />

      {/* 5. Lightroom Color Panel (Temp, Tint, Vibrance, Saturation) */}
      <LightroomColorPanel
        params={activeParams}
        open={vm.editor.sectionsOpen.color}
        disabled={!vm.batch.activeItem}
        onToggle={(open) => vm.editor.setSectionOpen("color", open)}
        onStartEdit={vm.editor.snapshotHistory}
        onChangeParam={vm.editor.setParam}
        onResetColor={resetColor}
      />

      {/* 6. Lightroom 8-Channel Color Mixer (HSL) */}
      <HslMixerPanel
        hsl={activeParams.hsl}
        open={vm.editor.sectionsOpen.hsl}
        disabled={!vm.batch.activeItem}
        onToggle={(open) => vm.editor.setSectionOpen("hsl", open)}
        onStartEdit={vm.editor.snapshotHistory}
        onChangeHsl={vm.editor.setHslChannel}
        onResetHsl={resetHsl}
      />

      {/* 7. Lightroom Color Grading (Shadows & Highlights Split Tone) */}
      <ColorGradingPanel
        grading={activeParams.colorGrading}
        open={vm.editor.sectionsOpen.grading}
        disabled={!vm.batch.activeItem}
        onToggle={(open) => vm.editor.setSectionOpen("grading", open)}
        onStartEdit={vm.editor.snapshotHistory}
        onChangeGrading={vm.editor.setColorGrading}
        onResetGrading={resetGrading}
      />

      {/* 8. Detail, Grain, Vignette & Smart Sharpen / Batch Sync */}
      <SharpenControl
        params={activeParams}
        open={vm.editor.sectionsOpen.effects}
        disabled={!vm.batch.activeItem}
        batchCount={vm.batch.items.length}
        isSharpening={vm.isSharpening}
        onToggle={(open) => vm.editor.setSectionOpen("effects", open)}
        onStartEdit={vm.editor.snapshotHistory}
        onChangeParam={vm.editor.setParam}
        onResetEffects={resetEffects}
        onSyncBatch={vm.handleSyncBatchSettings}
        onServerSharpen={vm.handleServerSharpen}
      />
    </div>
  );

  const brushPanelContent = (
    <AIBrushPanel
      hasActivePhoto={Boolean(vm.batch.activeItem)}
      brushActive={brushActive}
      brushAction={brushAction}
      brushTool={brushTool}
      brushSize={brushSize}
      hasMaskStrokes={hasMaskStrokes}
      inpaintPrompt={inpaintPrompt}
      deblurStrength={deblurStrength}
      deblurBlurType={deblurBlurType}
      deblurUseAi={deblurUseAi}
      isBusy={brushAction === "sharpen" ? vm.isDeblurring : vm.isInpainting}
      onToggleBrushActive={(next) => {
        setBrushActive(next);
        if (next && vm.editor.cropToolOpen) vm.editor.setCropToolOpen(false);
      }}
      onSelectAction={handleSelectBrushAction}
      onSelectTool={setBrushTool}
      onChangeBrushSize={setBrushSize}
      onClearMask={() => zoomStageRef.current?.clearMask()}
      onChangePrompt={setInpaintPrompt}
      onChangeDeblurStrength={setDeblurStrength}
      onChangeDeblurBlurType={setDeblurBlurType}
      onChangeDeblurUseAi={setDeblurUseAi}
      onExecute={() => void handleExecuteBrushAction()}
    />
  );

  const aiPanelContent = (
    <div className="space-y-3">
      <AIDeblurPanel
        hasActivePhoto={Boolean(vm.batch.activeItem)}
        isDeblurring={vm.isDeblurring}
        lastResult={vm.lastDeblurInfo}
        onRunDeblur={vm.handleRunDeblur}
        onOpenSubjectBrush={() => {
          setTabletDrawer(null);
          handleSelectBrushAction("sharpen");
          setBrushTool("paint");
          setBrushActive(true);
          setRightTab("brush");
          setRightCollapsed(false);
          setMobileTab("brush");
          setMobileSheetOpen(false);
          vm.notify("Hãy tô màu xanh lên chủ thể trên ảnh, sau đó mở tab Cọ AI để làm nét!", "info");
        }}
      />
      <BackgroundSwapPanel
        hasActivePhoto={Boolean(vm.batch.activeItem)}
        isReplacing={vm.isReplacingBg}
        onReplaceBackground={vm.handleReplaceBackground}
      />
      <PromptCustomizer
        selectedTemplate={vm.selectedTemplate}
        promptConfig={vm.promptConfig}
        totalItems={vm.batch.items.length}
        isProcessingBatch={vm.batch.isProcessingBatch}
        onFidelityChange={vm.setFidelity}
        onCustomPromptChange={vm.setCustomPrompt}
        onAutoSharpenChange={vm.setAutoSharpen}
        onApplyToAllChange={vm.setApplyToAll}
        onRunAI={vm.handleRunAI}
      />
    </div>
  );

  const easyFiltersContent = (
    <EasyQuickFiltersView
      hasActivePhoto={Boolean(vm.batch.activeItem)}
      activeFilterId={vm.batch.activeItem?.activeFilterId}
      filterIntensity={vm.batch.activeItem?.filterIntensity ?? 100}
      onApplyFilter={vm.handleApplyFilter}
      onChangeFilterIntensity={vm.handleChangeFilterIntensity}
      onClearFilter={vm.handleClearFilter}
    />
  );

  const easyLightContent = (
    <EasyAdjustPanel
      params={activeParams}
      disabled={!vm.batch.activeItem}
      onStartEdit={vm.editor.snapshotHistory}
      onChangeParam={vm.editor.setParam}
      onApplyQuickLook={applyEasyQuickLook}
      onResetLightColor={resetEasyLightColor}
    />
  );

  const easyMakeupContent = (
    <RetouchPanel
      params={vm.retouchParams}
      detectedFaces={vm.activeDetectedFaces}
      selectedFaceIndex={vm.selectedFaceIndex}
      showFaceOverlay={vm.showFaceOverlay}
      autoApply={vm.autoApplyRetouch}
      open={true}
      standalone={true}
      disabled={!vm.batch.activeItem}
      isDetecting={vm.isDetectingFaces}
      isApplying={vm.isRetouching}
      onToggle={(open) => vm.editor.setSectionOpen("retouch", open)}
      onToggleFaceOverlay={handleToggleFaceOverlayWithMobileFocus}
      onToggleAutoApply={vm.setAutoApplyRetouch}
      onSelectFaceIndex={vm.setSelectedFaceIndex}
      onToggleFaceLock={vm.toggleFaceLock}
      onRemoveFace={vm.removeDetectedFace}
      onEditFaceOnCanvas={handleEditFaceOnCanvas}
      onChange={vm.updateRetouchParams}
      onCommitSlider={vm.handleCommitRetouchSlider}
      onReset={vm.resetRetouchParams}
      onDetectFaces={handleDetectFacesWithMobileFocus}
      onAddManualFace={handleAddManualFaceWithMobileFocus}
      onSetFaceAngle={vm.setFaceAnglePreset}
      onSetFaceRoll={vm.setFaceRoll}
      onToggleFacePart={vm.toggleFacePart}
      onUpdateFace={vm.updateDetectedFace}
      onApplyPreset={vm.applyMakeupPreset}
      onApply={() => vm.handleApplyRetouch()}
    />
  );

  const easyFrameContent = (
    <PhotoboothPanel
      photobooth={activeParams.photobooth ?? createDefaultPhotobooth()}
      cropAspect={activeParams.cropAspect}
      cropZoom={activeParams.cropZoom ?? 100}
      cropOffsetX={activeParams.cropOffsetX ?? 0}
      cropOffsetY={activeParams.cropOffsetY ?? 0}
      open={true}
      standalone={true}
      disabled={!vm.batch.activeItem}
      onToggle={(open) => vm.editor.setSectionOpen("photobooth", open)}
      onStartEdit={vm.editor.snapshotHistory}
      onChange={vm.editor.setPhotobooth}
      onSelectAspect={vm.editor.setCropAspect}
      onChangeCropZoom={(v) => vm.editor.setParam("cropZoom", v)}
      onChangeCropOffsetX={(v) => vm.editor.setParam("cropOffsetX", v)}
      onChangeCropOffsetY={(v) => vm.editor.setParam("cropOffsetY", v)}
      onResetCrop={resetFrameCrop}
      onReset={resetPhotobooth}
    />
  );

  const renderEasyStudio = (withCollapseButton: boolean, embedded = false) => (
    <EasyModePanel
      hasActivePhoto={Boolean(vm.batch.activeItem)}
      activeFilterId={vm.batch.activeItem?.activeFilterId}
      filterIntensity={vm.batch.activeItem?.filterIntensity ?? 100}
      activeTab={easyTab}
      embedded={embedded}
      onChangeTab={setEasyTab}
      onCollapse={withCollapseButton ? () => setRightCollapsed(true) : undefined}
      onApplyFilter={vm.handleApplyFilter}
      onChangeFilterIntensity={vm.handleChangeFilterIntensity}
      onClearFilter={vm.handleClearFilter}
      onResetToOriginal={vm.handleResetToOriginal}
      onOpenExport={() => setExportDialogOpen(true)}
      lightContent={easyLightContent}
      makeupContent={easyMakeupContent}
      frameContent={easyFrameContent}
    />
  );

  const easyRightPanelContent = renderEasyStudio(false, false);

  const reviewPanelContent = (
    <AIReviewPanel
      hasActivePhoto={Boolean(vm.batch.activeItem)}
      focus={vm.reviewFocus}
      review={vm.activeReview}
      isReviewing={vm.isReviewing}
      onChangeFocus={vm.setReviewFocus}
      onRunReview={() => vm.handleRunPhotoReview()}
      onApplySliders={(rev) => {
        vm.handleApplyReviewSliders(rev);
        if (!isAiMode) setRightTab("develop");
      }}
      onApplyFilter={vm.handleApplyReviewFilter}
      onSendToAI={(rev) => {
        vm.handleSendReviewToAI(rev);
        setRightTab("ai");
        setMobileAiMode("ai");
      }}
    />
  );

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#0B0C0E] overflow-hidden">
      {/* Top Studio Header with Easy / AI / Editor Switcher */}
      <TopHeader
        workspaceMode={mode}
        onChangeWorkspaceMode={handleChangeWorkspaceMode}
        onOpenModeLauncher={() => vm.setModeChooserOpen(true)}
        activeItem={vm.batch.activeItem}
        totalItems={vm.batch.items.length}
        canUndo={vm.editor.canUndo}
        canRedo={vm.editor.canRedo}
        undoCount={vm.editor.undoCount}
        redoCount={vm.editor.redoCount}
        backendOnline={vm.backendOnline}
        health={vm.health}
        isProcessingBatch={vm.batch.isProcessingBatch}
        isExportingZip={vm.batch.isExportingZip}
        exportFormat={vm.exportOptions.format}
        onUndo={vm.editor.undo}
        onRedo={vm.editor.redo}
        onReset={vm.handleResetToOriginal}
        onNewSession={() => setNewSessionDialogOpen(true)}
        onUploadFiles={vm.handleUploadFiles}
        onRunAI={() => vm.handleRunAI("all")}
        onExportActive={() => setExportDialogOpen(true)}
        onExportZip={() => setExportDialogOpen(true)}
      />

      {/* Main Adaptive Workspace */}
      <main className="flex-1 min-h-0 flex flex-col md:flex-row relative overflow-hidden">
        {/* DESKTOP LEFT PANEL (>= 1280px, hidden in Easy Mode for clean 2-zone focus!) */}
        {!isEasyMode && (
          <aside
            aria-label="Hàng đợi ảnh, Bộ lọc và Mẫu AI"
            className={`hidden xl:flex flex-col shrink-0 border-r border-[#31394A] bg-[#13161C] min-h-0 transition-[width] duration-200 ${
              leftCollapsed ? "w-[44px]" : "w-[292px]"
            }`}
          >
          {leftCollapsed ? (
            <div className="flex flex-col items-center py-2.5 gap-2">
              <button
                type="button"
                onClick={() => setLeftCollapsed(false)}
                title="Mở rộng bảng trái"
                aria-label="Mở rộng bảng trái"
                className="p-2 rounded-lg text-[#F5A623] hover:bg-[#1E222B] cursor-pointer"
              >
                <PanelLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              {!isAiMode && (
                <button
                  type="button"
                  onClick={() => {
                    setLeftTab("filters");
                    setLeftCollapsed(false);
                  }}
                  title="Bộ lọc màu trực tiếp"
                  aria-label="Mở Bộ lọc màu trực tiếp"
                  className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#22D3EE] hover:bg-[#1E222B] cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              {!isEasyMode && (
                <button
                  type="button"
                  onClick={() => {
                    setLeftTab("templates");
                    setLeftCollapsed(false);
                  }}
                  title="Mẫu Prompt AI (23)"
                  aria-label="Mở Mẫu Prompt AI"
                  className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#F5A623] hover:bg-[#1E222B] cursor-pointer"
                >
                  <Palette className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLeftTab("batch");
                  setLeftCollapsed(false);
                }}
                title={`Batch (${vm.batch.items.length})`}
                aria-label="Mở danh sách Batch"
                className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#F8FAFC] hover:bg-[#1E222B] cursor-pointer"
              >
                <Images className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <div className="p-2 border-b border-[#31394A] shrink-0 flex items-center gap-1">
                <div
                  className={`grid gap-0.5 rounded-lg bg-[#0B0C0E] p-0.5 border border-[#31394A] flex-1 ${
                    mode === "editor" ? "grid-cols-3" : "grid-cols-2"
                  }`}
                >
                  {!isAiMode && (
                    <button
                      type="button"
                      onClick={() => setLeftTab("filters")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        leftTab === "filters"
                          ? "bg-[#222736] text-[#67E8F9]"
                          : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      <span>{isEasyMode ? "Bộ lọc màu" : "Filter"}</span>
                    </button>
                  )}
                  {!isEasyMode && (
                    <button
                      type="button"
                      onClick={() => setLeftTab("templates")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        leftTab === "templates"
                          ? "bg-[#222736] text-[#F5A623]"
                          : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <Palette className="w-3 h-3" aria-hidden="true" />
                      <span>Mẫu AI</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLeftTab("batch")}
                    className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      leftTab === "batch"
                        ? "bg-[#222736] text-[#F8FAFC]"
                        : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                    }`}
                  >
                    <Images className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {mode === "editor" ? `(${vm.batch.items.length})` : `Ảnh (${vm.batch.items.length})`}
                    </span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setLeftCollapsed(true)}
                  title="Thu gọn cột trái để mở rộng vùng ảnh"
                  aria-label="Thu gọn cột trái"
                  className="p-1.5 rounded-md text-[#98A4B8] hover:text-[#F8FAFC] hover:bg-[#1E222B] cursor-pointer shrink-0"
                >
                  <PanelLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto studio-scroll p-3">
                {leftTab === "batch"
                  ? batchPanelContent
                  : isAiMode
                    ? templatesPanelContent
                    : leftTab === "filters"
                      ? filtersPanelContent
                      : templatesPanelContent}
              </div>
            </>
          )}
          </aside>
        )}

        {/* CENTER FLUID CANVAS STAGE (Always flex-1 so smooth Bottom Sheet animation never flashes!) */}
        <section
          aria-label="Vùng xem và chỉnh sửa ảnh"
          className="flex flex-col min-w-0 flex-1 min-h-0 relative"
        >
          <ZoomStage
            ref={zoomStageRef}
            activeItem={vm.batch.activeItem}
            viewMode={vm.editor.viewMode}
            splitPercent={vm.editor.splitPercent}
            zoom={vm.editor.zoom}
            pan={vm.editor.pan}
            cropToolOpen={vm.editor.cropToolOpen}
            brushActive={brushActive && !isEasyMode}
            brushSize={brushSize}
            brushTool={brushTool}
            brushColor={brushAction === "sharpen" ? "#10B981" : "#F43F5E"}
            brushHint={
              brushAction === "sharpen"
                ? "Tô vùng xanh lên chủ thể cần làm nét · hậu cảnh giữ nguyên"
                : "Tô vùng đỏ lên chi tiết cần xóa hoặc bổ sung bằng AI"
            }
            onMaskStrokeChange={setHasMaskStrokes}
            onExitBrush={() => setBrushActive(false)}
            onResetToOriginal={vm.handleResetToOriginal}
            onViewModeChange={vm.editor.setViewMode}
            onSplitChange={vm.editor.setSplitPercent}
            onZoomChange={vm.editor.setZoom}
            onPanChange={vm.editor.setPan}
            onResetView={vm.editor.resetViewTransform}
            onToggleCropTool={() => vm.editor.setCropToolOpen((v) => !v)}
            onSelectAspect={vm.editor.setCropAspect}
            onRotate={vm.editor.rotateBy}
            onFlipH={vm.editor.toggleFlipH}
            onFlipV={vm.editor.toggleFlipV}
            onHistogramUpdate={vm.editor.setHistogram}
            onUploadFiles={vm.handleUploadFiles}
            detectedFaces={vm.activeDetectedFaces}
            selectedFaceIndex={vm.selectedFaceIndex}
            showFaceOverlay={vm.showFaceOverlay}
            bodyAnchorY={vm.retouchParams.bodyAnchorY}
            onSelectFaceIndex={vm.setSelectedFaceIndex}
            onUpdateFace={vm.updateDetectedFace}
            onToggleFaceLock={vm.toggleFaceLock}
            onAddFaceAtView={handleAddManualFaceWithMobileFocus}
            onRemoveFace={vm.removeDetectedFace}
            onChangeBodyAnchorY={(y) => vm.updateRetouchParams({ bodyAnchorY: y })}
            onFinishFaceEdit={() => vm.handleCommitRetouchSlider()}
            onDoneFaceAlign={() => {
              vm.setShowFaceOverlay(false);
              setMobileSheetOpen(true);
            }}
          />

          {/* Tablet / iPad Floating Dock Triggers (768px - 1279px) */}
          <div className="hidden md:flex xl:hidden items-center justify-between pointer-events-none absolute inset-x-3 bottom-[98px] z-20">
            <button
              type="button"
              onClick={() => setTabletDrawer("left")}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#47536B] bg-[#13161C]/94 backdrop-blur-md hover:border-[#F5A623] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] shadow-xl cursor-pointer"
            >
              <PanelLeft className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
              <span>
                {isEasyMode ? "Bộ lọc & Ảnh" : isAiMode ? "Mẫu AI & Batch" : "Filter, Mẫu AI & Batch"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTabletDrawer("right")}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#47536B] bg-[#13161C]/94 backdrop-blur-md hover:border-[#22D3EE] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] shadow-xl cursor-pointer"
            >
              <PanelRight className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
              <span>
                {isEasyMode ? "Makeup & Sáng tối" : isAiMode ? "AI Studio & Review" : "Hậu kì & AI Pro"}
              </span>
            </button>
          </div>

          {/* Bottom Lightroom Filmstrip Ribbon (Tablet + Desktop) */}
          <div className="hidden md:block">
            <BatchFilmstrip
              items={vm.batch.items}
              activeId={vm.batch.activeId}
              templates={vm.templates}
              variant="ribbon"
              onSelect={vm.batch.setActiveId}
              onRemove={vm.batch.removeItem}
              onUploadFiles={vm.handleUploadFiles}
            />
          </div>
        </section>

        {/* DESKTOP RIGHT INSPECTOR PANEL (>= 1280px, default collapsed across all 3 modes!) */}
        <aside
          aria-label="Bảng thông số hậu kì và điều khiển AI"
          className={`hidden xl:flex flex-col shrink-0 border-l border-[#31394A] bg-[#13161C] min-h-0 transition-[width] duration-200 ${
            rightCollapsed ? "w-[44px]" : isEasyMode ? "w-[368px]" : "w-[336px]"
          }`}
        >
          {rightCollapsed ? (
            <div className="flex flex-col items-center py-2.5 gap-2">
              <button
                type="button"
                onClick={() => setRightCollapsed(false)}
                title="Mở rộng thanh công cụ phải"
                aria-label="Mở rộng thanh công cụ phải"
                className="p-2 rounded-lg text-[#22D3EE] hover:bg-[#1E222B] cursor-pointer"
              >
                <PanelRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {isEasyMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEasyTab("filters");
                      setRightCollapsed(false);
                    }}
                    title="Bộ lọc màu"
                    aria-label="Mở Bộ lọc màu"
                    className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#22D3EE] hover:bg-[#1E222B] cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEasyTab("light");
                      setRightCollapsed(false);
                    }}
                    title="Ánh sáng & Tương phản"
                    aria-label="Mở Ánh sáng"
                    className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#F5A623] hover:bg-[#1E222B] cursor-pointer"
                  >
                    <SunMedium className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEasyTab("makeup");
                      setRightCollapsed(false);
                    }}
                    title="Makeup & Gương mặt"
                    aria-label="Mở Makeup"
                    className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#34D399] hover:bg-[#1E222B] cursor-pointer"
                  >
                    <ScanFace className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEasyTab("frame");
                      setRightCollapsed(false);
                    }}
                    title="Khung Photobooth & Crop"
                    aria-label="Mở Khung ảnh"
                    className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#F472B6] hover:bg-[#1E222B] cursor-pointer"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <>
                  {!isAiMode && (
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectRightTab("develop");
                        setRightCollapsed(false);
                      }}
                      title="Hậu kì Lightroom"
                      aria-label="Mở bảng Hậu kì"
                      className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#F5A623] hover:bg-[#1E222B] cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectRightTab("ai");
                      setRightCollapsed(false);
                    }}
                    title="AI Studio"
                    aria-label="Mở bảng AI Studio"
                    className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#22D3EE] hover:bg-[#1E222B] cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectRightTab("brush");
                      setRightCollapsed(false);
                    }}
                    title="Cọ AI (Xóa / Bổ sung / Làm nét)"
                    aria-label="Mở bảng Cọ AI"
                    className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#F472B6] hover:bg-[#1E222B] cursor-pointer"
                  >
                    <Brush className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectRightTab("review");
                      setRightCollapsed(false);
                    }}
                    title="AI Review đánh giá ảnh"
                    aria-label="Mở bảng AI Review"
                    className="p-2 rounded-lg text-[#A8B3C7] hover:text-[#22D3EE] hover:bg-[#1E222B] cursor-pointer"
                  >
                    <ScanEye className="w-4 h-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          ) : isEasyMode ? (
            renderEasyStudio(true)
          ) : (
            <>
              <div className="p-2 border-b border-[#31394A] shrink-0 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRightCollapsed(true)}
                  title="Thu gọn cột phải để mở rộng vùng ảnh"
                  aria-label="Thu gọn cột phải"
                  className="p-1.5 rounded-md text-[#98A4B8] hover:text-[#F8FAFC] hover:bg-[#1E222B] cursor-pointer shrink-0"
                >
                  <PanelRight className="w-4 h-4" aria-hidden="true" />
                </button>

                {isEasyMode ? (
                  <div className="flex-1 flex items-center justify-between rounded-lg bg-[#0B0C0E] px-2.5 py-1.5 border border-[#34D399]/40">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#6EE7B7]">
                      <Zap className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                      <span>Chỉnh nhanh · Sáng & Makeup</span>
                    </span>
                  </div>
                ) : (
                  <div
                    role="tablist"
                    aria-label="Công cụ hậu kì và AI"
                    className={`grid gap-0.5 rounded-lg bg-[#0B0C0E] p-0.5 border border-[#31394A] flex-1 ${
                      isAiMode ? "grid-cols-3" : "grid-cols-4"
                    }`}
                  >
                    {!isAiMode && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={rightTab === "develop"}
                        onClick={() => handleSelectRightTab("develop")}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                          rightTab === "develop"
                            ? "bg-[#222736] text-[#F5A623]"
                            : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                        }`}
                      >
                        <SlidersHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Hậu kì</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === "ai"}
                      onClick={() => handleSelectRightTab("ai")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                        rightTab === "ai"
                          ? "bg-[#222736] text-[#F5A623]"
                          : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <Wand2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{isAiMode ? "AI Studio" : "AI"}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === "brush"}
                      onClick={() => handleSelectRightTab("brush")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                        rightTab === "brush"
                          ? "bg-[#222736] text-[#F472B6]"
                          : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <Brush className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Cọ AI</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === "review"}
                      onClick={() => handleSelectRightTab("review")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                        rightTab === "review"
                          ? "bg-[#222736] text-[#67E8F9]"
                          : "text-[#A8B3C7] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <ScanEye className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Review</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto studio-scroll p-3">
                {isEasyMode
                  ? easyRightPanelContent
                  : isAiMode
                    ? rightTab === "review"
                      ? reviewPanelContent
                      : rightTab === "brush"
                        ? brushPanelContent
                        : aiPanelContent
                    : rightTab === "develop"
                      ? developPanelContent
                      : rightTab === "ai"
                        ? aiPanelContent
                        : rightTab === "brush"
                          ? brushPanelContent
                          : reviewPanelContent}
              </div>
            </>
          )}
        </aside>

        {/* MOBILE BOTTOM SHEET (< 768px - smooth 2-state half-screen single-scroll native sheet) */}
        <MobileBottomSheet
          workspaceMode={mode}
          activeTab={mobileTab}
          onChangeTab={handleSelectMobileTab}
          isOpen={mobileSheetOpen}
          onToggleOpen={setMobileSheetOpen}
          totalItems={vm.batch.items.length}
          isProcessingBatch={vm.batch.isProcessingBatch}
          onRunAllAI={() => vm.handleRunAI("all")}
          batchContent={batchPanelContent}
          brushContent={brushPanelContent}
          easyFiltersContent={easyFiltersContent}
          easyLightContent={easyLightContent}
          easyMakeupContent={easyMakeupContent}
          easyFrameContent={easyFrameContent}
          styleContent={
            isAiMode ? (
              templatesPanelContent
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B0C0E] p-1 border border-[#31394A]">
                  <button
                    type="button"
                    onClick={() => setMobileStyleMode("filters")}
                    className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      mobileStyleMode === "filters"
                        ? "bg-[#222736] text-[#67E8F9]"
                        : "text-[#A8B3C7]"
                    }`}
                  >
                    Filter tức thì ({INSTANT_FILTER_PRESETS.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileStyleMode("templates")}
                    className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      mobileStyleMode === "templates"
                        ? "bg-[#222736] text-[#F5A623]"
                        : "text-[#A8B3C7]"
                    }`}
                  >
                    Mẫu AI ({vm.templates.length})
                  </button>
                </div>
                {mobileStyleMode === "filters" ? filtersPanelContent : templatesPanelContent}
              </div>
            )
          }
          aiContent={
            isAiMode ? (
              aiPanelContent
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B0C0E] p-1 border border-[#31394A]">
                  <button
                    type="button"
                    onClick={() => setMobileAiMode("ai")}
                    className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      mobileAiMode === "ai"
                        ? "bg-[#222736] text-[#F5A623]"
                        : "text-[#A8B3C7]"
                    }`}
                  >
                    AI Studio & Làm nét
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileAiMode("review")}
                    className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      mobileAiMode === "review"
                        ? "bg-[#222736] text-[#67E8F9]"
                        : "text-[#A8B3C7]"
                    }`}
                  >
                    AI Review & Đề xuất
                  </button>
                </div>
                {mobileAiMode === "review" ? reviewPanelContent : aiPanelContent}
              </div>
            )
          }
          developContent={isAiMode ? reviewPanelContent : developPanelContent}
        />

        {/* TABLET SLIDE-OVER DRAWERS (768px - 1279px) */}
        <TabletDrawer
          open={tabletDrawer === "left"}
          side="left"
          title={isEasyMode ? "Bộ lọc & Ảnh" : isAiMode ? "Mẫu AI & Batch" : "Filter, Mẫu AI & Batch"}
          onClose={() => setTabletDrawer(null)}
        >
          <div className="p-3 space-y-4">
            <div
              className={`grid gap-1 rounded-lg bg-[#0B0C0E] p-1 border border-[#31394A] ${
                mode === "editor" ? "grid-cols-3" : "grid-cols-2"
              }`}
            >
              {!isAiMode && (
                <button
                  type="button"
                  onClick={() => setLeftTab("filters")}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    leftTab === "filters" ? "bg-[#222736] text-[#67E8F9]" : "text-[#A8B3C7]"
                  }`}
                >
                  Bộ lọc
                </button>
              )}
              {!isEasyMode && (
                <button
                  type="button"
                  onClick={() => setLeftTab("templates")}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    leftTab === "templates" ? "bg-[#222736] text-[#F5A623]" : "text-[#A8B3C7]"
                  }`}
                >
                  Mẫu AI
                </button>
              )}
              <button
                type="button"
                onClick={() => setLeftTab("batch")}
                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  leftTab === "batch" ? "bg-[#222736] text-[#F8FAFC]" : "text-[#A8B3C7]"
                }`}
              >
                Batch ({vm.batch.items.length})
              </button>
            </div>
            {leftTab === "batch"
              ? batchPanelContent
              : isEasyMode
                ? filtersPanelContent
                : isAiMode
                  ? templatesPanelContent
                  : leftTab === "filters"
                    ? filtersPanelContent
                    : templatesPanelContent}
          </div>
        </TabletDrawer>

        <TabletDrawer
          open={tabletDrawer === "right"}
          side="right"
          title={
            isEasyMode
              ? "Easy Mode · Chỉnh nhanh"
              : isAiMode
                ? "AI Studio & AI Review"
                : "Hậu kì, AI Edit & AI Review"
          }
          onClose={() => setTabletDrawer(null)}
        >
          {isEasyMode ? (
            renderEasyStudio(false, true)
          ) : (
            <div className="p-3 space-y-4">
              <div
                role="tablist"
                aria-label="Công cụ hậu kì và AI"
                className={`grid gap-1 rounded-lg bg-[#0B0C0E] p-1 border border-[#31394A] ${
                  isAiMode ? "grid-cols-3" : "grid-cols-4"
                }`}
              >
                {!isAiMode && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === "develop"}
                    onClick={() => handleSelectRightTab("develop")}
                    className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      rightTab === "develop" ? "bg-[#222736] text-[#F5A623]" : "text-[#A8B3C7]"
                    }`}
                  >
                    Hậu kì
                  </button>
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === "ai"}
                  onClick={() => handleSelectRightTab("ai")}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    rightTab === "ai" ? "bg-[#222736] text-[#F5A623]" : "text-[#A8B3C7]"
                  }`}
                >
                  AI Edit
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === "brush"}
                  onClick={() => handleSelectRightTab("brush")}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    rightTab === "brush" ? "bg-[#222736] text-[#F472B6]" : "text-[#A8B3C7]"
                  }`}
                >
                  Cọ AI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === "review"}
                  onClick={() => handleSelectRightTab("review")}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    rightTab === "review" ? "bg-[#222736] text-[#67E8F9]" : "text-[#A8B3C7]"
                  }`}
                >
                  Review
                </button>
              </div>
              {isAiMode
                ? rightTab === "review"
                  ? reviewPanelContent
                  : rightTab === "brush"
                    ? brushPanelContent
                    : aiPanelContent
                : rightTab === "develop"
                  ? developPanelContent
                  : rightTab === "ai"
                    ? aiPanelContent
                    : rightTab === "brush"
                      ? brushPanelContent
                      : reviewPanelContent}
            </div>
          )}
        </TabletDrawer>
      </main>

      {/* Studio Export Format Dialog */}
      <ExportDialog
        open={exportDialogOpen}
        activeItem={vm.batch.activeItem}
        totalItems={vm.batch.items.length}
        options={vm.exportOptions}
        isExportingZip={vm.batch.isExportingZip}
        onChangeOptions={vm.updateExportOptions}
        onExportSingle={(customName) => vm.handleExportActive(customName)}
        onExportZip={(customArchive) => vm.handleExportZip(customArchive)}
        onClose={() => setExportDialogOpen(false)}
      />

      {/* New Session / Reset Workspace Dialog */}
      <NewSessionDialog
        open={newSessionDialogOpen}
        totalItems={vm.batch.items.length}
        onConfirmClear={vm.handleNewSession}
        onConfirmAndUpload={(files) => {
          vm.handleNewSession();
          void vm.handleUploadFiles(files);
        }}
        onClose={() => setNewSessionDialogOpen(false)}
      />

      {/* First-Open & Switchable 3-Mode Launcher Overlay */}
      <ModeLauncherOverlay
        open={vm.modeChooserOpen}
        currentMode={mode}
        onSelectMode={handleChangeWorkspaceMode}
        onClose={vm.dismissModeChooser}
      />

      {/* Studio Toast Notification */}
      <AnimatePresence>
        {vm.toast && (
          <motion.div
            key={vm.toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full border border-[#363D4D] bg-[#14171D]/95 backdrop-blur-md px-4 py-2 text-xs font-medium text-[#F5F7FA] shadow-2xl flex items-center gap-2 max-w-[90vw]"
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                vm.toast.tone === "success"
                  ? "bg-[#10B981]"
                  : vm.toast.tone === "warning"
                    ? "bg-[#F5A623]"
                    : "bg-[#22D3EE]"
              }`}
              aria-hidden="true"
            />
            <span className="truncate">{vm.toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
