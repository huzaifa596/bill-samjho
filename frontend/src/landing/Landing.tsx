import { computeCharges } from "@bill-samjho/tariff";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { LangContext, type Lang } from "../i18n";
import { rs, tariff } from "../tariff";
import { Logo } from "../components/Logo";
import { CountUp, GlowButton, Marquee, SplitText, SpotlightCard } from "./bits";
import { L } from "./copy";
import { LiquidReveal } from "./LiquidReveal";
import { gsap, prefersReducedMotion, ScrollTrigger, useLenis, useScrollReveal } from "./motion";
import { VantaNet } from "./VantaNet";
import "./landing.css";

export function Landing({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  const c = L[lang];
  const root = useRef<HTMLDivElement>(null);
  useLenis();
  useScrollReveal(root, [lang]);

  return (
    <LangContext.Provider value={lang}>
      <div className="lp" ref={root}>
        <div className="lp-grain" aria-hidden />
        <Nav lang={lang} onLang={onLang} />
        <Hero />
        <Marquee items={[...c.marquee]} />
        <Stats />
        <HowItWorks />
        <Features />
        <Cliff />
        <Guide />
        <UnderTheHood />
        <Faq />
        <FinalCta />
      </div>
    </LangContext.Provider>
  );
}

function Nav({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  const c = L[lang].nav;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`lp-nav${scrolled ? " scrolled" : ""}`}>
      <a className="lp-logo" href="#top" data-scroll aria-label="Bill Samjho">
        <Logo size={24} />
      </a>
      <nav className="lp-links" aria-label="Sections">
        <a href="#how" data-scroll>{c.how}</a>
        <a href="#features" data-scroll>{c.features}</a>
        <a href="#cliff" data-scroll>{c.cliff}</a>
        <a href="#guide" data-scroll>{c.guide}</a>
        <a href="#faq" data-scroll>{c.faq}</a>
      </nav>
      <div className="lp-nav-right">
        <div className="lp-lang" role="group" aria-label="Language">
          <button aria-pressed={lang === "en"} onClick={() => onLang("en")}>EN</button>
          <button aria-pressed={lang === "ur"} onClick={() => onLang("ur")} className="ur">اردو</button>
        </div>
        <a className="lp-btn-light" href="#/app">{c.open}</a>
      </div>
    </header>
  );
}

