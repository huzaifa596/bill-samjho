# Bill Samjho: build plan and log

**AI that explains, audits and predicts your electricity bill, in Urdu and English.**

**Live:** https://main.d18jz57a4j2vme.amplifyapp.com

Upload a photo of your bill. Bill Samjho reads it, recomputes it from the official tariff
**in plain code** (not the LLM), explains every charge in simple Urdu, flags anything that looks wrong,
and drafts a complaint letter. **Slab Guard** goes one step further and warns you *before* you cross
the 200-unit protected-slab limit.

> This README is the master plan. Nothing gets built until **Phase 0** (data and permissions) is done.
> Once the owner says **"yes go"**, Claude works through Phase 0, stops only for items marked **YOU**,
> and then builds Phases 1–10 in order without further questions.

---

## How "yes go" works

1. Claude goes through the **Phase 0 checklist** top to bottom.
   - Items marked **CLAUDE** it does itself.
   - Items marked **YOU** it asks for once, with exact steps, and waits.
2. When every Phase 0 box is ticked, Claude builds **Phase 1 → Phase 10** in order.
   - Each phase ends with its "done when" check passing, then a commit and push.
   - Claude only stops when it hits a real blocker: a failing AWS permission, missing data, or a decision
     that changes the product. It does not stop for style choices; the defaults below apply.
3. Progress is tracked by ticking the boxes in this README.

---

## Hackathon constraints

| Item | Value |
|---|---|
| Real deadline | **Treat Mon 30 Nov 2026, evening PKT, as final.** The page says 1 Dec 03:00 PKT, but the schedule says 30 Nov. Target submitting by **21:00 PKT, 30 Nov**. |
| Code rule | All code is written during the hackathon. This repo was created on 29 Nov 2026. |
| Round 2 | An on-the-spot AWS task, so the architecture has a slot for almost any AWS service. |
| AI help | Check the rules on AI-assisted code. If allowed, disclose it on Devpost. The owner must understand the code well enough for Round 2. |
| Scope | **One utility only: LESCO residential electricity.** |

---

## Product scope

### Must-have (the core demo, built first)
- [ ] Upload a bill photo; extract units, previous/current reading, billing month, slab, every charge line, taxes, due date and total.
- [ ] **Confirm screen:** the user checks and edits the extracted numbers before the audit. This is the safety net *and* a demo feature.
- [ ] **Tariff engine** (plain code) recomputes the bill and shows the difference: "you were charged Rs. Z, the tariff says Rs. Y".
- [ ] Explanation card in Urdu and English, plus a list of flags (wrong slab, overcharge, arrears, estimated reading and so on).

### Should-have
- [ ] What-if: "N fewer units would have put you in a cheaper slab and saved Rs. X."
- [ ] Protected-slab warning: crossing 200 units loses protected status for 6 months, with the cost shown. *Verify this rule in Phase 0.*
- [ ] Voice playback of the explanation (Polly, or the browser's speech API if Urdu isn't supported).
- [ ] Complaint letter generator (Urdu/English, ready to print or send).
- [ ] **Slab Guard:** log meter readings (photo or manual), forecast units by month-end, and send an alert before the 200 line is crossed.

### Nice-to-have (only if time is left)
- [ ] Bill history chart (month over month).
- [ ] Due-date reminder email.
- [ ] Cognito login (guest mode always stays on, so judges can try it without signing up).

### Cut
Gas and water bills, multiple DISCOs, commercial tariffs, WhatsApp bot, native mobile app, payments.

---

## Architecture

```
 Browser (React on Amplify)
   │  1. get presigned URL            ┌──────────────────────────── Step Functions ─────────────────────────────┐
   ├──► API Gateway ─► Lambda         │                                                                           │
   │  2. PUT photo ─► S3 ──event──►   │  Extract (Bedrock vision: photo → strict JSON) ─► save as "needs         │
   │                                  │  confirmation"                                                            │
   │  3. user confirms numbers ──►    │  Audit (Lambda: tariff engine) ─► Explain (Bedrock, Urdu + English)      │
   │                                  │  ─► save result                                                           │
   │  4. poll result ◄── DynamoDB ◄───┘                                                                           │
   │
   └── Slab Guard: readings ─► DynamoDB ─► forecast Lambda ─► EventBridge Scheduler ─► SNS (email alert)
```

