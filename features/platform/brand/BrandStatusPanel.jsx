/** Lifecycle actions for one brand: go-live approval, suspend, resume and offboard. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { Alert, ConfirmModal } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { useUpdatePlatformBrandMutation } from '@/redux/services/api';

const TRANSITIONS = {
  onboarding: [{ status: 'live', label: 'Approve go-live', color: 'primary' }],
  live: [{ status: 'suspended', label: 'Suspend', color: 'danger', variant: 'secondary' }],
  suspended: [{ status: 'live', label: 'Resume', color: 'primary' }],
};

export default function BrandStatusPanel({ brand }) {
  const [updateBrand, { isLoading }] = useUpdatePlatformBrandMutation();
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);

  const actions = [...(TRANSITIONS[brand.status] || [])];
  if (brand.status !== 'offboarded') {
    actions.push({ status: 'offboarded', label: 'Offboard', color: 'danger', variant: 'secondary', confirm: true });
  }

  const run = async (action) => {
    setError(null);
    try {
      await updateBrand({ brandId: brand.id, status: action.status }).unwrap();
      toast.success(`Brand is now ${action.status}`);
    } catch (err) {
      setError(err);
    } finally {
      setPending(null);
    }
  };

  const handleAction = (action) => (action.confirm ? setPending(action) : run(action));

  return (
    <div className="space-y-3">
      <ApiErrorNotice error={error} title="Status not changed" />
      {brand.status === 'provisioning' && (
        <Alert variant="info" title="Provisioning in progress" message="The workspace is being created. Status updates when it finishes." />
      )}
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.status}
            size="sm"
            color={action.color}
            variant={action.variant}
            className="min-h-11 sm:min-h-8"
            isLoading={isLoading && pending === null}
            onPress={() => handleAction(action)}
          >
            {action.label}
          </Button>
        ))}
      </div>
      <ConfirmModal
        isOpen={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={() => run(pending)}
        type="danger"
        title="Offboard this brand?"
        message="Offboarding stops the brand's workspace. Its data is exported and the schema is removed after the retention period."
        confirmLabel="Offboard"
        isLoading={isLoading}
      />
    </div>
  );
}