function Hero() {
  const lang = useContext(LangContext);
  const c = L[lang];
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!card.current || prefersReducedMotion()) return;
    // gsap.context + revert keeps React's double-run effects from leaving elements hidden.
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: 0.25 });
      tl.from(".lp-hero .eyebrow-pill", { y: 16, opacity: 0, duration: 0.7, ease: "power3.out" })
        .from(".lp-hero .lp-sub, .lp-hero .lp-ctas, .lp-hero .lp-trust", { y: 20, opacity: 0, duration: 0.8, stagger: 0.1, ease: "power3.out" }, 0.55)
        .from(card.current, { y: 60, rotateX: 14, opacity: 0, duration: 1.3, ease: "expo.out" }, 0.4);
      // Gentle parallax tilt on scroll.
      gsap.to(card.current, { yPercent: -8, rotate: -2, ease: "none", scrollTrigger: { trigger: ".lp-hero", start: "top top", end: "bottom top", scrub: true } });
    });
    return () => ctx.revert();
  }, [lang]);

  return (
    <section className="lp-hero" id="top">
      <div className="aurora" aria-hidden>
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
      </div>
      <VantaNet />
      <div className="lp-hero-inner">
        <div className="lp-hero-copy">
          <span className="eyebrow-pill">
            <span className="pulse" aria-hidden /> {c.eyebrow}
          </span>
          <h1 className="lp-h1">
            <SplitText key={`a-${lang}`} text={c.h1a} className="line" delay={0.15} />
            <SplitText key={`b-${lang}`} text={c.h1b} className="line grad-text" delay={0.35} />
          </h1>
          <p className="lp-sub">{c.sub}</p>
          <div className="lp-ctas">
            <GlowButton href="#/app">
              {c.ctaPrimary} <span className="arr" aria-hidden>→</span>
            </GlowButton>
            <a className="lp-btn-ghost" href="#how" data-scroll>
              {c.ctaSecondary}
            </a>
          </div>
          <ul className="lp-trust">
            {c.trust.map((t) => (
              <li key={t}>
                <span aria-hidden>✓</span> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="lp-hero-visual" ref={card}>
          <XrayBill />
          <p className="xray-hint">
            <span className="cursor-dot" aria-hidden /> <span className="hint-mouse">{c.xrayHint}</span>
            <span className="hint-touch">{c.xrayHintTouch}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

/** Verified rebuild of a real (anonymised) Nov-2026 protected bill: 74 units, 3 kW. */
const XRAY_LINES = [
  { en: "Energy · 74 × 10.54", ur: "بجلی · 74 × 10.54", v: 779.96 },
  { en: "Fixed · 3 kW × 200", ur: "فکسڈ · 3 kW × 200", v: 600.0 },
  { en: "FC surcharge · 74 × 0.43", ur: "ایف سی سرچارج", v: 31.82 },
  { en: "Quarterly adj. · 74 × 0.5194", ur: "سہ ماہی ایڈجسٹمنٹ", v: 38.44 },
  { en: "Meter rent", ur: "میٹر کرایہ", v: 7.5 },
  { en: "Fuel adj. · Sep 181 × 2.3673", ur: "فیول ایڈجسٹمنٹ · ستمبر", v: 428.48 },
  { en: "Electricity duty · 1.5%", ur: "الیکٹرسٹی ڈیوٹی", v: 12.28 },
  { en: "GST · 18%", ur: "جی ایس ٹی", v: 265.0 },
  { en: "Duty + GST on fuel adj.", ur: "فیول پر ڈیوٹی اور ٹیکس", v: 84.43 },
];

function XrayBill() {
  const lang = useContext(LangContext);
  const c = L[lang];
  const shell = (revealed: boolean) => (
    <div className={`xray ${revealed ? "xray-on" : "xray-off"}`}>
      <div className="xray-head">
        <span className="xray-logo">LESCO</span>
        <span>{c.xrayTitle}</span>
      </div>
      <div className="xray-rows">
        {XRAY_LINES.map((l) => (
          <div className="xray-row" key={l.en}>
            <span className="xray-label">{revealed ? (lang === "ur" ? l.ur : l.en) : <span className="bar" />}</span>
            <span className="xray-val">{revealed ? l.v.toFixed(2) : "• • •"}</span>
          </div>
        ))}
      </div>
      <div className="xray-totals">
        <div className="xray-row strong">
          <span>{c.xrayTotal}</span>
          <span>1,886.29</span>
        </div>
        <div className="xray-row strong">
          <span>{c.xrayTaxes}</span>
          <span>361.71</span>
        </div>
        <div className="xray-row grand">
          <span>{c.xrayCurrent}</span>
          <span>Rs. 2,248</span>
        </div>
      </div>
      <div className="xray-foot">
        {revealed ? (
          <>
            <span className="ok">✓</span> {c.xrayRebuilt}: <b>Rs. 2,247.91</b> · {c.xrayMatch}
          </>
        ) : (
          <span className="muted">{c.xrayHidden}</span>
        )}
      </div>
    </div>
  );
  return <LiquidReveal base={shell(false)} reveal={shell(true)} radius={150} className="xray-wrap" />;
}

function Stats() {
  const lang = useContext(LangContext);
  return (
    <section className="lp-stats">
      {L[lang].stats.map((s) => (
        <div className="stat-card" key={s.label} data-reveal>
          <div className="stat-big">
            <CountUp to={s.to} prefix={s.prefix} suffix={s.suffix} />
          </div>
          <div className="stat-cap">{s.label}</div>
        </div>
      ))}
    </section>
  );
}

function HowItWorks() {
  const lang = useContext(LangContext);
  const c = L[lang];
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!section.current || prefersReducedMotion() || window.innerWidth < 900) return;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top top+=72",
      end: "+=1600",
      pin: true,
      scrub: true,
      onUpdate: (self) => setActive(Math.min(3, Math.floor(self.progress * 4))),
    });
    return () => st.kill();
  }, [lang]);

  return (
    <section className="lp-how" id="how" ref={section}>
      <div className="lp-sec-head" data-reveal>
        <span className="kicker">01</span>
        <h2>{c.howTitle}</h2>
        <p>{c.howSub}</p>
      </div>
      <div className="how-grid">
        <ol className="how-steps">
          {c.steps.map((s, i) => (
            <li key={s.t} className={i === active ? "on" : ""} onMouseEnter={() => setActive(i)}>
              <span className="how-n">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
              <span className="how-bar" style={{ transform: `scaleY(${i === active ? 1 : 0})` }} aria-hidden />
            </li>
          ))}
        </ol>
        <div className="how-visual" aria-hidden>
          <StepVisual step={active} />
        </div>
      </div>
    </section>
  );
}

