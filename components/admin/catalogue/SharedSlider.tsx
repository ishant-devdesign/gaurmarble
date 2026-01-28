"use client";

import Tooltip from "@/components/ui/Tooltip";
import { RefreshCcwDot } from "lucide-react";
import React, { useMemo, useRef } from "react";

const TICK_GAP = 5; // px spacing between ticks
const TICK_WIDTH = 1; // px width of each tick

type SharedSliderProps = {
  label?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  symmetric?: boolean;
  onChange: (v: number) => void;
  onReset?: () => void;
};

export default function SharedSlider({
  label,
  min,
  max,
  step = 1,
  value,
  symmetric = false,
  onChange,
  onReset,
}: SharedSliderProps) {
  // Generate tick values based on range
  const VALUES = useMemo(() => {
    return Array.from({ length: 41 }, (_, i) => -100 + i * 5); // -100..100
  }, []);

  const CENTER_INDEX = VALUES.indexOf(0); // Index 20

  // Clamp value to min/max
  const clamped = Math.max(min, Math.min(max, value));

  // Snap value to nearest tick (multiple of 5)
  const snappedTickValue = Math.round(clamped / 5) * 5;
  const tickIndex = VALUES.indexOf(snappedTickValue);

  // Calculate the EXACT pixel offset from center tick to current tick
  const tickStep = TICK_WIDTH + TICK_GAP; // 7px per tick interval
  const translatePx = -(tickIndex - CENTER_INDEX) * tickStep;

  // Drag state
  const dragStartX = useRef<number | null>(null);
  const startValue = useRef(0);
  const isDragging = useRef(false);

  function onPointerDown(e: React.PointerEvent) {
    isDragging.current = true;
    dragStartX.current = e.clientX;
    startValue.current = clamped;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (dragStartX.current == null || !isDragging.current) return;

    const dx = e.clientX - dragStartX.current;

    // Each tickStep (7px) represents a 5-point value change
    const valueChange = -(dx / tickStep) * 5;

    let next = startValue.current + valueChange;

    // Clamp to min/max
    next = Math.max(min, Math.min(max, next));

    // Snap to step
    next = Math.round(next / step) * step;

    onChange(next);
  }

  function onPointerUp(e: React.PointerEvent) {
    isDragging.current = false;
    dragStartX.current = null;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  }

  function onPointerCancel(e: React.PointerEvent) {
    isDragging.current = false;
    dragStartX.current = null;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  }

  // Build tick visuals
  const ticks = useMemo(() => {
    return VALUES.map((v, i) => {
      const abs = Math.abs(v);

      let height = 8;
      let opacity = 0.35;

      // BIG ticks at endpoints and center
      if (v === 0 || abs === 100) {
        height = 24;
        opacity = 1;
      }
      // MEDIUM ticks at 50
      else if (abs === 50) {
        height = 20;
        opacity = 0.9;
      }
      // SMALL ticks for everything else
      else {
        height = 8;
        opacity = 0.6;
      }

      // Highlight ticks between 0 and current value
      const isBetweenZeroAndCurrent =
        (snappedTickValue >= 0 && v >= 0 && v <= snappedTickValue) ||
        (snappedTickValue < 0 && v <= 0 && v >= snappedTickValue);

      if (isBetweenZeroAndCurrent && v !== 0 && abs !== 100 && abs !== 50) {
        height = 14;
        opacity = 1;
      }

      // Highlight the current tick
      if (i === tickIndex) {
        height = Math.max(height, 18);
        opacity = 1;
      }

      // For non-symmetric (zoom): hide negative side but KEEP as spacer
      const isNegative = v < 0;
      const shouldHide = !symmetric && isNegative;

      return { height, opacity, shouldHide };
    });
  }, [tickIndex, snappedTickValue, symmetric, VALUES]);

  return (
    <div className="w-full">
      {/* Label on top */}
      {label && <div className="text-xs text-gray-600 mb-2">{label}</div>}

      <div className="flex items-center rounded-full bg-white border border-badge-border p-1">
        {/* VALUE DISPLAY - LEFT */}
        <div className="w-12 text-sm font-medium tabular-nums text-gray-800 select-none text-center">
          {Math.round(clamped)}
        </div>

        {/* TRACK - CENTER */}
        <div
          className="relative flex-1 h-9 select-none overflow-hidden"
          style={{
            touchAction: "none",
            cursor: isDragging.current ? "grabbing" : "grab",
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          {/* FIXED CENTER INDICATOR */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 1,
              bottom: 1,
              width: 3,
              transform: "translateX(-50%)",
              background: "#111827",
              borderRadius: 999,
              zIndex: 10,
            }}
          />

          {/* MOVING RAIL WITH TICKS */}
          <div className="absolute inset-y-0 left-0 right-0 pointer-events-none">
            <div
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: `translate(calc(-50% + ${translatePx}px), -50%)`,
                display: "flex",
                alignItems: "center",
                gap: `${TICK_GAP}px`,
                height: "100%",
                transition: isDragging.current
                  ? "none"
                  : "transform 100ms ease-out",
              }}
            >
              {ticks.map((t, i) => (
                <div
                  key={i}
                  style={{
                    width: TICK_WIDTH,
                    height: t.shouldHide ? 8 : t.height,
                    background: `rgba(17,24,39,${t.shouldHide ? 0 : t.opacity})`,
                    borderRadius: 999,
                    flex: "0 0 auto",
                    transition: "height 150ms ease-out, opacity 150ms ease-out",
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* RESET BUTTON - INSIDE TRACK ON RIGHT */}
        {onReset && (
          <div className="flex w-12 justify-end items-center">
            <Tooltip label={`Reset ${label || "value"}`}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onReset();
                }}
                className="flex justify-center items-center p-2 rounded-full hover:bg-input-background transition-colors pointer-events-auto"
                style={{ width: 36, height: 36 }}
              >
                <RefreshCcwDot size={16} />
              </button>
            </Tooltip>
          </div>
        )}
      </div>
    </div>
  );
}
