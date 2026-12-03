// Keep this input contract aligned with backend app/core/phone_numbers.py.
export const PHONE_NUMBER_ERROR =
  'Enter a 10-digit Indian number or an international number with country code (e.g. +91 98765 43210)';

export function normalizePhoneNumber(value, defaultCountryCode = '91') {
  if (typeof value !== 'string') throw new Error(PHONE_NUMBER_ERROR);
  const cleaned = value.replace(/\p{Cf}/gu, '').trim().replace(/[\s().\-\u2010-\u2015]+/g, '');
  if (!cleaned) throw new Error('Phone number is required');
  const international = cleaned.startsWith('+') || cleaned.startsWith('00');
  let digits = cleaned.startsWith('00') ? cleaned.slice(2)
    : cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (!/^[0-9]+$/.test(digits)) throw new Error(PHONE_NUMBER_ERROR);
  if (!international && defaultCountryCode) {
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    if (digits.startsWith('0')) throw new Error(PHONE_NUMBER_ERROR);
    if (digits.length === 10) digits = defaultCountryCode + digits;
    else if (digits.length < 11 || digits.length > 15) throw new Error(PHONE_NUMBER_ERROR);
  }
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) throw new Error(PHONE_NUMBER_ERROR);
  return `+${digits}`;
}
