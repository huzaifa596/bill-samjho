import { computeCharges, type AuditResult, type Category } from "@bill-samjho/tariff";
import { useContext, useEffect, useMemo, useState } from "react";
import type { BillRecord, ExtractedBill } from "../api";
import { flagText } from "../flags";
import { LangContext, useT, type StringKey } from "../i18n";
import { rs, tariff } from "../tariff";
import { Letter } from "./Letter";

const VERDICT_STYLE: Record<AuditResult["verdict"], { tone: string; icon: string }> = {
  "looks-correct": { tone: "good", icon: "✓" },
  check: { tone: "warn", icon: "!" },
  "possible-overcharge": { tone: "bad", icon: "↑" },
  "possible-undercharge": { tone: "warn", icon: "↓" },
};

export interface GuardPrefill {
  startDate: string | null;
  startReading: number | null;
  category: Category;
  sanctionedLoadKw: number | null;
  history: number[];
}

export function Result({ bill, onAnother, onGuard }: { bill: BillRecord; onAnother: () => void; onGuard: (p: GuardPrefill) => void }) {
  const t = useT();
  const lang = useContext(LangContext);
  const [showLetter, setShowLetter] = useState(false);
  const audit = bill.audit!;
  const ex = bill.explanation!;
  const confirmed = bill.confirmed!;
  const style = VERDICT_STYLE[audit.verdict];
  const e = audit.expected;
  const slabTo = (to: number | null) => (to === null || to === Infinity ? "+" : `-${to}`);
  const flags = [...audit.flags].sort((a, b) => order(a.severity) - order(b.severity));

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

      {audit.fullBill ? (
        <RebuiltBill audit={audit} confirmed={confirmed} />
      ) : (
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
        </div>
      )}

      <details className="card calc">
        <summary>{t("howCalculated")}</summary>
        <p>
          {e.units} {t("units")} · {e.isTou ? "Time-of-use" : t(e.category)}
          {!e.isTou && ` · slab ${e.slab.from}${slabTo(e.slab.to as number | null)}`}
        </p>
        <ul>
          {e.energy.lines.map((l, i) => (
            <li key={i}>
              {l.label ? `${l.label}: ` : ""}
              {l.units} × Rs. {l.ratePerKwh} = <b>{rs(l.amount, 2)}</b>
            </li>
          ))}
          {e.fixed && (
            <li>
              {e.fixed.sanctionedLoadKw} kW × Rs. {e.fixed.ratePerKwMonth} = <b>{rs(e.fixed.amount, 2)}</b>
            </li>
          )}
          {audit.fullBill?.fpaApplied && (
            <li>
              FPA {audit.fullBill.fpaApplied.referenceMonth}: {audit.fullBill.fpaApplied.units} × Rs. {audit.fullBill.fpaApplied.ratePerKwh} ={" "}
              <b>{rs(audit.fullBill.lines.fpa, 2)}</b>
            </li>
          )}
        </ul>
        <p className="muted small">NEPRA S.R.O. 279(I)/2026 · Annex-A-1</p>
      </details>

      {flags.length > 0 && (
        <div className="card">
          <h3>{t("whatToCheck")}</h3>
          <ul className="flags">
            {flags.map((f, i) => (
              <li key={i} className={f.severity}>
                <span className="flag-dot" aria-hidden />
                <span>{flagText(f, lang)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {confirmed.govtNotice?.subsidy ? (
        <div className="card subsidy">
          <h3>{t("subsidyTitle")}</h3>
          <p className="big-number">{rs(confirmed.govtNotice.subsidy)}</p>
          <p>
            {lang === "ur"
              ? "حکومت یہ سبسڈی دے رہی ہے۔ سبسڈی جاری رکھنے کے لیے بل پر موجود کیو آر کوڈ سکین کر کے رجسٹریشن کروائیں۔"
              : "The government is paying this subsidy. The bill asks you to register by scanning its QR code to keep receiving it."}
          </p>
        </div>
      ) : null}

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

      {!e.isTou && <WhatIf units={e.units} category={e.requestedCategory} load={e.fixed?.sanctionedLoadKw} />}

      <div className="card tip">
        <p>💡 {lang === "ur" ? ex.tipUr : ex.tipEn}</p>
      </div>

      <div className="result-actions">
        {!e.isTou && (
          <button
            className="btn primary"
            onClick={() =>
              onGuard({
                startDate: confirmed.readingDate,
                startReading: confirmed.currentReading,
                category: e.requestedCategory,
                sanctionedLoadKw: confirmed.sanctionedLoadKw,
                history: [...confirmed.history].sort((a, b) => b.month.localeCompare(a.month)).map((h) => h.units),
              })
            }
          >
            🛡️ {t("guardButton")}
          </button>
        )}
        <button className="btn ghost" onClick={() => setShowLetter((v) => !v)} aria-expanded={showLetter}>
          ✉️ {t("letterButton")}
        </button>
      </div>
      {showLetter && <Letter bill={bill} />}

      <button className="btn link" onClick={onAnother}>
        {t("another")}
      </button>
    </section>
  );
}

const order = (s: string) => (s === "error" ? 0 : s === "warning" ? 1 : 2);

/** The whole bill rebuilt line by line, next to what the bill prints. */
function RebuiltBill({ audit, confirmed }: { audit: AuditResult; confirmed: ExtractedBill }) {
  const t = useT();
  const f = audit.fullBill!;
  const c = confirmed.charges;
  const printedElectricity = c.totalElectricity ?? c.netElectricity;
  const row = (label: StringKey, want: number, billed: number | null, strong = false) => {
    const off = billed !== null && Math.abs(billed - want) > 5;
    return (
      <tr key={label} className={`${strong ? "subtotal" : ""}${off ? " off" : ""}`}>
        <th scope="row">{t(label)}</th>
        <td>{rs(want, 2)}</td>
        <td>
          {billed === null ? "–" : rs(billed, 2)}
          {off && <span className="diff">{billed! - want > 0 ? "+" : ""}{rs(billed! - want, 2)}</span>}
        </td>
      </tr>
    );
  };
  const matches = confirmed.currentBill !== null && Math.abs(confirmed.currentBill - f.currentBill) <= 5;
  return (
    <div className="card">
      <h3>{t("rebuiltTitle")}</h3>
      <table className="compare">
        <thead>
          <tr>
            <th />
            <th>{t("rebuilt")}</th>
            <th>{t("onBill")}</th>
          </tr>
        </thead>
        <tbody>
          {row("lineEnergy", f.lines.energy, c.energy)}
          {row("lineFixed", f.lines.fixed, c.fixed)}
          {row("lineFc", f.lines.fcSurcharge, c.fcSurcharge)}
          {row("lineQta", f.lines.qta, c.qta)}
          {f.lines.meterRent > 0 && row("lineRent", f.lines.meterRent, c.meterRent)}
          {f.lines.fpa > 0 && row("lineFpa", f.lines.fpa, c.fca)}
          {row("lineElectricity", f.electricityCharges, printedElectricity, true)}
          {row("lineDuty", f.lines.electricityDuty, c.electricityDuty)}
          {row("lineGst", f.lines.gst, c.gst)}
          {f.lines.fpa > 0 && row("lineFpaTax", f.lines.fpaDuty + f.lines.fpaGst, null)}
          {row("lineTaxes", f.taxes, c.taxes, true)}
          {row("lineCurrent", f.currentBill, confirmed.currentBill, true)}
        </tbody>
      </table>
      {matches && <p className="match-badge">✓ {t("matches")}</p>}
    </div>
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
        {off && (
          <span className="diff">
            {diff! > 0 ? "+" : ""}
            {rs(diff!, 2)}
          </span>
        )}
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
  const opts = load ? { sanctionedLoadKw: load } : {};
  const calc = useMemo(() => computeCharges({ units: value, category, ...opts }, tariff), [value, category, load]);
  const actual = useMemo(() => computeCharges({ units, category, ...opts }, tariff), [units, category, load]);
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
        <input type="range" min={0} max={max} value={value} onChange={(ev) => setValue(Number(ev.target.value))} aria-label={t("whatIf")} />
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
