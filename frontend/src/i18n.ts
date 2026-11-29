import { createContext, useContext } from "react";

export type Lang = "en" | "ur";

const strings = {
  appName: { en: "Bill Samjho", ur: "بل سمجھو" },
  tagline: { en: "Understand and check your electricity bill", ur: "اپنا بجلی کا بل سمجھیں اور چیک کریں" },
  heroTitle: { en: "Is your bijli bill right?", ur: "کیا آپ کا بجلی کا بل ٹھیک ہے؟" },
  heroBody: {
    en: "Take a photo of your LESCO bill. We read it, recompute it from the official NEPRA tariff, and explain every charge in simple Urdu and English.",
    ur: "اپنے لیسکو بل کی تصویر لیں۔ ہم اسے پڑھ کر نیپرا کے سرکاری ٹیرف سے دوبارہ حساب کرتے ہیں اور ہر چارج آسان اردو اور انگریزی میں سمجھاتے ہیں۔",
  },
  takePhoto: { en: "Take or upload a photo", ur: "تصویر لیں یا اپلوڈ کریں" },
  trySample: { en: "Try with a sample bill", ur: "نمونے کے بل سے آزمائیں" },
  privacy: {
    en: "Your photo is deleted as soon as it is read. Names, addresses and reference numbers are never stored.",
    ur: "پڑھنے کے فوراً بعد آپ کی تصویر حذف کر دی جاتی ہے۔ نام، پتہ اور ریفرنس نمبر محفوظ نہیں کیے جاتے۔",
  },
  how1: { en: "Snap the bill", ur: "بل کی تصویر لیں" },
  how2: { en: "Check the numbers", ur: "نمبر چیک کریں" },
  how3: { en: "See what's right or wrong", ur: "دیکھیں کیا درست ہے اور کیا غلط" },
  stepUpload: { en: "Uploading photo", ur: "تصویر اپلوڈ ہو رہی ہے" },
  stepRead: { en: "Reading your bill", ur: "آپ کا بل پڑھا جا رہا ہے" },
  stepAudit: { en: "Checking against the tariff", ur: "ٹیرف سے موازنہ ہو رہا ہے" },
  stepExplain: { en: "Writing the explanation", ur: "وضاحت لکھی جا رہی ہے" },
  confirmTitle: { en: "Check what we read", ur: "جو ہم نے پڑھا، اسے چیک کریں" },
  confirmBody: {
    en: "Fix anything that doesn't match your bill. Fields marked yellow were hard to read.",
    ur: "جو آپ کے بل سے نہ ملے اسے درست کریں۔ پیلے خانے پڑھنے میں مشکل تھے۔",
  },
  notABill: {
    en: "This doesn't look like an electricity bill. Try a clearer photo of the whole bill.",
    ur: "یہ بجلی کا بل نہیں لگتا۔ پورے بل کی صاف تصویر لیں۔",
  },
  sectionMeter: { en: "Meter and units", ur: "میٹر اور یونٹ" },
  sectionCharges: { en: "Charges on the bill", ur: "بل پر چارجز" },
  sectionTotals: { en: "Totals", ur: "کل رقم" },
  sectionHistory: { en: "Units in previous months", ur: "پچھلے مہینوں کے یونٹ" },
  checkMyBill: { en: "Looks right: check my bill", ur: "ٹھیک ہے: میرا بل چیک کریں" },
  unitsRequired: { en: "Units consumed is required.", ur: "استعمال شدہ یونٹ ضروری ہیں۔" },
  yourBill: { en: "Your bill vs the official tariff", ur: "آپ کا بل بمقابلہ سرکاری ٹیرف" },
  onBill: { en: "On your bill", ur: "آپ کے بل پر" },
  tariffSays: { en: "Tariff says", ur: "ٹیرف کے مطابق" },
  energy: { en: "Energy charge", ur: "بجلی کی قیمت" },
  fixed: { en: "Fixed charge", ur: "فکسڈ چارجز" },
  howCalculated: { en: "How it's calculated", ur: "حساب کیسے ہوا" },
  whatToCheck: { en: "What to check", ur: "کیا چیک کریں" },
  whatIf: { en: "What if you used fewer units?", ur: "اگر آپ کم یونٹ استعمال کرتے؟" },
  whatIfBody: {
    en: "Drag to see how the tariff part of the bill changes. Watch what happens at 200 units.",
    ur: "سلائیڈر کھینچ کر دیکھیں بل کیسے بدلتا ہے۔ ۲۰۰ یونٹ پر کیا ہوتا ہے، دیکھیں۔",
  },
  cliffTitle: { en: "The 200-unit cliff", ur: "۲۰۰ یونٹ کی حد" },
  readAloud: { en: "Read aloud", ur: "سن کر سمجھیں" },
  stop: { en: "Stop", ur: "روکیں" },
  another: { en: "Check another bill", ur: "دوسرا بل چیک کریں" },
  tryAgain: { en: "Try again", ur: "دوبارہ کوشش کریں" },
  disclaimer: {
    en: "Information only, not legal or financial advice. Rates from NEPRA S.R.O. 279(I)/2026; monthly fuel and quarterly adjustments from NEPRA decisions, checked against real LESCO bills.",
    ur: "صرف معلومات کے لیے، قانونی یا مالی مشورہ نہیں۔ ریٹس نیپرا ایس آر او 279(I)/2026 سے؛ ماہانہ فیول اور سہ ماہی ایڈجسٹمنٹ نیپرا کے فیصلوں سے، اصل لیسکو بلوں سے تصدیق شدہ۔",
  },
  units: { en: "units", ur: "یونٹ" },
  protected: { en: "Protected", ur: "پروٹیکٹڈ" },
  unprotected: { en: "Non-protected", ur: "نان پروٹیکٹڈ" },
  lifeline: { en: "Lifeline", ur: "لائف لائن" },
  unknown: { en: "Not printed", ur: "درج نہیں" },
  savingTitle: { en: "Cheaper slab", ur: "سستا سلیب" },
  uploadFile: { en: "Upload a photo or PDF bill", ur: "تصویر یا پی ڈی ایف بل اپلوڈ کریں" },
  guardTitle: { en: "Slab Guard", ur: "سلیب گارڈ" },
  guardPromo: {
    en: "Read your meter every few days and get warned before you cross 200 units.",
    ur: "ہر چند دن میٹر پڑھیں اور ۲۰۰ یونٹ سے پہلے خبردار ہو جائیں۔",
  },
  rebuiltTitle: { en: "Every line, rebuilt from the official tariff", ur: "سرکاری ٹیرف سے بل کی ہر لائن کا حساب" },
  rebuilt: { en: "Rebuilt", ur: "حساب" },
  matches: { en: "Matches your bill", ur: "آپ کے بل سے ملتا ہے" },
  lineEnergy: { en: "Energy", ur: "بجلی کی قیمت" },
  lineFixed: { en: "Fixed charges", ur: "فکسڈ چارجز" },
  lineFc: { en: "F.C. surcharge", ur: "ایف سی سرچارج" },
  lineQta: { en: "Quarterly adjustment", ur: "سہ ماہی ایڈجسٹمنٹ" },
  lineRent: { en: "Meter rent", ur: "میٹر کرایہ" },
  lineFpa: { en: "Fuel adjustment", ur: "فیول ایڈجسٹمنٹ" },
  lineElectricity: { en: "Electricity charges", ur: "کل بجلی چارجز" },
  lineDuty: { en: "Electricity duty", ur: "الیکٹرسٹی ڈیوٹی" },
  lineGst: { en: "GST", ur: "جی ایس ٹی" },
  lineFpaTax: { en: "Duty + GST on fuel adjustment", ur: "فیول ایڈجسٹمنٹ پر ڈیوٹی اور ٹیکس" },
  lineTaxes: { en: "Taxes", ur: "ٹیکس" },
  lineCurrent: { en: "Current bill", ur: "موجودہ بل" },
  subsidyTitle: { en: "Government subsidy on this bill", ur: "اس بل پر سرکاری سبسڈی" },
  letterButton: { en: "Write a complaint letter", ur: "شکایتی خط لکھیں" },
  guardButton: { en: "Start Slab Guard for this meter", ur: "اس میٹر کے لیے سلیب گارڈ شروع کریں" },
  showAll: { en: "Show all charge lines", ur: "تمام چارجز دکھائیں" },
  touTitle: { en: "Time-of-use units", ur: "پیک اور آف پیک یونٹ" },
} as const;

export type StringKey = keyof typeof strings;

export const LangContext = createContext<Lang>("en");

export function useT() {
  const lang = useContext(LangContext);
  return (key: StringKey) => strings[key][lang];
}
