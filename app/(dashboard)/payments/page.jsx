/**
 * Payments — every gateway / offline payment attempt across payables
 * (lab orders, invoices, …), with provider sync for stuck attempts.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Chip, Pagination } from '@/lib/heroui';
import { RefreshCw } from '@/lib/icons';
import { Alert, LinkButton, ListPageLayout, ResponsiveTable, StatusBadge } from '@/components/ui';
import { useGetPaymentsQuery, useLazyGetPaymentQuery } from '@/redux/services/marketplaceApi';
import { api } from '@/redux/services/api';
import { useDispatch, useSelector } from 'react-redux';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import RowLink from '@/features/marketplace/components/RowLink';
import { PAYMENT_STATUSES } from '@/features/marketplace/constants';
import { apiError, formatInstant, humanize, money } from '@/features/marketplace/format';

const PAGE_SIZE = 25;
const PAYABLE_LINKS = {
    commerce_order: { href: (id) => `/lab-orders/${id}`, perm: PERMISSIONS.ORDER_READ_ANY },
    invoice: { href: (id) => `/invoices/${id}`, perm: PERMISSIONS.INVOICE_READ_ANY },
};

export default function PaymentsPage() {
    const dispatch = useDispatch();
    const user = useSelector((state) => state.auth.user);
    const canView = hasPermission(user, PERMISSIONS.PAYMENT_READ_ANY);
    const canOpenSettings = hasPermission(user, PERMISSIONS.PAYMENT_PROVIDER_MANAGE_ANY);
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const { data, isLoading, error } = useGetPaymentsQuery({
        status_filter: status, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE,
    }, { skip: !canView });
    const [syncPayment] = useLazyGetPaymentQuery();
    const payments = data?.items || [];
    const total = data?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const columns = [
        {
            key: 'payable',
            label: 'For',
            render: (r) => {
                const route = PAYABLE_LINKS[r.payable_type];
                const href = route && hasPermission(user, route.perm) ? route.href(r.payable_id) : null;
                const label = r.payable_type === 'commerce_order' ? 'Lab order' : humanize(r.payable_type);
                return href ? <RowLink href={href}>{label}</RowLink> : label;
            },
        },
        { key: 'provider', label: 'Provider', render: (r) => `${humanize(r.provider)}${r.method ? ` · ${humanize(r.method)}` : ''}` },
        {
            key: 'amount',
            label: 'Amount',
            render: (r) => (
                <div>
                    <p>{money(r.amount, r.currency)}</p>
                    {Number(r.amount_refunded) > 0 && <p className="text-xs text-gray-500">Refunded {money(r.amount_refunded, r.currency)}</p>}
                </div>
            ),
        },
        {
            key: 'status',
            label: 'Status',
            render: (r) => (
                <div>
                    <StatusBadge status={r.status} />
                    {r.failure_message && <p className="text-xs text-danger mt-1 max-w-[14rem] truncate" title={r.failure_message}>{r.failure_message}</p>}
                </div>
            ),
        },
        { key: 'reference', label: 'Reference', render: (r) => <span className="text-xs font-mono">{r.external_reference || '—'}</span> },
        { key: 'created', label: 'Started', render: (r) => formatInstant(r.created_at) },
    ];

    return (
        <ListPageLayout
            title="Payments"
            breadcrumbs={[{ label: 'Payments' }]}
            actions={canOpenSettings ? (
                <LinkButton href="/settings/payments" variant="flat" size="sm">Payment settings</LinkButton>
            ) : null}
            toolbar={(
                <div className="flex flex-wrap gap-2">
                    {['', ...PAYMENT_STATUSES].map((s) => (
                        <Chip key={s || 'all'} className="cursor-pointer" variant={status === s ? 'solid' : 'bordered'}
                            color={status === s ? 'primary' : 'default'} onClick={() => { setStatus(s); setPage(1); }}>
                            {s ? humanize(s) : 'All'}
                        </Chip>
                    ))}
                </div>
            )}
        >
            {!canView && <Alert variant="warning" message="You do not have permission to view payments." />}
            {error && <Alert variant="danger" title="Failed to load payments" message={apiError(error)} />}
            <div className="text-sm text-gray-500">{total} payment{total === 1 ? '' : 's'}</div>
            <ResponsiveTable
                columns={columns}
                data={payments}
                isLoading={isLoading}
                emptyState={{
                    icon: 'inbox', title: 'No payments', description: 'Gateway and offline payments appear here.',
                    ...(status ? { onAction: () => { setStatus(''); setPage(1); }, actionLabel: 'Clear filter' } : {}),
                }}
                actions={[{
                    label: 'Sync with provider',
                    icon: <RefreshCw className="w-4 h-4" />,
                    onClick: async (row) => {
                        try {
                            const fresh = await syncPayment({ id: row.id, sync: true }).unwrap();
                            dispatch(api.util.invalidateTags([{ type: 'Payment', id: 'LIST' }, { type: 'LabOrder', id: 'LIST' }]));
                            toast.success(`Status: ${humanize(fresh.status)}`);
                        } catch (err) {
                            toast.error(apiError(err, 'Sync failed'));
                        }
                    },
                }]}
            />
            {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <Pagination total={totalPages} page={page} onChange={setPage} showControls />
                </div>
            )}
        </ListPageLayout>
    );
}
