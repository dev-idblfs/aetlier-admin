'use client';

import { Spinner } from '@/lib/heroui';
import { Coins } from '@/lib/icons';
import { Alert, DetailModal } from '@/components/ui';
import { useGetUserWalletQuery } from '@/redux/services/api';
import { formatCoins } from '@/utils/invoice/coinCalculations';
import { toCoinNumber } from '@/utils/wallet';
import WalletTransactionsTable from './WalletTransactionsTable';

function StatTile({ label, value, tone = 'text-gray-900' }) {
  return (
    <div className="min-w-0 rounded-lg border border-gray-200 bg-white p-3">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-1 text-base sm:text-lg font-semibold break-words ${tone}`}>{formatCoins(toCoinNumber(value))}</p>
    </div>
  );
}

/**
 * Read-only coin wallet panel: balance, lifetime totals, expiring coins and
 * the paginated ledger. Renders nothing for a missing userId.
 */
export default function WalletSummary({ userId }) {
  const { data: wallet, isLoading, isError, error } = useGetUserWalletQuery(userId, {
    skip: !userId,
  });

  if (!userId) {
    return (
      <Alert
        variant="info"
        title="No coin wallet"
        message="This customer has no linked account, so there is no coin wallet to show."
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner size="lg" color="warning" />
      </div>
    );
  }

  if (isError) {
    return (
      <Alert
        variant="danger"
        title="Could not load coin wallet"
        message={typeof error?.data?.detail === 'string' ? error.data.detail : 'Please try again.'}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-lg bg-warning-50 border border-warning-200 p-3">
        <Coins className="w-5 h-5 shrink-0 text-warning-600" />
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-warning-800">Available balance</p>
          <p className="text-2xl font-bold text-warning-700">{formatCoins(toCoinNumber(wallet?.balance))}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatTile label="Earned" value={wallet?.total_earned} tone="text-success-700" />
        <StatTile label="Redeemed" value={wallet?.total_redeemed} />
        <StatTile label="Expired" value={wallet?.total_expired} tone="text-gray-600" />
        <StatTile label="Expiring soon" value={wallet?.expiring_soon} tone="text-danger-600" />
      </div>

      <div>
        <h4 className="mb-2 text-sm font-semibold text-gray-900">Transactions</h4>
        <WalletTransactionsTable userId={userId} />
      </div>
    </div>
  );
}

/** Wallet panel in a modal (a sheet on mobile). Remounts per user. */
export function WalletSummaryModal({ isOpen, onOpenChange, userId, customerName }) {
  return (
    <DetailModal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={customerName ? `Coin wallet · ${customerName}` : 'Coin wallet'}
      size="3xl"
      showEdit={false}
    >
      {isOpen && userId ? <WalletSummary key={userId} userId={userId} /> : null}
    </DetailModal>
  );
}
