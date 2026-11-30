# Devpost submission: Bill Samjho

> Copy each section into the matching Devpost field. Check the **AI disclosure** against the hackathon's rules
> before submitting (the rules aren't in `docs/hackathon-rules.md` yet).

**Name:** Bill Samjho (بل سمجھو)

**Tagline (≤ 200 chars):** Snap your electricity bill: we rebuild every line from the official tariff, explain it in Urdu and English, and warn you before you cross the 200-unit cliff.

**Track:** Health, Education & Social Impact (also fits Everyday Productivity & Automation)

**Links:**
- Live app: https://main.d18jz57a4j2vme.amplifyapp.com
- Code: https://github.com/huzaifa596/bill-samjho *(make the repo public before submitting)*

---

## Inspiration

Every month, millions of Pakistani households get an electricity bill they can't check. The 2026 LESCO web bill prints just two numbers, *Total Electricity Charges* and *Taxes*. Behind them are slab rates, a fixed charge per kilowatt, an FC surcharge, a quarterly adjustment, a fuel adjustment charged on a *different month's* units, electricity duty and GST.

The rules have a brutal edge. A "protected" household that uses 201 units instead of 200 loses its subsidised rates and, under the 6-month rule, pays non-protected rates for the months after. For a typical family that's about **Rs. 17,000** for one extra unit. People find out when the bill arrives, when it's too late.

We wanted something that answers two questions any household has: **"Is my bill right?"** and **"How do I keep it down?"**

## What it does

1. **Snap or upload the bill.** A phone photo or the PDF from LESCO's website both work.
2. **Read it.** Amazon Bedrock reads the bill into structured fields. The photo is deleted the moment it's read, and names, addresses and reference numbers are never extracted.
3. **You confirm.** Hard-to-read fields are highlighted. The AI never gets the last word on a number.
4. **Rebuild every line.** A plain-code tariff engine recomputes the whole bill from NEPRA's notification S.R.O. 279(I)/2026 and that month's fuel and quarterly adjustments, then compares it with what LESCO printed:
   - energy by slab
   - fixed charge per kW
   - FC surcharge
   - quarterly adjustment
   - fuel adjustment on the right reference month
   - meter rent
   - electricity duty and GST
5. **Explain.** Simple Urdu and English, written by Bedrock but only from numbers the engine computed, with read-aloud.
6. **Act on it:**
   - **What-if:** "13 fewer units would have saved Rs. 4,795," plus a live slider that shows the 200-unit cliff.
   - **Complaint letter** in Urdu or English, ready to print. Your name and reference number never leave your phone.
   - **Slab Guard:** enter a meter reading every few days and get a forecast ("you'll cross 200 around 13 Dec; keep to 5.8 units a day"), with optional email alerts before it happens.

## How we built it

All of it runs on AWS in one CDK stack (ap-southeast-2):

- **S3** (presigned upload) → **EventBridge** rule → **Step Functions** workflow:
  1. **Extract** (Lambda + **Bedrock**, Amazon Nova 2 Lite)
  2. **Wait for the user**: a Step Functions *task token* pauses the workflow until the person confirms the numbers
  3. **Audit**: the tariff engine, with no AI
  4. **Explain** (Bedrock)
- **API Gateway** HTTP API + **Lambda** (Node 22, ARM), with throttling to bound spend.
- **DynamoDB** for bills (7-day TTL) and Slab Guards (60-day TTL).
- **SNS** email alerts using one topic with a per-guard filter policy, so we never store email addresses. **EventBridge Scheduler** sends a self-deleting "read your meter" reminder every 3 days.
- **Amplify Hosting** for the React + Vite frontend (English/Urdu with right-to-left Nastaliq; PDFs rendered in the browser with pdf.js).

**The design rule: the LLM never decides money.** Bedrock reads and explains; every rupee comes from `packages/tariff`, a pure TypeScript engine:
- 57 tests
- all money in integer paisa
- a source for every rate

Bedrock answers through a forced tool call, so its output is always JSON. It copies charge lines *exactly as printed*, and code maps the labels to fields.

## Verified on real bills

We rebuilt three real November 2026 LESCO bills from the tariff alone:

| Bill | Rebuilt | Printed |
|---|---|---|
| Protected, 74 units | Rs. 2,247.91 | Rs. 2,248 |
| Non-protected, 125 units | Rs. 5,838.01 | Rs. 5,838 |
| Time-of-use, 107 units | Rs. 8,242.55 | Rs. 8,242 |

The taxes matched to the paisa. The app correctly decided protected vs non-protected from each household's 12-month history.

## Challenges we ran into

- **The bill hides its math.** 2026 web bills print only totals. We found that the QR code on each bill holds an itemised breakdown. Decoding it let us confirm every formula: duty on energy + QTA; GST on everything including duty, rounded to the rupee; and the fuel adjustment charged on the units from *two bills ago*.
- **LLMs shift numbers between rows.** One model put GST into "electricity duty" and the late-payment surcharge into "TV fee". The fix was architectural: the model copies label + amount pairs verbatim, and code maps labels to fields. We also switched to Nova 2 Lite after Nova Pro mixed up the two-column history table.
- **A rounding bug only real data could find.** Our money helper rounded *rates* to the paisa before multiplying. That's harmless for 10.54/unit, but wrong for a 2.3673/unit fuel adjustment. Real bills caught it, and the tests now pin it.
- **New-AWS-account constraints.** On the Free plan, Textract and Translate were blocked and everything had to live in one Region. We designed around it: Bedrock vision instead of OCR, Bedrock for Urdu, and the browser's speech for read-aloud.

## Accomplishments that we're proud of

- A bill audit people can **trust**: every number is traceable to an official source, and three real bills reproduce to the rupee.
- A **human-in-the-loop step that is part of the infrastructure**: the Step Functions task token makes "check the AI's reading" a real step in the workflow, not just a UI suggestion.
- **Privacy by design:**
  - photos deleted after reading
  - no personal data extracted
  - letter details kept on the device
  - no email addresses stored
- Full **Urdu** support (right-to-left Nastaliq), not an afterthought.

## What we learned

The model is the easy part. Making its output *verifiable* is the hard part. Splitting "read" (AI) from "compute" (code) from "confirm" (human) made every bug findable.

## What's next

- Fuel and quarterly adjustments pulled automatically from NEPRA's monthly decisions (today one JSON entry per month).
- More DISCOs (IESCO, FESCO, K-Electric) and commercial tariffs.
- Meter-photo readings for Slab Guard, and WhatsApp alerts.
- Reading the bill's QR breakdown directly in the browser for an exact, AI-free extraction.

## Built with

`aws-bedrock` `amazon-nova` `aws-step-functions` `aws-lambda` `amazon-s3` `amazon-eventbridge` `eventbridge-scheduler` `amazon-dynamodb` `amazon-sns` `amazon-api-gateway` `aws-amplify` `aws-cdk` `typescript` `react` `vite` `pdf.js` `vitest`

## AI disclosure

*Check this against the hackathon rules and edit as needed.*

- **In the product:** Amazon Bedrock (Amazon Nova 2 Lite) reads bill images and writes the Urdu/English explanation. All amounts are computed by deterministic code, not by the model.
- **In development:** we used Claude Code (an AI coding assistant) for planning, writing code, tests and infrastructure, and for drafting this text. All code was written during the hackathon and reviewed, tested and deployed by the team, and we can explain and modify any part of it.

## Project media (docs/media, 1440×960 @1.5x, synthetic sample bill only)

| File | Caption |
|---|---|
| 01-hero-xray.jpg | Hover over the bill to X-ray it: the itemised lines hidden behind LESCO's two totals |
| 02-how-it-works.jpg | From photo to answer in four steps |
| 03-features.jpg | Everything a household needs |
| 04-200-unit-cliff.jpg | One unit past 200: Rs. 2,655 → Rs. 7,400 |
| 05-dashboard.jpg | Drop a photo or the PDF web bill |
| 06-confirm-numbers.jpg | You confirm what the AI read before anything is calculated |
| 07-result-rebuilt-bill.jpg | Every line rebuilt from NEPRA's tariff: Rs. 10,733.33 vs Rs. 10,733 printed |
| 08-result-cliff-whatif.jpg | The 200-unit cliff, slab savings and a live what-if slider |
| 09-complaint-letter.jpg | Ready-to-print complaint letter; personal details never leave the phone |
| 10-slab-guard.jpg | Slab Guard: "you'll cross 200 around 13 Dec, keep to 5.5 units a day" |
| 11-urdu-landing.jpg | Urdu first: right-to-left Nastaliq |
| 12-mobile.jpg | Built for phones, in English and Urdu |
