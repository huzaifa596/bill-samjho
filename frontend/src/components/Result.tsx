import { computeCharges, type AuditResult, type Category } from "@bill-samjho/tariff";
import { useContext, useEffect, useMemo, useState } from "react";
import type { BillRecord } from "../api";
import { LangContext, useT } from "../i18n";
import { rs, tariff } from "../tariff";

const VERDICT_STYLE: Record<AuditResult["verdict"], { tone: string; icon: string }> = {
  "looks-correct": { tone: "good", icon: "✓" },
  check: { tone: "warn", icon: "!" },
  "possible-overcharge": { tone: "bad", icon: "↑" },
  "possible-undercharge": { tone: "warn", icon: "↓" },
};

export function Result({ bill, onAnother }: { bill: BillRecord; onAnother: () => void }) {
  const t = useT();
  const lang = useContext(LangContext);
  const audit = bill.audit!;
  const ex = bill.explanation!;
  const confirmed = bill.confirmed!;
  const style = VERDICT_STYLE[audit.verdict];
  const e = audit.expected;
  const slabTo = (to: number | null) => (to === null || to === Infinity ? "+" : `-${to}`);

  return (
    <section className="result">
      <div className={`verdict ${style.tone}`}>
        <span className="verdict-icon" aria-hidden>
          {style.icon}
        </span>
        <div>
          <h2>{lang === "ur" ? ex.headlineUr : ex.headlineEn}</h2>
          <p>{lang === "ur" ? ex.summaryUr : ex.summaryEn}</p>
          <Speak text={lang === "ur" ? `${ex.headlineUr} ${ex.summaryUr} ${ex.tipUr}` : `${ex.headlineEn} ${ex.summaryEn} ${ex.tipEn}`} lang={lang} />
        </div>
      </div>

      <div className="card">
        <h3>{t("yourBill")}</h3>
        <table className="compare">
          <thead>
            <tr>
              <th />
              <th>{t("onBill")}</th>
              <th>{t("tariffSays")}</th>
            </tr>
          </thead>
          <tbody>
            <CompareRow label={t("energy")} billed={confirmed.charges.energy} want={e.energy.total} />
            <CompareRow label={t("fixed")} billed={confirmed.charges.fixed} want={e.fixed?.amount ?? null} />
          </tbody>
        </table>
        <details className="calc">
          <summary>{t("howCalculated")}</summary>
          <p>
            {e.units} {t("units")} · {t(e.category)} · slab {e.slab.from}
            {slabTo(e.slab.to as number | null)}
          </p>
          <ul>
            {e.energy.lines.map((l, i) => (
              <li key={i}>
                {l.units} × Rs. {l.ratePerKwh} = <b>{rs(l.amount, 2)}</b>
              </li>
            ))}
            {e.fixed && (
              <li>
                {e.fixed.sanctionedLoadKw} kW × Rs. {e.fixed.ratePerKwMonth} = <b>{rs(e.fixed.amount, 2)}</b>
              </li>
            )}
          </ul>
        </details>
      </div>

      {audit.flags.length > 0 && (
        <div className="card">
          <h3>{t("whatToCheck")}</h3>
          <ul className="flags">
            {audit.flags.map((f, i) => (
              <li key={i} className={f.severity}>
                <span className="flag-dot" aria-hidden />
                <span dir="ltr">{f.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(audit.cliff || audit.slabSaving) && (
        <div className="insights">
          {audit.cliff && (
            <div className="card insight cliff">
              <h3>{t("cliffTitle")}</h3>
              <p className="big-number">{rs(audit.cliff.totalExtra)}</p>
              <p>
                {lang === "ur"
                  ? `اگلے ${audit.cliff.months} مہینے، ${audit.cliff.typicalUnits} یونٹ کے عام استعمال پر ہر ماہ تقریباً ${rs(audit.cliff.perMonthExtra)} اضافی۔`
                  : `About ${rs(audit.cliff.perMonthExtra)} extra every month for ${audit.cliff.months} months at your usual ${audit.cliff.typicalUnits} units, because protected rates are lost.`}
              </p>
            </div>
          )}
          {audit.slabSaving && (
            <div className="card insight">
              <h3>{t("savingTitle")}</h3>
              <p className="big-number">{rs(audit.slabSaving.savings)}</p>
              <p>
                {lang === "ur"
                  ? `${audit.slabSaving.unitsToCut} یونٹ کم (${audit.slabSaving.targetUnits} یا کم) استعمال کرنے سے بچت۔`
                  : `Saved by using ${audit.slabSaving.unitsToCut} fewer units (${audit.slabSaving.targetUnits} or less).`}
              </p>
            </div>
          )}
        </div>
      )}

      <WhatIf units={e.units} category={e.requestedCategory} load={e.fixed?.sanctionedLoadKw} />

      <div className="card tip">
        <p>💡 {lang === "ur" ? ex.tipUr : ex.tipEn}</p>
      </div>

      <button className="btn primary big" onClick={onAnother}>
        {t("another")}
      </button>
    </section>
  );
}

function CompareRow({ label, billed, want }: { label: string; billed: number | null; want: number | null }) {
  const diff = billed !== null && want !== null ? billed - want : null;
  const off = diff !== null && Math.abs(diff) > 5;
  return (
    <tr className={off ? "off" : ""}>
      <th scope="row">{label}</th>
      <td>{billed === null ? "–" : rs(billed, 2)}</td>
      <td>
        {want === null ? "–" : rs(want, 2)}
        {off && <span className="diff">{diff! > 0 ? "+" : ""}{rs(diff!, 2)}</span>}
      </td>
    </tr>
  );
}

/** Live what-if: the same tariff engine runs in the browser. */
function WhatIf({ units, category, load }: { units: number; category: Category; load: number | undefined }) {
  const t = useT();
  const max = Math.max(300, Math.ceil((units * 1.6) / 50) * 50);
  const [value, setValue] = useState(units);
  useEffect(() => {
    setValue(units);
  }, [units]);
  const calc = useMemo(
    () => computeCharges({ units: value, category, ...(load ? { sanctionedLoadKw: load } : {}) }, tariff),
    [value, category, load],
  );
  const actual = useMemo(
    () => computeCharges({ units, category, ...(load ? { sanctionedLoadKw: load } : {}) }, tariff),
    [units, category, load],
  );
  const delta = calc.total - actual.total;
  const cliffPct = (200 / max) * 100;

  return (
    <div className="card whatif">
      <h3>{t("whatIf")}</h3>
      <p className="muted">{t("whatIfBody")}</p>
      <div className="whatif-readout">
        <span className="big-number">
          {value} <small>{t("units")}</small>
        </span>
        <span className="big-number">{rs(calc.total)}</span>
      </div>
      <p className={`delta ${delta < 0 ? "good" : delta > 0 ? "bad" : ""}`}>
        {delta === 0 ? " " : `${delta > 0 ? "+" : "−"}${rs(Math.abs(delta))}`} · {t(calc.category)}
      </p>
      <div className="slider-wrap" dir="ltr">
        {category === "protected" && <span className="cliff-mark" style={{ left: `${cliffPct}%` }} title="200 units" />}
        <input
          type="range"
          min={0}
          max={max}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          aria-label={t("whatIf")}
        />
        <div className="slider-scale">
          <span>0</span>
          <span>{max}</span>
        </div>
      </div>
    </div>
  );
}

function Speak({ text, lang }: { text: string; lang: "en" | "ur" }) {
  const t = useT();
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, []);
  if (!supported) return null;

  function toggle() {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const voice = lang === "ur" ? voices.find((v) => v.lang.startsWith("ur")) ?? voices.find((v) => v.lang.startsWith("hi")) : voices.find((v) => v.lang.startsWith("en"));
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? (lang === "ur" ? "ur-PK" : "en-US");
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  }

  return (
    <button className="btn small ghost speak" onClick={toggle}>
      {speaking ? `■ ${t("stop")}` : `🔊 ${t("readAloud")}`}
    </button>
  );
}