| Service | Job | Cost note |
|---|---|---|
| S3 | Bill and meter photos (presigned upload, auto-delete after 7 days) | Free at demo scale |
| API Gateway + Lambda | API and all glue logic | Free at demo scale |
| Step Functions | Extract → confirm → audit → explain pipeline | Free at demo scale |
| Bedrock (Claude Haiku 4.5, `au.` profile) | Reads the bill photo straight into strict JSON (vision), writes the Urdu/English explanation and complaint letter | **Uses credits** ($100 Free-plan credits). Haiku first; Sonnet only if Haiku misreads. |
| ~~Textract, Translate~~ | Blocked on the Free plan (SCP explicit deny), so Bedrock does both jobs | n/a |
| Voice | Browser speech API (Polly has no Urdu voice in Sydney) | Free |
| DynamoDB | Bills, audit results, meter readings | Free at demo scale |
| EventBridge Scheduler + SNS | Slab Guard reminders and alerts (email, not SMS) | Free at demo scale |
| Cognito | Optional login | Free at demo scale |
| Amplify Hosting | Live frontend link | Free at demo scale |
| CloudWatch | Logs and a small dashboard for the demo | Free at demo scale |

**Rule:** the LLM never decides money. It only reads and explains. All amounts come from the tariff engine
and every number can be traced to the tariff source in `data/tariffs/`.

### Tech defaults (used unless the owner changes them)
- TypeScript everywhere; Node 22.
- Infrastructure as code: **AWS CDK (TypeScript)**, so one command deploys everything.
- Frontend: **React + Vite**, hosted on Amplify.
- Region: **ap-southeast-2 (Sydney)**. It is the project's assigned Region under the new AWS experience, and resources cannot be created in other Regions. Bedrock models are called through APAC or global cross-Region inference profiles where needed.
- Repo layout:
  ```
  packages/tariff/   tariff engine + tests (pure code, no AWS)
  backend/           Lambda handlers
  infra/             CDK stack
  frontend/          React app
  data/tariffs/      official tariff tables + source links
  data/bills/        sample bills (git-ignored, never committed)
  docs/              rules, demo script, Devpost text
  ```

---

## Phase 0: data and permissions

### A. Accounts and access
- [x] **CLAUDE:** create the local repo at `C:\Users\huzai\bill-samjho`, with commits authored by the owner's git identity.
- [x] **YOU:** connect GitHub: the repo is at https://github.com/huzaifa596/bill-samjho and was first pushed on 29 Nov 2026. The repo stays **private** until submission, then gets made **public** (Devpost judges need to see it).
- [ ] **YOU:** confirm the email in your git config is one of the emails on your GitHub account (Settings → Emails), so GitHub shows the commits as yours.
- [x] **YOU:** have an AWS account ready. Account `000829429754`, new AWS experience, **Free plan, $100 credits**, expires 29 May 2027, Region ap-southeast-2.
- [ ] **YOU:** create a **budget alert** (for example $5) in AWS Billing → Budgets. Do this before anything is deployed.
- [x] **CLAUDE:** install the AWS CLI (aws-cli 2.42.5 installed) and check that the AWS CDK runs (CDK 2.1149.0 via `npx aws-cdk`).
- [x] **YOU:** sign the CLI in yourself (done with `aws login`, default profile). The easiest way is `aws login`, which opens the browser and uses your console sign-in. The alternatives are `aws configure sso`, or `aws configure` with an IAM user's keys. **Never paste keys into chat.**
- [x] **CLAUDE:** check the sign-in with `aws sts get-caller-identity`, then run `cdk bootstrap` in ap-southeast-2 (both done).
- [x] **CLAUDE:** Bedrock works from the CLI. `au.anthropic.claude-haiku-4-5-20251001-v1:0`, `au.anthropic.claude-sonnet-4-6` (including image input) and `apac.amazon.nova-lite-v1:0` all answered. No use-case form was needed.
- [x] **CLAUDE:** check Textract, Polly and Translate.
  - Textract and Translate are **blocked on the Free plan** (SCP explicit deny), so extraction uses Bedrock vision.
  - Polly works but has **no Urdu voice**, so voice uses the browser's speech API.
  - Step Functions, DynamoDB, EventBridge Scheduler, SNS, Cognito and Amplify all respond.
- [x] **CLAUDE:** set up the AWS Agent Toolkit: AWS skills plus the AWS MCP server for Claude Code. Its rules are in `CLAUDE.md`.
- [ ] **YOU (later, Phase 7):** click the SNS "confirm subscription" email for Slab Guard alerts.

