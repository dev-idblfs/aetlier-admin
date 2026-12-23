/** Domains a brand's admin, web and API hosts are registered under. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { humanize } from '@/features/platform/format';
import {
  useAddPlatformDomainMutation,
  useDeletePlatformDomainMutation,
  useGetPlatformDomainsQuery,
} from '@/redux/services/api';

const KIND_OPTIONS = [
  { value: 'admin', label: 'Admin' },
  { value: 'web', label: 'Website' },
  { value: 'api', label: 'API' },
];

export default function BrandDomainsTab({ brandId }) {
  const { data: domains = [], error, isLoading } = useGetPlatformDomainsQuery(brandId);
  const [addDomain, addState] = useAddPlatformDomainMutation();
  const [removeDomain, removeState] = useDeletePlatformDomainMutation();
  const [host, setHost] = useState('');
  const [kind, setKind] = useState('admin');
  const [isPrimary, setIsPrimary] = useState(false);

  const handleAdd = async () => {
    try {
      await addDomain({ brandId, host: host.trim().toLowerCase(), kind, is_primary: isPrimary }).unwrap();
      toast.success('Domain added');
      setHost('');
      setIsPrimary(false);
    } catch {
      // shown inline from addState.error
    }
  };

  const handleRemove = async (domainId) => {
    try {
      await removeDomain({ brandId, domainId }).unwrap();
      toast.success('Domain removed');
    } catch {
      // shown inline from removeState.error
    }
  };

  return (
    <div className="space-y-4">
      <SectionCard title="Registered domains" description="The brand's admin host resolves to this workspace. Website origins are added here for CORS.">
        <ApiErrorNotice error={error || removeState.error} title="Domains" />
        {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
        {!isLoading && domains.length === 0 && <p className="text-sm text-gray-500">No domains yet.</p>}
        <ul className="divide-y divide-gray-100">
          {domains.map((domain) => (
            <li key={domain.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 break-all">{domain.host}</p>
                <p className="text-xs text-gray-500">{humanize(domain.kind)}{domain.is_primary ? ' · primary' : ''}</p>
              </div>
              <Button size="sm" variant="secondary" color="danger" isLoading={removeState.isLoading} onPress={() => handleRemove(domain.id)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Add domain">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3 items-end">
          <Input label="Host" placeholder="demo.admin.aetlier.com" value={host} onValueChange={setHost} />
          <SimpleSelect label="Kind" value={kind} onChange={setKind} options={KIND_OPTIONS} />
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={isPrimary} onChange={(event) => setIsPrimary(event.target.checked)} />
          Primary for this kind
        </label>
        <div className="mt-3">
          <Button color="primary" isLoading={addState.isLoading} isDisabled={!host.trim() || !kind} onPress={handleAdd}>Add domain</Button>
        </div>
        <ApiErrorNotice error={addState.error} title="Domain not added" className="mt-3" />
      </SectionCard>
    </div>
  );
}
