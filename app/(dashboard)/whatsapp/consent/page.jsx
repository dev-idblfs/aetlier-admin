'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { DataTable, EntityLink } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { KeyValue, NoAccess, SectionHeader, dateTime, label, useWhatsAppAccess } from '@/components/whatsapp/shared';

const PAGE_SIZE = 25;
const KIND_LABELS = {
  granted: 'Opted in to marketing',
  revoked: 'Marketing turned off',
  stop_all: 'Stopped all messages',
  start: 'Lifted STOP ALL',
};

function Figure({ title, value, hint, tone }) {
  return (
    <div className={`rounded-2xl border border-gray-200 p-4 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900">{value ?? 0}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

export default function WhatsAppConsentPage() {
  const access = useWhatsAppAccess();
  const hrefFor = useEntityHref();
  const [page, setPage] = useState(1);
  const summary = useGetWhatsAppWorkspaceQuery({ resource: 'consent/summary', days: 30 }, { skip: !access.audienceRead });
  const events = useGetWhatsAppWorkspaceQuery({ resource: 'consent/events', page, page_size: PAGE_SIZE }, { skip: !access.audienceRead });
  if (!access.audienceRead) return <NoAccess what="consent records" />;

  const s = summary.data || {};
  const recentSources = Object.entries(s.recent_by_source || {});

  return (
    <div className="space-y-5">
      <SectionHeader eyebrow="Who agreed to what" title="Consent"
        description="Marketing needs an explicit opt-in. Contacts switched on before opt-in existed are excluded unless the Connection page allows them. Every change below is kept with the wording the person saw." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Figure title="Opted in" value={s.marketing_opt_in} hint="Can receive campaigns and automated offers" tone="bg-emerald-50" />
        <Figure title="Legacy, not opted in" value={s.marketing_legacy_implied} hint={s.allow_legacy_marketing ? 'Allowed by workspace setting' : 'Excluded until staff allow them'} tone="bg-amber-50" />
        <Figure title="Marketing off" value={s.marketing_off} hint="Never opted in, or turned off" tone="bg-gray-50" />
        <Figure title="Stopped all" value={s.stop_all} hint="Sent STOP ALL: no messages at all" tone="bg-red-50" />
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900">Last {s.days || 30} days</h2>
          <div className="mt-3 divide-y divide-gray-100">
            {Object.entries(s.recent_by_kind || {}).map(([kind, count]) => (
              <KeyValue key={kind} label={KIND_LABELS[kind] || label(kind)}>{count}</KeyValue>
            ))}
            {!Object.keys(s.recent_by_kind || {}).length && <p className="py-2 text-sm text-gray-500">No changes in this period.</p>}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900">Where changes came from</h2>
          <div className="mt-3 divide-y divide-gray-100">
            {recentSources.map(([source, count]) => <KeyValue key={source} label={label(source)}>{count}</KeyValue>)}
            {!recentSources.length && <p className="py-2 text-sm text-gray-500">No changes in this period.</p>}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-gray-900">History</h2>
        <DataTable
          data={events.data?.items || []}
          isLoading={events.isFetching}
          error={events.error}
          onRetry={events.refetch}
          page={page}
          totalPages={Math.max(1, Math.ceil((events.data?.total || 0) / PAGE_SIZE))}
          onPageChange={setPage}
          emptyMessage="No consent changes recorded yet"
          columns={[
            { key: 'created_at', label: 'When', priority: 'primary', render: (row) => dateTime(row.created_at) },
            { key: 'phone', label: 'Number', render: (row) => <EntityLink href={hrefFor('users', row.user_id)} mono>{row.phone || '—'}</EntityLink> },
            { key: 'kind', label: 'Change', render: (row) => KIND_LABELS[row.kind] || label(row.kind) },
            { key: 'source', label: 'From', render: (row) => label(row.source) },
            { key: 'wording_version', label: 'Wording', render: (row) => row.wording_version || '—' },
          ]}
        />
      </section>
    </div>
  );
}
