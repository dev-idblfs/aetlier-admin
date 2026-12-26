'use client';

import { useEffect, useState } from 'react';
import { Button, Input, Select, SelectItem } from '@/lib/heroui';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useDebounce } from '@/hooks/useDebounce';
import { EntityLink } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import { useWorkspaceAction } from './shared';

const PAGE_SIZE = 25;
const STATUS_OPTIONS = [
  { key: 'all', label: 'Everyone matched' },
  { key: 'eligible', label: 'Will be messaged' },
  { key: 'excluded', label: 'Excluded' },
];
const STATUS_CHIP = {
  will_send: { label: 'Will receive', className: 'bg-emerald-100 text-emerald-800' },
  eligible: { label: 'Eligible, beyond limit', className: 'bg-sky-100 text-sky-800' },
  excluded: { label: 'Excluded', className: 'bg-amber-100 text-amber-900' },
};

function Count({ label, value, tone }) {
  return (
    <div className={`rounded-xl p-3 ${tone}`}>
      <dt className="text-xs font-medium text-gray-600">{label}</dt>
      <dd className="text-xl font-bold tabular-nums text-gray-900">{value ?? 0}</dd>
    </div>
  );
}

/**
 * Who would receive a message from this audience, shown while the audience is chosen.
 *
 * Give it either a saved ``audienceId`` (campaign editor) or an unsaved ``filter`` tree
 * (audience editor). ``limit`` and ``order`` mirror "send to at most N". The server runs the
 * same eligibility checks a send uses, so the numbers match what would be sent.
 */
export default function AudiencePreviewPanel({ audienceId, filter, limit, order = 'newest', enabled = true, onCounts, hint }) {
  const hrefFor = useEntityHref();
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounce(search.trim(), 350);
  const filterKey = useDebounce(filter ? JSON.stringify(filter) : '', 400);
  const limitKey = useDebounce(limit ? String(limit) : '', 400);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [run, { isLoading }] = useWorkspaceAction();
  const live = enabled && Boolean(audienceId || filter?.rules?.length);

  useEffect(() => {
    if (!live) { setData(null); setError(''); return undefined; }
    let cancelled = false;
    setError('');
    run({
      resource: 'audiences/preview',
      body: {
        ...(audienceId ? { audience_id: audienceId } : { filter }),
        ...(limitKey ? { limit: Number(limitKey) } : {}),
        limit_order: order,
        status,
        ...(query ? { q: query } : {}),
        page,
        page_size: PAGE_SIZE,
      },
    }, null, { quiet: true })
      .then((result) => {
        if (cancelled) return;
        setData(result);
        onCounts?.(result);
      })
      .catch((e) => { if (!cancelled) setError(getApiErrorMessage(e, 'Could not preview this audience')); });
    return () => { cancelled = true; };
    // ``filter`` is represented by ``filterKey`` so the request waits for typing to settle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, audienceId, filterKey, limitKey, order, status, query, page]);

  if (!live) {
    return <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">{hint || 'Choose an audience to see who will receive this.'}</p>;
  }

  const total = data?.members?.total || 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const items = data?.members?.items || [];

  return (
    <section aria-label="Audience preview" className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-gray-900">Who will receive this</h3>
          <p className="text-sm text-gray-500">Checked now against consent, opt-outs, phone verification and staff takeover.</p>
        </div>
        {isLoading && <span role="status" className="text-xs text-gray-500">Checking…</span>}
      </header>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {data && (
        <>
          <dl aria-live="polite" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Count label="Matching" value={data.matched} tone="bg-gray-50" />
            <Count label="Will receive" value={data.will_send} tone="bg-emerald-50" />
            <Count label="Eligible" value={data.eligible} tone="bg-sky-50" />
            <Count label="Excluded" value={data.excluded} tone="bg-amber-50" />
          </dl>

          {data.capped && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This audience has more than 10,000 contacts. Narrow it with filters, or set a send limit.</p>
          )}
          {data.random_pick && (
            <p className="text-xs text-gray-500">Random sample: the contacts are drawn when the campaign is sent, so this list shows who is eligible.</p>
          )}

          {Object.keys(data.reasons || {}).length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Why people are excluded">
              {Object.entries(data.reasons).map(([reason, count]) => (
                <button key={reason} type="button" onClick={() => { setStatus('excluded'); setPage(1); }}
                  className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">
                  {count} · {reason}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
            <Input aria-label="Search people" placeholder="Search name, email or phone" size="sm" value={search}
              onValueChange={(value) => { setSearch(value); setPage(1); }} />
            <Select aria-label="Show people" size="sm" value={status}
              onChange={(value) => { setStatus(value || 'all'); setPage(1); }}>
              {STATUS_OPTIONS.map((option) => <SelectItem key={option.key} textValue={option.label}>{option.label}</SelectItem>)}
            </Select>
          </div>

          {total === 0 ? (
            <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              {search || status !== 'all' ? 'Nobody matches these filters.' : 'Nobody in this audience right now. Check the filters, or add contacts.'}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100">
              <table className="min-w-full divide-y divide-gray-100 text-sm" aria-label="People in this audience">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Name</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Phone</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Status</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {items.map((member) => {
                    const chip = STATUS_CHIP[member.status] || STATUS_CHIP.excluded;
                    return (
                      <tr key={member.id}>
                        <td className="px-3 py-2"><EntityLink href={hrefFor('users', member.id)}>{member.name || 'No name'}</EntityLink></td>
                        <td className="px-3 py-2 font-mono text-xs text-gray-600">{member.phone || '—'}</td>
                        <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${chip.className}`}>{chip.label}</span></td>
                        <td className="px-3 py-2 text-gray-600">{member.reason || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>Page {page} of {pages} · {total} people</span>
              <div className="flex gap-2">
                <Button size="sm" variant="flat" isDisabled={page <= 1} onPress={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button size="sm" variant="flat" isDisabled={page >= pages} onPress={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
