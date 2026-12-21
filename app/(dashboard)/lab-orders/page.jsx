/**
 * Lab orders — operations queue for diagnostics bookings.
 * Saved views (queues) mirror the ops runbook: assign agents, chase reports,
 * clear SLA breaches and pending refunds.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Button, Chip, Pagination } from '@/lib/heroui';
import { Download, Eye } from '@/lib/icons';
import { Alert, BulkActionBar, ExportModal, FilterBar, ListPageLayout, ResponsiveTable, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import useListExport from '@/hooks/useListExport';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { ORDER_EXPORT_COLUMNS } from '@/constants/exportColumns';
import { useGetLabOrdersQuery, useGetPartnersQuery } from '@/redux/services/marketplaceApi';
import RowLink from '@/features/marketplace/components/RowLink';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { DX_BOOKING_STATUSES, ORDER_PAYMENT_STATES, ORDER_QUEUES, ORDER_STATUSES } from '@/features/marketplace/constants';
import { apiError, formatInstant, formatSlot, humanize, money, toOptions } from '@/features/marketplace/format';

const PAGE_SIZE = 25;
const SORTS = [
    { value: 'created_desc', label: 'Newest first' },
    { value: 'created_asc', label: 'Oldest first' },
    { value: 'slot_asc', label: 'Slot: soonest' },
    { value: 'slot_desc', label: 'Slot: latest' },
];

export default function LabOrdersPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const user = useSelector((state) => state.auth.user);
    const canView = hasPermission(user, PERMISSIONS.ORDER_READ_ANY);
    const canExport = canView;
    const canOpenUser = hasPermission(user, PERMISSIONS.USER_READ_ANY);
    const canOpenPartner = hasPermission(user, PERMISSIONS.PARTNER_READ_ANY);
    const canOpenSettlements = hasPermission(user, PERMISSIONS.SETTLEMENT_READ_ANY);

    const [queue, setQueue] = useState(searchParams.get('queue') || '');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [paymentState, setPaymentState] = useState('');
    const [bookingStatus, setBookingStatus] = useState('');
    const [userId, setUserId] = useState(searchParams.get('user_id') || '');
    const [partnerId, setPartnerId] = useState(searchParams.get('partner_id') || '');
    const [sort, setSort] = useState('created_desc');
    const [page, setPage] = useState(1);
    const [selectedIds, setSelectedIds] = useState([]);
    const debouncedSearch = useDebounce(search, 300);

    const filters = {
        queue, q: debouncedSearch, status, payment_state: paymentState, booking_status: bookingStatus, partner_id: partnerId, user_id: userId || undefined,
    };
    const { data, isLoading, isFetching, error } = useGetLabOrdersQuery({
        ...filters, sort, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE,
    }, { pollingInterval: 60000, skip: !canView });
    const { data: partners } = useGetPartnersQuery({ limit: 200 }, { skip: !canView || !canOpenPartner });

    const orders = data?.items || [];
    const total = data?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const reset = (fn) => (value) => { fn(value); setPage(1); setSelectedIds([]); };

    const {
        isExportOpen, onExportOpen, onExportOpenChange, handleExport, isExporting,
        allMatching, setAllMatching, exportsSelection, exportCount, exportDescription,
    } = useListExport({
        path: '/admin/orders/export',
        filenameStem: 'lab-orders',
        params: filters,
        selectedIds,
        totalCount: total,
        entityLabel: 'order',
    });

    const clearAll = () => {
        setSearch(''); setStatus(''); setPaymentState(''); setBookingStatus(''); setPartnerId(''); setUserId(''); setQueue(''); setPage(1);
    };
    const activeFilters = [status, paymentState, bookingStatus, partnerId, userId].filter(Boolean).length;

    const columns = [
        {
            key: 'order',
            label: 'Order',
            render: (r) => (
                <div>
                    <RowLink href={`/lab-orders/${r.id}`} mono>{r.order_number}</RowLink>
                    <p className="text-xs text-gray-500">{formatInstant(r.created_at)}</p>
                </div>
            ),
        },
        {
            key: 'customer',
            label: 'Customer',
            render: (r) => (
                <div>
                    {canOpenUser && r.user_id
                        ? <RowLink href={`/users/${r.user_id}`} className="text-sm">{r.billing_name}</RowLink>
                        : <p className="text-sm text-gray-900">{r.billing_name}</p>}
                    <p className="text-xs text-gray-500">{r.billing_phone || '—'}</p>
                </div>
            ),
        },
        {
            key: 'tests',
            label: 'Tests',
            render: (r) => (
                <div className="max-w-[16rem]">
                    <p className="text-sm text-gray-900 truncate">{r.title}</p>
                    {canOpenPartner && r.partner_id
                        ? <RowLink href={`/partners/${r.partner_id}`} className="text-xs">{r.partner_name}</RowLink>
                        : <p className="text-xs text-gray-500">{r.partner_name || '—'}</p>}
                </div>
            ),
        },
        {
            key: 'slot',
            label: 'Slot',
            render: (r) => (
                <div>
                    <p className="text-sm">{formatSlot(r.next_event_at)}</p>
                    <p className="text-xs text-gray-500">
                        {r.fulfillment_mode === 'home_collection' ? `Home · ${r.service_pincode || ''}` : humanize(r.fulfillment_mode)}
                    </p>
                </div>
            ),
        },
        { key: 'booking', label: 'Booking', render: (r) => (r.booking_status ? <StatusBadge status={r.booking_status} /> : '—') },
        { key: 'status', label: 'Order', render: (r) => <StatusBadge status={r.status} /> },
        {
            key: 'payment',
            label: 'Payment',
            render: (r) => (
                <div>
                    <StatusBadge status={r.payment_state} />
                    <p className="text-xs text-gray-500 mt-1">{money(r.grand_total)}</p>
                </div>
            ),
        },
    ];

    if (!canView) {
        return (
            <ListPageLayout title="Lab orders" breadcrumbs={[{ label: 'Lab orders' }]}>
                <Alert variant="warning" message="You do not have permission to view lab orders." />
            </ListPageLayout>
        );
    }

    return (
        <ListPageLayout
            title="Lab orders"
            breadcrumbs={[{ label: 'Lab orders' }]}
            actions={canExport ? (
                <Button variant="flat" size="sm" startContent={<Download className="w-4 h-4" />} onPress={onExportOpen} isDisabled={!exportCount}>
                    <span className="hidden sm:inline">{exportsSelection ? `Export (${exportCount})` : 'Export all'}</span>
                </Button>
            ) : null}
            toolbar={(
                <FilterBar
                    searchValue={search}
                    onSearchChange={reset(setSearch)}
                    searchPlaceholder="Order number, customer name or phone…"
                    activeFiltersCount={activeFilters}
                    onClearAll={clearAll}
                >
                    <SimpleSelect label="Order status" value={status} options={toOptions(ORDER_STATUSES)} onChange={reset(setStatus)} />
                    <SimpleSelect label="Payment" value={paymentState} options={toOptions(ORDER_PAYMENT_STATES)} onChange={reset(setPaymentState)} />
                    <SimpleSelect label="Booking status" value={bookingStatus} options={toOptions(DX_BOOKING_STATUSES)} onChange={reset(setBookingStatus)} />
                    <SimpleSelect label="Lab" value={partnerId}
                        options={(partners?.items || []).map((p) => ({ value: p.id, label: p.display_name }))} onChange={reset(setPartnerId)} />
                    <SimpleSelect label="Sort" value={sort} options={SORTS} onChange={(v) => setSort(v || 'created_desc')} />
                </FilterBar>
            )}
        >
            {userId && (
                <div>
                    <Chip className="cursor-pointer min-h-8" variant="flat" color="primary" onClick={() => reset(setUserId)('')}>
                        Customer filter ✕
                    </Chip>
                </div>
            )}
            <div className="flex flex-wrap gap-2">
                {ORDER_QUEUES.map((q) => (
                    <Chip
                        key={q.key || 'all'}
                        className="cursor-pointer"
                        variant={queue === q.key ? 'solid' : 'bordered'}
                        color={queue === q.key ? (q.key === 'sla_breached' ? 'danger' : 'primary') : 'default'}
                        onClick={() => reset(setQueue)(q.key)}
                    >
                        {q.label}
                    </Chip>
                ))}
            </div>

            {error && <Alert variant="danger" title="Failed to load orders" message={apiError(error)} />}
            <div className="text-sm text-gray-500">
                {total} order{total === 1 ? '' : 's'}{isFetching && !isLoading ? ' · refreshing…' : ''}
            </div>

            <BulkActionBar
                count={selectedIds.length}
                onClear={() => setSelectedIds([])}
                canDelete={false}
                canExport={canExport}
                onExport={onExportOpen}
                totalCount={total}
                pageSelectableCount={orders.length}
                allMatching={allMatching}
                onAllMatchingChange={setAllMatching}
                entityLabel="orders"
            />

            <ResponsiveTable
                columns={columns}
                data={orders}
                isLoading={isLoading}
                selectable={canExport}
                selectedIds={selectedIds}
                onSelectionChange={setSelectedIds}
                onRowClick={(r) => router.push(`/lab-orders/${r.id}`)}
                emptyState={{
                    icon: 'inbox',
                    title: queue ? 'Queue is clear' : 'No orders',
                    description: queue ? 'Nothing needs attention here right now.' : 'Lab-test orders will appear here.',
                    ...(queue || search || activeFilters ? { onAction: clearAll, actionLabel: 'Clear filters' } : {}),
                }}
                actions={(r) => [
                    { label: 'Open', icon: <Eye className="w-4 h-4" />, onClick: () => router.push(`/lab-orders/${r.id}`) },
                    ...(canOpenUser && r.user_id ? [{ label: 'View customer', onClick: () => router.push(`/users/${r.user_id}`) }] : []),
                    ...(canOpenSettlements ? [{ label: 'Settlements', onClick: () => router.push('/settlements') }] : []),
                ]}
            />

            {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <Pagination total={totalPages} page={page} onChange={setPage} showControls />
                </div>
            )}

            <ExportModal
                isOpen={isExportOpen}
                onOpenChange={onExportOpenChange}
                columns={ORDER_EXPORT_COLUMNS}
                onExport={handleExport}
                isLoading={isExporting}
                description={exportDescription}
                title="Export lab orders"
            />
        </ListPageLayout>
    );
}
