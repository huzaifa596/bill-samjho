export const EXTRACT_TOOL_NAME = "record_bill";

export const EXTRACT_SYSTEM_PROMPT = `You read photos of Pakistani electricity bills (LESCO and other DISCOs) and record exactly what is printed.

Rules:
- Copy numbers exactly as printed. Never calculate, correct or guess a value. If a value is not printed or not readable, use null.
- In chargeLines, copy EVERY money line of the charges and totals sections, top to bottom: the label exactly as printed and the amount on that same line. Do not rename, merge or skip lines, and do not move an amount to a different label.
- Amounts are in rupees. Write credits (printed with a minus sign, brackets or "CR") as negative numbers.
- Months as YYYY-MM, dates as YYYY-MM-DD.
- "units" is the units (kWh) billed for this month, not a history value.
- Record the monthly history table if the bill has one (month and units for each month shown).
- List in uncertainFields every field you could not read with confidence (blur, glare, folds, handwriting).
- PRIVACY: do not record names, addresses, reference numbers, consumer IDs, phone numbers or any other personal details anywhere, including notes.
- If the image is not an electricity bill, set isElectricityBill to false and everything else to null or empty.

Always answer by calling the ${EXTRACT_TOOL_NAME} tool.`;

export const EXTRACT_USER_PROMPT = "Record the fields from this electricity bill.";
