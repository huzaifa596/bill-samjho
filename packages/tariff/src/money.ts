/** All money math is done in integer paisa to avoid floating-point drift, then converted back to rupees. */
export const toPaisa = (rupees: number): number => Math.round(rupees * 100);
export const toRupees = (paisa: number): number => Math.round(paisa) / 100;

/** units x rate, rounded to the paisa. */
export const multiply = (quantity: number, rupeeRate: number): number =>
  toRupees(Math.round(quantity * toPaisa(rupeeRate)));

export const add = (...amounts: number[]): number =>
  toRupees(amounts.reduce((sum, a) => sum + toPaisa(a), 0));

export const sub = (a: number, b: number): number => toRupees(toPaisa(a) - toPaisa(b));
