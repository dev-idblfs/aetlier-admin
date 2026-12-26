'use client';

import { useRef, useState } from 'react';
import { Button, Checkbox, Input } from '@/lib/heroui';
import { DataTable, EntityLink } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import { Search, Upload } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useDebounce } from '@/hooks/useDebounce';
import { useGetUsersQuery, useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { AudiencePreview } from './AudienceEditor';
import { useWorkspaceAction } from './shared';

function ContactPicker({ audienceId, onAdded }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState([]);
  const debounced = useDebounce(query, 350);
  const users = useGetUsersQuery({ q: debounced, limit: 20 }, { skip: debounced.trim().length < 2 });
  const [run, { isLoading }] = useWorkspaceAction();
  const list = Array.isArray(users.data) ? users.data : users.data?.users || [];
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const add = async () => {
    try {
      const result = await run({ resource: `audiences/${audienceId}/members`, body: { user_ids: picked } }, null);
      setPicked([]);
      onAdded?.(result.added);
    } catch { /* toast shown */ }
  };
  return (
    <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
      <h3 className="font-semibold text-gray-900">Add contacts</h3>
      <Input aria-label="Search contacts" placeholder="Search by name, email or phone" value={query} onValueChange={setQuery}
        startContent={<Search className="h-4 w-4 text-gray-400" />} />
      {debounced.trim().length >= 2 && (
        <ul className="max-h-64 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-100">
          {users.isFetching && <li className="p-3 text-sm text-gray-500">Searching…</li>}
          {!users.isFetching && list.length === 0 && <li className="p-3 text-sm text-gray-500">No matching contacts.</li>}
          {list.map((user) => (
            <li key={user.id} className="p-2">
              <Checkbox isSelected={picked.includes(user.id)} onValueChange={() => toggle(user.id)}>
                <span className="text-sm">{user.name || user.email} <span className="text-gray-500">{user.phone || 'no phone'}</span></span>
              </Checkbox>
            </li>
          ))}
        </ul>
      )}
      <Button color="primary" size="sm" isDisabled={!picked.length} isLoading={isLoading} onPress={add}>Add {picked.length || ''} to list</Button>
    </section>
  );
}

function CsvImport({ audienceId, onCommitted }) {
  const fileRef = useRef(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [run, { isLoading }] = useWorkspaceAction();
  const upload = async (file) => {
    if (!file) return;
    const data = new FormData();
    data.append('file', file);
    setError('');
    try { setReport(await run({ resource: `audiences/${audienceId}/imports`, body: data }, null, { quiet: true })); }
    catch (e) { setError(getApiErrorMessage(e, 'Could not read this CSV')); }
    if (fileRef.current) fileRef.current.value = '';
  };
  const commit = async () => {
    try {
      const result = await run({ resource: `audiences/${audienceId}/imports/${report.import_id}/commit` }, 'Contacts added');
      setReport(null);
      onCommitted?.(result);
    } catch { /* toast shown */ }
  };
  const counts = report?.counts || {};
  return (
    <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
      <h3 className="font-semibold text-gray-900">Import a CSV</h3>
      <p className="text-sm text-gray-600">A column named <code>phone</code> (or mobile / whatsapp). Numbers are matched to existing accounts. Unknown numbers are never messaged because they have no consent.</p>
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" aria-label="Choose CSV file" onChange={(e) => upload(e.target.files?.[0])} />
      <Button variant="flat" size="sm" className="min-h-11 sm:min-h-8" startContent={<Upload className="h-4 w-4" />} isLoading={isLoading && !report} onPress={() => fileRef.current?.click()}>Choose CSV</Button>
      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      {report && (
        <div className="space-y-2 rounded-xl bg-gray-50 p-3 text-sm" role="status">
          <p><strong>{counts.matched}</strong> matched · {counts.unmatched} without an account · {counts.ambiguous} shared numbers · {counts.invalid} invalid · {counts.duplicate} duplicates</p>
          {report.issues?.length > 0 && (
            <details><summary className="cursor-pointer text-gray-700">Rows that will be skipped</summary>
              <ul className="mt-2 max-h-40 overflow-y-auto text-xs text-gray-600">{report.issues.map((i) => <li key={`${i.line}-${i.phone}`}>Line {i.line}: {i.phone} — {i.issue}</li>)}</ul>
            </details>
          )}
          <div className="flex gap-2">
            <Button size="sm" color="primary" isDisabled={!counts.matched} isLoading={isLoading} onPress={commit}>Add {counts.matched} contacts</Button>
            <Button size="sm" variant="flat" onPress={() => setReport(null)}>Discard</Button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Members of one audience; static lists can be edited here. */
export default function AudienceMembers({ audience, canManage }) {
  const hrefFor = useEntityHref();
  const [page, setPage] = useState(1);
  const members = useGetWhatsAppWorkspaceQuery({ resource: `audiences/${audience.id}/members`, page, page_size: 25 });
  const [preview, setPreview] = useState(null);
  const [run, { isLoading }] = useWorkspaceAction();
  const isStatic = audience.kind === 'static';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="flat" isLoading={isLoading}
          onPress={async () => { try { setPreview(await run({ resource: 'audiences/preview', body: { audience_id: audience.id } }, null)); } catch { /* toast */ } }}>
          Check eligibility now
        </Button>
      </div>
      <AudiencePreview result={preview} />
      {isStatic && canManage && <div className="grid gap-4 lg:grid-cols-2"><ContactPicker audienceId={audience.id} /><CsvImport audienceId={audience.id} /></div>}
      <DataTable data={members.data?.items || []} isLoading={members.isFetching} error={members.error} onRetry={members.refetch}
        page={page} totalPages={Math.max(1, Math.ceil((members.data?.total || 0) / 25))} onPageChange={setPage}
        emptyMessage={isStatic ? 'This list is empty' : 'Nobody matches these filters right now'}
        columns={[
          { key: 'name', label: 'Contact', priority: 'primary', render: (row) => <EntityLink href={hrefFor('users', row.id)}>{row.name || row.email || '—'}</EntityLink> },
          { key: 'phone', label: 'Phone' },
          { key: 'user_type', label: 'Type', render: (row) => <span className="capitalize">{String(row.user_type || '').toLowerCase()}</span> },
          { key: 'eligibility', label: 'Can receive', render: (row) => row.eligibility === 'eligible' ? <span className="text-emerald-700">Yes</span> : <span className="text-gray-500">{row.eligibility}</span> },
        ]}
        bulkActions={isStatic && canManage ? [{ key: 'remove', label: 'Remove from list', danger: true,
          run: (row) => run({ resource: `audiences/${audience.id}/members/${row.id}`, method: 'DELETE' }, null, { quiet: true }),
          confirm: 'They stay as contacts but leave this list.' }] : []}
        actions={(row) => isStatic && canManage ? [{ key: 'remove', label: 'Remove from list', color: 'danger',
          onClick: () => run({ resource: `audiences/${audience.id}/members/${row.id}`, method: 'DELETE' }, 'Removed').catch(() => {}) }] : []} />
    </div>
  );
}
