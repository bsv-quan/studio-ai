"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clonePostProcess,
  createDefaultPostProcess,
  type ColorGradingParams,
  type CompareViewMode,
  type CropAspect,
  type CurveChannel,
  type CurvePoint,
  type EditHistory,
  type HistogramData,
  type HslChannelAdjust,
  type HslColorKey,
  type LutPresetId,
  type PhotoEditSnapshot,
  type PhotoboothParams,
  type PostProcessParams,
} from "@/models/photo.model";
import { emptyHistogram } from "@/services/canvas-engine";

export const MAX_HISTORY_STEPS = 200;

const EMPTY_HISTORY: EditHistory = { past: [], future: [] };

export type DevelopSectionKey =
  | "histogram"
  | "luts"
  | "retouch"
  | "photobooth"
  | "light"
  | "curves"
  | "color"
  | "hsl"
  | "grading"
  | "effects";

export const DEFAULT_SECTIONS_OPEN: Record<DevelopSectionKey, boolean> = {
  histogram: true,
  luts: true,
  retouch: false,
  photobooth: false,
  light: true,
  curves: true,
  color: true,
  hsl: false,
  grading: false,
  effects: false,
};

function cloneSnapshot(snap: PhotoEditSnapshot): PhotoEditSnapshot {
  return {
    postProcess: clonePostProcess(snap.postProcess),
    aiOutputUrl: snap.aiOutputUrl,
    activeFilterId: snap.activeFilterId,
    filterIntensity: snap.filterIntensity,
  };
}

