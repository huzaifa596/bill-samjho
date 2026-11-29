import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "./motion";

/**
 * Vanta "net" background (glowing nodes reading as a power grid). three.js and Vanta are loaded lazily,
 * only on wide screens with motion allowed; otherwise the CSS aurora behind it shows instead.
 */
export function VantaNet({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || prefersReducedMotion() || window.innerWidth < 760) return;
    let effect: { destroy: () => void } | null = null;
    let cancelled = false;
    (async () => {
      const THREE = await import("three");
      (window as unknown as { THREE: unknown }).THREE = THREE;
      const mod = (await import("vanta/dist/vanta.net.min.js")) as unknown as { default: (o: object) => { destroy: () => void } };
      if (cancelled || !ref.current) return;
      effect = mod.default({
        el: ref.current,
        THREE,
        mouseControls: true,
        touchControls: false,
        gyroControls: false,
        scale: 1,
        color: 0x0ea5e9,
        backgroundColor: 0xffffff,
        backgroundAlpha: 0,
        points: 8,
        maxDistance: 20,
        spacing: 19,
        showDots: true,
      });
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      effect?.destroy();
    };
  }, []);

  return <div ref={ref} className={`vanta ${className}`} aria-hidden />;
}
