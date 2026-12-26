'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input, Select, SelectItem } from '@/lib/heroui';
import { ConfirmModal, DataTable, FormModal } from '@/components/ui';
import { Plus } from '@/lib/icons';
import { useDebounce } from '@/hooks/useDebounce';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import CampaignEditor from '@/components/whatsapp/CampaignEditor';
import ScheduleForm from '@/components/whatsapp/ScheduleForm';
import { NoAccess, SectionHeader, StatusChip, dateTime, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const STATUS_FILTERS = [
  { key: 'all', label: 'Any status' }, { key: 'draft', label: 'Draft' }, { key: 'scheduled', label: 'Scheduled' },
  { key: 'sending', label: 'Sending' }, { key: 'paused', label: 'Paused' }, { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];
const SORTS = [
  { key: 'created_desc', label: 'Newest first' }, { key: 'created_asc', label: 'Oldest first' },
  { key: 'scheduled_desc', label: 'Send time (latest)' }, { key: 'name', label: 'Name A–Z' },
];

const CONFIRM = {
  pause: { title: 'Pause campaign?', message: 'Messages not yet sent wait until you resume.', label: 'Pause' },
  resume: { title: 'Resume campaign?', message: 'Remaining messages get a fresh 24-hour send window.', label: 'Resume' },
  cancel: { title: 'Cancel campaign?', message: 'Messages not yet sent are cancelled. This cannot be undone.', label: 'Cancel campaign', type: 'danger' },
};

export default function WhatsAppCampaignsPage() {
  const access = useWhatsAppAccess();
  const router = useRouter();
  const params = useSearchParams();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [scheduling, setScheduling] = useState(null);
  const [confirm, setConfirm] = useState(null); // { row, action }
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('created_desc');
  const q = useDebounce(search, 350);
  const campaigns = useGetWhatsAppWorkspaceQuery({
    resource: 'campaigns', page, page_size: 25, sort,
    ...(q ? { q } : {}), ...(status !== 'all' ? { status: [status] } : {}),
  }, { skip: !access.read, pollingInterval: 30000 });
  const [run, { isLoading }] = useWorkspaceAction();

  if (!access.read) return <NoAccess what="campaigns" />;
  const draft = editing || (params.get('new') === '1' && access.campaignEdit ? {} : null);
  const closeEditor = () => { setEditing(null); if (params.get('new')) router.replace('/whatsapp/campaigns'); };

  const rowActions = (row) => {
    const list = [{ key: 'open', label: 'Results', onClick: () => router.push(`/whatsapp/campaigns/${row.id}`) }];
    if (access.campaignEdit && row.status === 'draft') list.push({ key: 'edit', label: 'Edit', onClick: () => setEditing(row) });
    if (access.campaignSend && row.status === 'draft') list.push({ key: 'schedule', label: 'Send or schedule', onClick: () => setScheduling(row) });
    if (access.campaignSend && ['scheduled', 'sending'].includes(row.status)) list.push({ key: 'pause', label: 'Pause', onClick: () => setConfirm({ row, action: 'pause' }) });
    if (access.campaignSend && row.status === 'paused') list.push({ key: 'resume', label: 'Resume', onClick: () => setConfirm({ row, action: 'resume' }) });
    if (access.campaignEdit) list.push({ key: 'duplicate', label: 'Duplicate', onClick: () => run({ resource: `campaigns/${row.id}/duplicate` }, 'Copied as a new draft').catch(() => {}) });
    if (access.campaignSend && ['scheduled', 'sending', 'paused'].includes(row.status)) list.push({ key: 'cancel', label: 'Cancel', color: 'danger', onClick: () => setConfirm({ row, action: 'cancel' }) });
    return list;
  };

  return (
    <div className="space-y-4">
      <SectionHeader eyebrow="One-off sends" title="Campaigns"
        description="Send an approved template to a saved audience. Consent and opt-outs are checked again right before each message, and every delivery, read, click and reply is tracked."
        actions={access.campaignEdit && <Button color="primary" startContent={<Plus className="h-4 w-4" />} onPress={() => setEditing({})}>New campaign</Button>} />
      <div className="grid gap-2 sm:grid-cols-3">
        <Input aria-label="Search campaigns" placeholder="Search by name" value={search} onValueChange={(v) => { setSearch(v); setPage(1); }} />
        <Select aria-label="Filter by status" value={status} onChange={(v) => { setStatus(v || 'all'); setPage(1); }}>
          {STATUS_FILTERS.map((s) => <SelectItem key={s.key} textValue={s.label}>{s.label}</SelectItem>)}
        </Select>
        <Select aria-label="Sort campaigns" value={sort} onChange={(v) => { setSort(v || 'created_desc'); setPage(1); }}>
          {SORTS.map((s) => <SelectItem key={s.key} textValue={s.label}>{s.label}</SelectItem>)}
        </Select>
      </div>
      <DataTable data={campaigns.data?.items || []} isLoading={campaigns.isFetching && !campaigns.data} error={campaigns.error} onRetry={campaigns.refetch}
        page={page} totalPages={Math.max(1, Math.ceil((campaigns.data?.total || 0) / 25))} onPageChange={setPage}
        emptyMessage="No campaigns yet" onRowClick={(row) => router.push(`/whatsapp/campaigns/${row.id}`)}
        columns={[
          { key: 'name', label: 'Campaign', priority: 'primary', render: (row) => <div><p className="font-medium">{row.name}</p><p className="text-xs text-gray-500">{row.message?.template_name}</p></div> },
          { key: 'status', label: 'Status', render: (row) => <StatusChip value={row.status} /> },
          { key: 'audience_limit', label: 'Limit', hideBelow: 'lg', render: (row) => row.audience_limit ? `${row.audience_limit} (${row.limit_order})` : 'Everyone eligible' },
          { key: 'scheduled_at', label: 'Send time', render: (row) => (row.scheduled_at ? dateTime(row.scheduled_at) : <span className="text-gray-500">Not scheduled</span>) },
          { key: 'created_at', label: 'Created', hideBelow: 'xl', render: (row) => dateTime(row.created_at) },
        ]}
        actions={rowActions} />

      <FormModal isOpen={Boolean(draft)} onOpenChange={(open) => !open && closeEditor()} title={draft?.id ? 'Edit campaign' : 'New campaign'} size="4xl" showFooter={false}>
        {draft && <CampaignEditor key={draft.id || 'new'} campaign={draft.id ? draft : null} initialAudienceId={params.get('audience_id') || ''} onClose={closeEditor} onSaved={closeEditor}
          onScheduled={(saved, result) => router.push(`/whatsapp/campaigns/${saved.id}?scheduled=${result.recipient_count}`)} />}
      </FormModal>
      <FormModal isOpen={Boolean(scheduling)} onOpenChange={(open) => !open && setScheduling(null)} title="Schedule campaign" showFooter={false}>
        {scheduling && <ScheduleForm campaign={scheduling} onClose={() => setScheduling(null)}
          onSave={(body) => run({ resource: `campaigns/${scheduling.id}/schedule`, body }, null, { quiet: true })
            .then((r) => { router.push(`/whatsapp/campaigns/${scheduling.id}?scheduled=${r.recipient_count}`); return r; })} />}
      </FormModal>
      <ConfirmModal isOpen={Boolean(confirm)} onClose={() => setConfirm(null)} type={CONFIRM[confirm?.action]?.type || 'warning'}
        title={CONFIRM[confirm?.action]?.title} message={CONFIRM[confirm?.action]?.message} confirmLabel={CONFIRM[confirm?.action]?.label} isLoading={isLoading}
        onConfirm={async () => { try { await run({ resource: `campaigns/${confirm.row.id}/${confirm.action}` }, 'Campaign updated'); setConfirm(null); } catch { /* toast */ } }} />
    </div>
  );
}
