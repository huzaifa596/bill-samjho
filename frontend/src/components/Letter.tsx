import { useContext, useMemo, useState } from "react";
import type { BillRecord } from "../api";
import { flagText } from "../flags";
import { LangContext, type Lang } from "../i18n";
import { rs } from "../tariff";

interface Personal {
  name: string;
  refNo: string;
  address: string;
  subDivision: string;
  phone: string;
}

const COPY = {
  en: {
    title: "Complaint letter",
    intro: "Fill in your details. They stay on this device and are never sent to us.",
    name: "Your name",
    refNo: "Reference number (from the bill)",
    address: "Address",
    subDivision: "LESCO sub-division (from the bill)",
    phone: "Phone (optional)",
    print: "Print",
    copy: "Copy text",
    copied: "Copied",
    none: "No problems were found on this bill, so this letter asks LESCO for a detailed (itemised) bill instead.",
  },
  ur: {
    title: "شکایتی خط",
    intro: "اپنی تفصیلات لکھیں۔ یہ صرف اس فون/کمپیوٹر پر رہتی ہیں، ہمیں نہیں بھیجی جاتیں۔",
    name: "آپ کا نام",
    refNo: "ریفرنس نمبر (بل سے)",
    address: "پتہ",
    subDivision: "لیسکو سب ڈویژن (بل سے)",
    phone: "فون (اختیاری)",
    print: "پرنٹ کریں",
    copy: "متن کاپی کریں",
    copied: "کاپی ہو گیا",
    none: "اس بل میں کوئی مسئلہ نہیں ملا، اس لیے یہ خط لیسکو سے تفصیلی بل مانگتا ہے۔",
  },
} as const;

