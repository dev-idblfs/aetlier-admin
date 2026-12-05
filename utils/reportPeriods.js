/**
 * Reporting periods shared by the dashboard finance overview and Reports.
 * Ranges are local calendar dates (YYYY-MM-DD), inclusive.
 */
import { ymdFromLocalParts } from '@/utils/dateFormatters';

export const REPORT_PERIODS = [
    { value: 'this_month', label: 'This Month' },
    { value: 'last_month', label: 'Last Month' },
    { value: 'this_quarter', label: 'This Quarter' },
    { value: 'last_quarter', label: 'Last Quarter' },
    { value: 'this_year', label: 'This Year' },
    { value: 'last_year', label: 'Last Year' },
];

/** `{ date_from, date_to }` for a period key; unknown keys fall back to this month. */
export function reportPeriodRange(period, now = new Date()) {
    const year = now.getFullYear();
    const month = now.getMonth();
    const quarterStart = Math.floor(month / 3) * 3;
    // JS Date normalises out-of-range months (e.g. -3 → October last year).
    const ranges = {
        this_month: [new Date(year, month, 1), new Date(year, month + 1, 0)],
        last_month: [new Date(year, month - 1, 1), new Date(year, month, 0)],
        this_quarter: [new Date(year, quarterStart, 1), new Date(year, quarterStart + 3, 0)],
        last_quarter: [new Date(year, quarterStart - 3, 1), new Date(year, quarterStart, 0)],
        this_year: [new Date(year, 0, 1), new Date(year, 11, 31)],
        last_year: [new Date(year - 1, 0, 1), new Date(year - 1, 11, 31)],
    };
    const [from, to] = ranges[period] || ranges.this_month;
    return { date_from: ymdFromLocalParts(from), date_to: ymdFromLocalParts(to) };
}
