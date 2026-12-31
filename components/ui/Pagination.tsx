import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationProps = {
  page: number; // 1-based
  totalPages: number;
  onPageChange: (newPage: number) => void;
};

function range(from: number, to: number) {
  const out: number[] = [];
  for (let i = from; i <= to; i++) out.push(i);
  return out;
}

// Builds: 1 2 3 … 11 12
function buildPages(current: number, total: number) {
  if (total <= 7) return range(1, total);

  const pages: (number | "ellipsis")[] = [];

  pages.push(1, 2, 3);

  if (current > 5) pages.push("ellipsis");

  const middleStart = Math.max(4, current - 1);
  const middleEnd = Math.min(total - 3, current + 1);

  for (let i = middleStart; i <= middleEnd; i++) {
    if (!pages.includes(i)) pages.push(i);
  }

  if (current < total - 4) pages.push("ellipsis");

  pages.push(total - 1, total);

  return Array.from(new Set(pages));
}

export default function Pagination({
  page,
  totalPages,
  onPageChange,
}: PaginationProps) {
  const [jumpValue, setJumpValue] = useState("");

  const pages = useMemo(() => buildPages(page, totalPages), [page, totalPages]);

  function goTo(p: number) {
    if (p < 1) p = 1;
    if (p > totalPages) p = totalPages;
    if (p === page) return;
    onPageChange(p);
  }

  function handleJumpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(jumpValue);
    if (!Number.isFinite(n)) return;
    goTo(Math.trunc(n));
    setJumpValue("");
  }

  if (totalPages <= 1) return null;

  return (
    <div className="w-full pt-4 space-y-4">
      {/* ================= MOBILE ================= */}
      <div className="flex flex-col gap-3 md:hidden">
        {/* Top row */}
        <div className="flex items-center justify-between">
          <button
            aria-label="Previous page"
            onClick={() => goTo(page - 1)}
            disabled={page <= 1}
            className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center disabled:opacity-40"
          >
            <ChevronLeft size={22} />
          </button>

          <div className="text-lg font-medium">
            Page {page} of {totalPages}
          </div>

          <button
            aria-label="Next page"
            onClick={() => goTo(page + 1)}
            disabled={page >= totalPages}
            className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center disabled:opacity-40"
          >
            <ChevronRight size={22} />
          </button>
        </div>

        {/* Go to */}
        <form onSubmit={handleJumpSubmit} className="flex items-center gap-3">
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            value={jumpValue}
            onChange={(e) => setJumpValue(e.target.value)}
            placeholder="Go to page"
            className="flex-1 h-12 rounded-full bg-gray-100 px-4 outline-none"
          />
          <button
            type="submit"
            className="h-12 px-6 rounded-full bg-black text-white text-lg"
          >
            Go
          </button>
        </form>
      </div>

      {/* ================= DESKTOP ================= */}
      <div className="hidden md:flex w-full items-center justify-between">
        {/* Left: Go to */}
        <form onSubmit={handleJumpSubmit} className="flex items-center gap-3">
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            value={jumpValue}
            onChange={(e) => setJumpValue(e.target.value)}
            placeholder="Go to page"
            className="flex-1 h-12 rounded-full bg-gray-100 px-4 outline-none"
          />
          <button
            type="submit"
            className="h-12 px-6 rounded-full bg-black text-white text-lg"
          >
            Go
          </button>
        </form>

        {/* Right: pagination */}
        <div className="flex items-center gap-4">
          <button
            aria-label="Previous page"
            onClick={() => goTo(page - 1)}
            disabled={page <= 1}
            className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center disabled:opacity-40"
          >
            <ChevronLeft size={22} />
          </button>

          <div className="flex items-center gap-4 text-2xl">
            {pages.map((p, idx) =>
              p === "ellipsis" ? (
                <span key={`el-${idx}`} className="opacity-60">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  aria-label={`Page ${p}`}
                  aria-current={p===page?"page":undefined}
                  disabled={p===page}
                  onClick={() => goTo(p)}
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    p === page ? "bg-black text-white" : "hover:bg-gray-100"
                  }`}
                >
                  {p}
                </button>
              )
            )}
          </div>

          <button
            aria-label="Next page"
            onClick={() => goTo(page + 1)}
            disabled={page >= totalPages}
            className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center disabled:opacity-40"
          >
            <ChevronRight size={22} />
          </button>
        </div>
      </div>
    </div>
  );
}
