/**
 * Platform console: SaaS invoices issued to brands.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/lib/heroui';
import { DataTable, EntityLink, PageHeader, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { SAAS_INVOICE_STATUS_OPTIONS } from '@/features/platform/constants';
import { formatDate, formatInr, humanize } from '@/features/platform/format';
import { useGetPlatformBrandsQuery, useGetPlatformInvoicesQuery } from '@/redux/services/api';

const PAGE_SIZE = 50;
const INVOICE_BADGE = { issued: 'pending', partially_paid: 'pending', paid: 'active', void: 'draft' };

export default function PlatformInvoicesPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const { data: invoices = [], isLoading, isFetching, error } = useGetPlatformInvoicesQuery({
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    ...(statusFilter ? { status: statusFilter } : {}),
  });
  const { data: brandPage } = useGetPlatformBrandsQuery({ page_size: 100 });
  const brandName = Object.fromEntries((brandPage?.items || []).map((b) => [b.id, b.trade_name || b.legal_name]));

  const columns = [
    {
      key: 'invoice',
      label: 'Invoice',
      render: (row) => (
        <div>
          <EntityLink href={`/platform/invoices/${row.id}`} label={row.invoice_number} />
          <p className="text-xs text-gray-500">{formatDate(row.issue_date)} · due {formatDate(row.due_date)}</p>
        </div>
      ),
    },
    { key: 'brand', label: 'Brand', render: (row) => <span className="text-sm text-gray-700">{brandName[row.brand_id] || row.brand_id}</span> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={INVOICE_BADGE[row.status] || row.status} label={humanize(row.status)} /> },
    { key: 'total', label: 'Total', render: (row) => <span className="text-sm">{formatInr(row.grand_total)}</span> },
    { key: 'balance', label: 'Balance due', render: (row) => <span className="text-sm">{formatInr(row.balance_due)}</span> },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="SaaS invoices"
        description="GST invoices from Aetlier to brands. Payments are recorded by hand."
        actions={<Link href="/platform/settings"><Button size="sm" variant="secondary">Supplier settings</Button></Link>}
      />
      <div className="flex flex-wrap gap-2">
        {[{ value: '', label: 'All' }, ...SAAS_INVOICE_STATUS_OPTIONS].map((option) => (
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
      <ApiErrorNotice error={error} title="Could not load invoices" />
      <DataTable
        columns={columns}
        data={invoices}
        isLoading={isLoading || isFetching}
        page={page}
        totalPages={invoices.length === PAGE_SIZE ? page + 1 : page}
        onPageChange={setPage}
        emptyMessage="No SaaS invoices yet."
      />
    </div>
  );
}
