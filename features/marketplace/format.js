/**
 * Formatting + labels shared by the marketplace admin pages (partners, lab catalog,
 * lab orders, settlements, payments).
 *
 * Backend datetime conventions (docs/DATETIME_STANDARD.md):
 * - `*_at` audit timestamps are naive **UTC** → `formatInstant` (shown in IST).
 * - booking slots (`slot_start_at`/`slot_end_at`) are naive **local wall clock** →
 *   `formatSlot` (shown as-is, never shifted).
 */
import { APP_TIME_ZONE, formatCurrency } from '@/utils/dateFormatters';

const HAS_ZONE = /([zZ]|[+-]\d{2}:?\d{2})$/;

const toUtcDate = (value) => {
    if (!value) return null;
    const date = new Date(HAS_ZONE.test(String(value)) ? value : `${value}Z`);
    return Number.isNaN(date.getTime()) ? null : date;
};

export function formatInstant(value, options = {}) {
    const date = toUtcDate(value);
    if (!date) return '—';
    return date.toLocaleString('en-IN', {
        timeZone: APP_TIME_ZONE,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        ...options,
    });
}

/** Wall-clock slot: formats the stored digits without any timezone shift. */
export function formatSlot(start, end) {
    const s = toUtcDate(start);
    if (!s) return '—';
    const opts = { timeZone: 'UTC' };
    const day = s.toLocaleDateString('en-IN', { ...opts, weekday: 'short', day: '2-digit', month: 'short' });
    const time = (d) => d.toLocaleTimeString('en-IN', { ...opts, hour: '2-digit', minute: '2-digit' });
    const e = toUtcDate(end);
    return e ? `${day}, ${time(s)}–${time(e)}` : `${day}, ${time(s)}`;
}

/** `YYYY-MM-DDTHH:mm` (input[type=datetime-local]) → naive wall-clock ISO for the API. */
export const localInputToWallClock = (value) => (value ? `${value}:00` : null);

export const money = (amount, currency = 'INR') =>
    amount === null || amount === undefined ? '—' : formatCurrency(Number(amount), currency);

export const humanize = (value) =>
    value ? String(value).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—';

export const toOptions = (values, labels = {}) =>
    values.map((value) => ({ value, label: labels[value] || humanize(value) }));

export const apiError = (error, fallback = 'Something went wrong') => {
    const detail = error?.data?.detail;
    if (Array.isArray(detail)) return detail.map((d) => d?.msg || String(d)).join('; ');
    if (detail && typeof detail === 'object') return detail.message || detail.code || fallback;
    return detail || error?.error || fallback;
};