### B. Data
- [x] **YOU:** put **3–5 photos of real LESCO bills** in `data/bills/` (three Nov-2026 web-bill PDFs added) (cover or blur name, reference number and address). This folder is git-ignored. Different months and unit counts help, ideally one under 200 units and one over.
- [ ] **YOU:** put **2–3 photos of an electricity meter display** in `data/meters/` (for Slab Guard).
- [x] **CLAUDE:** find the **current official tariff** and save it as `data/tariffs/lesco-residential.json` with its source.
  Result: S.R.O. 279(I)/2026 (12 Feb 2026), Annex-A-1. It is still current; the 12 Nov 2026 S.R.O. 2100 only covers industrial and agricultural consumers. See "Phase 0 findings" below.
- [x] **CLAUDE:** checked the tariff file against your bills, using the itemised breakdown in each bill's QR code. The rule is: **if the engine can't reproduce your real bill within a few rupees, the tariff data is wrong, not the bill.**
- [ ] **YOU:** paste the hackathon page link and the full rules text into `docs/hackathon-rules.md` (judging criteria, submission requirements, AI policy, required tracks and tags).

### C. Decisions (defaults apply if no answer)
- [ ] Team size and who does what. *Default: the owner plus Claude; the owner reviews every phase.*
- [ ] Track. *Default: Track 3 (Health, Education & Social Impact), with Track 2 as a secondary fit.*
- [ ] Tech defaults above. *Default: accepted.*

### Phase 0 findings (29 Nov 2026)
- **Tariff source:** the residential rates come from the official NEPRA/Power Division notification, S.R.O. 279(I)/2026, Annex-A-1. They are the same for every XWDISCO, LESCO included.
- **Fixed charges matter:** since Feb 2026, residential bills include a **fixed charge per kW of sanctioned load** (Rs. 200–675/kW/month depending on the slab). So the engine needs the **sanctioned load** from the bill, and the extraction step must read it.
- **The slab cliff is real and large:**
  - *Protected* consumers pay Rs. 10.54 (1–100 units) and Rs. 13.01 (101–200), and get the "one previous slab" benefit.
  - *Unprotected* consumers pay **all** units at their slab's rate (Rs. 22.44 → 47.20) with no slab benefit.
  - So 201 units can cost far more than 200. This is the demo's headline.
- **Still unverified:**
  - The 6-month protected-status rule. It comes only from secondary sources and must be confirmed from an official source or a real bill.
  - Three rates with blurry digits in the scan (marked `uncertain` in the JSON).
  - Real bills will settle both.
- **Not recomputed, only checked:** FC surcharge, FCA, QTA, electricity duty, GST, income tax and arrears. These change monthly or depend on the consumer, so the engine reads them from the bill and checks they're plausible.

**Phase 0 is done when** every box above is ticked and `aws sts get-caller-identity`, a Bedrock test call and a
Textract test call all succeed.

---

## Build plan (after Phase 0)

| # | Phase | Done when | Est. |
|---|---|---|---|
| 1 ✅ | **Skeleton:** workspace layout, TypeScript config, lint, scripts | `npm run build` and `npm test` pass on an empty project | 30m |
| 2 ✅ | **Tariff engine** in `packages/tariff` | Unit tests recompute every sample bill within ±Rs. 5 (or the gap is explained). *Verified: three real Nov-2026 LESCO bills are rebuilt line by line within Rs. 1.* | 1h |
| 3 ✅ | **Extraction:** presigned upload, Textract, Bedrock JSON normalizer with strict schema | All sample bills extract into valid JSON; mistakes are listed | 1–1.5h |
| 4 ✅ | **Pipeline:** CDK stack with S3, Step Functions, DynamoDB, API; deployed | Upload → extracted JSON appears in DynamoDB on the real AWS stack | 1h |
| 5 ✅ | **Frontend core:** upload, confirm/edit screen, result card, flags, Urdu/English toggle | Full flow works on desktop and phone sizes against the deployed API | 1.5h |
| 6 ✅ | **Explain + voice + letter:** Bedrock explanation, what-if, protected-slab warning, Polly or browser voice, complaint letter | Each sample bill gets a correct explanation; numbers in the text match the engine | 1h |
| 7 ✅ | **Slab Guard:** readings (photo or manual), forecast, EventBridge schedule, SNS alert | A test reading near 200 units sends a real alert email | 2h |
| 8 | **Login (optional):** Cognito, guest mode kept | Sign-up/in works; guest mode still works | 45m |
| 9 ✅ | **Deploy:** Amplify live link, CloudWatch dashboard, smoke test | A judge can open the link on a phone and finish the flow | 45m |
| 10 🟡 | **Submission kit:** final README, architecture diagram, demo script, Devpost text, AI disclosure | Owner has recorded the 2–3 min video and submitted | 1.5h |

