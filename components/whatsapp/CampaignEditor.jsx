'use client';

import { useState } from 'react';
import { Button, Input, Select, SelectItem, Switch } from '@/lib/heroui';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { firstIssue, whatsappCampaignV2Schema } from '@/lib/validation/whatsapp';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { useGetCampaignsQuery } from '@/redux/services/campaignsApi';
import MessageComposer, { emptyMessage, messageProblems } from './MessageComposer';
import AudiencePreviewPanel from './AudiencePreviewPanel';
import SendTimePicker, { emptySendTime, scheduledAtISO, sendTimeProblem } from './SendTimePicker';
import { useWhatsAppAccess, useWorkspaceAction } from './shared';
import { CreateNewButton } from '@/features/quick-create/QuickCreate';

const ORDERS = [
  { key: 'newest', label: 'Newest contacts first' },
  { key: 'oldest', label: 'Oldest contacts first' },
  { key: 'random', label: 'Random sample' },
];

/** Create or edit a draft campaign: audience + limit + message + pacing + when to send. */
export default function CampaignEditor({ campaign, initialAudienceId, onSaved, onScheduled, onClose }) {
  const [form, setForm] = useState(() => ({
    name: campaign?.name || '',
    audience_id: campaign?.audience_id || initialAudienceId || '',
    audience_limit: campaign?.audience_limit ?? '',
    limit_order: campaign?.limit_order || 'newest',
    exclude_audience_ids: campaign?.exclude_audience_ids || [],
    send_rate_per_minute: campaign?.send_rate_per_minute ?? '',
    respect_quiet_hours: campaign?.respect_quiet_hours ?? true,
    message: campaign?.message || emptyMessage(),
    parent_campaign_id: campaign?.parent_campaign_id || '',
  }));
  const [error, setError] = useState('');
  const [counts, setCounts] = useState(null);
  const [testNote, setTestNote] = useState('');
  const [savedId, setSavedId] = useState(campaign?.id || null);
  const [sendTime, setSendTime] = useState(emptySendTime());
  const access = useWhatsAppAccess();
  const audiences = useGetWhatsAppWorkspaceQuery({ resource: 'audiences', page_size: 100 });
  const templates = useGetWhatsAppWorkspaceQuery({ resource: 'templates' });
  const settings = useGetWhatsAppWorkspaceQuery({ resource: 'settings' });
  const parents = useGetCampaignsQuery({ limit: 100 }, { skip: !access.campaignRead });
  const parentOptions = (parents.data?.items || []).filter((c) => c.status !== 'archived' && c.id !== campaign?.id);
  const initialParent = campaign?.parent_campaign_id || '';
  const [run, { isLoading }] = useWorkspaceAction();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const template = (templates.data?.items || []).find((t) => t.name === form.message.template_name && t.language === form.message.language && t.status === 'APPROVED');
  const legacy = campaign && !campaign.audience_id;

  const validate = () => {
    const parsed = whatsappCampaignV2Schema.safeParse(form);
    if (!parsed.success) return [firstIssue(parsed), null];
    const problems = messageProblems(form.message, template, settings.data?.effective_link_base_url);
    if (problems.length) return [problems[0], null];
    const body = { ...parsed.data, message: form.message, exclude_audience_ids: form.exclude_audience_ids };
    // Only send the parent when changed: omitting the key keeps the current link, null clears it.
    delete body.parent_campaign_id;
    if ((form.parent_campaign_id || '') !== initialParent) body.parent_campaign_id = form.parent_campaign_id || null;
    return [null, body];
  };

  const save = async () => {
    const [problem, body] = validate();
    setError(problem || '');
    if (problem) return;
    try {
      const saved = await run(savedId ? { resource: `campaigns/${savedId}`, method: 'PUT', body } : { resource: 'campaigns', body },
        'Campaign saved', { quiet: true });
      setSavedId(saved.id);
      onSaved?.(saved);
    } catch (e) { setError(getApiErrorMessage(e, 'Could not save the campaign')); }
  };

  /** Save the draft, then schedule it for the chosen time. */
  const saveAndSchedule = async () => {
    const timeProblem = sendTimeProblem(sendTime);
    if (timeProblem) { setError(timeProblem); return; }
    const [problem, body] = validate();
    setError(problem || '');
    if (problem) return;
    try {
      const saved = await run(savedId ? { resource: `campaigns/${savedId}`, method: 'PUT', body } : { resource: 'campaigns', body }, null, { quiet: true });
      setSavedId(saved.id);
      const result = await run({ resource: `campaigns/${saved.id}/schedule`, body: { scheduled_at: scheduledAtISO(sendTime) } },
        sendTime.mode === 'now' ? 'Campaign is sending' : 'Campaign scheduled', { quiet: true });
      onScheduled?.(saved, result);
    } catch (e) { setError(getApiErrorMessage(e, 'Could not schedule the campaign')); }
  };

  const testSend = async () => {
    const problems = messageProblems(form.message, template, settings.data?.effective_link_base_url);
    if (problems.length) { setError(problems[0]); return; }
    setError('');
    try {
      const result = await run({ resource: 'campaigns/test-sends', body: form.message }, null, { quiet: true });
      setError('');
      setTestNote(`Test sent to ${result.phone}`);
    } catch (e) { setError(getApiErrorMessage(e, 'Test send failed')); }
  };

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {legacy && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">This campaign used an old fixed audience. Pick a saved audience to keep editing it.</p>}
      <Input label="Campaign name" value={form.name} onValueChange={(name) => set({ name })} isRequired />
      {access.campaignRead && !parents.isError && (
        <div className="flex flex-col gap-1">
        <Select label="Parent campaign (optional)" placeholder="None" isLoading={parents.isFetching}
          description="Group this WhatsApp campaign under a marketing campaign to see its results there."
          selectedKeys={form.parent_campaign_id ? new Set([form.parent_campaign_id]) : new Set()}
          onSelectionChange={(keys) => set({ parent_campaign_id: [...keys][0] || '' })}>
          {[{ id: '', name: 'None' }, ...parentOptions].map((c) => <SelectItem key={c.id || 'none'} textValue={c.name}>{c.name}</SelectItem>)}
        </Select>
        <CreateNewButton type="marketingCampaign" onCreated={(c) => set({ parent_campaign_id: c.id })} />
        </div>
      )}

      <section className="space-y-3 rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold">Who receives it</h3>
        <Select label="Audience" value={form.audience_id} onChange={(audience_id) => { set({ audience_id }); setCounts(null); }}
          isLoading={audiences.isFetching} placeholder="Choose a saved audience"
          description="Pick a saved audience, or create one here.">
          {(audiences.data?.items || []).map((a) => <SelectItem key={a.id} textValue={a.name}>{a.name}{a.cached_count != null ? ` · ${a.cached_count} contacts` : ''}</SelectItem>)}
        </Select>
        <CreateNewButton type="audience" onCreated={(a) => { set({ audience_id: a.id }); setCounts(null); }} />
        <Select aria-label="Do not send to" label="Do not send to people in (optional)" selectionMode="multiple"
          placeholder="Nobody excluded" description="Anyone in these lists is skipped, even if they match the audience above."
          selectedKeys={new Set(form.exclude_audience_ids)} onSelectionChange={(keys) => set({ exclude_audience_ids: [...keys].filter((k) => k !== form.audience_id) })}>
          {(audiences.data?.items || []).filter((a) => a.id !== form.audience_id).map((a) => <SelectItem key={a.id} textValue={a.name}>{a.name}</SelectItem>)}
        </Select>
        <CreateNewButton type="audience" label="New exclusion list" options={{ kind: 'static' }}
          onCreated={(a) => setForm((f) => ({ ...f, exclude_audience_ids: [...f.exclude_audience_ids, a.id] }))} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input type="number" min={1} max={5000} label="Send to at most (optional)" value={String(form.audience_limit ?? '')}
            onValueChange={(v) => set({ audience_limit: v })} description="Leave empty to send to everyone eligible." />
          <Select label="When limited, pick" value={form.limit_order} onChange={(limit_order) => set({ limit_order })} isDisabled={!form.audience_limit}>
            {ORDERS.map((o) => <SelectItem key={o.key} textValue={o.label}>{o.label}</SelectItem>)}
          </Select>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold">Message</h3>
        <MessageComposer value={form.message} onChange={(message) => set({ message })} templates={templates.data?.items || []} />
      </section>

      <section className="space-y-3 rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold">Pacing</h3>
        <Input type="number" min={1} max={1000} label="Messages per minute (optional)" value={String(form.send_rate_per_minute ?? '')}
          onValueChange={(v) => set({ send_rate_per_minute: v })} description="Spread large sends so replies arrive at a pace your team can handle." />
        <Switch isSelected={form.respect_quiet_hours} onValueChange={(respect_quiet_hours) => set({ respect_quiet_hours })}>
          Hold messages during quiet hours (set on the Connection page)
        </Switch>
      </section>

      <section className="space-y-3 rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold">When to send</h3>
        {access.campaignSend
          ? <SendTimePicker value={sendTime} onChange={setSendTime} recipients={counts?.will_send}
            ratePerMinute={form.send_rate_per_minute} respectQuietHours={form.respect_quiet_hours} />
          : <p className="text-sm text-gray-600">Save it as a draft. Someone with permission to send campaigns picks the send time.</p>}
      </section>

      <AudiencePreviewPanel audienceId={form.audience_id || undefined} limit={form.audience_limit} order={form.limit_order}
        enabled={Boolean(form.audience_id)} onCounts={setCounts}
        hint="Choose an audience above to see exactly who will receive this campaign." />
      {testNote && <p role="status" className="text-sm text-emerald-700">{testNote}</p>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end [&>button]:min-h-11 [&>button]:w-full sm:[&>button]:w-auto">
        <Button variant="light" onPress={onClose}>Cancel</Button>
        <Button variant="flat" onPress={testSend} isLoading={isLoading}>Send test to my phone</Button>
        <Button variant={access.campaignSend ? 'flat' : 'solid'} color={access.campaignSend ? 'default' : 'primary'} onPress={save} isLoading={isLoading}>Save draft</Button>
        {access.campaignSend && (
          <Button color="primary" onPress={saveAndSchedule} isLoading={isLoading}>{sendTime.mode === 'now' ? 'Save and send now' : 'Save and schedule'}</Button>
        )}
      </div>
    </div>
  );
}
