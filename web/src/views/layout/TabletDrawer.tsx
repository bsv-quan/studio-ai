"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import React from "react";

interface TabletDrawerProps {
  open: boolean;
  side: "left" | "right";
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function TabletDrawer({ open, side, title, onClose, children }: TabletDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40 xl:hidden flex" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: side === "left" ? -340 : 340 }}
            animate={{ x: 0 }}
            exit={{ x: side === "left" ? -340 : 340 }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className={`relative z-50 h-full w-[320px] max-w-[88vw] bg-[#121418] border-[#242832] flex flex-col shadow-2xl ${
              side === "left" ? "mr-auto border-r" : "ml-auto border-l"
            }`}
          >
            <div className="h-12 px-3.5 border-b border-[#242832] flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#F5F7FA]">
                {title}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng bảng công cụ"
                className="p-1.5 rounded-md text-[#A6B0C3] hover:text-[#F5F7FA] hover:bg-[#1E222B] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto studio-scroll studio-scroll-shadows">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
