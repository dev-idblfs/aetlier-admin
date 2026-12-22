/**
 * Shared constants + helpers for the campaigns admin pages.
 * Backend timestamps are naive UTC; money is in paise.
 */
import { formatCurrency } from '@/utils/dateFormatters';

export const CAMPAIGN_STATUSES = ['draft', 'active', 'paused', 'completed', 'archived'];
/** Suggestions only: the goal is free text. */
export const CAMPAIGN_GOAL_SUGGESTIONS = ['Awareness', 'Leads', 'Signups', 'Bookings', 'Sales'];
export const CHANNEL_TYPES = ['whatsapp', 'email', 'sms', 'social', 'paid', 'qr', 'referral', 'offline', 'other'];

/** Funnel stages shown on stat cards / funnel, in order. */
export const FUNNEL_STAGES = ['clicks', 'leads', 'signups', 'bookings', 'orders'];

export const paiseToRupees = (paise) => formatCurrency(Number(paise || 0) / 100, 'INR');

export const formatCount = (value) => Number(value || 0).toLocaleString('en-IN');

/** Stats object → `[{ stage, count }]` for the shared Funnel component. */
export const toFunnelStages = (stats = {}) =>
    FUNNEL_STAGES.map((stage) => ({ stage, count: Number(stats[stage] || 0) }));

export const trimOrNull = (value) => (String(value ?? '').trim() ? String(value).trim() : null);

/** Convert `{ detail: { code, message } }` style errors into a message. */
export const campaignError = (err, fallback) =>
    err?.data?.detail?.message
    || (typeof err?.data?.detail === 'string' ? err.data.detail : null)
    || err?.data?.message
    || fallback;
