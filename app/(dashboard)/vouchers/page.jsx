/**
 * Coin vouchers — shareable claim links that credit coins to a user's wallet.
 * Create (single/multi use, optional recipient), copy the link, email it, revoke.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Chip, Pagination, useDisclosure } from '@/lib/heroui';
import { Ban, Copy, Eye, Plus, Send } from '@/lib/icons';
import { Alert, ConfirmModal, FilterBar, ListPageLayout, ResponsiveTable, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useGetVouchersQuery, useRevokeVoucherMutation } from '@/redux/services/vouchersApi';
import { apiError, formatInstant, humanize } from '@/features/marketplace/format';
import RowLink from '@/features/marketplace/components/RowLink';
import VoucherCreateModal from '@/features/vouchers/VoucherCreateModal';
import SendVoucherEmailModal from '@/features/vouchers/SendVoucherEmailModal';
import { copyText, EFFECTIVE_STATUSES, formatCoins, USAGE_LABELS, usageSummary } from '@/features/vouchers/voucherUtils';

const PAGE_SIZE = 20;
const LIVE = ['active', 'scheduled', 'paused'];

export default function VouchersPage() {
    const router = useRouter();
    const user = useSelector((state) => state.auth.user);
    const canManage = hasPermission(user, PERMISSIONS.VOUCHER_MANAGE_ANY);
    const canView = hasPermission(user, PERMISSIONS.VOUCHER_READ_ANY);
    const canOpenUser = hasPermission(user, PERMISSIONS.USER_READ_ANY);

    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const debouncedSearch = useDebounce(search, 300);

    const { data, isLoading, error } = useGetVouchersQuery({
        q: debouncedSearch,
        status,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
    }, { skip: !canView });
    const vouchers = data?.items || [];
    const total = data?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const create = useDisclosure();
    const [emailVoucher, setEmailVoucher] = useState(null);
    const [revokeTarget, setRevokeTarget] = useState(null);
    const [revokeVoucher, { isLoading: revoking }] = useRevokeVoucherMutation();

    const handleRevoke = async () => {
        try {
            await revokeVoucher({ id: revokeTarget.id }).unwrap();
            toast.success('Voucher revoked — the link no longer works');
            setRevokeTarget(null);
        } catch (err) {
            toast.error(apiError(err, 'Could not revoke voucher'));
        }
    };

    const clearAll = () => { setSearch(''); setStatus(''); setPage(1); };

    const columns = [
        {
            key: 'title',
            label: 'Voucher',
            render: (row) => (
                <div>
                    <RowLink href={`/vouchers/${row.id}`}>{row.title}</RowLink>
                    <p className="text-xs text-gray-500 font-mono">{row.display_code}</p>
                </div>
            ),
        },
        {
            key: 'coin_amount',
            label: 'Coins',
            render: (row) => <span className="font-semibold">{formatCoins(row.coin_amount)}</span>,
        },
        {
            key: 'usage',
            label: 'Usage',
            render: (row) => (
                <div>
                    <p className="text-sm">{USAGE_LABELS[row.usage_type]}</p>
                    <p className="text-xs text-gray-500">{usageSummary(row)}</p>
                </div>
            ),
        },
        {
            key: 'recipient',
            label: 'For',
            render: (row) => (row.is_personal
                ? (canOpenUser && row.recipient_user_id
                    ? <RowLink href={`/users/${row.recipient_user_id}`} className="text-sm">{row.recipient_name || row.recipient_email || row.recipient_phone}</RowLink>
                    : <span className="text-sm">{row.recipient_name || row.recipient_email || row.recipient_phone}</span>)
                : <span className="text-xs text-gray-400">Anyone with the link</span>),
        },
        { key: 'effective_status', label: 'Status', render: (row) => <StatusBadge status={row.effective_status} /> },
        {
            key: 'expires_at',
            label: 'Claim by',
            render: (row) => (row.expires_at ? formatInstant(row.expires_at) : <span className="text-xs text-gray-400">No expiry</span>),
        },
    ];

    const actions = [
        { label: 'Open', icon: <Eye className="w-4 h-4" />, onClick: (row) => router.push(`/vouchers/${row.id}`) },
        { label: 'Copy link', icon: <Copy className="w-4 h-4" />, onClick: (row) => copyText(row.claim_url, 'Claim link') },
        ...(canManage ? [
            {
                label: 'Send by email',
                icon: <Send className="w-4 h-4" />,
                hidden: (row) => !LIVE.includes(row.effective_status),
                onClick: (row) => setEmailVoucher(row),
            },
            {
                label: 'Revoke',
                icon: <Ban className="w-4 h-4" />,
                color: 'danger',
                hidden: (row) => row.status === 'revoked',
                onClick: (row) => setRevokeTarget(row),
            },
        ] : []),
    ];

    return (
        <ListPageLayout
            title="Coin vouchers"
            breadcrumbs={[{ label: 'Vouchers' }]}
            actions={canManage ? (
                <Button color="primary" size="sm" startContent={<Plus className="w-4 h-4" />} onPress={create.onOpen}>
                    <span className="hidden sm:inline">New voucher</span>
                </Button>
            ) : null}
            toolbar={(
                <FilterBar
                    searchValue={search}
                    onSearchChange={(v) => { setSearch(v); setPage(1); }}
                    searchPlaceholder="Search by title, code, recipient or campaign..."
                    activeFiltersCount={status ? 1 : 0}
                    onClearAll={clearAll}
                >
                    <div className="flex flex-wrap gap-2 col-span-full">
                        {['', ...EFFECTIVE_STATUSES].map((s) => (
                            <Chip
                                key={s || 'all'}
                                variant={status === s ? 'solid' : 'bordered'}
                                color={status === s ? 'primary' : 'default'}
                                className="cursor-pointer"
                                onClick={() => { setStatus(s); setPage(1); }}
                            >
                                {s ? humanize(s) : 'All'}
                            </Chip>
                        ))}
                    </div>
                </FilterBar>
            )}
        >
            {!canView && <Alert variant="warning" message="You do not have permission to view vouchers." />}
            {error && <Alert variant="danger" title="Failed to load vouchers" message={apiError(error)} />}
            <div className="text-sm text-gray-500">{total} voucher{total === 1 ? '' : 's'} · 1 coin = ₹1</div>

            <ResponsiveTable
                columns={columns}
                data={vouchers}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/vouchers/${row.id}`)}
                emptyState={{
                    icon: 'inbox',
                    title: search || status ? 'No vouchers match' : 'No vouchers yet',
                    description: search || status ? 'Try clearing the filters.' : 'Create a voucher to reward someone with coins via a shareable link.',
                    ...(search || status
                        ? { onAction: clearAll, actionLabel: 'Clear filters' }
                        : canManage ? { onAction: create.onOpen, actionLabel: 'New voucher' } : {}),
                }}
                actions={actions}
                bulkActions={canManage ? [{
                    key: 'revoke', label: 'Revoke', danger: true,
                    isEligible: (row) => row.status !== 'revoked',
                    run: (row) => revokeVoucher({ id: row.id }).unwrap(),
                    confirm: 'These claim links stop working. Coins already claimed stay in wallets.',
                }] : []}
            />

            {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <Pagination total={totalPages} page={page} onChange={setPage} showControls />
                </div>
            )}

            <VoucherCreateModal
                isOpen={create.isOpen}
                onOpenChange={create.onOpenChange}
                onCreated={(created) => { if (created) router.push(`/vouchers/${created.id}`); }}
            />
            <SendVoucherEmailModal
                voucher={emailVoucher}
                isOpen={Boolean(emailVoucher)}
                onOpenChange={(open) => { if (!open) setEmailVoucher(null); }}
            />
            <ConfirmModal
                isOpen={Boolean(revokeTarget)}
                onOpenChange={(open) => { if (!open) setRevokeTarget(null); }}
                onClose={() => setRevokeTarget(null)}
                onConfirm={handleRevoke}
                isLoading={revoking}
                type="danger"
                title="Revoke voucher?"
                message={`“${revokeTarget?.title}” will stop working immediately. Coins already claimed stay in users' wallets.`}
                confirmLabel="Revoke"
            />
        </ListPageLayout>
    );
}
