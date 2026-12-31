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
  const [mobileJumpOpen, setMobileJumpOpen] = useState(false);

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
    setMobileJumpOpen(false);
  }

  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Catalogue pagination" className="w-full shrink-0 pt-1 md:pt-4">
      {/* One compact row on phones; page jump stays available on demand. */}
      <div className="flex flex-col gap-1.5 md:hidden">
        <div className="flex items-center justify-between gap-2 rounded-full bg-input-background p-1">
          <button type="button" aria-label="Previous page" onClick={() => goTo(page - 1)}
            disabled={page <= 1} className="w-11 h-11 shrink-0 rounded-full bg-white border border-badge-border flex items-center justify-center disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-accent">
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button type="button" aria-expanded={mobileJumpOpen} aria-controls="mobile-page-jump"
            aria-label={`Jump to page, page ${page} of ${totalPages}`}
            onClick={()=>setMobileJumpOpen(open=>!open)}
            className="min-w-0 h-11 flex-1 rounded-full px-2 text-sm font-medium tabular-nums focus-visible:ring-2 focus-visible:ring-accent">
            Page {page} of {totalPages}
            <span aria-hidden className="ml-1 text-xs opacity-60">{mobileJumpOpen?"▴":"▾"}</span>
          </button>
          <button type="button" aria-label="Next page" onClick={() => goTo(page + 1)}
            disabled={page >= totalPages} className="w-11 h-11 shrink-0 rounded-full bg-white border border-badge-border flex items-center justify-center disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-accent">
            <ChevronRight size={20} aria-hidden />
          </button>
        </div>
        {mobileJumpOpen&&<form id="mobile-page-jump" onSubmit={handleJumpSubmit} className="flex items-center gap-2">
          <input aria-label="Go to page" inputMode="numeric" pattern="[0-9]*" value={jumpValue}
            onChange={(e)=>setJumpValue(e.target.value)} placeholder="Go to page"
            className="min-w-0 flex-1 h-11 rounded-full bg-input-background px-4 outline-none focus-visible:ring-2 focus-visible:ring-accent" />
          <button type="submit" className="h-11 px-5 rounded-full bg-black text-white text-sm font-medium">Go</button>
        </form>}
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
    </nav>
  );
}
