import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger } from "./motion";

/** Words rise out of a mask, one after another (word-level so Urdu shaping stays intact). */
export function SplitText({ text, className = "", delay = 0, as: Tag = "span" }: { text: string; className?: string; delay?: number; as?: "span" | "h1" | "h2" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!ref.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(".sw-in", { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.06, delay });
    }, ref);
    return () => ctx.revert();
  }, [text, delay]);
  return (
    <Tag ref={ref as never} className={className} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={`${w}-${i}`}>
          <span className="sw" aria-hidden>
            <span className="sw-in">{w}</span>
          </span>{" "}
        </span>
      ))}
    </Tag>
  );
}

/** Card with a soft spotlight and gradient border that follow the cursor. */
export function SpotlightCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className={`spot ${className}`}
      data-reveal
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        ref.current!.style.setProperty("--mx", `${e.clientX - r.left}px`);
        ref.current!.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
    >
      {children}
    </div>
  );
}

/** Number that counts up when scrolled into view. */
export function CountUp({ to, decimals = 0, prefix = "", suffix = "" }: { to: number; decimals?: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fmt = (n: number) => `${prefix}${n.toLocaleString("en-PK", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
    if (prefersReducedMotion()) {
      el.textContent = fmt(to);
      return;
    }
    const obj = { v: 0 };
    el.textContent = fmt(0);
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 90%",
      once: true,
      onEnter: () => gsap.to(obj, { v: to, duration: 1.8, ease: "power2.out", onUpdate: () => (el.textContent = fmt(obj.v)) }),
    });
    return () => st.kill();
  }, [to, decimals, prefix, suffix]);
  return <span ref={ref} className="num" />;
}

/** Endless horizontal ticker. */
export function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee-track">
        {row.map((it, i) => (
          <span key={i} className="marquee-item">
            <span className="spark">✦</span> {it}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Button with an animated conic-gradient border and glow. */
export function GlowButton({ children, href, onClick }: { children: React.ReactNode; href?: string; onClick?: () => void }) {
  const inner = <span className="glow-inner">{children}</span>;
  return href ? (
    <a className="glow-btn" href={href}>
      {inner}
    </a>
  ) : (
    <button className="glow-btn" onClick={onClick}>
      {inner}
    </button>
  );
}
