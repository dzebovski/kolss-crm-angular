// Money format of the Finance portal (FIN-components board, "Money format"): `12 450,00 zł`,
// minus "−" (U+2212), space as thousands separator, decimal comma — the same in every UI
// language. EUR shows the original and the PLN value with the rate: `€2 000 · 8 880,00 zł ·
// rate 4,44`.

export const FIN_MINUS = '−';

export type FinSignMode = 'auto' | 'always' | 'none';

/** `12450` → `12 450,00` (absolute value, two decimals). */
export function finDigits(value: number, decimals = 2): string {
  const fixed = Math.abs(roundMoney(value, decimals)).toFixed(decimals);
  const [int, frac] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return frac ? `${grouped},${frac}` : grouped;
}

/**
 * `−1 200,00 zł`. `auto`: minus only for negatives; `always`: `+` for positives too (In / Net
 * figures); `none`: absolute value (transfers).
 */
export function finMoney(value: number, sign: FinSignMode = 'auto', suffix = 'zł'): string {
  const rounded = roundMoney(value);
  let prefix = '';
  if (sign !== 'none') {
    if (rounded < 0) prefix = FIN_MINUS;
    else if (sign === 'always' && rounded > 0) prefix = '+';
    else if (sign === 'always' && rounded === 0) prefix = '+';
  }
  return `${prefix}${finDigits(rounded)} ${suffix}`;
}

/** `€2 000` (no decimals when whole), `€2 000,50`. */
export function finEur(amount: number): string {
  const whole = Math.abs(roundMoney(amount)) % 1 === 0;
  return `€${finDigits(amount, whole ? 0 : 2)}`;
}

/** `4,44` */
export function finRate(rate: number): string {
  const text = String(Math.round(rate * 10000) / 10000).replace('.', ',');
  return text.includes(',') ? text.padEnd(text.indexOf(',') + 3, '0') : `${text},00`;
}

/** `€2 000 · 8 880,00 zł · rate 4,44`; `rateWord` is the translated "rate". */
export function finEurLine(
  amount: number,
  amountPln: number,
  rate: number,
  rateWord: string,
): string {
  return `${finEur(amount)} · ${finMoney(amountPln, 'none')} · ${rateWord} ${finRate(rate)}`;
}

export function roundMoney(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** `amount_pln = round(amount * rate, 2)` as the API stores it. */
export function finToPln(amount: number, rate: number): number {
  return roundMoney(amount * rate);
}

/**
 * Parses what a person typed: `1 250,50`, `1250.5`, `1.250,50` → 1250.5. Returns `null` for
 * empty or invalid text. Negative values are not typed (the type decides the sign).
 */
export function finParseAmount(text: string): number | null {
  const cleaned = text.replace(/[\s\u00a0\u202f]/g, '').replace(/zł|€/gi, '');
  if (!cleaned) return null;
  let normalized = cleaned;
  if (normalized.includes(',')) {
    // Decimal comma: dots are thousands separators.
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  }
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/**
 * Live input mask (Components board: "space as thousands separator is added while typing"):
 * keeps digits and one decimal comma with at most two decimals, groups the integer part.
 */
export function finMaskAmount(text: string): string {
  const raw = text.replace(/[^\d.,]/g, '').replace('.', ',');
  const commaAt = raw.indexOf(',');
  const intPart = (commaAt >= 0 ? raw.slice(0, commaAt) : raw).replace(/[.,]/g, '');
  const fracPart =
    commaAt >= 0
      ? raw
          .slice(commaAt + 1)
          .replace(/[.,]/g, '')
          .slice(0, 2)
      : null;
  const int = intPart.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return fracPart === null ? int : `${int || '0'},${fracPart}`;
}

/** Amount as the input shows it: `1 250,50`, `500,00`. */
export function finInputText(value: number | null): string {
  return value == null ? '' : finDigits(value);
}
