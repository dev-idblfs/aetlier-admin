'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input } from '@/lib/heroui';
import { ConfirmModal, DataTable } from '@/components/ui';
import { Plus, RefreshCw } from '@/lib/icons';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { NoAccess, SectionHeader, StatusChip, dateTime, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const bodyOf = (row) => (row.components || []).find((c) => c.type === 'BODY')?.text || row.body_text || '—';

export default function WhatsAppTemplatesPage() {
  const access = useWhatsAppAccess();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [removing, setRemoving] = useState(null);
  const templates = useGetWhatsAppWorkspaceQuery({ resource: 'templates' }, { skip: !access.templateRead });
  const [run, { isLoading }] = useWorkspaceAction();
  if (!access.templateRead) return <NoAccess what="templates" />;

  const items = (templates.data?.items || []).filter((t) => !search || t.name.includes(search.toLowerCase()) || bodyOf(t).toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="space-y-4">
      <SectionHeader eyebrow="Meta-approved messages" title="Templates"
        description="Messages that start a conversation (campaigns, automations, or replies after 24 hours) must use a template Meta has approved. Approval usually takes minutes, sometimes up to a day."
        actions={access.templateManage && <>
          <Button variant="flat" startContent={<RefreshCw className="h-4 w-4" />} isLoading={isLoading}
            onPress={() => run({ resource: 'templates/sync' }, 'Templates refreshed from Meta').catch(() => {})}>Sync from Meta</Button>
          <Button color="primary" startContent={<Plus className="h-4 w-4" />} onPress={() => router.push('/whatsapp/templates/new')}>New template</Button>
        </>} />
      <div className="max-w-sm"><Input aria-label="Search templates" placeholder="Search templates" value={search} onValueChange={setSearch} /></div>
      <DataTable data={items} isLoading={templates.isFetching} error={templates.error} onRetry={templates.refetch}
        bulkActions={access.templateManage ? [{ key: 'delete', label: 'Delete', danger: true,
          run: (row) => run({ resource: `templates/${row.id}`, method: 'DELETE' }, null, { quiet: true }),
          confirm: 'Each template is deleted in Meta for every language. Campaigns and automations using it will stop sending it.' }] : []}
        emptyMessage="No templates yet. Create one, or sync the ones already in Meta."
        columns={[
          { key: 'name', label: 'Template', priority: 'primary', render: (row) => <span className="font-medium">{row.name} <span className="text-xs text-gray-500">{row.language}</span></span> },
          { key: 'category', label: 'Category', render: (row) => <span className="capitalize">{row.category?.toLowerCase()}</span> },
          { key: 'status', label: 'Status', render: (row) => <div className="space-y-1"><StatusChip value={row.status} />{row.rejected_reason && row.status === 'REJECTED' && <p className="text-xs text-danger-600">{row.rejected_reason}</p>}</div> },
          { key: 'quality_score', label: 'Quality', render: (row) => row.quality_score ? <StatusChip value={row.quality_score} color={{ GREEN: 'success', YELLOW: 'warning', RED: 'danger' }[row.quality_score]} /> : '—' },
          { key: 'body', label: 'Message', hideBelow: 'xl', render: (row) => <span className="line-clamp-2 text-sm text-gray-600">{bodyOf(row)}</span> },
          { key: 'updated_at', label: 'Updated', hideBelow: 'xl', render: (row) => dateTime(row.updated_at) },
        ]}
        actions={(row) => access.templateManage ? [
          ...(row.editable ? [{ key: 'edit', label: row.status === 'REJECTED' ? 'Fix and resubmit' : 'Edit', onClick: () => router.push(`/whatsapp/templates/${row.id}`) }] : []),
          { key: 'copy', label: 'Duplicate as new', onClick: () => router.push(`/whatsapp/templates/new?from=${row.id}`) },
          { key: 'delete', label: 'Delete', color: 'danger', onClick: () => setRemoving(row) },
        ] : []} />
      <ConfirmModal isOpen={Boolean(removing)} onClose={() => setRemoving(null)} type="danger" title="Delete template?"
        message={`“${removing?.name}” is deleted in Meta for every language. Campaigns and automations using it will stop sending it.`}
        confirmLabel="Delete" isLoading={isLoading}
        onConfirm={async () => { try { await run({ resource: `templates/${removing.id}`, method: 'DELETE' }, 'Template deleted'); setRemoving(null); } catch { /* toast shown */ } }} />
    </div>
  );
}
