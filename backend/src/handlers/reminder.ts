import { evaluate, getGuard, sendAlert } from "../guard/guards.js";

/** EventBridge Scheduler target: every 3 days, email a "read your meter" reminder with the current forecast. */
export async function handler(input: { guardId?: string }) {
  if (!input.guardId) return;
  const g = await getGuard(input.guardId);
  if (!g || !g.alerts) return;
  await sendAlert(g, evaluate(g), "reminder");
}
