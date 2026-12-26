'use client';

import { useState } from 'react';
import { Button, Input, Select, SelectItem, Textarea } from '@/lib/heroui';
import { Users } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { firstIssue, whatsappAudienceSchema } from '@/lib/validation/whatsapp';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import FilterBuilder, { emptyGroup } from './FilterBuilder';
import AudiencePreviewPanel from './AudiencePreviewPanel';
import { useWorkspaceAction } from './shared';

export function AudiencePreview({ result }) {
  if (!result) return null;
  return (
    <div role="status" className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <p className="font-semibold text-emerald-900">
        {result.will_send ?? result.eligible} will receive it · {result.eligible} eligible of {result.matched} matching contacts
      </p>
      {Object.keys(result.reasons || {}).length > 0 && (
        <ul className="list-disc pl-5 text-emerald-900">
          {Object.entries(result.reasons).map(([reason, count]) => <li key={reason}>{count} excluded: {reason}</li>)}
        </ul>
      )}
      {result.sample?.length > 0 && <p className="text-emerald-800">For example: {result.sample.slice(0, 6).map((s) => s.name || s.phone).join(', ')}{result.sample.length > 6 ? '…' : ''}</p>}
    </div>
  );
}

/** Create or edit an audience. Segments get a filter builder with a live eligibility preview. */
export default function AudienceEditor({ audience, initialKind, onSaved, onClose }) {
  const [form, setForm] = useState({
    name: audience?.name || '', kind: audience?.kind || initialKind || 'segment', description: audience?.description || '',
    filter: audience?.filter || emptyGroup(),
  });
  const [error, setError] = useState('');
  const fields = useGetWhatsAppWorkspaceQuery({ resource: 'audiences/fields' });
  const [run, { isLoading }] = useWorkspaceAction();
  const catalog = (fields.data?.items || []).filter((f) => form.kind !== 'engagement' || f.group === 'WhatsApp');
  const isStatic = form.kind === 'static';

  const save = async () => {
    const problem = firstIssue(whatsappAudienceSchema.safeParse(form)) || (!isStatic && !form.filter.rules.length ? 'Add at least one condition' : null);
    if (problem) return setError(problem);
    try {
      const body = { name: form.name, kind: form.kind, description: form.description || null, ...(isStatic ? {} : { filter: form.filter }) };
      const saved = await run(audience ? { resource: `audiences/${audience.id}`, method: 'PUT', body } : { resource: 'audiences', body },
        'Audience saved', { quiet: true });
      onSaved?.(saved);
    } catch (e) { setError(getApiErrorMessage(e, 'Could not save audience')); }
  };

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" value={form.name} onValueChange={(name) => setForm((f) => ({ ...f, name }))} />
        <Select label="Type" value={form.kind} isDisabled={Boolean(audience)} onChange={(kind) => setForm((f) => ({ ...f, kind }))}>
          <SelectItem key="segment">Filter segment (updates itself)</SelectItem>
          <SelectItem key="engagement">Engagement segment (WhatsApp behaviour)</SelectItem>
          <SelectItem key="static">List (hand-picked or CSV)</SelectItem>
        </Select>
      </div>
      <Textarea label="Description (optional)" minRows={2} value={form.description} onValueChange={(description) => setForm((f) => ({ ...f, description }))} />
      {isStatic ? (
        <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600"><Users className="mr-1 inline h-4 w-4" /> Save the list, then add contacts by searching or importing a CSV.</p>
      ) : (
        <>
          <FilterBuilder value={form.filter} fields={catalog} onChange={(filter) => setForm((f) => ({ ...f, filter }))} />
          <AudiencePreviewPanel filter={form.filter} hint="Add a condition to see who matches." />
        </>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>button]:min-h-11 [&>button]:w-full sm:[&>button]:w-auto">
        <Button variant="flat" onPress={onClose}>Cancel</Button>
        <Button color="primary" onPress={save} isLoading={isLoading}>Save audience</Button>
      </div>
    </div>
  );
}
