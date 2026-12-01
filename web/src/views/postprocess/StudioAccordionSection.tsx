"use client";

import { ChevronDown, RotateCcw } from "lucide-react";
import React from "react";

interface StudioAccordionSectionProps {
  title: string;
  icon?: React.ReactNode;
  open: boolean;
  onToggle: (nextOpen: boolean) => void;
  hasEdits?: boolean;
  badge?: string;
  onReset?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}

/**
 * Native <details>/<summary> Lightroom-style collapsible module.
 * - Keeps chevron directly before label text for clean vertical scanning.
 * - Avoids headings inside <summary> for JAWS/TalkBack accessibility.
 * - Uses ::details-content + interpolate-size: allow-keywords for smooth animation.
 */
export function StudioAccordionSection({
  title,
  icon,
  open,
  onToggle,
  hasEdits = false,
  badge,
  onReset,
  disabled = false,
  children,
}: StudioAccordionSectionProps) {
  return (
    <details
      open={open}
      onToggle={(e) => {
        const nextOpen = (e.currentTarget as HTMLDetailsElement).open;
        if (nextOpen !== open) {
          onToggle(nextOpen);
        }
      }}
      className={`studio-accordion ${disabled ? "opacity-50" : ""}`}
    >
      <summary>
        <span className="flex items-center gap-1.5 min-w-0">
          <ChevronDown
            className="accordion-chevron w-3.5 h-3.5 text-[#A8B3C7] shrink-0"
            aria-hidden="true"
          />
          {icon && <span className="shrink-0 flex items-center">{icon}</span>}
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] truncate">
            {title}
          </span>
          {hasEdits && (
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#F5A623] shrink-0 shadow-[0_0_6px_#F5A623]"
              title="Mục này đang có chỉnh sửa"
              aria-label="Đã chỉnh sửa"
            />
          )}
        </span>

        <span className="flex items-center gap-1.5 shrink-0">
          {badge && (
            <span className="font-mono-tech text-[10px] font-medium text-[#B8C2D4] bg-[#13161C] border border-[#31394A] rounded px-1.5 py-0.5">
              {badge}
            </span>
          )}
          {onReset && hasEdits && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onReset();
              }}
              title={`Đặt lại ${title}`}
              aria-label={`Đặt lại ${title}`}
              className="p-1 rounded text-[#B8C2D4] hover:text-[#F5A623] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </span>
      </summary>

      <div
        className={`px-3 pb-3 pt-1 border-t border-[#2E3647] ${
          disabled ? "pointer-events-none" : ""
        }`}
      >
        {children}
      </div>
    </details>
  );
}
