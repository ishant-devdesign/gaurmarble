// Animate the actual visible card artwork, not a tiny disappearing icon.
// Measure the destination on every frame: the floating button can resize as
// its count updates and its fixed position can move with the visual viewport.
export function launchShortlistFlight(
  source: HTMLImageElement,
  target: HTMLElement,
  finished: () => void,
): (() => void) | null {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (preference.matches || !source.complete || !source.naturalWidth || !from.width || !from.height || !to.width || !to.height) return null;

  const artwork = source.cloneNode(false) as HTMLImageElement;
  artwork.removeAttribute("class");
  artwork.removeAttribute("loading");
  artwork.removeAttribute("id");
  artwork.alt = "";
  artwork.setAttribute("aria-hidden", "true");
  artwork.setAttribute("data-shortlist-flight", "");
  artwork.draggable = false;
  Object.assign(artwork.style, {
    position: "fixed", pointerEvents: "none", zIndex: "100", margin: "0",
    left: `${from.left}px`, top: `${from.top}px`,
    width: `${from.width}px`, height: `${from.height}px`, maxWidth: "none",
    objectFit: getComputedStyle(source).objectFit,
    objectPosition: getComputedStyle(source).objectPosition,
    borderRadius: getComputedStyle(source.parentElement ?? source).borderRadius,
    transformOrigin: "center", boxShadow: "0 12px 32px #0004",
    willChange: "transform", opacity: "1",
  });
  document.body.appendChild(artwork);

  const sx = from.left + from.width / 2;
  const sy = from.top + from.height / 2;
  const duration = 780;
  let started: number | null = null;
  let arrivedAt: number | null = null;
  let frame = 0;
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    preference.removeEventListener("change", changePreference);
    artwork.remove();
    finished();
  };
  const changePreference = () => { if (preference.matches) stop(); };
  preference.addEventListener("change", changePreference);

  function tick(now: number) {
    if (!target.isConnected || preference.matches) { stop(); return; }
    if (started === null) started = now;
    // A brief hold at the exact destination makes the arrival perceptible.
    const elapsed = now - started;
    const p = Math.min(1, elapsed / duration);
    const travel = p * p * (3 - 2 * p);
    const actual = target.getBoundingClientRect();
    const tx = actual.left + actual.width / 2;
    const ty = actual.top + actual.height / 2;
    const lift = Math.min(150, Math.max(54, Math.hypot(tx - sx, ty - sy) * .18));
    const arc = Math.sin(Math.PI * travel) * lift;
    // Keep the whole picture prominent throughout travel; shrink into the
    // button only in the final third. No fade before reaching the destination.
    const landingScale = Math.min(.82 * actual.height / from.height, .82 * actual.width / from.width, 1);
    const shrink = Math.pow(travel, 1.65);
    const scale = 1 + (landingScale - 1) * shrink;
    artwork.style.transform = `translate3d(${(tx - sx)*travel}px,${(ty - sy)*travel - arc}px,0) scale(${scale})`;
    if (p === 1) {
      artwork.setAttribute("data-shortlist-flight-arrived", "");
      arrivedAt ??= now;
    }
    // Hold after the first rendered landing, even if a slow device skipped frames.
    if (arrivedAt !== null && now - arrivedAt >= 80) {
      stop();
      if (target.isConnected && !preference.matches) {
        target.animate([
          { boxShadow: "0 0 0 0 rgba(20,20,20,.35), 0 6px 18px #0003" },
          { boxShadow: "0 0 0 9px rgba(20,20,20,.12), 0 6px 18px #0003", offset: .48 },
          { boxShadow: "0 0 0 16px rgba(20,20,20,0), 0 6px 18px #0003" },
        ], { duration: 420, easing: "cubic-bezier(.2,.7,.3,1)" });
      }
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return stop;
}
