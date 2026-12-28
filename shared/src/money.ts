/** Reads what a person types as an amount and returns cents, or null when it is not a valid amount. */
export function parseMoney(text: string): number | null {
  const clean = text.trim().replace(/^\$\s*/, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(clean)) return null;
  const [whole = '0', fraction = ''] = clean.replaceAll(',', '').split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatMoney = (amount: number) => usd.format(amount / 100);
