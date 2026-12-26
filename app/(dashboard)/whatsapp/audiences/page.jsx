'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input, Select, SelectItem } from '@/lib/heroui';
import { ConfirmModal, DataTable, FormModal } from '@/components/ui';
import { Plus } from '@/lib/icons';
import { useDebounce } from '@/hooks/useDebounce';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import AudienceEditor from '@/components/whatsapp/AudienceEditor';
import AudienceMembers from '@/components/whatsapp/AudienceMembers';
import { NoAccess, SectionHeader, dateTime, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const KIND_LABELS = { segment: 'Filter segment', engagement: 'Engagement segment', static: 'List' };
const KIND_FILTERS = [{ key: '', label: 'All types' }, { key: 'segment', label: 'Filter segments' }, { key: 'engagement', label: 'Engagement segments' }, { key: 'static', label: 'Lists' }];
const AUDIENCE_SORTS = [{ key: 'updated', label: 'Recently updated' }, { key: 'count', label: 'Most contacts' }, { key: 'name', label: 'Name A–Z' }];

export default function WhatsAppAudiencesPage() {
  const access = useWhatsAppAccess();
  const router = useRouter();
  const deepLinkedId = useSearchParams().get('audience');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('');
  const [sort, setSort] = useState('updated');
  const [editing, setEditing] = useState(null); // {} for new
  const [viewing, setViewing] = useState(undefined);
  const [archiving, setArchiving] = useState(null);
  const q = useDebounce(search, 350);
  const audiences = useGetWhatsAppWorkspaceQuery({ resource: 'audiences', page, page_size: 25, sort, ...(kind ? { kind } : {}), ...(q ? { q } : {}) },
    { skip: !access.audienceRead, pollingInterval: 60000 });
  const [run, { isLoading }] = useWorkspaceAction();
  // ?audience=<id> deep-links straight to an audience's members (used from campaign pages).
  const deepMatch = deepLinkedId ? (audiences.data?.items || []).find((a) => a.id === deepLinkedId) : null;
  const shownAudience = viewing === undefined ? deepMatch : viewing;
  if (!access.audienceRead) return <NoAccess what="audiences" />;

  return (
    <div className="space-y-4">
      <SectionHeader eyebrow="Who gets your messages" title="Audiences"
        description="Segments update themselves from filters (lead status, visits, payments, WhatsApp engagement). Lists are fixed: pick contacts or import a CSV. Only contacts with a verified phone and marketing consent are messaged."
        actions={access.audienceManage && <Button color="primary" startContent={<Plus className="h-4 w-4" />} onPress={() => setEditing({})}>New audience</Button>} />
      <div className="grid gap-2 sm:grid-cols-3">
        <Input aria-label="Search audiences" placeholder="Search audiences" value={search} onValueChange={(v) => { setSearch(v); setPage(1); }} />
        <Select aria-label="Filter by type" value={kind} onChange={(v) => { setKind(v || ''); setPage(1); }}>
          {KIND_FILTERS.map((k) => <SelectItem key={k.key} textValue={k.label}>{k.label}</SelectItem>)}
        </Select>
        <Select aria-label="Sort audiences" value={sort} onChange={(v) => { setSort(v || 'updated'); setPage(1); }}>
          {AUDIENCE_SORTS.map((s) => <SelectItem key={s.key} textValue={s.label}>{s.label}</SelectItem>)}
        </Select>
      </div>
      <DataTable data={audiences.data?.items || []} isLoading={audiences.isFetching} error={audiences.error} onRetry={audiences.refetch}
        page={page} totalPages={Math.max(1, Math.ceil((audiences.data?.total || 0) / 25))} onPageChange={setPage}
        emptyMessage={search || kind ? 'No audiences match — clear the search or type filter.' : 'No audiences yet'} onRowClick={(row) => setViewing(row)}
        columns={[
          { key: 'name', label: 'Audience', priority: 'primary', render: (row) => <div><p className="font-medium">{row.name}</p>{row.description && <p className="text-xs text-gray-500">{row.description}</p>}</div> },
          { key: 'kind', label: 'Type', render: (row) => KIND_LABELS[row.kind] || row.kind },
          { key: 'cached_count', label: 'Contacts', render: (row) => row.cached_count ?? '—' },
          { key: 'refreshed_at', label: 'Counted', hideBelow: 'xl', render: (row) => dateTime(row.refreshed_at) },
        ]}
        bulkActions={access.audienceManage ? [{ key: 'archive', label: 'Archive', danger: true,
          run: (row) => run({ resource: `audiences/${row.id}`, method: 'DELETE' }, null, { quiet: true }),
          confirm: 'Scheduled campaigns that use them keep their recipients; they disappear from pickers.' }] : []}
        actions={(row) => [
          ...(access.campaignEdit ? [{ key: 'campaign', label: 'Use in a campaign', onClick: () => router.push(`/whatsapp/campaigns?new=1&audience_id=${row.id}`) }] : []),
          { key: 'view', label: row.kind === 'static' ? 'Members and import' : 'Who matches', onClick: () => setViewing(row) },
          ...(access.audienceManage ? [
            { key: 'edit', label: 'Edit', onClick: () => setEditing(row) },
            { key: 'archive', label: 'Archive', color: 'danger', onClick: () => setArchiving(row) },
          ] : []),
        ]} />

      <FormModal isOpen={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)} title={editing?.id ? 'Edit audience' : 'New audience'} size="4xl" showFooter={false}>
        {editing && <AudienceEditor key={editing.id || 'new'} audience={editing.id ? editing : null} onClose={() => setEditing(null)}
          onSaved={(saved) => { setEditing(null); if (saved.kind === 'static' && !editing.id) setViewing(saved); }} />}
      </FormModal>
      <FormModal isOpen={Boolean(shownAudience)} onOpenChange={(open) => !open && setViewing(null)} title={shownAudience?.name} size="5xl" showFooter={false}>
        {shownAudience && <AudienceMembers audience={shownAudience} canManage={access.audienceManage} />}
      </FormModal>
      <ConfirmModal isOpen={Boolean(archiving)} onClose={() => setArchiving(null)} type="danger" title="Archive audience?"
        message="Scheduled campaigns that use it keep their recipients; it disappears from pickers." confirmLabel="Archive" isLoading={isLoading}
        onConfirm={async () => { try { await run({ resource: `audiences/${archiving.id}`, method: 'DELETE' }, 'Audience archived'); setArchiving(null); } catch { /* toast */ } }} />
    </div>
  );
}
