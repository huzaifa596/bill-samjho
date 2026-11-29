import { useContext, useState } from "react";
import type { BillRecord, ExtractedBill } from "../api";
import { LangContext, useT } from "../i18n";

type ChargeKey = Exclude<keyof ExtractedBill["charges"], "other">;

const LABELS: Record<string, { en: string; ur: string }> = {
  billingMonth: { en: "Bill month", ur: "بل کا مہینہ" },
  units: { en: "Units used", ur: "استعمال شدہ یونٹ" },
  previousReading: { en: "Previous reading", ur: "پچھلی ریڈنگ" },
  currentReading: { en: "Present reading", ur: "موجودہ ریڈنگ" },
  multiplier: { en: "Meter factor (MF)", ur: "میٹر فیکٹر" },
  sanctionedLoadKw: { en: "Sanctioned load (kW)", ur: "منظور شدہ لوڈ (کلوواٹ)" },
  category: { en: "Consumer type", ur: "صارف کی قسم" },
  energy: { en: "Cost of electricity", ur: "بجلی کی قیمت" },
  fixed: { en: "Fixed charges", ur: "فکسڈ چارجز" },
  fcSurcharge: { en: "F.C. surcharge", ur: "ایف سی سرچارج" },
  fca: { en: "Fuel adjustment (FPA)", ur: "فیول ایڈجسٹمنٹ" },
  qta: { en: "Quarterly adjustment", ur: "سہ ماہی ایڈجسٹمنٹ" },
  electricityDuty: { en: "Electricity duty", ur: "الیکٹرسٹی ڈیوٹی" },
  gst: { en: "GST", ur: "جی ایس ٹی" },
  incomeTax: { en: "Income tax", ur: "انکم ٹیکس" },
  tvFee: { en: "TV fee", ur: "ٹی وی فیس" },
  currentBill: { en: "Current bill", ur: "موجودہ بل" },
  arrears: { en: "Arrears", ur: "بقایا جات" },
  totalPayable: { en: "Payable within due date", ur: "مقررہ تاریخ تک قابل ادا" },
};

const CHARGE_KEYS: ChargeKey[] = ["energy", "fixed", "fcSurcharge", "fca", "qta", "electricityDuty", "gst", "incomeTax", "tvFee"];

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
  const [error, setError] = useState<string | null>(null);
  const uncertain = new Set(form.uncertainFields);
  const label = (k: string) => LABELS[k]?.[lang] ?? k;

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

  const num = (key: "units" | "previousReading" | "currentReading" | "multiplier" | "sanctionedLoadKw" | "currentBill" | "arrears" | "totalPayable") => (
    <Field key={key} label={label(key)} flagged={uncertain.has(key)}>
      <input
        inputMode="decimal"
        value={form[key] ?? ""}
        onChange={(e) => setForm({ ...form, [key]: parse(e.target.value) })}
      />
    </Field>
  );

  const charge = (key: ChargeKey) => (
    <Field key={key} label={label(key)} flagged={uncertain.has(`charges.${key}`) || uncertain.has(key)}>
      <input
        inputMode="decimal"
        value={form.charges[key] ?? ""}
        onChange={(e) => setForm({ ...form, charges: { ...form.charges, [key]: parse(e.target.value) } })}
      />
    </Field>
  );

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
          <Field label={label("billingMonth")} flagged={uncertain.has("billingMonth")}>
            <input type="month" value={form.billingMonth ?? ""} onChange={(e) => setForm({ ...form, billingMonth: e.target.value || null })} />
          </Field>
          {num("units")}
          {num("previousReading")}
          {num("currentReading")}
          {num("multiplier")}
          {num("sanctionedLoadKw")}
          <Field label={label("category")} flagged={uncertain.has("category")}>
            <select
              value={form.category ?? ""}
              onChange={(e) => setForm({ ...form, category: (e.target.value || null) as ExtractedBill["category"] })}
            >
              <option value="">{t("unknown")}</option>
              <option value="protected">{t("protected")}</option>
              <option value="unprotected">{t("unprotected")}</option>
              <option value="lifeline">{t("lifeline")}</option>
            </select>
          </Field>
        </div>
      </div>

      <div className="card">
        <h3>{t("sectionCharges")}</h3>
        <div className="grid">{CHARGE_KEYS.map(charge)}</div>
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
