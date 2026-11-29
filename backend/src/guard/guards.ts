import { randomUUID } from "node:crypto";
import { CreateScheduleCommand, SchedulerClient } from "@aws-sdk/client-scheduler";
import { PublishCommand, SNSClient, SubscribeCommand } from "@aws-sdk/client-sns";
import { GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { computeCharges, forecastCycle, protectedCliffCost, type Category, type Forecast } from "@bill-samjho/tariff";
import { ValidationError, toNumber } from "../extract/schema.js";
import { doc, ttlFromNow } from "../lib/db.js";
import { tariff } from "../lib/tariff.js";

const sns = new SNSClient({});
const scheduler = new SchedulerClient({});
const GUARDS = process.env.GUARDS_TABLE ?? "";
const TOPIC = process.env.GUARD_TOPIC_ARN ?? "";
const APP_URL = (process.env.APP_URL ?? "").replace(/\/$/, "");

export interface Guard {
  guardId: string;
  start: { date: string; reading: number };
  readings: { date: string; reading: number }[];
  limit: number;
  cycleDays: number;
  category: Category;
  sanctionedLoadKw: number | null;
  history: number[];
  lang: "en" | "ur";
  alerts: boolean;
  lastAlert: Forecast["status"] | null;
  createdAt: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
function checkDate(v: unknown, label: string): string {
  if (typeof v !== "string" || !DATE.test(v) || Number.isNaN(Date.parse(v))) throw new ValidationError(`${label} must be a date (YYYY-MM-DD).`);
  if (Date.parse(v) > Date.now() + 2 * 86_400_000) throw new ValidationError(`${label} can't be in the future.`);
  return v;
}
function checkReading(v: unknown, label: string): number {
  const n = toNumber(v);
  if (n === null || n < 0 || !Number.isInteger(n) || n > 99_999_999) throw new ValidationError(`${label} must be a whole meter reading.`);
  return n;
}

/** Forecast plus what crossing would cost, for the UI and the alert emails. */
export function evaluate(g: Guard) {
  const forecast = forecastCycle({ start: g.start, readings: g.readings, limit: g.limit, cycleDays: g.cycleDays });
  const load = g.sanctionedLoadKw ? { sanctionedLoadKw: g.sanctionedLoadKw } : {};
  const atLimit = computeCharges({ units: g.limit, category: g.category, ...load }, tariff).total;
  const atProjection = computeCharges({ units: Math.max(0, forecast.projectedUnits), category: g.category, ...load }, tariff).total;
  const cliff = g.category === "protected" ? protectedCliffCost(Math.max(forecast.projectedUnits, g.limit + 1), g.history, g.sanctionedLoadKw ?? undefined, tariff) : null;
  return {
    forecast,
    costAtLimit: atLimit,
    costAtProjection: atProjection,
    extraIfProjectionHolds: Math.max(0, Math.round((atProjection - atLimit) * 100) / 100),
    cliff,
  };
}

export async function createGuard(body: Record<string, unknown>) {
  const startDate = checkDate(body.startDate, "Reading date");
  const startReading = checkReading(body.startReading, "Meter reading");
  const limit = toNumber(body.limit) ?? 200;
  if (limit < 50 || limit > 1000) throw new ValidationError("Target must be between 50 and 1000 units.");
  const category = (["protected", "unprotected", "lifeline"] as const).find((c) => c === body.category) ?? "protected";
  const load = toNumber(body.sanctionedLoadKw);
  const history = (Array.isArray(body.history) ? body.history : []).map(toNumber).filter((n): n is number => n !== null && n >= 0).slice(0, 12);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (email && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) throw new ValidationError("That email address doesn't look right.");

  const guard: Guard = {
    guardId: randomUUID(),
    start: { date: startDate, reading: startReading },
    readings: [],
    limit,
    cycleDays: 30,
    category,
    sanctionedLoadKw: load !== null && load > 0 && load < 100 ? load : null,
    history,
    lang: body.lang === "ur" ? "ur" : "en",
    alerts: Boolean(email),
    lastAlert: null,
    createdAt: new Date().toISOString(),
  };
  await doc.send(new PutCommand({ TableName: GUARDS, Item: { ...guard, ttl: ttlFromNow(60) } }));

  if (email) {
    // The address goes to SNS only; we store nothing but the guard id in the filter policy.
    await sns.send(
      new SubscribeCommand({
        TopicArn: TOPIC,
        Protocol: "email",
        Endpoint: email,
        Attributes: { FilterPolicy: JSON.stringify({ guardId: [guard.guardId] }) },
      }),
    );
    const end = new Date(Date.parse(startDate) + 35 * 86_400_000);
    await scheduler.send(
      new CreateScheduleCommand({
        Name: `bs-guard-${guard.guardId}`,
        ScheduleExpression: "rate(3 days)",
        EndDate: end,
        FlexibleTimeWindow: { Mode: "FLEXIBLE", MaximumWindowInMinutes: 120 },
        ActionAfterCompletion: "DELETE",
        Target: {
          Arn: process.env.REMINDER_FN_ARN!,
          RoleArn: process.env.SCHEDULER_ROLE_ARN!,
          Input: JSON.stringify({ guardId: guard.guardId }),
        },
      }),
    );
  }
  return { guardId: guard.guardId, alerts: guard.alerts };
}

export async function getGuard(guardId: string): Promise<Guard | undefined> {
  const res = await doc.send(new GetCommand({ TableName: GUARDS, Key: { guardId } }));
  return res.Item as Guard | undefined;
}

export async function addReading(guardId: string, body: Record<string, unknown>) {
  const g = await getGuard(guardId);
  if (!g) return null;
  const date = checkDate(body.date, "Date");
  const reading = checkReading(body.reading, "Meter reading");
  if (reading < g.start.reading) throw new ValidationError(`The reading can't be lower than the bill's reading (${g.start.reading}).`);
  if (Date.parse(date) <= Date.parse(g.start.date)) throw new ValidationError("The date must be after the bill's reading date.");
  if (g.readings.length >= 60) throw new ValidationError("Too many readings for this cycle.");
  g.readings = [...g.readings.filter((r) => r.date !== date), { date, reading }];

  const result = evaluate(g);
  const alertWorthy = result.forecast.status === "will-cross" || result.forecast.status === "crossed";
  const shouldAlert = g.alerts && alertWorthy && g.lastAlert !== result.forecast.status;
  if (shouldAlert) await sendAlert(g, result, "alert");
  await doc.send(
    new UpdateCommand({
      TableName: GUARDS,
      Key: { guardId },
      UpdateExpression: "SET readings = :r, lastAlert = :a",
      ExpressionAttributeValues: { ":r": g.readings, ":a": shouldAlert ? result.forecast.status : g.lastAlert },
    }),
  );
  return { guard: publicGuard(g), ...result };
}

export const publicGuard = (g: Guard) => {
  const { ...rest } = g as Guard & { ttl?: number };
  delete (rest as { ttl?: number }).ttl;
  return rest;
};

const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString("en-PK")}`;

/** Email text in English and Urdu. Numbers come from the engine only. */
export async function sendAlert(g: Guard, r: ReturnType<typeof evaluate>, kind: "alert" | "reminder") {
  const f = r.forecast;
  const link = APP_URL ? `${APP_URL}/#/guard/${g.guardId}` : "";
  const en: string[] = [];
  const ur: string[] = [];
  if (kind === "reminder") {
    en.push(`Time to read your electricity meter. Enter the number to update your Slab Guard forecast.`);
    ur.push(`اپنا بجلی کا میٹر پڑھنے کا وقت ہے۔ سلیب گارڈ کی پیش گوئی کے لیے ریڈنگ درج کریں۔`);
  }
  if (f.status !== "no-data") {
    en.push(`So far: ${f.unitsSoFar} units in ${f.daysElapsed} days. At this rate you will reach about ${f.projectedUnits} units by ${f.cycleEnd} (target ${g.limit}).`);
    ur.push(`اب تک ${f.daysElapsed} دن میں ${f.unitsSoFar} یونٹ۔ اسی رفتار سے ${f.cycleEnd} تک تقریباً ${f.projectedUnits} یونٹ ہوں گے (حد ${g.limit})۔`);
  }
  if (f.status === "will-cross" || f.status === "crossed") {
    en.push(
      `Warning: you are heading over ${g.limit} units${f.crossDate ? ` around ${f.crossDate}` : ""}. Keep to about ${f.dailyBudget} units a day to stay under.` +
        (r.cliff ? ` Crossing 200 could cost about ${rs(r.cliff.totalExtra)} extra over ${r.cliff.months} months.` : ""),
    );
    ur.push(
      `خبردار: آپ ${g.limit} یونٹ سے اوپر جا رہے ہیں۔ حد میں رہنے کے لیے روزانہ تقریباً ${f.dailyBudget} یونٹ استعمال کریں۔` +
        (r.cliff ? ` ۲۰۰ سے اوپر جانے پر ${r.cliff.months} مہینوں میں تقریباً ${rs(r.cliff.totalExtra)} اضافی لگ سکتے ہیں۔` : ""),
    );
  }
  if (link) {
    en.push(`Open: ${link}`);
    ur.push(`کھولیں: ${link}`);
  }
  const subject = kind === "reminder" ? "Bill Samjho: time to read your meter" : `Bill Samjho: heading over ${g.limit} units`;
  await sns.send(
    new PublishCommand({
      TopicArn: TOPIC,
      Subject: subject,
      Message: `${en.join("\n\n")}\n\n----\n\n${ur.join("\n\n")}\n\n(Bill Samjho Slab Guard. Information only, not financial advice.)`,
      MessageAttributes: { guardId: { DataType: "String", StringValue: g.guardId } },
    }),
  );
}
