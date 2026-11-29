import type { Category } from "@bill-samjho/tariff";
import { useContext, useEffect, useState } from "react";
import { addGuardReading, createGuard, getGuard, type GuardView } from "../api";
import { LangContext, type Lang } from "../i18n";
import { rs } from "../tariff";
import type { GuardPrefill } from "./Result";

const COPY = {
  en: {
    title: "Slab Guard",
    intro: "Enter the meter reading printed on your last bill. Then read your meter every few days and we'll tell you if you're heading over the limit.",
    startReading: "Meter reading on your last bill",
    startDate: "Reading date on the bill",
    limit: "Stay at or under (units)",
    limitHint: "200 keeps protected rates.",
    category: "Consumer type",
    email: "Email for alerts (optional)",
    emailHint: "You'll get a confirmation email first. We don't store your address.",
    start: "Start Slab Guard",
    soFar: "used so far",
    of: "of",
    projected: "Projected by",
    dailyBudget: "Daily budget",
    perDay: "units/day",
    rate: "Your rate",
    cross: "You'll cross the limit around",
    crossed: "You've crossed the limit this cycle.",
    safe: "On track to stay under the limit.",
    close: "Close to the limit: go easy for the rest of the month.",
    noData: "Add today's meter reading to see your forecast.",
    extra: "Extra this month if the projection holds",
    cliff: "Losing protected status could add, over 6 months",
    addReading: "Add a meter reading",
    reading: "Meter reading",
    date: "Date",
    save: "Save reading",
    readings: "Readings",
    bookmark: "Bookmark this page to come back. Your guard is kept for 60 days.",
    alertsOn: "Email alerts are on (confirm the subscription email first).",
    protected: "Protected",
    unprotected: "Non-protected",
    lifeline: "Lifeline",
  },
  ur: {
    title: "سلیب گارڈ",
    intro: "پچھلے بل پر لکھی میٹر ریڈنگ درج کریں۔ پھر ہر چند دن میٹر پڑھیں، ہم بتائیں گے اگر آپ حد سے اوپر جا رہے ہیں۔",
    startReading: "پچھلے بل پر میٹر ریڈنگ",
    startDate: "بل پر ریڈنگ کی تاریخ",
    limit: "اتنے یونٹ یا کم رکھیں",
    limitHint: "۲۰۰ یونٹ میں رہنے سے پروٹیکٹڈ ریٹ ملتے ہیں۔",
    category: "صارف کی قسم",
    email: "الرٹ کے لیے ای میل (اختیاری)",
    emailHint: "پہلے تصدیقی ای میل آئے گی۔ ہم آپ کا ای میل محفوظ نہیں کرتے۔",
    start: "سلیب گارڈ شروع کریں",
    soFar: "اب تک استعمال",
    of: "میں سے",
    projected: "متوقع یونٹ، تاریخ",
    dailyBudget: "روزانہ حد",
    perDay: "یونٹ روزانہ",
    rate: "آپ کی رفتار",
    cross: "آپ اس تاریخ کے قریب حد پار کریں گے",
    crossed: "اس مہینے آپ حد پار کر چکے ہیں۔",
    safe: "آپ حد کے اندر رہنے کی راہ پر ہیں۔",
    close: "حد کے قریب: باقی مہینہ احتیاط سے بجلی استعمال کریں۔",
    noData: "پیش گوئی دیکھنے کے لیے آج کی میٹر ریڈنگ درج کریں۔",
    extra: "اگر یہی رفتار رہی تو اس مہینے اضافی",
    cliff: "پروٹیکٹڈ اسٹیٹس ختم ہونے پر ۶ مہینوں میں اضافی",
    addReading: "میٹر ریڈنگ درج کریں",
    reading: "میٹر ریڈنگ",
    date: "تاریخ",
    save: "ریڈنگ محفوظ کریں",
    readings: "ریڈنگز",
    bookmark: "واپس آنے کے لیے یہ صفحہ محفوظ کریں۔ آپ کا گارڈ ۶۰ دن تک رہتا ہے۔",
    alertsOn: "ای میل الرٹ آن ہیں (پہلے تصدیقی ای میل کنفرم کریں)۔",
    protected: "پروٹیکٹڈ",
    unprotected: "نان پروٹیکٹڈ",
    lifeline: "لائف لائن",
  },
} as const;

const today = () => new Date().toISOString().slice(0, 10);

export function GuardSetupView({ prefill, onCreated }: { prefill: GuardPrefill | null; onCreated: (id: string) => void }) {
  const lang = useContext(LangContext);
  const c = COPY[lang];
  const [startReading, setStartReading] = useState(prefill?.startReading?.toString() ?? "");
  const [startDate, setStartDate] = useState(prefill?.startDate ?? today());
  const [limit, setLimit] = useState("200");
  const [category, setCategory] = useState<Category>(prefill?.category ?? "protected");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const reading = Number(startReading);
    if (!Number.isInteger(reading) || reading < 0) return setError(c.startReading);
    setBusy(true);
    try {
      const { guardId } = await createGuard({
        startDate,
        startReading: reading,
        limit: Number(limit) || 200,
        category,
        sanctionedLoadKw: prefill?.sanctionedLoadKw ?? null,
        history: prefill?.history ?? [],
        ...(email.trim() ? { email: email.trim() } : {}),
        lang,
      });
      onCreated(guardId);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="guard">
      <div className="page-hero">
        <span className="pill">🛡️ {c.title}</span>
        <h1>{lang === "ur" ? "۲۰۰ یونٹ سے پہلے خبردار" : "Get warned before you cross 200"}</h1>
        <p>{c.intro}</p>
      </div>
      <div className="card">
        <div className="grid">
          <label className="field">
            <span>{c.startReading}</span>
            <input inputMode="numeric" value={startReading} onChange={(e) => setStartReading(e.target.value.replace(/\D/g, ""))} />
          </label>
          <label className="field">
            <span>{c.startDate}</span>
            <input type="date" value={startDate} max={today()} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label className="field">
            <span>{c.limit}</span>
            <input inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} />
            <small className="hint">{c.limitHint}</small>
          </label>
          <label className="field">
            <span>{c.category}</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              <option value="protected">{c.protected}</option>
              <option value="unprotected">{c.unprotected}</option>
              <option value="lifeline">{c.lifeline}</option>
            </select>
          </label>
          <label className="field wide">
            <span>{c.email}</span>
            <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
            <small className="hint">{c.emailHint}</small>
          </label>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn primary big" disabled={busy} onClick={submit}>
          {busy ? "…" : c.start}
        </button>
      </div>
    </section>
  );
}

