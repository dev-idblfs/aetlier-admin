'use client';

import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Chip } from '@/lib/heroui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useMutateWhatsAppWorkspaceMutation } from '@/redux/services/api';

/** Backend timestamps are naive UTC. */
export const toDate = (value) => (value ? new Date(String(value).endsWith('Z') ? value : `${value}Z`) : null);
export const dateTime = (value) => (value ? toDate(value).toLocaleString() : '—');
export const shortTime = (value) => {
  if (!value) return '';
  const date = toDate(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : date.toLocaleDateString();
};
export const percent = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');
export const label = (value) => String(value ?? '').replaceAll('_', ' ').toLowerCase();

const STATUS_COLORS = {
  active: 'success', approved: 'success', sent: 'success', delivered: 'success', read: 'success', completed: 'success',
  scheduled: 'primary', open: 'primary', pending: 'warning', pending_review: 'warning', in_appeal: 'warning',
  paused: 'warning', waiting: 'warning', sending: 'warning', unknown: 'warning', draft: 'default',
  failed: 'danger', rejected: 'danger', stopped: 'danger', cancelled: 'default', skipped: 'default',
  disabled: 'danger', closed: 'default', opted_out: 'danger',
};

export function StatusChip({ value, color }) {
  if (!value) return <span className="text-gray-400">—</span>;
  return (
    <Chip size="sm" variant="flat" color={color || STATUS_COLORS[String(value).toLowerCase()] || 'default'} className="capitalize">
      {label(value)}
    </Chip>
  );
}

/** Every WhatsApp permission the workspace checks, as booleans. */
export function useWhatsAppAccess() {
  const user = useSelector((state) => state.auth.user);
  const can = (permission) => hasPermission(user, permission);
  return {
    user,
    read: can(PERMISSIONS.WHATSAPP_READ),
    automationEdit: can(PERMISSIONS.WHATSAPP_AUTOMATION_UPDATE),
    automationActivate: can(PERMISSIONS.WHATSAPP_AUTOMATION_ACTIVATE),
    campaignEdit: can(PERMISSIONS.WHATSAPP_CAMPAIGN_UPDATE),
    campaignSend: can(PERMISSIONS.WHATSAPP_CAMPAIGN_SEND),
    campaignRead: can(PERMISSIONS.CAMPAIGN_READ_ANY),
    conversationRead: can(PERMISSIONS.WHATSAPP_CONVERSATION_READ),
    conversationReply: can(PERMISSIONS.WHATSAPP_CONVERSATION_REPLY),
    templateRead: can(PERMISSIONS.WHATSAPP_TEMPLATE_READ),
    templateManage: can(PERMISSIONS.WHATSAPP_TEMPLATE_MANAGE),
    audienceRead: can(PERMISSIONS.WHATSAPP_AUDIENCE_READ),
    audienceManage: can(PERMISSIONS.WHATSAPP_AUDIENCE_MANAGE),
    messageRead: can(PERMISSIONS.WHATSAPP_MESSAGE_READ),
    integrationRead: can(PERMISSIONS.INTEGRATIONS_WHATSAPP_READ),
    integrationEdit: can(PERMISSIONS.INTEGRATIONS_WHATSAPP_UPDATE),
  };
}

/** `run(request, successMessage)` → response, with toasts; throws so forms can show the error. */
export function useWorkspaceAction() {
  const [mutate, state] = useMutateWhatsAppWorkspaceMutation();
  const run = async (request, success = 'Saved', { quiet = false } = {}) => {
    try {
      const result = await mutate(request).unwrap();
      if (success) toast.success(success);
      return result;
    } catch (error) {
      if (!quiet) toast.error(getApiErrorMessage(error, 'Could not complete this action'));
      throw error;
    }
  };
  return [run, state];
}

export function NoAccess({ what = 'this section' }) {
  return <p className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-600">You do not have permission to view {what}.</p>;
}

export function SectionHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">{eyebrow}</p>}
        <h2 className="mt-1 text-lg font-bold text-gray-900 sm:text-xl">{title}</h2>
        {description && <p className="mt-1 max-w-3xl text-sm text-gray-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Horizontal funnel: each stage's bar is relative to the first stage. */
export function Funnel({ stages }) {
  const top = stages[0]?.count || 0;
  return (
    <ol className="space-y-2" aria-label="Engagement funnel">
      {stages.map((stage, index) => (
        <li key={stage.stage} className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-2 sm:grid-cols-[7rem_1fr_5.5rem] sm:gap-3 text-sm">
          <span className="capitalize text-gray-600">{label(stage.stage)}</span>
          <span className="h-3 overflow-hidden rounded-full bg-gray-100">
            <span className="block h-full rounded-full bg-emerald-500" style={{ width: top ? `${Math.max(2, (stage.count / top) * 100)}%` : '0%' }} />
          </span>
          <span className="text-right tabular-nums font-semibold text-gray-900">
            {stage.count}
            {index > 0 && <span className="ml-1 text-xs font-normal text-gray-500">{percent(stage.count, top)}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Small stacked-free bar chart for one series per bucket (no chart library in this app). */
export function MiniBars({ points, series, height = 120 }) {
  const max = Math.max(1, ...points.flatMap((p) => series.map((s) => p[s.key] || 0)));
  return (
    <div>
      <div className="flex items-end gap-1 overflow-x-auto" style={{ height }} role="img"
        aria-label={`Bar chart of ${series.map((s) => s.label).join(', ')}`}>
        {points.map((point) => (
          <div key={point.label} className="flex h-full min-w-[14px] flex-1 items-end gap-px" title={`${point.label}: ${series.map((s) => `${s.label} ${point[s.key] || 0}`).join(', ')}`}>
            {series.map((s) => (
              <span key={s.key} className={`block flex-1 rounded-t ${s.className}`} style={{ height: `${((point[s.key] || 0) / max) * 100}%` }} />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-600">
        {series.map((s) => <span key={s.key} className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-sm ${s.className}`} />{s.label}</span>)}
      </div>
    </div>
  );
}

export function KeyValue({ label: name, children }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <span className="text-gray-500">{name}</span>
      <span className="min-w-0 text-right font-medium text-gray-900 break-words">{children ?? '—'}</span>
    </div>
  );
}
