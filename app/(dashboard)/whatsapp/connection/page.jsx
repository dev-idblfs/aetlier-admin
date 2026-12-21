'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, Switch } from '@/lib/heroui';
import { ConfirmModal } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { firstIssue, whatsappSettingsSchema } from '@/lib/validation/whatsapp';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import ConnectionPanel from '@/components/whatsapp/ConnectionPanel';
import ConnectionChecklist from '@/components/whatsapp/ConnectionChecklist';
import { KeyValue, NoAccess, SectionHeader, dateTime, label, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

function Health({ access }) {
  const connection = useGetWhatsAppWorkspaceQuery({ resource: 'connection' });
  const [run, { isLoading }] = useWorkspaceAction();
  const [confirm, setConfirm] = useState(false);
  const health = connection.data?.health;
  const phone = health?.phone;
  const subscription = health?.subscription;
  const requestSync = async () => {
    try {
      const result = await run({ resource: 'connection/sync' }, null);
      const refused = Object.entries(result?.errors || {});
      if (refused.length) toast.error(`Meta refused part of the sync: ${refused.map(([kind, reason]) => `${kind}: ${reason}`).join('; ')}`);
      else toast.success('Contacts and chat history sync requested. Meta sends it over the next few minutes.');
    } catch { /* run() already showed Meta's reason */ }
  };
  if (connection.isLoading) return <p className="text-sm text-gray-500">Checking the connection…</p>;
  if (connection.error) return <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(connection.error, 'Could not check the connection')}</p>;

  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900">Your number</h2>
          <Button size="sm" variant="light" onPress={connection.refetch} isLoading={connection.isFetching}>Check again</Button>
        </div>
        {health?.warnings?.length > 0 && (
          <ul role="alert" className="space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{health.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        )}
        <div className="divide-y divide-gray-100">
          <KeyValue label="Number">{phone?.display_phone_number || (health?.configured ? 'Saved' : 'Not connected')}</KeyValue>
          <KeyValue label="Business name">{phone?.verified_name}{phone?.name_status ? ` (${label(phone.name_status)})` : ''}</KeyValue>
          <KeyValue label="Messaging">{health?.enabled ? 'On' : 'Off'}</KeyValue>
          <KeyValue label="Also on the Business app">{phone ? (phone.is_on_biz_app ? 'Yes (coexistence)' : 'No') : '—'}</KeyValue>
          <KeyValue label="Quality">{phone?.quality_rating ? label(phone.quality_rating) : '—'}</KeyValue>
          <KeyValue label="Daily limit">{phone?.messaging_limit_tier ? label(phone.messaging_limit_tier) : '—'}</KeyValue>
          <KeyValue label="Throughput">{phone?.throughput?.level ? label(phone.throughput.level) : '—'}</KeyValue>
          <KeyValue label="Phone app last active (estimate)">{dateTime(health?.phone_app_last_seen_at)}</KeyValue>
        </div>
        {access.integrationEdit && health?.configured && (
          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="flat" isLoading={isLoading} onPress={requestSync}>Sync contacts and history</Button>
            <Button variant="light" color="danger" onPress={() => setConfirm(true)}>Disconnect</Button>
          </div>
        )}
      </div>
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-gray-900">Webhooks from Meta</h2>
        <p className="text-sm text-gray-500">Meta only sends updates for a WhatsApp account this app is subscribed to, to the address below. Each row shows when the last update of that kind arrived; problems appear in the warnings beside it.</p>
        <div className="divide-y divide-gray-100">
          <KeyValue label="App subscribed to the account">{subscription ? (subscription.subscribed == null ? 'Unknown' : subscription.subscribed ? 'Yes' : 'No') : '—'}</KeyValue>
          <KeyValue label="Webhooks go to"><span className="break-all">{subscription?.callback_url || '—'}</span></KeyValue>
          <KeyValue label="Last delivery from Meta">{health?.last_delivery_at ? dateTime(health.last_delivery_at) : 'Never'}</KeyValue>
          {(health?.webhooks || []).map((w) => <KeyValue key={w.field} label={w.field}>{w.last_event_at ? dateTime(w.last_event_at) : 'Never'}</KeyValue>)}
        </div>
        {access.integrationEdit && health?.configured && (
          <div className="pt-2">
            <Button variant="flat" isLoading={isLoading} onPress={() => run({ resource: 'connection/subscription' }, 'App subscribed to webhooks').catch(() => {})}>Subscribe app to webhooks</Button>
          </div>
        )}
      </div>
      <ConfirmModal isOpen={confirm} onClose={() => setConfirm(false)} type="danger" title="Disconnect WhatsApp?"
        message="Campaigns, automations and alerts stop sending from the platform. The WhatsApp Business app on the phone keeps working. Reconnect any time."
        confirmLabel="Disconnect" isLoading={isLoading}
        onConfirm={async () => { try { await run({ resource: 'connection/disconnect' }, 'Disconnected'); setConfirm(false); } catch { /* toast */ } }} />
    </section>
  );
}

function SettingsForm({ canEdit }) {
  const settings = useGetWhatsAppWorkspaceQuery({ resource: 'settings' });
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [run, { isLoading }] = useWorkspaceAction();
  const s = settings.data;
  const form = draft || (s && {
    frequency_cap_hours: String(s.frequency_cap_hours ?? 24), attribution_window_hours: String(s.attribution_window_hours ?? 72),
    soft_pause_hours: String(s.soft_pause_hours ?? 24), allow_legacy_marketing: Boolean(s.allow_legacy_marketing),
    link_base_url: s.link_base_url || '', booking_url: s.booking_url || '', review_url: s.review_url || '',
    quiet_start: s.quiet_hours?.start || '', quiet_end: s.quiet_hours?.end || '',
  });
  if (!form) return null;
  const set = (patch) => setDraft({ ...form, ...patch });

  const save = async () => {
    const parsed = whatsappSettingsSchema.safeParse(form);
    if (!parsed.success) { setError(firstIssue(parsed)); return; }
    const { quiet_start, quiet_end, ...rest } = parsed.data;
    const body = { ...rest, link_base_url: rest.link_base_url || '', booking_url: rest.booking_url || '', review_url: rest.review_url || '' };
    if (quiet_start) body.quiet_hours = { start: quiet_start, end: quiet_end };
    else body.clear_quiet_hours = true;
    try { await run({ resource: 'settings', method: 'PUT', body }, 'Settings saved', { quiet: true }); setError(''); }
    catch (e) { setError(getApiErrorMessage(e, 'Could not save settings')); }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <div>
        <h2 className="font-semibold text-gray-900">Sending rules</h2>
        <p className="text-sm text-gray-500">Apply to every campaign and automation from this number.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <Input type="number" min={0} max={168} label="At most one marketing message per contact every (hours)" value={form.frequency_cap_hours} onValueChange={(v) => set({ frequency_cap_hours: v })} isDisabled={!canEdit} description="0 turns the limit off. Appointment alerts and inbox replies are never limited." />
        <Input type="number" min={1} max={336} label="Credit a reply to the last send within (hours)" value={form.attribution_window_hours} onValueChange={(v) => set({ attribution_window_hours: v })} isDisabled={!canEdit} description="Used when someone replies without quoting or tapping a button." />
        <Input type="number" min={1} max={336} label="Pause after a reply (hours)" value={form.soft_pause_hours} onValueChange={(v) => set({ soft_pause_hours: v })} isDisabled={!canEdit} description="When someone replies or a phone-app message is sent, campaigns pause for this long after the last message, then resume. A staff takeover never lapses." />
        <div className="md:col-span-2">
          <Switch isSelected={form.allow_legacy_marketing} isDisabled={!canEdit} onValueChange={(v) => set({ allow_legacy_marketing: v })}>
            Include contacts who were switched on for marketing before explicit opt-in
          </Switch>
          <p className="mt-1 text-sm text-gray-500">Off by default. These contacts never ticked the offers box. Turn this on only after you have decided how to handle them.</p>
        </div>
        <Input type="time" label="Quiet hours start" value={form.quiet_start} onValueChange={(v) => set({ quiet_start: v })} isDisabled={!canEdit} description="Clinic time. Leave both empty to send any time." />
        <Input type="time" label="Quiet hours end" value={form.quiet_end} onValueChange={(v) => set({ quiet_end: v })} isDisabled={!canEdit} />
        <Input label="Tracked link address" placeholder={settings.data?.effective_link_base_url} value={form.link_base_url} onValueChange={(v) => set({ link_base_url: v })} isDisabled={!canEdit} description="HTTPS, ending in /. Leave empty to use the default shown. Templates with tracked buttons must use this exact prefix." />
        <Input label="Booking link for {booking_link}" value={form.booking_url} onValueChange={(v) => set({ booking_url: v })} isDisabled={!canEdit} />
        <Input label="Review link for {review_link}" placeholder="Your Google review link" value={form.review_url} onValueChange={(v) => set({ review_url: v })} isDisabled={!canEdit} />
      </div>
      {canEdit && <div className="flex justify-end"><Button color="primary" onPress={save} isLoading={isLoading}>Save rules</Button></div>}
    </section>
  );
}

export default function WhatsAppConnectionPage() {
  const access = useWhatsAppAccess();
  if (!access.integrationRead) return <NoAccess what="the WhatsApp connection" />;
  return (
    <div className="space-y-5">
      <SectionHeader eyebrow="One company number" title="Connection"
        description="Your WhatsApp Business app number, connected to the platform through Meta coexistence. Staff keep chatting from the phone; the platform sends campaigns and automations and sees every message, including ones sent from the phone. Open the Business app at least every 14 days or Meta disconnects the number." />
      <ConnectionChecklist canUpdate={access.integrationEdit}
        onReconnect={() => document.getElementById('connect-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
      <Health access={access} />
      <div id="connect-section">
        <ConnectionPanel canUpdate={access.integrationEdit} />
      </div>
      <SettingsForm canEdit={access.integrationEdit} />
    </div>
  );
}
