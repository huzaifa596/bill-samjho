# Bill Samjho · بل سمجھو

**Snap your electricity bill. We rebuild it from the official tariff, line by line, and explain it in Urdu and English.**

**Live:** https://main.d18jz57a4j2vme.amplifyapp.com · Try **"Try with a sample bill"** if you don't have a LESCO bill at hand.

![Architecture](docs/architecture.png)

---

## The problem

Pakistani electricity bills are hard to read. 2026 LESCO web bills print only *Total Electricity Charges* and *Taxes*. Behind those two numbers are slab rates, fixed charges per kW, an FC surcharge, a quarterly adjustment, a fuel adjustment charged on **another month's** units, electricity duty and GST.

The rules have sharp edges. A "protected" household that uses **201 instead of 200 units** loses its protected rates. Under the 6-month rule it then pays non-protected rates for the following months: about **Rs. 17,000 extra** for a typical family. Most people pay without checking because they can't check.

## What it does

1. **Read:** take a photo or upload the PDF web bill. Amazon Bedrock (Nova 2 Lite) reads it into strict JSON, and **the photo is deleted immediately**. Names, addresses and reference numbers are never extracted.
2. **Confirm:** you check the numbers; fields that were hard to read are highlighted. The AI never gets the last word.
3. **Rebuild:** a plain-code tariff engine (no LLM) recomputes **every line** of the bill from NEPRA S.R.O. 279(I)/2026 and that month's fuel and quarterly adjustments, then compares it with what the bill prints.
4. **Explain:** Bedrock turns the engine's numbers, and only those numbers, into simple Urdu and English, with read-aloud.
5. **Act:**
   - see what using fewer units would have saved
   - drag a live slider to see the 200-unit cliff
   - generate a **complaint letter** in Urdu or English (your personal details never leave your phone)
   - start **Slab Guard**: log meter readings, get a forecast of when you'll cross 200 units, and get email alerts before it happens

## Verified on real bills

Three real LESCO bills for November 2026 were rebuilt from the tariff alone:

| Bill | Units | Rebuilt current bill | Printed |
|---|---|---|---|
| Protected, 3 kW | 74 | Rs. 2,247.91 | Rs. 2,248 |
| Non-protected (history above 200), 1 kW | 125 | Rs. 5,838.01 | Rs. 5,838 |
| Time-of-use, 5 kW | 85 off-peak + 22 peak | Rs. 8,242.55 | Rs. 8,242 |

Taxes matched to the paisa. Each bill's QR code holds an itemised breakdown, and every component formula was checked against it. The real-bill tests keep only the numbers ([`packages/tariff/test/realbills.test.ts`](packages/tariff/test/realbills.test.ts)).

## How it's built (all AWS, ap-southeast-2)

| Piece | AWS service | What it does |
|---|---|---|
| Upload | **S3** (presigned PUT, 1-day expiry) | Photo goes straight from the phone to S3, never through our servers |
| Trigger | **EventBridge** rule | "Object Created" starts the workflow with no glue code |
| Workflow | **Step Functions** | Extract → **wait for the user (task token)** → audit → explain, with retries and a failure path |
| Reading the bill | **Bedrock**: Amazon Nova 2 Lite | Vision → forced tool call → strict JSON; charge labels are mapped to fields **in code** |
| Explaining | **Bedrock** | English and Urdu text from engine facts only, with a template fallback |
| Logic | **Lambda** ×7 (Node 22, ARM) | API, workflow steps, Slab Guard reminders |
| API | **API Gateway** HTTP API | Throttled to 10 req/s to bound spend |
| Data | **DynamoDB** ×2 | Bills (7-day TTL), Slab Guards (60-day TTL) |
| Alerts | **SNS** (email) + **EventBridge Scheduler** | One topic with a per-guard filter policy; self-deleting reminder every 3 days |
| Hosting | **Amplify Hosting** | Live site with security headers |
| Infra | **CDK** (TypeScript) | One command deploys everything |

**Design rule: the LLM never decides money.** It reads and it explains. Every rupee comes from [`packages/tariff`](packages/tariff), a pure TypeScript engine with 57 tests, all money in integer paisa, and a source for every rate in [`data/tariffs/`](data/tariffs).

## Run it yourself

```bash
npm install
npm test                      # 57 tests: tariff engine, real bills, extraction mapping, forecast
npm run deploy                # CDK: backend + Amplify app in your account (ap-southeast-2)
npm run deploy:frontend       # build against the deployed API and publish
npm run dev -w frontend       # local UI (needs frontend/.env.local with VITE_API_URL)
```

Useful scripts: `npx tsx backend/scripts/try-audit.ts <bill.jpg>` (extract + audit locally), `node backend/scripts/e2e.mjs` (end-to-end against the live stack).

## Privacy and safety

- The bill photo is deleted as soon as it's read, and S3 keeps nothing longer than 1 day.
- Extraction is told never to record names, addresses, reference numbers or phone numbers.
- The complaint letter's personal fields stay in the browser.
- Slab Guard emails go to SNS only; we store a subscription, not your address.
- The app gives information only, not legal or financial advice.

## Limits (honest list)

- **LESCO residential only.** Commercial tariffs and other DISCOs are not covered yet; the tariff file is per-DISCO.
- **Monthly data:** each bill month needs its fuel and quarterly adjustment rates in `data/tariffs/adjustments.json`. Without them the app checks only energy + fixed charges and says so.
- **Protected rule:** the 6-month protected rule is corroborated by real bills, not yet by an official text.
- **Voice:** Polly has no Urdu voice, so read-aloud uses the browser's speech.

## Repo map

```
packages/tariff/   tariff engine: slabs, ToU, full-bill rebuild, audit, what-if, Slab Guard forecast (+ tests)
backend/           Lambda handlers, Bedrock prompts and schema, Slab Guard API
infra/             CDK stack
frontend/          React + Vite app (English/Urdu, RTL)
data/tariffs/      official tariff + monthly adjustments, with sources
docs/              build plan and log, Devpost text, demo script, architecture
```

Built for the hackathon in November 2026. See [`docs/PLAN.md`](docs/PLAN.md) for the full build log.
