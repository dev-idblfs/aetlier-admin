/**
 * Coin wallet helpers. The API may return Decimal values as strings,
 * so coerce before doing arithmetic or formatting.
 */

/** Coerce an API coin amount (number or decimal string) to a finite number. */
export function toCoinNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}