export function useEditorViewModel(
  activePhotoId: string | null,
  currentSnapshot: PhotoEditSnapshot,
  onCommitParams: (next: PostProcessParams) => void,
  onRestoreSnapshot: (snap: PhotoEditSnapshot) => void
) {
  const currentParams = currentSnapshot.postProcess;
  const [historyByPhotoId, setHistoryByPhotoId] = useState<Record<string, EditHistory>>({});
  const historyRef = useRef<Record<string, EditHistory>>(historyByPhotoId);
  useEffect(() => {
    historyRef.current = historyByPhotoId;
  }, [historyByPhotoId]);

  const [viewMode, setViewMode] = useState<CompareViewMode>("split");
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cropToolOpen, setCropToolOpen] = useState<boolean>(false);
  const [histogram, setHistogram] = useState<HistogramData>(() => emptyHistogram());
  const [sectionsOpen, setSectionsOpen] =
    useState<Record<DevelopSectionKey, boolean>>(DEFAULT_SECTIONS_OPEN);

  const activeHistory = activePhotoId
    ? (historyByPhotoId[activePhotoId] ?? EMPTY_HISTORY)
    : EMPTY_HISTORY;

  const snapshotHistory = useCallback(() => {
    if (!activePhotoId) return;
    const snap = cloneSnapshot(currentSnapshot);
    setHistoryByPhotoId((prev) => {
      const current = prev[activePhotoId] ?? EMPTY_HISTORY;
      return {
        ...prev,
        [activePhotoId]: {
          past: [...current.past.slice(-(MAX_HISTORY_STEPS - 1)), snap],
          future: [],
        },
      };
    });
  }, [activePhotoId, currentSnapshot]);

  const pushAndApply = useCallback(
    (next: PostProcessParams) => {
      snapshotHistory();
      onCommitParams(next);
    },
    [snapshotHistory, onCommitParams]
  );

  const setParam = useCallback(
    <K extends keyof PostProcessParams>(key: K, value: PostProcessParams[K]) => {
      onCommitParams({ ...currentParams, [key]: value });
    },
    [currentParams, onCommitParams]
  );

  const setCurveChannel = useCallback(
    (channel: CurveChannel, points: CurvePoint[]) => {
      onCommitParams({
        ...currentParams,
        curves: {
          ...currentParams.curves,
          [channel]: points.map((p) => ({ ...p })),
        },
      });
    },
    [currentParams, onCommitParams]
  );

  const setHslChannel = useCallback(
    (colorKey: HslColorKey, patch: Partial<HslChannelAdjust>) => {
      onCommitParams({
        ...currentParams,
        hsl: {
          ...currentParams.hsl,
          [colorKey]: {
            ...currentParams.hsl[colorKey],
            ...patch,
          },
        },
      });
    },
    [currentParams, onCommitParams]
  );

  const setColorGrading = useCallback(
    (patch: Partial<ColorGradingParams>) => {
      onCommitParams({
        ...currentParams,
        colorGrading: {
          ...currentParams.colorGrading,
          ...patch,
        },
      });
    },
    [currentParams, onCommitParams]
  );

  const setPhotobooth = useCallback(
    (patch: Partial<PhotoboothParams>) => {
      onCommitParams({
        ...currentParams,
        photobooth: {
          ...currentParams.photobooth,
          ...patch,
        },
      });
    },
    [currentParams, onCommitParams]
  );

  const setLut = useCallback(
    (lut: LutPresetId) => {
      pushAndApply({ ...currentParams, lut });
    },
    [currentParams, pushAndApply]
  );

  const setCropAspect = useCallback(
    (cropAspect: CropAspect) => {
      pushAndApply({ ...currentParams, cropAspect });
    },
    [currentParams, pushAndApply]
  );

  const rotateBy = useCallback(
    (delta: 90 | -90) => {
      const nextRot = (currentParams.rotation + delta + 360) % 360;
      pushAndApply({ ...currentParams, rotation: nextRot });
    },
    [currentParams, pushAndApply]
  );

  const toggleFlipH = useCallback(() => {
    pushAndApply({ ...currentParams, flipH: !currentParams.flipH });
  }, [currentParams, pushAndApply]);

  const toggleFlipV = useCallback(() => {
    pushAndApply({ ...currentParams, flipV: !currentParams.flipV });
  }, [currentParams, pushAndApply]);

  const resetAll = useCallback(() => {
    pushAndApply(createDefaultPostProcess());
  }, [pushAndApply]);

  const undo = useCallback(() => {
    if (!activePhotoId) return;
    const current = historyRef.current[activePhotoId];
    if (!current || current.past.length === 0) return;

    const previous = current.past[current.past.length - 1];
    const currentSnap = cloneSnapshot(currentSnapshot);

    setHistoryByPhotoId((prev) => {
      const entry = prev[activePhotoId] ?? EMPTY_HISTORY;
      if (entry.past.length === 0) return prev;
      return {
        ...prev,
        [activePhotoId]: {
          past: entry.past.slice(0, -1),
          future: [currentSnap, ...entry.future.slice(0, MAX_HISTORY_STEPS - 1)],
        },
      };
    });

    onRestoreSnapshot(cloneSnapshot(previous));
  }, [activePhotoId, currentSnapshot, onRestoreSnapshot]);

  const redo = useCallback(() => {
    if (!activePhotoId) return;
    const current = historyRef.current[activePhotoId];
    if (!current || current.future.length === 0) return;

    const next = current.future[0];
    const currentSnap = cloneSnapshot(currentSnapshot);

    setHistoryByPhotoId((prev) => {
      const entry = prev[activePhotoId] ?? EMPTY_HISTORY;
      if (entry.future.length === 0) return prev;
      return {
        ...prev,
        [activePhotoId]: {
          past: [...entry.past.slice(-(MAX_HISTORY_STEPS - 1)), currentSnap],
          future: entry.future.slice(1),
        },
      };
    });

    onRestoreSnapshot(cloneSnapshot(next));
  }, [activePhotoId, currentSnapshot, onRestoreSnapshot]);

  const resetViewTransform = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const clearHistory = useCallback((photoId?: string) => {
    if (photoId) {
      setHistoryByPhotoId((prev) => {
        const next = { ...prev };
        delete next[photoId];
        return next;
      });
    } else {
      setHistoryByPhotoId({});
    }
  }, []);

  const setSectionOpen = useCallback((key: DevelopSectionKey, open: boolean) => {
    setSectionsOpen((prev) => (prev[key] === open ? prev : { ...prev, [key]: open }));
  }, []);

  const setAllSectionsOpen = useCallback((open: boolean) => {
    setSectionsOpen({
      histogram: open,
      luts: open,
      retouch: open,
      photobooth: open,
      light: open,
      curves: open,
      color: open,
      hsl: open,
      grading: open,
      effects: open,
    });
  }, []);

  const allSectionsExpanded = Object.values(sectionsOpen).every(Boolean);

  return {
    viewMode,
    splitPercent,
    zoom,
    pan,
    cropToolOpen,
    histogram,
    sectionsOpen,
    allSectionsExpanded,
    undoCount: activeHistory.past.length,
    redoCount: activeHistory.future.length,
    canUndo: activeHistory.past.length > 0,
    canRedo: activeHistory.future.length > 0,
    setViewMode,
    setSplitPercent,
    setZoom,
    setPan,
    setCropToolOpen,
    setHistogram,
    setParam,
    setCurveChannel,
    setHslChannel,
    setColorGrading,
    setPhotobooth,
    snapshotHistory,
    setLut,
    setCropAspect,
    rotateBy,
    toggleFlipH,
    toggleFlipV,
    resetAll,
    undo,
    redo,
    resetViewTransform,
    clearHistory,
    setSectionOpen,
    setAllSectionsOpen,
  };
}
