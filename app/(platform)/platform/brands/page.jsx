/**
 * Platform console: brands list with lifecycle status and onboarding progress.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/lib/heroui';
import { DataTable, EntityLink, PageHeader, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import BrandOnboardingProgress from '@/features/platform/brand/BrandOnboardingProgress';
import { BRAND_STATUS_BADGE, BRAND_STATUS_OPTIONS } from '@/features/platform/constants';
import { humanize } from '@/features/platform/format';
import { useGetPlatformBrandsQuery } from '@/redux/services/api';

const PAGE_SIZE = 20;

export default function PlatformBrandsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const { data, isLoading, isFetching, error, refetch } = useGetPlatformBrandsQuery({
    page,
    page_size: PAGE_SIZE,
    ...(statusFilter ? { status: statusFilter } : {}),
  });

  const columns = [
    {
      key: 'brand',
      label: 'Brand',
      render: (row) => (
        <div>
          <EntityLink href={`/platform/brands/${row.id}`} label={row.trade_name || row.legal_name} />
          <p className="text-xs text-gray-500">{row.slug}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={BRAND_STATUS_BADGE[row.status] || row.status} label={humanize(row.status)} />,
    },
    {
      key: 'onboarding',
      label: 'Onboarding',
      render: (row) => <BrandOnboardingProgress brandId={row.id} />,
    },
    {
      key: 'admin_email',
      label: 'Admin email',
      render: (row) => <span className="text-sm text-gray-700">{row.admin_email || '—'}</span>,
    },
  ];

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Brands"
        description="Customer clinics on the Aetlier platform, with their setup progress."
        actions={
          <Link href="/platform/brands/new">
            <Button color="primary" size="sm" className="min-h-11 sm:min-h-8">New brand</Button>
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2">
        {[{ value: '', label: 'All' }, ...BRAND_STATUS_OPTIONS].map((option) => (
          <Button
            key={option.value || 'all'}
            size="sm"
            variant={statusFilter === option.value ? 'primary' : 'secondary'}
            onPress={() => { setStatusFilter(option.value); setPage(1); }}
          >
            {option.label}
          </Button>
        ))}
      </div>

      <ApiErrorNotice error={error} title="Could not load brands" />
      {error && <Button size="sm" variant="secondary" onPress={() => refetch()}>Try again</Button>}

      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading || isFetching}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyMessage="No brands yet. Create the first one to start onboarding."
      />
    </div>
  );
}
