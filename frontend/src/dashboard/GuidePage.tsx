import { useContext } from "react";
import { LangContext } from "../i18n";

type Block = { h: string; p?: string; list?: string[]; dl?: [string, string][] };

const G: Record<"en" | "ur", { title: string; intro: string; cta: string; blocks: Block[] }> = {
  en: {
    title: "How to use Bill Samjho",
    intro: "Everything you need to check a LESCO bill, understand the result, and keep the next one low.",
    cta: "Check my bill now",
    blocks: [
      {
        h: "1. Get your bill",
        p: "Any LESCO residential bill works: the paper bill delivered to your home, or the web bill PDF. To get the PDF, search “LESCO duplicate bill”, open the official LESCO/PITC bill page and enter the 14-digit reference number printed on your bill.",
      },
      {
        h: "2. Take a good photo",
        list: [
          "Lay the bill flat on a table in daylight or under a bright light.",
          "Fit the whole page in the frame, including the bill history table.",
          "Avoid glare, shadows and folds across the numbers.",
          "Hold the phone straight above the bill, not at an angle.",
          "A PDF from the website is even better: no photo needed.",
        ],
      },
      {
        h: "3. Check what we read",
        p: "After 10–15 seconds you'll see the numbers we read. Compare them with your bill and fix anything that's wrong. Fields in yellow were hard to read. The most important ones:",
        dl: [
          ["Units used", "The units (kWh) billed this month. For time-of-use meters, off-peak + peak."],
          ["Sanctioned load (kW)", "Printed as SAN LOAD. Fixed charges are per kW, so this matters."],
          ["MDI", "Maximum demand. Used for time-of-use fixed charges."],
          ["Reading date", "When the meter was read. Slab Guard starts from here."],
          ["Consumer type", "Protected, non-protected or lifeline. Leave it blank if your bill doesn't say; we work it out from your history."],
          ["Units in previous months", "The bill history table. It decides protected status and the fuel adjustment, so check it carefully."],
        ],
      },
      {
        h: "4. Read the result",
        dl: [
          ["Green verdict", "Every line we rebuilt from the official tariff matches your bill."],
          ["Amber verdict", "Mostly fine, but something needs a look. See “What to check”."],
          ["Red verdict", "The bill looks higher than the tariff. The amount is shown."],
          ["Every line, rebuilt", "Each charge from the tariff next to what your bill prints. ✓ means it matches."],
          ["200-unit cliff", "What crossing 200 units costs a protected household, this month and for 6 months."],
          ["What-if slider", "Drag to see how your bill changes with fewer or more units."],
        ],
      },
      {
        h: "5. If something is wrong: complaint letter",
        list: [
          "Open “Write a complaint letter” on the result page.",
          "Type your name, reference number, address and sub-division. These stay on your phone.",
          "Print it or copy it, attach a copy of your bill, and submit it at your LESCO sub-division (SDO) office. Keep a copy.",
        ],
      },
      {
        h: "6. Keep the next bill low: Slab Guard",
        list: [
          "Start Slab Guard from your result (it fills in your last reading) or from the menu.",
          "Every 2–4 days, read your meter: the large digits on the display, ignoring any decimal or red digit. Enter it with today's date.",
          "You'll see your units so far, a forecast for the month, the date you'd cross 200, and a daily budget to stay under.",
          "Add your email for alerts. You'll first get a confirmation email from AWS: click it, or alerts won't arrive.",
          "Bookmark the Slab Guard page; it's kept for 60 days.",
        ],
      },
      {
        h: "Words on your bill",
        dl: [
          ["Protected", "Used 200 units or less in each of the last 6 months: much cheaper rates (Rs. 10.54–13.01 a unit)."],
          ["Non-protected", "All units are charged at the rate of the slab your total falls in (Rs. 22.44 to 47.20)."],
          ["Lifeline", "Very low use (up to 100 units) with the lowest rates and no slab benefit."],
          ["FC surcharge", "A fixed per-unit surcharge: 0.43 for protected, 3.23 for others."],
          ["Fuel adjustment (FPA)", "A monthly fuel cost adjustment, charged on the units of an earlier month from your history."],
          ["Quarterly adjustment (QTA)", "A per-unit adjustment set by NEPRA each quarter."],
          ["Electricity duty", "1.5% (Punjab) on energy + quarterly adjustment."],
          ["GST", "18% on the charges above, rounded to the rupee."],
          ["Time-of-use (ToU)", "Connections of 5 kW and above pay peak and off-peak rates."],
        ],
      },
      {
        h: "Privacy",
        p: "Your photo is deleted as soon as it's read. We never extract names, addresses or reference numbers, and results expire after 7 days. Bill Samjho gives information only, not legal or financial advice.",
      },
    ],
  },
  ur: {
    title: "بل سمجھو کیسے استعمال کریں",
    intro: "لیسکو بل چیک کرنے، نتیجہ سمجھنے اور اگلا بل کم رکھنے کے لیے سب کچھ۔",
    cta: "ابھی بل چیک کریں",
    blocks: [
      { h: "۱۔ اپنا بل لیں", p: "گھر آنے والا کاغذی بل یا ویب بل کی پی ڈی ایف، دونوں چلیں گے۔ پی ڈی ایف کے لیے “LESCO duplicate bill” تلاش کریں، سرکاری بل صفحہ کھولیں اور بل پر لکھا ۱۴ ہندسوں کا ریفرنس نمبر درج کریں۔" },
      { h: "۲۔ اچھی تصویر لیں", list: ["بل کو میز پر سیدھا روشنی میں رکھیں۔", "پورا صفحہ فریم میں ہو، بل ہسٹری سمیت۔", "نمبروں پر چمک، سایہ یا تہہ نہ ہو۔", "فون بل کے بالکل اوپر سیدھا رکھیں۔", "ویب سائٹ کی پی ڈی ایف اور بھی بہتر ہے۔"] },
      {
        h: "۳۔ پڑھے گئے نمبر چیک کریں",
        p: "۱۰ سے ۱۵ سیکنڈ بعد پڑھے گئے نمبر نظر آئیں گے۔ بل سے ملائیں اور غلطی درست کریں۔ پیلے خانے پڑھنے میں مشکل تھے۔ اہم خانے:",
        dl: [
          ["استعمال شدہ یونٹ", "اس ماہ کے یونٹ۔ ٹائم آف یوز میٹر میں آف پیک + پیک۔"],
          ["منظور شدہ لوڈ", "بل پر SAN LOAD۔ فکسڈ چارجز فی کلوواٹ ہیں۔"],
          ["ایم ڈی آئی", "زیادہ سے زیادہ لوڈ، ٹائم آف یوز فکسڈ چارجز کے لیے۔"],
          ["ریڈنگ کی تاریخ", "میٹر پڑھنے کی تاریخ۔ سلیب گارڈ یہیں سے شروع ہوتا ہے۔"],
          ["صارف کی قسم", "پروٹیکٹڈ، نان پروٹیکٹڈ یا لائف لائن۔ بل پر نہ ہو تو خالی چھوڑیں۔"],
          ["پچھلے مہینوں کے یونٹ", "بل ہسٹری۔ اسی سے پروٹیکٹڈ اسٹیٹس اور فیول ایڈجسٹمنٹ طے ہوتی ہے۔"],
        ],
      },
      {
        h: "۴۔ نتیجہ پڑھیں",
        dl: [
          ["سبز", "سرکاری ٹیرف سے ہر لائن کا حساب آپ کے بل سے ملتا ہے۔"],
          ["پیلا", "زیادہ تر درست، کچھ دیکھنے والا ہے۔"],
          ["سرخ", "بل ٹیرف سے زیادہ لگتا ہے، رقم دکھائی جاتی ہے۔"],
          ["ہر لائن کا حساب", "ٹیرف کا ہر چارج آپ کے بل کے ساتھ۔ ✓ کا مطلب درست۔"],
          ["۲۰۰ یونٹ کی حد", "۲۰۰ سے اوپر جانے کا خرچ، اس ماہ اور ۶ ماہ۔"],
          ["سلائیڈر", "کم یا زیادہ یونٹ پر بل کیسے بدلتا ہے۔"],
        ],
      },
      { h: "۵۔ غلطی ہو تو: شکایتی خط", list: ["نتیجے کے صفحے پر “شکایتی خط لکھیں” کھولیں۔", "نام، ریفرنس نمبر، پتہ اور سب ڈویژن لکھیں۔ یہ آپ کے فون پر ہی رہتے ہیں۔", "پرنٹ یا کاپی کریں، بل کی کاپی لگائیں اور ایس ڈی او دفتر میں جمع کروائیں۔ کاپی اپنے پاس رکھیں۔"] },
      { h: "۶۔ اگلا بل کم: سلیب گارڈ", list: ["نتیجے سے سلیب گارڈ شروع کریں (آخری ریڈنگ خود بھر جاتی ہے) یا مینو سے۔", "ہر ۲ سے ۴ دن میٹر کے بڑے ہندسے پڑھیں (اعشاریہ یا سرخ ہندسہ چھوڑ دیں) اور آج کی تاریخ کے ساتھ درج کریں۔", "اب تک کے یونٹ، مہینے کی پیش گوئی، ۲۰۰ پار ہونے کی تاریخ اور روزانہ حد نظر آئے گی۔", "الرٹ کے لیے ای میل دیں۔ پہلے AWS کی تصدیقی ای میل آئے گی، اسے کنفرم کریں۔", "سلیب گارڈ کا صفحہ محفوظ کر لیں، یہ ۶۰ دن رہتا ہے۔"] },
      {
        h: "بل کی اصطلاحات",
        dl: [
          ["پروٹیکٹڈ", "پچھلے ۶ ماہ ہر ماہ ۲۰۰ یونٹ یا کم: سستے ریٹ (۱۰.۵۴ تا ۱۳.۰۱ روپے)۔"],
          ["نان پروٹیکٹڈ", "تمام یونٹ اسی سلیب کے ریٹ پر (۲۲.۴۴ تا ۴۷.۲۰ روپے)۔"],
          ["لائف لائن", "بہت کم استعمال (۱۰۰ یونٹ تک)، سب سے کم ریٹ۔"],
          ["ایف سی سرچارج", "فی یونٹ سرچارج: پروٹیکٹڈ ۰.۴۳، باقی ۳.۲۳۔"],
          ["فیول ایڈجسٹمنٹ", "ماہانہ فیول لاگت، پچھلے کسی مہینے کے یونٹ پر۔"],
          ["سہ ماہی ایڈجسٹمنٹ", "نیپرا کی ہر سہ ماہی فی یونٹ ایڈجسٹمنٹ۔"],
          ["الیکٹرسٹی ڈیوٹی", "۱.۵٪ (پنجاب)۔"],
          ["جی ایس ٹی", "۱۸٪، روپے تک گول۔"],
          ["ٹائم آف یوز", "۵ کلوواٹ یا زیادہ: پیک اور آف پیک ریٹ۔"],
        ],
      },
      { h: "رازداری", p: "تصویر پڑھتے ہی حذف۔ نام، پتہ یا ریفرنس نمبر نہیں لیا جاتا، نتائج ۷ دن میں ختم۔ صرف معلومات، قانونی یا مالی مشورہ نہیں۔" },
    ],
  },
};

export function GuidePage({ onStart }: { onStart: () => void }) {
  const lang = useContext(LangContext);
  const g = G[lang];
  return (
    <section className="guide-page">
      <div className="page-hero">
        <span className="pill">{lang === "ur" ? "رہنمائی" : "Guide"}</span>
        <h1>{g.title}</h1>
        <p>{g.intro}</p>
        <button className="btn primary" onClick={onStart}>
          {g.cta} →
        </button>
      </div>
      <nav className="toc card" aria-label="Contents">
        {g.blocks.map((b, i) => (
          <a key={b.h} href={`#g-${i}`} onClick={(e) => { e.preventDefault(); document.getElementById(`g-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
            {b.h}
          </a>
        ))}
      </nav>
      {g.blocks.map((b, i) => (
        <article className="card guide-block" id={`g-${i}`} key={b.h}>
          <h2>{b.h}</h2>
          {b.p && <p>{b.p}</p>}
          {b.list && (
            <ul className="check-list">
              {b.list.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
          {b.dl && (
            <dl className="glossary">
              {b.dl.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </article>
      ))}
    </section>
  );
}
