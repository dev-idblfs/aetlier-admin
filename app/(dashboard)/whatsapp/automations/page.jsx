'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input, Select, SelectItem, Switch, Textarea } from '@/lib/heroui';
import { ConfirmModal, DataTable, FormModal } from '@/components/ui';
import { Plus } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { firstIssue, whatsappAutoReplySchema } from '@/lib/validation/whatsapp';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { TRIGGERS } from '@/components/whatsapp/WorkflowBuilder';
import { STARTERS } from '@/components/whatsapp/workflowGraph';
import { NoAccess, SectionHeader, StatusChip, dateTime, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const triggerLabel = (row) => TRIGGERS.find((t) => t.key === row.trigger?.event)?.label
  || (row.kind === 'review' ? 'A visit is completed' : row.kind === 'lead' ? 'A new lead arrives' : '—');

function StarterPicker({ onPick }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" onClick={() => onPick(null)} className="rounded-xl border border-gray-200 p-4 text-left hover:border-emerald-500">
        <p className="font-semibold text-gray-900">Start from scratch</p>
        <p className="mt-1 text-sm text-gray-500">Choose a trigger and add your own steps.</p>
      </button>
      {STARTERS.map((s) => (
        <button key={s.key} type="button" onClick={() => onPick(s.key)} className="rounded-xl border border-gray-200 p-4 text-left hover:border-emerald-500">
          <p className="font-semibold text-gray-900">{s.name}</p>
          <p className="mt-1 text-sm text-gray-500">{s.description}</p>
        </button>
      ))}
    </div>
  );
}

function AutoReplyForm({ reply, onDone }) {
  const [form, setForm] = useState({
    name: reply?.name || '', keywords: (reply?.keywords || []).join(', '), match: reply?.match || 'exact',
    reply_text: reply?.reply_text || '', enabled: reply?.enabled ?? false, priority: reply?.priority ?? 100,
  });
  const [error, setError] = useState('');
  const [run, { isLoading }] = useWorkspaceAction();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const save = async () => {
    const parsed = whatsappAutoReplySchema.safeParse(form);
    if (!parsed.success) { setError(firstIssue(parsed)); return; }
    const body = { ...parsed.data, enabled: form.enabled, priority: Number(form.priority) || 100 };
    try {
      await run(reply?.id ? { resource: `auto-replies/${reply.id}`, method: 'PUT', body } : { resource: 'auto-replies', body }, 'Auto-reply saved', { quiet: true });
      onDone();
    } catch (e) { setError(getApiErrorMessage(e, 'Could not save')); }
  };
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <Input label="Name" value={form.name} onValueChange={(name) => set({ name })} isRequired />
      <Input label="Keywords" placeholder="price, cost, fees" value={form.keywords} onValueChange={(keywords) => set({ keywords })} description="Separate with commas. Case and punctuation are ignored." />
      <Select label="Match" value={form.match} onChange={(match) => set({ match })}>
        <SelectItem key="exact" textValue="Whole message is the keyword">Whole message is the keyword</SelectItem>
        <SelectItem key="contains" textValue="Message contains the keyword">Message contains the keyword</SelectItem>
      </Select>
      <Textarea label="Reply" minRows={4} value={form.reply_text} onValueChange={(reply_text) => set({ reply_text })} description="Sent as a normal message; the customer just wrote to you, so the 24-hour window is open." />
      <Input type="number" min={1} max={1000} label="Priority" value={String(form.priority)} onValueChange={(priority) => set({ priority })} description="Lower numbers are checked first when several match." />
      <Switch isSelected={form.enabled} onValueChange={(enabled) => set({ enabled })}>On</Switch>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>button]:min-h-11 [&>button]:w-full sm:[&>button]:w-auto"><Button variant="light" onPress={onDone}>Cancel</Button><Button color="primary" onPress={save} isLoading={isLoading}>Save</Button></div>
    </div>
  );
}

