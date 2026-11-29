import { useContext, useState } from "react";
import type { BillRecord, ExtractedBill } from "../api";
import { LangContext, useT } from "../i18n";

type ChargeKey = Exclude<keyof ExtractedBill["charges"], "other">;
type NumKey = "units" | "previousReading" | "currentReading" | "multiplier" | "sanctionedLoadKw" | "mdiKw" | "currentBill" | "arrears" | "totalPayable";

const LABELS: Record<string, { en: string; ur: string }> = {
  billingMonth: { en: "Bill month", ur: "بل کا مہینہ" },
  readingDate: { en: "Reading date", ur: "ریڈنگ کی تاریخ" },
  units: { en: "Units used", ur: "استعمال شدہ یونٹ" },
  previousReading: { en: "Previous reading", ur: "پچھلی ریڈنگ" },
  currentReading: { en: "Present reading", ur: "موجودہ ریڈنگ" },
  multiplier: { en: "Meter factor (MF)", ur: "میٹر فیکٹر" },
  sanctionedLoadKw: { en: "Sanctioned load (kW)", ur: "منظور شدہ لوڈ (کلوواٹ)" },
  mdiKw: { en: "MDI (kW)", ur: "ایم ڈی آئی (کلوواٹ)" },
  category: { en: "Consumer type", ur: "صارف کی قسم" },
  offPeak: { en: "Off-peak units", ur: "آف پیک یونٹ" },
  peak: { en: "Peak units", ur: "پیک یونٹ" },
  energy: { en: "Cost of electricity", ur: "بجلی کی قیمت" },
  fixed: { en: "Fixed charges", ur: "فکسڈ چارجز" },
  fcSurcharge: { en: "F.C. surcharge", ur: "ایف سی سرچارج" },
  fca: { en: "Fuel adjustment (FPA)", ur: "فیول ایڈجسٹمنٹ" },
  qta: { en: "Quarterly adjustment", ur: "سہ ماہی ایڈجسٹمنٹ" },
  meterRent: { en: "Meter rent", ur: "میٹر کرایہ" },
  electricityDuty: { en: "Electricity duty", ur: "الیکٹرسٹی ڈیوٹی" },
  gst: { en: "GST", ur: "جی ایس ٹی" },
  incomeTax: { en: "Income tax", ur: "انکم ٹیکس" },
  tvFee: { en: "TV fee", ur: "ٹی وی فیس" },
  totalElectricity: { en: "Total electricity charges", ur: "کل بجلی چارجز" },
  subsidy: { en: "Subsidies", ur: "رعایت" },
  netElectricity: { en: "Net electricity charges", ur: "نیٹ بجلی چارجز" },
  taxes: { en: "Taxes", ur: "قابل ادا ٹیکس" },
  installment: { en: "Installment", ur: "قسط" },
  billAdjustment: { en: "Adjustments", ur: "تصحیح بل" },
  currentBill: { en: "Current bill", ur: "موجودہ بل" },
  arrears: { en: "Arrears", ur: "بقایا جات" },
  totalPayable: { en: "Payable within due date", ur: "مقررہ تاریخ تک قابل ادا" },
};

const CHARGE_KEYS: ChargeKey[] = [
  "totalElectricity", "subsidy", "netElectricity", "taxes",
  "energy", "fixed", "fcSurcharge", "fca", "qta", "meterRent", "electricityDuty", "gst", "incomeTax", "tvFee",
  "installment", "billAdjustment",
];