function StepVisual({ step }: { step: number }) {
  return (
    <div className="sv" key={step}>
      {step === 0 && (
        <div className="sv-upload">
          <div className="sv-phone">
            <div className="sv-bill" />
            <div className="sv-scan" />
          </div>
          <div className="sv-chip">PDF · JPG · PNG</div>
        </div>
      )}
      {step === 1 && (
        <div className="sv-form">
          {[["Units", "74"], ["Load", "3 kW"], ["Reading date", "23 Nov 26"], ["Consumer", "Protected"], ["Total charges", "1,886.29"], ["Taxes", "361.71"]].map(([k, v], i) => (
            <div className={`sv-field${i === 2 ? " warn" : ""}`} key={k}>
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
      )}
      {step === 2 && (
        <div className="sv-table">
          {XRAY_LINES.slice(0, 6).map((l, i) => (
            <div className="sv-line" key={l.en} style={{ animationDelay: `${i * 80}ms` }}>
              <span>{l.en}</span>
              <b>{l.v.toFixed(2)}</b>
            </div>
          ))}
          <div className="sv-line total">
            <span>Rebuilt current bill</span>
            <b>2,247.91 ✓</b>
          </div>
        </div>
      )}
      {step === 3 && (
        <div className="sv-result">
          <div className="sv-verdict">
            <span>✓</span> Your bill matches the official tariff
          </div>
          <div className="sv-ur">آپ کا بل سرکاری ٹیرف کے مطابق ہے۔</div>
          <div className="sv-actions">
            <span>🛡️ Slab Guard</span>
            <span>✉️ Letter</span>
            <span>🔊 Read aloud</span>
          </div>
        </div>
      )}
    </div>
  );
}

const ico = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
/** Line icons in the brand amber: receipt, speech, cliff, shield, letter, lock. */
const FEATURE_ICONS = [
  ico("M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21zM9 8h6M9 12h6M9 16h3"),
  ico("M4 5h16v11H9l-5 4zM8 9h8M8 12h5"),
  ico("M3 17h7l2-9h9M17 4l4 4-4 4"),
  ico("M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6zM13 8l-3 5h4l-2 4"),
  ico("M3 6h18v12H3zM3 7l9 6 9-6"),
  ico("M6 10V7a6 6 0 0 1 12 0v3M5 10h14v10H5zM12 14v3"),
];

function Features() {
  const lang = useContext(LangContext);
  const c = L[lang];
  return (
    <section className="lp-features" id="features">
      <div className="lp-sec-head" data-reveal>
        <span className="kicker">02</span>
        <h2>{c.featTitle}</h2>
      </div>
      <div className="bento">
        {c.feats.map((f, i) => (
          <SpotlightCard key={f.t} className={`bento-${i}`}>
            <span className="feat-icon">{FEATURE_ICONS[i]}</span>
            <h3>{f.t}</h3>
            <p>{f.d}</p>
          </SpotlightCard>
        ))}
      </div>
    </section>
  );
}

function Cliff() {
  const lang = useContext(LangContext);
  const c = L[lang];
  const [units, setUnits] = useState(196);
  const calc = useMemo(() => computeCharges({ units, category: "protected", sanctionedLoadKw: 1 }, tariff), [units]);
  const lost = calc.category !== "protected";
  return (
    <section className="lp-cliff" id="cliff">
      <div className="cliff-copy" data-reveal>
        <span className="kicker">03</span>
        <h2>{c.cliffTitle}</h2>
        <p>{c.cliffSub}</p>
        <a className="lp-btn-ghost" href="#/app">
          {c.cliffCta} →
        </a>
      </div>
      <div className={`cliff-panel${lost ? " lost" : ""}`} data-reveal>
        <div className="cliff-row">
          <div>
            <div className="cliff-num">{units}</div>
            <div className="cliff-cap">{c.cliffUnits}</div>
          </div>
          <div className="cliff-right">
            <div className="cliff-num money">{rs(calc.total)}</div>
            <div className="cliff-cap">{c.cliffBill}</div>
          </div>
        </div>
        <div className={`cliff-badge${lost ? " bad" : ""}`}>{lost ? c.cliffLost : c.cliffProtected}</div>
        <div className="cliff-slider" dir="ltr">
          <span className="cliff-line" style={{ left: `${((200 - 150) / 100) * 100}%` }}>
            <i>200</i>
          </span>
          <input type="range" min={150} max={250} value={units} onChange={(e) => setUnits(Number(e.target.value))} aria-label={c.cliffUnits} />
          <div className="cliff-scale">
            <span>150</span>
            <span>250</span>
          </div>
        </div>
        <Spark units={units} />
      </div>
    </section>
  );
}

/** Tiny bar chart of the bill for 150–250 units, with the cliff at 200. */
function Spark({ units }: { units: number }) {
  const bars = useMemo(() => {
    const out: { u: number; v: number }[] = [];
    for (let u = 150; u <= 250; u += 5) out.push({ u, v: computeCharges({ units: u, category: "protected", sanctionedLoadKw: 1 }, tariff).total });
    return out;
  }, []);
  const max = Math.max(...bars.map((b) => b.v));
  return (
    <div className="spark-bars" dir="ltr" aria-hidden>
      {bars.map((b) => (
        <span key={b.u} className={`${b.u > 200 ? "hi" : ""}${Math.abs(b.u - units) < 3 ? " cur" : ""}`} style={{ height: `${(b.v / max) * 100}%` }} />
      ))}
    </div>
  );
}

function Guide() {
  const lang = useContext(LangContext);
  const c = L[lang];
  return (
    <section className="lp-guide" id="guide">
      <div className="lp-sec-head" data-reveal>
        <span className="kicker">04</span>
        <h2>{c.guideTitle}</h2>
        <p>{c.guideSub}</p>
      </div>
      <div className="guide-grid">
        <ol className="guide-steps">
          {c.guide.map((g, i) => (
            <li key={g.t} data-reveal>
              <span className="g-n">{i + 1}</span>
              <div>
                <h3>{g.t}</h3>
                <p>{g.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <aside className="need" data-reveal>
          <h3>{c.needTitle}</h3>
          <ul>
            {c.need.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <a className="glow-btn small" href="#/guide">
            <span className="glow-inner">{lang === "ur" ? "مکمل رہنمائی" : "Full guide"} →</span>
          </a>
        </aside>
      </div>
    </section>
  );
}

function UnderTheHood() {
  const lang = useContext(LangContext);
  const c = L[lang];
  return (
    <section className="lp-aws">
      <div className="lp-sec-head center" data-reveal>
        <h2>{c.awsTitle}</h2>
        <p>{c.awsSub}</p>
      </div>
      <div className="aws-chips" data-reveal>
        {c.aws.map((a) => (
          <span key={a} className="aws-chip">
            {a}
          </span>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  const lang = useContext(LangContext);
  const c = L[lang];
  return (
    <section className="lp-faq" id="faq">
      <div className="lp-sec-head" data-reveal>
        <span className="kicker">05</span>
        <h2>{c.faqTitle}</h2>
      </div>
      <div className="faq-list">
        {c.faq.map((f) => (
          <details key={f.q} data-reveal>
            <summary>
              {f.q}
              <span className="faq-plus" aria-hidden />
            </summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  const lang = useContext(LangContext);
  const c = L[lang];
  return (
    <section className="lp-final">
      <div className="final-card" data-reveal>
        <h2 className="grad-text">{c.finalTitle}</h2>
        <p>{c.finalSub}</p>
        <GlowButton href="#/app">
          {c.ctaPrimary} <span className="arr" aria-hidden>→</span>
        </GlowButton>
      </div>
      <footer className="lp-footer">
        <Logo size={20} urdu={false} />
        <span>{c.footer}</span>
      </footer>
    </section>
  );
}