export default function WhatsAppAutomationsPage() {
  const access = useWhatsAppAccess();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [picking, setPicking] = useState(false);
  const [replyForm, setReplyForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const workflows = useGetWhatsAppWorkspaceQuery({ resource: 'workflows', page, page_size: 25 }, { skip: !access.read });
  const replies = useGetWhatsAppWorkspaceQuery({ resource: 'auto-replies' }, { skip: !access.read });
  const [run, { isLoading }] = useWorkspaceAction();
  if (!access.read) return <NoAccess what="automations" />;

  const toggle = (row, enabled) => run({ resource: `workflows/${row.id}/activation`, method: 'PATCH', body: { enabled } }, enabled ? 'Automation is live' : 'Automation paused').catch(() => {});

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <SectionHeader eyebrow="Runs on its own" title="Automations"
          description="Each automation starts when something happens (a new lead, a finished visit, a campaign click…), then sends messages, waits, and branches on replies, clicks and bookings. It stops on its own when the goal is reached or the contact opts out."
          actions={access.automationEdit && <Button color="primary" startContent={<Plus className="h-4 w-4" />} onPress={() => setPicking(true)}>New automation</Button>} />
        <DataTable data={workflows.data?.items || []} isLoading={workflows.isFetching && !workflows.data} error={workflows.error} onRetry={workflows.refetch}
          page={page} totalPages={Math.max(1, Math.ceil((workflows.data?.total || 0) / 25))} onPageChange={setPage}
          emptyMessage="No automations yet. Start from a ready-made flow." onRowClick={(row) => router.push(`/whatsapp/automations/${row.id}`)}
          columns={[
            { key: 'name', label: 'Automation', priority: 'primary', render: (row) => <p className="font-medium">{row.name}</p> },
            { key: 'trigger', label: 'Starts when', render: triggerLabel },
            { key: 'enabled', label: 'Status', render: (row) => (access.automationActivate
              ? <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation"><Switch isSelected={row.enabled} onValueChange={(on) => toggle(row, on)} isDisabled={isLoading} aria-label={`Turn ${row.name} ${row.enabled ? 'off' : 'on'}`}>{row.enabled ? 'Live' : 'Paused'}</Switch></span>
              : <StatusChip value={row.enabled ? 'live' : 'paused'} />) },
            { key: 'updated_at', label: 'Last edited', hideBelow: 'lg', render: (row) => dateTime(row.updated_at) },
          ]}
          actions={(row) => [{ key: 'open', label: row.enabled || !access.automationEdit ? 'View' : 'Edit', onClick: () => router.push(`/whatsapp/automations/${row.id}`) }]} />
      </div>

      <div className="space-y-4">
        <SectionHeader eyebrow="Instant answers" title="Keyword auto-replies"
          description="Answer common questions straight away when a message matches a keyword. Contacts a staff member has taken over in the inbox never get auto-replies. AI replies will plug in here later."
          actions={access.automationEdit && <Button variant="flat" startContent={<Plus className="h-4 w-4" />} onPress={() => setReplyForm({})}>New auto-reply</Button>} />
        <DataTable data={replies.data?.items || []} isLoading={replies.isFetching && !replies.data} error={replies.error} onRetry={replies.refetch} emptyMessage="No auto-replies yet" searchable
          bulkActions={access.automationEdit ? [{ key: 'delete', label: 'Delete', danger: true,
            run: (row) => run({ resource: `auto-replies/${row.id}`, method: 'DELETE' }, null, { quiet: true }),
            confirm: 'These auto-replies stop answering and cannot be restored.' }] : []}
          columns={[
            { key: 'name', label: 'Name', priority: 'primary' },
            { key: 'keywords', label: 'Keywords', render: (r) => (r.keywords || []).join(', ') },
            { key: 'reply_text', label: 'Reply', hideBelow: 'lg', render: (r) => <span className="line-clamp-2">{r.reply_text}</span> },
            { key: 'enabled', label: 'Status', render: (r) => <StatusChip value={r.enabled ? 'on' : 'off'} /> },
          ]}
          actions={(r) => (access.automationEdit ? [
            { key: 'edit', label: 'Edit', onClick: () => setReplyForm(r) },
            { key: 'delete', label: 'Delete', color: 'danger', onClick: () => setRemoving(r) },
          ] : [])} />
      </div>

      <FormModal isOpen={picking} onOpenChange={setPicking} title="New automation" size="3xl" showFooter={false}>
        <StarterPicker onPick={(key) => { setPicking(false); router.push(`/whatsapp/automations/new${key ? `?starter=${key}` : ''}`); }} />
      </FormModal>
      <FormModal isOpen={Boolean(replyForm)} onOpenChange={(open) => !open && setReplyForm(null)} title={replyForm?.id ? 'Edit auto-reply' : 'New auto-reply'} showFooter={false}>
        {replyForm && <AutoReplyForm key={replyForm.id || 'new'} reply={replyForm.id ? replyForm : null} onDone={() => setReplyForm(null)} />}
      </FormModal>
      <ConfirmModal isOpen={Boolean(removing)} onClose={() => setRemoving(null)} type="danger" title="Delete auto-reply?" message={removing?.name} confirmLabel="Delete" isLoading={isLoading}
        onConfirm={async () => { try { await run({ resource: `auto-replies/${removing.id}`, method: 'DELETE' }, 'Deleted'); setRemoving(null); } catch { /* toast */ } }} />
    </div>
  );
}
