"use client";

import React, { createContext, useContext } from "react";
import { useStudioViewModel } from "@/viewmodels/useStudioViewModel";

type StudioContextValue = ReturnType<typeof useStudioViewModel>;

const StudioContext = createContext<StudioContextValue | null>(null);

/**
 * Root-level persistent Studio Provider mounted in layout.tsx so navigating
 * between Studio (/) and Gallery (/gallery) never loses loaded photos,
 * post-processing parameters, undo/redo history, or active batch progress.
 */
export function StudioProvider({ children }: { children: React.ReactNode }) {
  const studio = useStudioViewModel();
  return <StudioContext.Provider value={studio}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error("useStudio must be used inside <StudioProvider>");
  }
  return ctx;
}