const parse = (v: string): number | null => {
  const n = Number(v.replace(/,/g, "").trim());
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

export function Confirm({
  bill,
  onConfirm,
  onRetry,
}: {
  bill: BillRecord;
  onConfirm: (billId: string, bill: ExtractedBill) => void;
  onRetry: () => void;
}) {
  const t = useT();
  const lang = useContext(LangContext);
  const [form, setForm] = useState<ExtractedBill>(bill.extraction!);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uncertain = new Set(form.uncertainFields.map((f) => f.toLowerCase()));
  const flagged = (k: string) => uncertain.has(k.toLowerCase()) || uncertain.has(`charges.${k}`.toLowerCase());
  const label = (k: string) => LABELS[k]?.[lang] ?? k;
  const isTou = form.tou !== null || /T$/.test(form.tariffCode ?? "");

  if (!form.isElectricityBill) {
    return (
      <section className="card center">
        <p className="error-text">{t("notABill")}</p>
        <button className="btn primary" onClick={onRetry}>
          {t("tryAgain")}
        </button>
      </section>
    );
  }

  const num = (key: NumKey) => (
    <Field key={key} label={label(key)} flagged={flagged(key)}>
      <input inputMode="decimal" value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: parse(e.target.value) })} />
    </Field>
  );

  const charge = (key: ChargeKey) => (
    <Field key={key} label={label(key)} flagged={flagged(key)}>
      <input
        inputMode="decimal"
        value={form.charges[key] ?? ""}
        onChange={(e) => setForm({ ...form, charges: { ...form.charges, [key]: parse(e.target.value) } })}
      />
    </Field>
  );

  const visibleCharges = CHARGE_KEYS.filter((k) => showAll || form.charges[k] !== null);
  const tou = form.tou ?? { offPeakUnits: 0, peakUnits: 0 };
  const setTou = (part: "offPeakUnits" | "peakUnits", v: string) => {
    const next = { ...tou, [part]: parse(v) ?? 0 };
    setForm({ ...form, tou: next, units: next.offPeakUnits + next.peakUnits });
  };

  function submit() {
    if (form.units === null) {
      setError(t("unitsRequired"));
      return;
    }
    onConfirm(bill.billId, form);
  }

  return (
    <section className="confirm">
      <div className="section-head">
        <h2>{t("confirmTitle")}</h2>
        <p>{t("confirmBody")}</p>
        {form.notes && <p className="note">ℹ️ {form.notes}</p>}
      </div>

      <div className="card">
        <h3>{t("sectionMeter")}</h3>
        <div className="grid">
          <Field label={label("billingMonth")} flagged={flagged("billingMonth")}>
            <input type="month" value={form.billingMonth ?? ""} onChange={(e) => setForm({ ...form, billingMonth: e.target.value || null })} />
          </Field>
          <Field label={label("readingDate")} flagged={flagged("readingDate")}>
            <input type="date" value={form.readingDate ?? ""} onChange={(e) => setForm({ ...form, readingDate: e.target.value || null })} />
          </Field>
          {num("units")}
          {!isTou && num("previousReading")}
          {!isTou && num("currentReading")}
          {num("sanctionedLoadKw")}
          {num("mdiKw")}
          {!isTou && (
            <Field label={label("category")} flagged={flagged("category")}>
              <select value={form.category ?? ""} onChange={(e) => setForm({ ...form, category: (e.target.value || null) as ExtractedBill["category"] })}>
                <option value="">{t("unknown")}</option>
                <option value="protected">{t("protected")}</option>
                <option value="unprotected">{t("unprotected")}</option>
                <option value="lifeline">{t("lifeline")}</option>
              </select>
            </Field>
          )}
        </div>
        {isTou && (
          <>
            <h4 className="subhead">{t("touTitle")}</h4>
            <div className="grid">
              <Field label={label("offPeak")}>
                <input inputMode="numeric" value={tou.offPeakUnits} onChange={(e) => setTou("offPeakUnits", e.target.value)} />
              </Field>
              <Field label={label("peak")}>
                <input inputMode="numeric" value={tou.peakUnits} onChange={(e) => setTou("peakUnits", e.target.value)} />
              </Field>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h3>{t("sectionCharges")}</h3>
        <div className="grid">{visibleCharges.map(charge)}</div>
        {!showAll && (
          <button className="btn link small" onClick={() => setShowAll(true)}>
            + {t("showAll")}
          </button>
        )}
        {form.charges.other.length > 0 && (
          <ul className="other-lines">
            {form.charges.other.map((o) => (
              <li key={o.label}>
                {o.label}: <b>{o.amount}</b>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h3>{t("sectionTotals")}</h3>
        <div className="grid">
          {num("currentBill")}
          {num("arrears")}
          {num("totalPayable")}
        </div>
      </div>

      {form.history.length > 0 && (
        <div className="card">
          <h3>{t("sectionHistory")}</h3>
          <div className="grid history">
            {form.history.map((h, i) => (
              <Field key={h.month} label={h.month}>
                <input
                  inputMode="numeric"
                  value={h.units}
                  onChange={(e) => {
                    const history = [...form.history];
                    history[i] = { ...h, units: parse(e.target.value) ?? 0 };
                    setForm({ ...form, history });
                  }}
                />
              </Field>
            ))}
          </div>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
      <div className="sticky-action">
        <button className="btn primary big" onClick={submit}>
          {t("checkMyBill")}
        </button>
      </div>
    </section>
  );
}

function Field({ label, flagged, children }: { label: string; flagged?: boolean; children: React.ReactNode }) {
  return (
    <label className={`field${flagged ? " flagged" : ""}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}
