/**
 * Platform console: plans (modules and limits) with create and archive.
 * Archiving hides a plan from new subscriptions; brands already on it keep their terms.
 */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { ConfirmModal, DataTable, PageHeader, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import CreatePlanModal from '@/features/platform/plan/CreatePlanModal';
import { formatInr, humanize } from '@/features/platform/format';
import { useArchivePlatformPlanMutation, useGetPlatformPlansQuery } from '@/redux/services/api';

export default function PlatformPlansPage() {
  const { data: plans = [], error, isLoading } = useGetPlatformPlansQuery();
  const [archivePlan, archiveState] = useArchivePlatformPlanMutation();
  const [createOpen, setCreateOpen] = useState(false);
  const [toArchive, setToArchive] = useState(null);

  const handleArchive = async () => {
    try {
      await archivePlan(toArchive.id).unwrap();
      toast.success(`${toArchive.name} archived`);
      setToArchive(null);
    } catch {
      // shown inline from archiveState.error
    }
  };

  const columns = [
    {
      key: 'plan',
      label: 'Plan',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-gray-900">{row.name}</p>
          <p className="text-xs text-gray-500">{row.code}</p>
        </div>
      ),
    },
    {
      key: 'price',
      label: 'Price',
      render: (row) => <span className="text-sm">{formatInr(row.monthly_price)} / mo · {formatInr(row.annual_price)} / yr</span>,
    },
    {
      key: 'modules',
      label: 'Modules',
      render: (row) => <span className="text-sm text-gray-700">{row.modules.map(humanize).join(', ') || 'None'}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.is_active ? 'active' : 'cancelled'} label={row.is_active ? 'Active' : 'Archived'} />,
    },
    {
      key: 'actions',
      label: '',
      render: (row) => row.is_active && (
        <Button size="sm" variant="secondary" color="danger" onPress={() => setToArchive(row)}>Archive</Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Plans"
        description="Modules and limits a brand can subscribe to. Per-brand overrides sit on top of these."
        actions={<Button color="primary" size="sm" className="min-h-11 sm:min-h-8" onPress={() => setCreateOpen(true)}>New plan</Button>}
      />
      <ApiErrorNotice error={error} title="Plans unavailable" />
      <ApiErrorNotice error={archiveState.error} title="Plan not archived" />
      <DataTable columns={columns} data={plans} isLoading={isLoading} emptyMessage="No plans yet." searchable
        bulkActions={[{ key: 'archive', label: 'Archive', danger: true, isEligible: (row) => row.is_active,
          run: (row) => archivePlan(row.id).unwrap(), confirm: 'Archived plans can no longer be chosen for a brand.' }]} />

      <CreatePlanModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
      <ConfirmModal
        isOpen={Boolean(toArchive)}
        onClose={() => setToArchive(null)}
        onConfirm={handleArchive}
        type="danger"
        title={`Archive ${toArchive?.name || 'plan'}?`}
        message="Archived plans cannot be picked for new subscriptions. Brands already on this plan keep it."
        confirmLabel="Archive"
        isLoading={archiveState.isLoading}
      />
    </div>
  );
}
