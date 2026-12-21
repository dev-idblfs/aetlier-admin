'use client';

import { useState } from 'react';
import { DataTable } from '@/components/ui';
import { useGetUserWalletTransactionsQuery } from '@/redux/services/api';
import { formatUtcInstant } from '@/utils/dateFormatters';
import { formatCoins } from '@/utils/invoice/coinCalculations';
import { toCoinNumber } from '@/utils/wallet';

const PAGE_SIZE = 10;

function formatTransactionType(type) {
  if (!type) return '—';
  const text = String(type).replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Paginated coin ledger for one user. Keyed by userId by the parent so page
 * state resets when the selected wallet changes.
 */
export default function WalletTransactionsTable({ userId }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching } = useGetUserWalletTransactionsQuery(
    { userId, page, limit: PAGE_SIZE },
    { skip: !userId },
  );

  const transactions = data?.transactions || [];
  const total = toCoinNumber(data?.total);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const columns = [
    {
      key: 'created_at',
      label: 'Date',
      render: (row) => (
        <span className="text-sm text-gray-600 whitespace-nowrap">
          {formatUtcInstant(row.created_at, { dateStyle: 'medium', timeStyle: 'short' })}
        </span>
      ),
    },
    {
      key: 'transaction_type',
      label: 'Type',
      render: (row) => <span className="text-sm">{formatTransactionType(row.transaction_type)}</span>,
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (row) => {
        const amount = toCoinNumber(row.amount);
        return (
          <span className={`text-sm font-semibold ${amount < 0 ? 'text-danger-600' : 'text-success-700'}`}>
            {amount > 0 ? '+' : ''}{formatCoins(amount)}
          </span>
        );
      },
    },
    {
      key: 'balance_after',
      label: 'Balance after',
      render: (row) => <span className="text-sm">{formatCoins(toCoinNumber(row.balance_after))}</span>,
    },
    {
      key: 'expires_at',
      label: 'Expires',
      render: (row) => {
        if (!row.expires_at) return <span className="text-sm text-gray-400">—</span>;
        if (row.is_expired) return <span className="text-sm text-danger-600">Expired</span>;
        return (
          <span className="text-sm text-gray-600 whitespace-nowrap">
            {formatUtcInstant(row.expires_at, { dateStyle: 'medium' })}
          </span>
        );
      },
    },
    {
      key: 'description',
      label: 'Description',
      render: (row) => <span className="text-sm text-gray-600">{row.description || '—'}</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={transactions}
      isLoading={isLoading || isFetching}
      page={page}
      totalPages={totalPages}
      onPageChange={setPage}
      emptyMessage="No coin activity yet"
    />
  );
}
