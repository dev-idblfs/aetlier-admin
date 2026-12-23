/** Plan and billing for one brand: subscription, entitlement overrides, usage and credential grants. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import {
  BILLING_CYCLE_OPTIONS,
  CREDENTIAL_CAPABILITY_OPTIONS,
  LIMIT_KEYS,
  MODULE_KEYS,
  SUBSCRIPTION_STATUS_OPTIONS,
} from '@/features/platform/constants';
import { formatDate, humanize } from '@/features/platform/format';
import {
  useDeletePlatformGrantMutation,
  useDeletePlatformOverrideMutation,
  useGetPlatformGrantsQuery,
  useGetPlatformOverridesQuery,
  useGetPlatformPlansQuery,
  useGetPlatformSubscriptionQuery,
  useGetPlatformUsageQuery,
  usePutPlatformGrantMutation,
  usePutPlatformOverrideMutation,
  usePutPlatformSubscriptionMutation,
} from '@/redux/services/api';

/** API returns 404 subscription_not_found when the brand has none yet. */
function SubscriptionCard({ brandId }) {
  const { data: sub, error, isLoading } = useGetPlatformSubscriptionQuery(brandId);
  const { data: plans = [] } = useGetPlatformPlansQuery();
  const [saveSubscription, saveState] = usePutPlatformSubscriptionMutation();
  const [planCode, setPlanCode] = useState('');
  const [cycle, setCycle] = useState('monthly');
  const [status, setStatus] = useState('trial');
  const [periodEnd, setPeriodEnd] = useState('');

  const planById = Object.fromEntries(plans.map((plan) => [plan.id, plan]));
  const currentPlan = sub ? planById[sub.plan_id] : null;
  const hasNoSubscription = error?.status === 404;

  const handleSave = async () => {
    try {
      await saveSubscription({
        brandId,
        plan_code: planCode || currentPlan?.code,
        billing_cycle: cycle,
        status,
        ...(periodEnd ? { current_period_end: new Date(`${periodEnd}T23:59:59`).toISOString() } : {}),
      }).unwrap();
      toast.success('Subscription saved');
    } catch {
      // shown inline from saveState.error
    }
  };

  return (
    <SectionCard
      title="Subscription"
      description={sub ? `${currentPlan?.name || 'Plan'} · ${humanize(sub.billing_cycle)} · renews ${formatDate(sub.current_period_end)}` : 'No subscription yet. Choose a plan to start billing.'}
      headerAction={sub ? <StatusBadge status={sub.status === 'active' ? 'active' : 'pending'} label={humanize(sub.status)} /> : null}
    >
      {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
      {error && !hasNoSubscription && <ApiErrorNotice error={error} title="Subscription" />}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SimpleSelect label="Plan" value={planCode || currentPlan?.code || ''} onChange={setPlanCode}
          options={plans.map((plan) => ({ value: plan.code, label: `${plan.name} (${plan.code})` }))} placeholder="Select a plan" />
        <SimpleSelect label="Billing cycle" value={cycle} onChange={setCycle} options={BILLING_CYCLE_OPTIONS} />
        <SimpleSelect label="Status" value={status} onChange={setStatus} options={SUBSCRIPTION_STATUS_OPTIONS} />
        <Input label="Period ends" type="date" value={periodEnd} onValueChange={setPeriodEnd} />
      </div>
      <div className="mt-3">
        <Button color="primary" isLoading={saveState.isLoading} isDisabled={!(planCode || currentPlan?.code)} onPress={handleSave}>Save subscription</Button>
      </div>
      <ApiErrorNotice error={saveState.error} title="Subscription not saved" className="mt-3" />
    </SectionCard>
  );
}

function OverridesCard({ brandId }) {
  const { data: overrides = [], error } = useGetPlatformOverridesQuery(brandId);
  const [putOverride, putState] = usePutPlatformOverrideMutation();
  const [deleteOverride, deleteState] = useDeletePlatformOverrideMutation();
  const [key, setKey] = useState('');
  const [value, setValue] = useState('true');
  const [note, setNote] = useState('');
  const isModule = MODULE_KEYS.includes(key);

  const parsedValue = () => {
    if (isModule) return value === 'true';
    if (value.trim() === '' || value === 'unlimited') return null;
    return Number.parseInt(value, 10);
  };

  const handleSave = async () => {
    try {
      await putOverride({ brandId, key, value: parsedValue(), note: note.trim() || undefined }).unwrap();
      toast.success('Override saved');
      setNote('');
    } catch {
      // shown inline from putState.error
    }
  };

  const handleDelete = async (overrideKey) => {
    try {
      await deleteOverride({ brandId, key: overrideKey }).unwrap();
      toast.success('Override removed');
    } catch {
      // shown inline from deleteState.error
    }
  };

  const keyOptions = [...MODULE_KEYS, ...LIMIT_KEYS].map((item) => ({ value: item, label: humanize(item) }));
  const valueOptions = isModule
    ? [{ value: 'true', label: 'Included' }, { value: 'false', label: 'Excluded' }]
    : null;

  return (
    <SectionCard title="Entitlement overrides" description="Adjust one module or limit for this brand, on top of its plan.">
      <ApiErrorNotice error={error || deleteState.error} title="Overrides" />
      <ul className="divide-y divide-gray-100">
        {overrides.length === 0 && <li className="py-2 text-sm text-gray-500">No overrides.</li>}
        {overrides.map((row) => (
          <li key={row.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p className="text-sm font-medium text-gray-900">{humanize(row.key)}: {row.value === null ? 'Unlimited' : String(row.value === true ? 'Included' : row.value === false ? 'Excluded' : row.value)}</p>
              {row.note && <p className="text-xs text-gray-500">{row.note}</p>}
            </div>
            <Button size="sm" variant="secondary" color="danger" isLoading={deleteState.isLoading} onPress={() => handleDelete(row.key)}>Remove</Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <SimpleSelect label="Key" value={key} onChange={(next) => { setKey(next); setValue(MODULE_KEYS.includes(next) ? 'true' : ''); }} options={keyOptions} placeholder="Select" />
        {isModule ? (
          <SimpleSelect label="Value" value={value} onChange={setValue} options={valueOptions} />
        ) : (
          <Input label="Limit (empty = unlimited)" type="number" value={value} onValueChange={setValue} isDisabled={!key} />
        )}
        <Input label="Note" value={note} onValueChange={setNote} />
      </div>
      <div className="mt-3">
        <Button color="primary" isDisabled={!key} isLoading={putState.isLoading} onPress={handleSave}>Save override</Button>
      </div>
      <ApiErrorNotice error={putState.error} title="Override not saved" className="mt-3" />
    </SectionCard>
  );
}

function UsageCard({ brandId }) {
  const { data, error, isLoading } = useGetPlatformUsageQuery(brandId);
  const keys = data ? Object.keys(data.limits || {}) : [];
  return (
    <SectionCard title="Usage this period" description={data ? `Period ${data.period}` : undefined}>
      <ApiErrorNotice error={error} title="Usage" />
      {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
      {data && (
        <ul className="divide-y divide-gray-100 text-sm">
          {keys.map((limitKey) => (
            <li key={limitKey} className="flex justify-between gap-2 py-2">
              <span className="text-gray-700">{humanize(limitKey)}</span>
              <span className="text-gray-900">{data.usage[limitKey] ?? 0} / {data.limits[limitKey] === null ? '∞' : data.limits[limitKey] ?? 0}</span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function GrantsCard({ brandId }) {
  const { data: grants = [], error } = useGetPlatformGrantsQuery(brandId);
  const [putGrant, putState] = usePutPlatformGrantMutation();
  const [deleteGrant, deleteState] = useDeletePlatformGrantMutation();
  const [capability, setCapability] = useState('');
  const [note, setNote] = useState('');

  const handleGrant = async () => {
    try {
      await putGrant({ brandId, capability, note: note.trim() || undefined }).unwrap();
      toast.success('Platform credentials granted');
      setNote('');
    } catch {
      // shown inline from putState.error
    }
  };

  const handleRevoke = async (grantCapability) => {
    try {
      await deleteGrant({ brandId, capability: grantCapability }).unwrap();
      toast.success('Grant revoked');
    } catch {
      // shown inline from deleteState.error
    }
  };

  return (
    <SectionCard title="Platform credential grants" description="Let this brand use Aetlier's own provider credentials for one capability. Without a grant, the capability stays disabled until the brand connects its own provider.">
      <ApiErrorNotice error={error || deleteState.error} title="Grants" />
      <ul className="divide-y divide-gray-100">
        {grants.length === 0 && <li className="py-2 text-sm text-gray-500">No grants.</li>}
        {grants.map((grant) => (
          <li key={grant.capability} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p className="text-sm font-medium text-gray-900">{humanize(grant.capability)}</p>
              {grant.note && <p className="text-xs text-gray-500">{grant.note}</p>}
            </div>
            <Button size="sm" variant="secondary" color="danger" isLoading={deleteState.isLoading} onPress={() => handleRevoke(grant.capability)}>Revoke</Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <SimpleSelect label="Capability" value={capability} onChange={setCapability} options={CREDENTIAL_CAPABILITY_OPTIONS} placeholder="Select" />
        <Input label="Note" value={note} onValueChange={setNote} />
      </div>
      <div className="mt-3">
        <Button color="primary" isDisabled={!capability} isLoading={putState.isLoading} onPress={handleGrant}>Grant capability</Button>
      </div>
      <ApiErrorNotice error={putState.error} title="Grant not saved" className="mt-3" />
    </SectionCard>
  );
}

export default function BrandPlanTab({ brandId }) {
  return (
    <div className="space-y-4">
      <SubscriptionCard brandId={brandId} />
      <UsageCard brandId={brandId} />
      <OverridesCard brandId={brandId} />
      <GrantsCard brandId={brandId} />
    </div>
  );
}