export function GuardDashboard({ guardId, onNew }: { guardId: string; onNew?: () => void }) {
  const lang = useContext(LangContext);
  const c = COPY[lang];
  const [view, setView] = useState<GuardView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState("");
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getGuard(guardId).then(setView, (err: Error) => setError(err.message));
  }, [guardId]);

  if (error && !view) return <section className="card center"><p className="error-text">{error}</p></section>;
  if (!view) return <section className="card center"><div className="spinner" aria-hidden /></section>;

  const { guard: g, forecast: f } = view;
  const pct = Math.min(100, Math.round((f.unitsSoFar / g.limit) * 100));
  const projPct = Math.min(100, Math.round((f.projectedUnits / g.limit) * 100));
  const tone = f.status === "will-cross" || f.status === "crossed" ? "bad" : f.status === "close" ? "warn" : "good";
  const message = f.status === "no-data" ? c.noData : f.status === "crossed" ? c.crossed : f.status === "will-cross" ? `${c.cross} ${fmtDate(f.crossDate, lang)}.` : f.status === "close" ? c.close : c.safe;

  async function save() {
    const n = Number(reading);
    if (!Number.isInteger(n)) return setError(c.reading);
    setBusy(true);
    setError(null);
    try {
      setView(await addGuardReading(guardId, date, n));
      setReading("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="guard">
      <div className="page-hero compact">
        <span className="pill">🛡️ {c.title}</span>
      </div>
      <div className={`verdict ${tone}`}>
        <span className="verdict-icon" aria-hidden>
          {tone === "good" ? "✓" : "!"}
        </span>
        <div>
          <h2>
            {f.unitsSoFar} <small>{c.of} {g.limit}</small>
          </h2>
          <p>{message}</p>
        </div>
      </div>

      <div className="card">
        <div className="meter" role="img" aria-label={`${f.unitsSoFar} / ${g.limit}`} dir="ltr">
          <div className="meter-fill" style={{ width: `${pct}%` }} />
          {f.status !== "no-data" && <div className="meter-proj" style={{ left: `${projPct}%` }} />}
        </div>
        <div className="stats">
          <Stat label={`${c.projected} ${fmtDate(f.cycleEnd, lang)}`} value={f.status === "no-data" ? "–" : `${f.projectedUnits}`} />
          <Stat label={c.dailyBudget} value={`${f.dailyBudget}`} unit={c.perDay} />
          <Stat label={c.rate} value={f.status === "no-data" ? "–" : `${f.dailyRate}`} unit={c.perDay} />
        </div>
        {view.extraIfProjectionHolds > 0 && (
          <p className="warn-line">
            {c.extra}: <b>{rs(view.extraIfProjectionHolds)}</b>
          </p>
        )}
        {view.cliff && (f.status === "will-cross" || f.status === "crossed") && (
          <p className="warn-line">
            {c.cliff}: <b>{rs(view.cliff.totalExtra)}</b>
          </p>
        )}
      </div>

      <div className="card">
        <h3>{c.addReading}</h3>
        <div className="grid">
          <label className="field">
            <span>{c.reading}</span>
            <input inputMode="numeric" value={reading} placeholder={String(f.latest.reading)} onChange={(e) => setReading(e.target.value.replace(/\D/g, ""))} />
          </label>
          <label className="field">
            <span>{c.date}</span>
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn primary big" disabled={busy || !reading} onClick={save}>
          {busy ? "…" : c.save}
        </button>
      </div>

      <div className="card">
        <h3>{c.readings}</h3>
        <ul className="readings" dir="ltr">
          <li>
            <span>{g.start.date}</span>
            <b>{g.start.reading}</b>
            <span className="muted">bill</span>
          </li>
          {[...g.readings]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((r) => (
              <li key={r.date}>
                <span>{r.date}</span>
                <b>{r.reading}</b>
                <span className="muted">+{r.reading - g.start.reading}</span>
              </li>
            ))}
        </ul>
        {g.alerts && <p className="muted small">📧 {c.alertsOn}</p>}
        <p className="muted small">🔖 {c.bookmark}</p>
        {onNew && (
          <button className="btn link small" onClick={onNew}>
            + {lang === "ur" ? "نیا گارڈ شروع کریں" : "Start a new guard"}
          </button>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {value} {unit && <small>{unit}</small>}
      </span>
    </div>
  );
}

const fmtDate = (d: string | null, lang: Lang) =>
  d ? new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === "ur" ? "ur-PK" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "";
