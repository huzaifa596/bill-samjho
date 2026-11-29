import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "./motion";

/**
 * Liquid cursor reveal: a chain of springy blobs follows the pointer and masks in the `reveal` layer
 * over the `base` layer. The mask is a list of radial gradients (cheap to update every frame).
 * With no pointer (touch, idle), the blob drifts on a slow figure-eight so the effect is still visible.
 */
export function LiquidReveal({
  base,
  reveal,
  radius = 120,
  className = "",
}: {
  base: React.ReactNode;
  reveal: React.ReactNode;
  radius?: number;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current;
    const top = layer.current;
    if (!el || !top) return;
    const N = 14;
    const pts = Array.from({ length: N }, () => ({ x: -999, y: -999 }));
    let target = { x: 0, y: 0 };
    let hovering = false;
    let lastMove = 0;
    let strength = 0; // 0..1, grows while hovering
    let speed = 0;
    let raf = 0;
    const t0 = performance.now();
    const reduced = prefersReducedMotion();

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const nx = e.clientX - r.left;
      const ny = e.clientY - r.top;
      speed = Math.min(1, Math.hypot(nx - target.x, ny - target.y) / 40);
      target = { x: nx, y: ny };
      hovering = true;
      lastMove = performance.now();
    };
    const onLeave = () => (hovering = false);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onMove);
    el.addEventListener("pointerleave", onLeave);

    const tick = (now: number) => {
      const r = el.getBoundingClientRect();
      const idle = !hovering || now - lastMove > 2500;
      if (idle) {
        // Attract mode: figure-eight across the card.
        const t = (now - t0) / 1000;
        target = { x: r.width * (0.5 + 0.32 * Math.sin(t * 0.7)), y: r.height * (0.5 + 0.28 * Math.sin(t * 1.4)) };
      }
      strength += ((idle ? 0.75 : 1) - strength) * 0.08;
      speed *= 0.92;
      pts[0]!.x += (target.x - pts[0]!.x) * (reduced ? 1 : 0.35);
      pts[0]!.y += (target.y - pts[0]!.y) * (reduced ? 1 : 0.35);
      for (let i = 1; i < N; i++) {
        const p = pts[i]!;
        const q = pts[i - 1]!;
        p.x += (q.x - p.x) * 0.42;
        p.y += (q.y - p.y) * 0.42;
      }
      const R = radius * strength * (1 + speed * 0.35);
      const layers = pts.map((p, i) => {
        const rr = Math.max(0, R * (1 - (i / N) * 0.8));
        return `radial-gradient(circle ${rr.toFixed(1)}px at ${p.x.toFixed(1)}px ${p.y.toFixed(1)}px, #000 0%, #000 62%, transparent 100%)`;
      });
      const mask = layers.join(",");
      top.style.maskImage = mask;
      top.style.webkitMaskImage = mask;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [radius]);

  return (
    <div ref={wrap} className={`liquid ${className}`}>
      <div className="liquid-base">{base}</div>
      <div ref={layer} className="liquid-reveal" aria-hidden>
        {reveal}
      </div>
    </div>
  );
}
