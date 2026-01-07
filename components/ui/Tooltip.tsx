"use client";

import { ReactNode } from "react";

type TooltipProps = {
  label: string;
  children: ReactNode;
};

export default function Tooltip({ label, children }: TooltipProps) {
  return (
    <div className="relative group inline-flex items-center z-50">
      {/* Trigger */}
      {children}

      {/* Tooltip */}
      <div
        className="
          pointer-events-none
          absolute top-7 left-1/2 -translate-x-1/2 z-40
          whitespace-nowrap
          rounded-xl bg-card-background
          border border-input-border
          px-3 py-1.5
          text-xs text-foreground
          shadow-lg
          opacity-0 scale-95
          group-hover:opacity-100 group-hover:scale-100
          transition-all duration-150
        "
      >
        {label}

        {/* Arrow */}
        <div
          className="
            absolute -top-1 left-1/2 -translate-x-1/2
            h-2 w-2 rotate-45
            bg-card-background
            border-l border-t border-input-border
          "
        />
      </div>
    </div>
  );
}
