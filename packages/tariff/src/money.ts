/** All money math is done in integer paisa to avoid floating-point drift, then converted back to rupees. */
export const toPaisa = (rupees: number): number => Math.round(rupees * 100);
export const toRupees = (paisa: number): number => Math.round(paisa) / 100;

/**
 * quantity x rate, rounded to the paisa. Exact integer maths: quantity to 3 decimals (kW like 2.501),
 * rate to 4 decimals (adjustments like 2.3673/kWh), so neither is rounded before multiplying.
 */
export const multiply = (quantity: number, rupeeRate: number): number => {
  const product = Math.round(quantity * 1000) * Math.round(rupeeRate * 10000); // units of 1e-7 rupees
  return toRupees(Math.round(product / 100000));
};

export const add = (...amounts: number[]): number =>
  toRupees(amounts.reduce((sum, a) => sum + toPaisa(a), 0));

export const sub = (a: number, b: number): number => toRupees(toPaisa(a) - toPaisa(b));
