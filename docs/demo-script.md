# Demo video script (about 2 min 30 s)

**Setup before recording**
- Phone or a browser at 390 px wide, on https://main.d18jz57a4j2vme.amplifyapp.com
- Have one real LESCO bill PDF ready. **Blur or crop the name, address and reference number** in any shot that shows the bill itself; the app never shows them.
- Do one dry run first. Bedrock takes about 8–15 s to read a bill, so cut that wait in editing or talk over it.
- Record your screen at 1080p. Keep the voice-over calm and slow, and Urdu is welcome.

| Time | Screen | Say |
|---|---|---|
| 0:00–0:15 | A real LESCO bill (personal details blurred), zooming in on "Total Electricity Charges" and "Taxes" | "This is a real LESCO bill from November 2026. It tells you two totals. Behind them are slabs, fixed charges, surcharges, a fuel adjustment and taxes. Nobody can check this. So most people just pay." |
| 0:15–0:25 | The live app home screen; tap **Upload a photo or PDF bill** | "Bill Samjho checks it for you. I'll upload the PDF straight from LESCO's website." |
| 0:25–0:40 | Progress steps, then the **confirm screen** | "Amazon Bedrock reads the bill. The photo is deleted the moment it's read, and we never extract names or reference numbers. Then you check the numbers. The AI never gets the last word." |
| 0:40–1:05 | Result: green verdict, then scroll the **"Every line, rebuilt"** table to the ✓ | "Now the important part. A tariff engine with no AI rebuilds every line from NEPRA's official notification: energy, fixed charge, surcharges, the fuel adjustment on the right month's units, duty and GST. Rs. 2,247.91 against Rs. 2,248 printed. We tested this on three real bills, and all three match to the rupee." |
| 1:05–1:15 | Tap **اردو**; show the Urdu verdict; tap **Read aloud** briefly | "Everything works in Urdu, and it can read the explanation aloud for anyone who can't read the bill." |
| 1:15–1:40 | Back to English; **Try with a sample bill** (213 units); show the **200-unit cliff** card and drag the **what-if slider** from 213 to 199 | "Here's why it matters. This household used 213 units. Thirteen units too many cost them their protected rates: about Rs. 17,000 over six months. Watch the bill drop when I slide under 200." |
| 1:40–2:00 | **Start Slab Guard for this meter** → add a reading → red forecast "You'll cross the limit around 13 Dec", daily budget | "Slab Guard stops that before it happens. Enter your meter reading every few days and it forecasts the month: you'll cross 200 around the 13th, so keep to 5.8 units a day. It can email you a warning and a reminder to read your meter." |
| 2:00–2:10 | **Write a complaint letter**: type a name and show the letter | "If something is wrong, it writes the complaint letter for you, in Urdu or English. Your details never leave your phone." |
| 2:10–2:30 | The architecture diagram (`docs/architecture.png`) | "It runs entirely on AWS. S3, EventBridge and a Step Functions workflow that actually waits for the user to confirm. Bedrock to read and explain, Lambda, DynamoDB, SNS and EventBridge Scheduler for alerts, Amplify for hosting, all deployed with CDK. One rule throughout: the AI reads and explains, the math is code. Bill Samjho: understand your bill." |

**If you need to cut to 2:00:** drop the Urdu read-aloud (1:05–1:15) and shorten the architecture slide.

**Lines to use if judges ask**
- "How do you know the tariff is right?" → NEPRA S.R.O. 279(I)/2026, Annex A-1, checked against the itemised QR breakdown on three real bills.
- "What if the AI misreads?" → You confirm every number; charge labels are mapped by code; the engine flags lines that don't add up.
- "What does it cost to run?" → It's serverless and costs nothing when idle. Each bill is two Nova 2 Lite calls, a fraction of a cent. The API is throttled at 10 requests a second.