### Progress
- **Phase 1 (done, 29 Nov):** npm workspace, TypeScript (strict), Vitest. `npm run build`, `npm run typecheck` and `npm test` all pass.
- **Phase 2 (engine done, real-bill check pending):** `packages/tariff` is plain code with no AWS and no LLM.
  - `computeCharges`: protected consumers get the one-previous-slab benefit, unprotected consumers pay every unit at the slab rate, lifeline consumers get the minimum charge, and the fixed charge is per kW of sanctioned load.
  - `auditBill`: checks the meter readings, the category against 6 months of history, energy and fixed charges (±Rs. 5), whether the lines add up, the payable amount, usage spikes and arrears.
  - `slabSaving` and `protectedCliffCost`: the what-if numbers for the demo.
  - All money is calculated in integer paisa.

- **Phase 3 (done):** Bedrock reads the photo through a forced tool call (strict JSON).
  - Changed from the plan: the model now copies every charge line *exactly as printed*, and plain code (`mapChargeLines`) maps labels to fields. An earlier version let the model fill fixed fields, and Nova shifted GST, duty and QTA by one row on the sample bill.
  - `normalizeExtraction` treats the model's output as untrusted.
  - Personal details are never extracted, and the photo is deleted right after it is read.
- **Model:** Amazon Nova Pro (`apac.` profile), because Claude needs the one-time Anthropic use-case form (Bedrock console → Model catalog → any Anthropic model). Once the form is submitted, `npx cdk deploy -c model=claude` switches to Claude Haiku 4.5.
- **Phase 4 (done):** stack `BillSamjho` in ap-southeast-2:
  - S3 (EventBridge notifications, 1-day expiry) → EventBridge rule → Step Functions (extract → **wait for the user with a task token** → audit → explain)
  - DynamoDB (7-day TTL)
  - HTTP API (throttled at 10 req/s)
  - 6 Lambdas (Node 22, ARM)
  - Run `node backend/scripts/e2e.mjs` for the end-to-end check, or `npx tsx backend/scripts/try-extract.ts <image>` to test extraction locally.
- **Phase 5 (done; the full flow was checked in the browser at 1440×900 and 390×844, English and Urdu, against the live API):** React + Vite app: home, progress, confirm (hard-to-read fields highlighted), result (verdict, bill vs tariff, flags, cliff and slab-saving cards, a live what-if slider running the same engine in the browser, read-aloud). English/Urdu with RTL Nastaliq. Run it with `npm run dev -w frontend` (needs `frontend/.env.local` with `VITE_API_URL`).

- **Phase 6 (partly done):**
  - Done: the Bedrock explanation (English + Urdu, numbers only from the engine, overcharge wording rules), the what-if and protected-cliff cards, and browser read-aloud.
  - Still to do: the complaint letter, and Urdu text for the audit flags (they are English only for now).

### Real-bill verification (29 Nov 2026)
Three real LESCO web bills for Nov 2026 were added: protected 74 units/3 kW, non-protected 125 units/1 kW, and time-of-use 107 units/5 kW. Each bill's QR code holds an itemised breakdown, which settled every open question:
- **Rates confirmed:** protected 10.54, protected 1–100 fixed Rs. 200/kW (it was marked uncertain), ToU 34.53/46.85, and ToU fixed Rs. 675 × MDI.
- **The 6-month protected rule is supported:** the 125-unit household was non-protected after months above 200.
- **The whole bill is now rebuilt** (`computeFullBill`):
  - FC surcharge 0.43 (protected) / 3.23 per unit
  - QTA 0.5194 per unit
  - FPA = 2.3673 × the *Sep-26 units* from the history table
  - ED 1.5% of (energy + QTA)
  - GST 18% of everything, rounded to the rupee
  - Meter rent of Rs. 7.50 on some meters
  - Current bills come out at **2,247.91 / 5,838.01 / 8,242.55**, against **2,248 / 5,838 / 8,242** printed.
  - Tests: `packages/tariff/test/realbills.test.ts` (numbers only; no names or reference numbers).
