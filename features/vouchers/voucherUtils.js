/**
 * Shared helpers for the coin voucher admin pages.
 * Backend timestamps are naive UTC; inputs are the admin's local wall clock.
 */
import { toast } from 'react-hot-toast';

export const EFFECTIVE_STATUSES = ['active', 'scheduled', 'paused', 'exhausted', 'expired', 'revoked'];

export const USAGE_LABELS = {
    single_use: 'Single use',
    multi_use: 'Multi use',
};

/** 5000 → "5,000" (Indian grouping, no trailing .00). */
export const formatCoins = (value) => {
    const n = Number(value || 0);
    return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

/** `YYYY-MM-DDTHH:mm` from <input type="datetime-local"> (browser time) → UTC ISO, or null. */
export const localInputToUtcIso = (value) => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** Naive-UTC API timestamp → value for <input type="datetime-local"> in browser time. */
export const utcToLocalInput = (value) => {
    if (!value) return '';
    const date = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const usageSummary = (voucher) => {
    if (!voucher) return '—';
    if (voucher.usage_type === 'single_use') return `${voucher.redemption_count}/1 claimed`;
    return voucher.max_redemptions
        ? `${voucher.redemption_count}/${voucher.max_redemptions} claimed`
        : `${voucher.redemption_count} claimed · unlimited`;
};

export async function copyText(text, label = 'Link') {
    try {
        await navigator.clipboard.writeText(text);
        toast.success(`${label} copied`);
    } catch {
        toast.error('Could not copy — select and copy it manually');
    }
}

const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

/**
 * Parse pasted recipients, one per line: `Name, email`, `email, Name`, `Name <email>` or `email`.
 * Returns `{ recipients: [{ name, email }], invalid: [line] }` (deduplicated by email).
 */
export function parseRecipients(text) {
    const recipients = [];
    const invalid = [];
    const seen = new Set();
    String(text || '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((line) => {
            const angle = line.match(/^(.*)<([^>]+)>\s*$/);
            let email = '';
            let name = '';
            if (angle) {
                email = angle[2].trim();
                name = angle[1].replace(/[",]/g, '').trim();
            } else {
                const parts = line.split(/[,;\t]/).map((p) => p.trim()).filter(Boolean);
                const emailPart = parts.find((p) => EMAIL_RE.test(p));
                email = emailPart || '';
                name = parts.filter((p) => p !== emailPart).join(' ');
            }
            if (!EMAIL_RE.test(email)) {
                invalid.push(line);
                return;
            }
            const key = email.toLowerCase();
            if (seen.has(key)) return;
            seen.add(key);
            recipients.push({ email, name: name || null });
        });
    return { recipients, invalid };
}