const monthName = (ym: string | null | undefined, lang: Lang) => {
  if (!ym) return lang === "ur" ? "اس مہینے" : "this month";
  const d = new Date(`${ym}-01T00:00:00Z`);
  return d.toLocaleDateString(lang === "ur" ? "ur-PK" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
};

/** Builds the letter text from the audit. Only numbers the engine produced appear in it. */
function buildLetter(bill: BillRecord, p: Personal, lang: Lang): string {
  const audit = bill.audit!;
  const c = bill.confirmed!;
  const issues = audit.flags.filter((f) => f.severity === "error" || f.severity === "warning");
  const today = new Date().toLocaleDateString(lang === "ur" ? "ur-PK" : "en-GB");
  const month = monthName(c.billingMonth, lang);
  const printed = c.currentBill;
  const rebuilt = audit.fullBill?.currentBill;
  const over = audit.overchargeEstimate;
  const lostProtection = audit.flags.some((f) => f.code === "CATEGORY_MISMATCH") && audit.eligibility.status === "eligible";
  const blank = (v: string, fallback: string) => v.trim() || fallback;

  if (lang === "ur") {
    const lines = [
      "بخدمت جناب ایس ڈی او (آپریشنز)",
      `لیسکو، ${blank(p.subDivision, "________ سب ڈویژن")}`,
      "",
      `موضوع: ${month} کے بجلی کے بل کی ${issues.length > 0 ? "درستگی" : "تفصیل"} کی درخواست، ریفرنس نمبر ${blank(p.refNo, "________")}`,
      "",
      "جناب عالی،",
      `گزارش ہے کہ میں ${blank(p.name, "________")}، ساکن ${blank(p.address, "________")}، مذکورہ ریفرنس نمبر کا صارف ہوں۔ میرے ${month} کے بل میں ${audit.expected.units} یونٹ${printed !== null ? ` اور موجودہ بل ${rs(printed, 2)}` : ""} درج ہے۔`,
      "میں نے یہ بل نیپرا کے سرکاری ٹیرف (ایس آر او 279(I)/2026) کے مطابق چیک کیا تو یہ باتیں سامنے آئیں:",
      ...(issues.length > 0 ? issues.map((f, i) => `${i + 1}۔ ${flagText(f, "ur")}`) : ["کوئی واضح غلطی نہیں ملی، لیکن میں بل کی تفصیل جاننا چاہتا/چاہتی ہوں۔"]),
      ...(rebuilt !== undefined && issues.length > 0 ? [`سرکاری ٹیرف کے مطابق موجودہ بل تقریباً ${rs(rebuilt, 2)} بنتا ہے۔`] : []),
      "",
      issues.length > 0
        ? `آپ سے درخواست ہے کہ میرا بل چیک کر کے درست بل جاری کیا جائے${over > 0 ? ` اور زائد رقم ${rs(over, 2)} اگلے بل میں ایڈجسٹ کی جائے` : ""}${lostProtection ? "، اور میرا پروٹیکٹڈ اسٹیٹس بحال کیا جائے کیونکہ پچھلے چھ مہینے میری کھپت ۲۰۰ یونٹ سے کم رہی" : ""}۔`
        : "آپ سے درخواست ہے کہ مجھے اس بل کی مکمل تفصیل (یونٹ، ریٹ، ایڈجسٹمنٹ اور ٹیکس) فراہم کی جائے۔",
      "بل کی کاپی ساتھ لف ہے۔",
      "",
      "العارض،",
      blank(p.name, "________"),
      ...(p.phone.trim() ? [`فون: ${p.phone.trim()}`] : []),
      `تاریخ: ${today}`,
    ];
    return lines.join("\n");
  }

  const lines = [
    "To",
    "The Sub-Divisional Officer (Operations)",
    `LESCO, ${blank(p.subDivision, "________ Sub-Division")}`,
    "",
    `Subject: ${issues.length > 0 ? "Request to correct" : "Request for an itemised breakdown of"} my electricity bill for ${month}, Ref. No. ${blank(p.refNo, "________")}`,
    "",
    "Respected Sir/Madam,",
    `I, ${blank(p.name, "________")}, resident of ${blank(p.address, "________")}, am the consumer for the above reference number. My bill for ${month} is for ${audit.expected.units} units${printed !== null ? `, with a current bill of ${rs(printed, 2)}` : ""}.`,
    "I checked it against the official NEPRA tariff (S.R.O. 279(I)/2026) and found the following:",
    ...(issues.length > 0 ? issues.map((f, i) => `${i + 1}. ${f.message}`) : ["No clear error, but I would like the bill explained in detail."]),
    ...(rebuilt !== undefined && issues.length > 0 ? [`Rebuilt from the official tariff, the current bill should be about ${rs(rebuilt, 2)}.`] : []),
    "",
    issues.length > 0
      ? `I request you to kindly check my bill and issue a corrected bill${over > 0 ? `, adjusting the excess amount of about ${rs(over, 2)} in my next bill` : ""}${lostProtection ? ", and to restore my protected status, as my consumption stayed at or below 200 units for the last six months" : ""}.`
      : "I request you to kindly provide an itemised breakdown of this bill (units, rates, adjustments and taxes).",
    "A copy of the bill is attached.",
    "",
    "Yours sincerely,",
    blank(p.name, "________"),
    ...(p.phone.trim() ? [`Phone: ${p.phone.trim()}`] : []),
    `Date: ${today}`,
  ];
  return lines.join("\n");
}

export function Letter({ bill }: { bill: BillRecord }) {
  const lang = useContext(LangContext);
  const c = COPY[lang];
  const [p, setP] = useState<Personal>({ name: "", refNo: "", address: "", subDivision: "", phone: "" });
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => buildLetter(bill, p, lang), [bill, p, lang]);
  const hasIssues = bill.audit!.flags.some((f) => f.severity !== "info");

  const field = (k: keyof Personal, wide = false) => (
    <label className={`field${wide ? " wide" : ""}`}>
      <span>{c[k]}</span>
      <input value={p[k]} autoComplete="off" onChange={(e) => setP({ ...p, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="card letter">
      <h3>{c.title}</h3>
      <p className="muted">{c.intro}</p>
      {!hasIssues && <p className="note">{c.none}</p>}
      <div className="grid no-print">
        {field("name")}
        {field("refNo")}
        {field("address", true)}
        {field("subDivision")}
        {field("phone")}
      </div>
      <pre className="letter-text" dir={lang === "ur" ? "rtl" : "ltr"}>
        {text}
      </pre>
      <div className="letter-actions no-print">
        <button className="btn primary" onClick={() => window.print()}>
          🖨 {c.print}
        </button>
        <button
          className="btn ghost"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? `✓ ${c.copied}` : `📋 ${c.copy}`}
        </button>
      </div>
    </div>
  );
}
