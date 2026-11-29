import type { Flag } from "@bill-samjho/tariff";
import type { Lang } from "./i18n";
import { rs } from "./tariff";

/** Urdu text for each audit flag. English uses the engine's own message (it carries the exact numbers). */
export function flagText(flag: Flag, lang: Lang): string {
  if (lang === "en") return flag.message;
  const amt = flag.amount !== undefined ? rs(Math.abs(flag.amount), 2) : "";
  const ur: Record<Flag["code"], string> = {
    READING_MISMATCH: "میٹر کی ریڈنگ سے بننے والے یونٹ بل کے یونٹ سے نہیں ملتے۔ ریڈنگ چیک کریں۔",
    CATEGORY_MISMATCH: "صارف کی قسم (پروٹیکٹڈ / نان پروٹیکٹڈ) آپ کے پچھلے ۶ مہینوں کی کھپت سے نہیں ملتی۔",
    ENERGY_MISMATCH: `بجلی کی قیمت سرکاری ٹیرف سے ${amt} مختلف ہے۔`,
    FIXED_MISMATCH: `فکسڈ چارجز سرکاری ٹیرف سے ${amt} مختلف ہیں۔`,
    TOTAL_MISMATCH: "بل کی لائنوں کا مجموعہ موجودہ بل سے نہیں ملتا۔ کوئی لائن غلط پڑھی گئی ہو سکتی ہے۔",
    PAYABLE_MISMATCH: "قابل ادا رقم، موجودہ بل اور بقایا جات کے مجموعے سے نہیں ملتی۔",
    USAGE_SPIKE: "اس مہینے کے یونٹ آپ کی عام کھپت سے دگنے سے زیادہ ہیں۔ میٹر ریڈنگ ضرور چیک کریں۔",
    ARREARS: `اس بل میں پچھلے مہینوں کے بقایا جات ${amt} شامل ہیں۔`,
    LOST_PROTECTED: "۲۰۰ سے زیادہ یونٹ: اس بل اور اگلے ۶ مہینوں کے لیے پروٹیکٹڈ ریٹ ختم ہو جاتے ہیں۔",
    UNCERTAIN_RATE: "اس سلیب کا ایک ریٹ سرکاری دستاویز میں واضح نہیں تھا۔",
    ASSUMPTION: "بل پر صارف کی قسم درج نہیں، اس لیے نان پروٹیکٹڈ فرض کیا گیا۔",
    BILL_MISMATCH: `سرکاری ٹیرف سے دوبارہ حساب کرنے پر آپ کا بل ${amt} ${(flag.amount ?? 0) > 0 ? "زیادہ" : "کم"} ہے۔`,
    BILL_REPRODUCED: "ہم نے سرکاری ٹیرف سے آپ کے بل کی ہر لائن کا دوبارہ حساب کیا: یہ آپ کے بل سے ملتا ہے۔",
    PARTIAL_CHECK: "اس مہینے کی فیول اور سہ ماہی ایڈجسٹمنٹ ہمارے پاس نہیں، اس لیے صرف بجلی اور فکسڈ چارجز چیک کیے گئے۔",
  };
  return ur[flag.code];
}
