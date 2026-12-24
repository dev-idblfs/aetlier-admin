/** Brand profile, provisioning runs and a retry. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { Alert, SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { formatDateTime, humanize } from '@/features/platform/format';
import {
  useGetPlatformProvisioningRunsQuery,
  useRetryPlatformProvisioningMutation,
  useUpdatePlatformBrandProfileMutation,
} from '@/redux/services/api';
import BrandProfileForm from './BrandProfileForm';

const PROFILE_FIELDS = [
  ['Legal name', 'legal_name'], ['Trade name', 'trade_name'], ['Slug', 'slug'], ['Schema', 'schema_name'],
  ['GSTIN', 'gstin'], ['PAN', 'pan'], ['State code', 'state_code'], ['Business address', 'billing_address'],
  ['Billing email', 'billing_email'], ['Billing phone', 'billing_phone'], ['Admin email', 'admin_email'],
  ['Admin name', 'admin_name'],
];

const RUN_BADGE = { succeeded: 'active', failed: 'cancelled', running: 'pending' };

export default function BrandOverviewTab({ brand }) {
  const { data: runs = [], error, isLoading } = useGetPlatformProvisioningRunsQuery(brand.id);
  const [editing, setEditing] = useState(false);
  const [retry, { isLoading: retrying, error: retryError }] = useRetryPlatformProvisioningMutation();
  const [updateProfile, { isLoading: saving, error: saveError }] = useUpdatePlatformBrandProfileMutation();

  const saveProfile = async (changed) => {
    if (Object.keys(changed).length === 0) {
      setEditing(false);
      return;
    }
    try {
      const saved = await updateProfile({ brandId: brand.id, ...changed }).unwrap();
      // A backend without PAN on this endpoint ignores it silently; say so.
      if ('pan' in changed && saved.pan !== changed.pan) {
        toast.error('PAN was not saved. The API needs to be updated.');
        return;
      }
      toast.success('Profile saved');
      setEditing(false);
    } catch {
      // shown inline from saveError
    }
  };

  const handleRetry = async () => {
    try {
      await retry(brand.id).unwrap();
      toast.success('Provisioning retry started');
    } catch {
      // shown inline from retryError
    }
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Profile"
        headerAction={!editing && <Button size="sm" variant="secondary" onPress={() => setEditing(true)}>Edit profile</Button>}
      >
        {editing ? (
          <BrandProfileForm
            profile={brand}
            onSave={saveProfile}
            onCancel={() => setEditing(false)}
            isSaving={saving}
            error={saveError}
          />
        ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {PROFILE_FIELDS.map(([label, key]) => (
            <div key={key}>
              <dt className="text-xs text-gray-500">{label}</dt>
              <dd className="text-sm text-gray-900 break-words">{brand[key] || '—'}</dd>
            </div>
          ))}
        </dl>
        )}
      </SectionCard>

      <SectionCard
        title="Provisioning"
        description="Creates the brand schema, seeds defaults and the first admin. Retry resumes after the last finished step."
        headerAction={<Button size="sm" variant="secondary" isLoading={retrying} onPress={handleRetry}>Retry provisioning</Button>}
      >
        <ApiErrorNotice error={retryError || error} title="Provisioning" />
        {isLoading && <p className="text-sm text-gray-500">Loading runs…</p>}
        {!isLoading && runs.length === 0 && <p className="text-sm text-gray-500">No provisioning runs yet.</p>}
        <ul className="space-y-3">
          {runs.map((run) => (
            <li key={run.id} className="rounded-lg border border-gray-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={RUN_BADGE[run.status] || run.status} label={humanize(run.status)} />
                <span className="text-xs text-gray-500">{formatDateTime(run.started_at)}</span>
              </div>
              <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm">
                {run.steps.map((step) => (
                  <li key={step.key} className="flex justify-between gap-2">
                    <span className="text-gray-700">{humanize(step.key)}</span>
                    <span className={step.status === 'failed' ? 'text-danger-600' : 'text-gray-500'}>{humanize(step.status)}</span>
                  </li>
                ))}
              </ul>
              {run.error && <Alert variant="danger" title="Run failed" message={run.error} className="mt-2" />}
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
