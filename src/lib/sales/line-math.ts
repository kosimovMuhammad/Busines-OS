// Same maths as the API (Application/Services/LineItems.cs), so the totals on screen match what gets saved:
// discount before tax, every amount rounded to dirams (2 decimals, half away from zero).

export type RowNumbers = { quantity: number; unitPrice: number; discountPercent: number; taxPercent: number };

// Shift by decimal exponent instead of multiplying, so 1.005 rounds to 1.01 like C# decimal (1.005 * 100 is
// 100.49999… in binary floating point).
export const money = (v: number) => {
  if (!Number.isFinite(v)) return 0;
  const shifted = Math.round(Number(`${Math.abs(v)}e2`));
  return Math.sign(v) * Number(`${shifted}e-2`);
};

export function rowTotals(r: RowNumbers) {
  const gross = money(r.quantity * r.unitPrice);
  const discount = money((gross * r.discountPercent) / 100);
  const net = money(gross - discount);
  const tax = money((net * r.taxPercent) / 100);
  return { gross, discount, net, tax, total: money(net + tax) };
}

export function lineTotals(rows: RowNumbers[]) {
  const sum = { gross: 0, discount: 0, net: 0, tax: 0, total: 0 };
  for (const r of rows) {
    const t = rowTotals(r);
    sum.gross += t.gross;
    sum.discount += t.discount;
    sum.net += t.net;
    sum.tax += t.tax;
    sum.total += t.total;
  }
  return {
    gross: money(sum.gross),
    discount: money(sum.discount),
    net: money(sum.net),
    tax: money(sum.tax),
    total: money(sum.total),
  };
}