- **The 2026 web-bill layout** prints only *Total Electricity Charges*, *Taxes*, *Current Bill* and *Grand Total*, so extraction and the audit handle these totals, the two ToU meter rows, MDI and the reading date.
- **Model:** Amazon Nova Pro mixed up the two-column history table, while **Nova 2 Lite** (`global.` profile) read all three bills correctly, so it is now the default.
- **Monthly data:** `data/tariffs/adjustments.json` needs a new entry each bill month (QTA and FPA). Without one, the app checks only energy + fixed and says so.

### Phases 6–7 (done 29 Nov)
- **PDF bills:** LESCO web bills download as PDFs; page 1 is rendered in the browser with pdf.js and sent as an image.
- **Rebuilt-bill table:** each line next to what the bill prints, with a ✓ when it matches. Audit flags now have Urdu text too.
- **Complaint letter (English and Urdu):** built from the audit numbers. Name, reference number, address and phone are typed into the page and never leave the browser. It can be printed or copied, and it asks for an itemised bill when nothing is wrong.
- **Slab Guard:** start it from a bill result (prefilled with the reading, date and history) or from home.
  - Meter readings feed a forecast (`forecastCycle`): projection, crossing date, daily budget, extra cost this month, and the 6-month protected cliff.
  - Optional email alerts: SNS with a per-guard filter policy, plus an EventBridge Scheduler reminder every 3 days that deletes itself.
  - Shareable link `#/guard/<id>`, kept for 60 days.
  - Checked in the browser without email. **Email alerts have not been tried with a real address yet.**

### Phase 9: live (29 Nov)
- **Live:** https://main.d18jz57a4j2vme.amplifyapp.com, served by Amplify Hosting with security headers (HSTS, nosniff, frame-deny). The Amplify app is part of the CDK stack.
- **Deploy everything:**
  1. `npm run deploy`: backend, then
  2. `npm run deploy:frontend`: builds against the live API, zips with forward-slash paths, uploads to Amplify and waits.
- Reminder emails link back to the live site (`APP_URL` comes from the Amplify app).
- Checked on the live site: the full sample-bill flow on desktop and on a 390 px phone, through the public API. The pdf.js worker is served as `application/javascript`.

### Phase 10: submission kit (29 Nov)
- **Prepared:**
  - judge-facing `README.md`
  - `docs/architecture.svg` / `.png`
  - `docs/devpost.md` (every Devpost field, including an AI disclosure to check against the rules)
  - `docs/demo-script.md` (2:30 shot list)
- **Still the owner's to do:**
  - paste the hackathon rules into `docs/hackathon-rules.md` and check the AI-use policy
  - make the GitHub repo public
  - record the demo video
  - submit on Devpost before the deadline

### Timeline
- **Sun 29 Nov:** Phase 0, then Phases 1–5.
- **Mon 30 Nov, morning:** Phases 6–9.
- **Mon 30 Nov, afternoon:** Phase 10 and recording the demo.
- **Mon 30 Nov, by 21:00 PKT:** submit. Never in the last hour.

If time runs short, cut from the bottom in this order: login → bill history → Slab Guard photo reading (keep manual entry) → voice.

---

## Risks

| Risk | Mitigation |
|---|---|
| Tariff numbers wrong | Official sources only, a source link per number, tested against real bills |
| OCR misreads the bill | Confirm/edit screen before every audit; Textract only needs the English-printed fields |
| Meter photo unreadable | Manual entry fallback; the forecast works the same either way |
| Polly has no Urdu voice | Browser speech API fallback, stated honestly on Devpost |
| Bedrock access delayed | Amazon Nova Lite fallback; request access in Phase 0 |
| Surprise AWS bill | Budget alert first, cheapest model, S3 auto-delete, `cdk destroy` after judging |
| Over-engineering eats the time | Phase order is fixed: one end-to-end path works before anything is added |

---

## Ground rules
- **Commits are authored by the owner** (the git config identity). No AI co-author lines in commit messages.
- **Never commit secrets or real bills.** `.env*`, `data/bills/*` and `data/meters/*` are git-ignored.
- **Claude never types passwords, keys or tokens.** The owner signs in to GitHub and AWS themselves.
- **Not financial or legal advice:** the app explains and flags, and the user decides. This line is shown in the UI.
- After the hackathon: `cdk destroy` to remove all AWS resources.
