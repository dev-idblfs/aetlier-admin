'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import Link from 'next/link';
import { Input, Select, SelectItem } from '@/lib/heroui';
import { DataTable, EntityLink } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import { useDebounce } from '@/hooks/useDebounce';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { MiniBars, NoAccess, SectionHeader, StatusChip, dateTime, label, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const SOURCES = [['', 'All messages'], ['campaign', 'Campaigns'], ['automation', 'Automations'], ['lifecycle', 'Appointment and billing alerts'], ['reply', 'Inbox replies and auto-replies']];
const STATUSES = [['', 'Any status'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['read', 'Read'], ['failed', 'Failed']];

function Problems({ access }) {
  const hrefFor = useEntityHref();
  const [page, setPage] = useState(1);
  const problems = useGetWhatsAppWorkspaceQuery({ resource: 'jobs/problems', page, page_size: 10 }, { pollingInterval: 60000 });
  const [run] = useWorkspaceAction();
  const resolve = (job, action) => run({ resource: `jobs/${job.id}/resolution`, body: { action } }, action === 'retry' ? 'Queued to send again' : 'Dismissed').catch(() => {});
  const total = problems.data?.total || 0;
  if (!problems.data || total === 0) return null;
  return (
    <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
      <div>
        <h2 className="font-semibold text-gray-900">Needs attention ({total})</h2>
        <p className="text-sm text-gray-600">Sends that failed, or where we cannot tell whether Meta accepted them. Retry only shows when no message was created, so nobody gets it twice.</p>
      </div>
      <DataTable data={problems.data.items} page={page} totalPages={Math.max(1, Math.ceil(total / 10))} onPageChange={setPage}
        columns={[
          { key: 'contact', label: 'Contact', priority: 'primary', render: (j) => <div><EntityLink href={hrefFor('users', j.contact?.id)} className="font-medium">{j.contact?.name || 'Unknown'}</EntityLink><p className="text-xs text-gray-500">{j.contact?.phone}</p></div> },
          { key: 'template_name', label: 'Template', hideBelow: 'lg' },
          { key: 'status', label: 'Status', render: (j) => <StatusChip value={j.status} /> },
          { key: 'reason', label: 'What happened', render: (j) => j.reason || j.error || '—' },
          { key: 'updated_at', label: 'When', hideBelow: 'xl', render: (j) => dateTime(j.updated_at) },
        ]}
        actions={(j) => (access.campaignSend ? [
          ...(j.can_retry ? [{ key: 'retry', label: 'Retry', onClick: () => resolve(j, 'retry')}] : []),
          { key: 'dismiss', label: 'Dismiss', onClick: () => resolve(j, 'dismiss')},
        ] : [])} />
    </section>
  );
}

export default function WhatsAppDeliveryPage() {
  const access = useWhatsAppAccess();
  const [source, setSource] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search, 350);
  const metrics = useGetWhatsAppWorkspaceQuery({ resource: 'metrics', days: 30 }, { skip: !access.read });
  const messages = useGetWhatsAppWorkspaceQuery({ resource: 'messages', page, page_size: 25, ...(source ? { source } : {}), ...(status ? { status } : {}), ...(q ? { q } : {}) },
    { skip: !access.messageRead, pollingInterval: 30000 });
  if (!access.messageRead) return <NoAccess what="delivery" />;
  const points = (metrics.data?.days || []).map((d) => ({ ...d, label: d.date }));

  return (
    <div className="space-y-5">
      <SectionHeader eyebrow="Every message we send" title="Delivery"
        description="All outgoing WhatsApp messages from this number: campaigns, automations, appointment and billing alerts, and inbox replies. Statuses update as Meta reports delivery and reads." />
      <Problems access={access} />
      <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
        <h2 className="mb-4 font-semibold text-gray-900">Last 30 days</h2>
        {points.length ? <MiniBars points={points} series={[
          { key: 'sent', label: 'Sent', className: 'bg-gray-300' },
          { key: 'delivered', label: 'Delivered', className: 'bg-emerald-300' },
          { key: 'read', label: 'Read', className: 'bg-emerald-600' },
          { key: 'failed', label: 'Failed', className: 'bg-red-400' },
          { key: 'inbound', label: 'Received', className: 'bg-violet-400' },
        ]} /> : <p className="text-sm text-gray-500">No activity yet.</p>}
      </section>
      <section className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input aria-label="Search by phone or template" placeholder="Phone or template" value={search} onValueChange={(v) => { setSearch(v); setPage(1); }} />
          <Select aria-label="Message source" value={source} onChange={(v) => { setSource(v || ''); setPage(1); }}>
            {SOURCES.map(([k, text]) => <SelectItem key={k} textValue={text}>{text}</SelectItem>)}
          </Select>
          <Select aria-label="Message status" value={status} onChange={(v) => { setStatus(v || ''); setPage(1); }}>
            {STATUSES.map(([k, text]) => <SelectItem key={k} textValue={text}>{text}</SelectItem>)}
          </Select>
        </div>
        <DataTable data={messages.data?.items || []} isLoading={messages.isFetching && !messages.data} error={messages.error} onRetry={messages.refetch}
          page={page} totalPages={Math.max(1, Math.ceil((messages.data?.total || 0) / 25))} onPageChange={setPage} emptyMessage="No messages match"
          columns={[
            { key: 'phone', label: 'To', priority: 'primary' },
            { key: 'template_name', label: 'Message', render: (m) => <span className="line-clamp-2">{m.template_name ? `Template ${m.template_name}` : m.text || '—'}</span> },
            { key: 'source', label: 'From', hideBelow: 'lg', render: (m) => (m.campaign_id ? <Link className="text-emerald-700 hover:underline" href={`/whatsapp/campaigns/${m.campaign_id}`}>campaign</Link> : label(m.source)) },
            { key: 'status', label: 'Status', render: (m) => <div><StatusChip value={m.status} />{m.reason && <p className="mt-1 text-xs text-red-700">{m.reason}</p>}</div> },
            { key: 'sent_at', label: 'Sent', hideBelow: 'lg', render: (m) => dateTime(m.sent_at) },
            { key: 'read_at', label: 'Read', hideBelow: 'xl', render: (m) => dateTime(m.read_at) },
            { key: 'conversation_id', label: '', render: (m) => (m.conversation_id && access.conversationRead ? <Link className="text-sm text-emerald-700 hover:underline" href={`/whatsapp/inbox?conversation=${m.conversation_id}`}>Chat</Link> : null) },
          ]} />
      </section>
      {!access.campaignSend && <p className="text-xs text-gray-500">Retrying or dismissing failed sends needs campaign send permission.</p>}
    </div>
  );
}
