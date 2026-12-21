/**
 * Partner settlements — ledger (sales, refunds, adjustments, payouts) and payout batches.
 * Positive amounts are owed to the partner; negatives reduce what we owe.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import { Button, Input, Pagination, Tab, Tabs, Textarea, useDisclosure } from '@/lib/heroui';
import { Download, Plus } from '@/lib/icons';
import { Alert, FormModal, ListPageLayout, ResponsiveTable, StatusBadge } from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { downloadTextFile } from '@/utils/fileDownload';
import { useExportListCsvMutation } from '@/redux/services/api';
import {
    useAddSettlementAdjustmentMutation,
    useCancelSettlementBatchMutation,
    useCreateSettlementBatchMutation,
    useGetPartnersQuery,
    useGetSettlementBatchesQuery,
    useGetSettlementEntriesQuery,
    useMarkSettlementBatchPaidMutation,
} from '@/redux/services/marketplaceApi';
import RowLink from '@/features/marketplace/components/RowLink';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { SETTLEMENT_BATCH_STATUSES } from '@/features/marketplace/constants';
import { apiError, formatInstant, humanize, money, toOptions } from '@/features/marketplace/format';

const PAGE_SIZE = 50;
const todayYmd = () => new Date().toISOString().slice(0, 10);

function Ledger({ initialPartnerId = '', partnerOptions, partnerName, canManage, canOpenPartner, canOpenOrder }) {
    const [partnerId, setPartnerId] = useState(initialPartnerId);
    const [unbatched, setUnbatched] = useState(true);
    const [page, setPage] = useState(1);
    const { data, isLoading, error } = useGetSettlementEntriesQuery({
        partner_id: partnerId, unbatched: unbatched || undefined, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE,
    });
    const entries = data?.items || [];
    const total = data?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const pageSum = entries.reduce((sum, e) => sum + Number(e.amount), 0);

    const [addAdjustment, { isLoading: adding }] = useAddSettlementAdjustmentMutation();
    const modal = useDisclosure();
    const [adj, setAdj] = useState({ partner_id: '', amount: '', description: '', order_id: '' });

    const columns = [
        { key: 'date', label: 'Date', render: (r) => formatInstant(r.created_at) },
        {
            key: 'partner',
            label: 'Lab',
            render: (r) => (canOpenPartner
                ? <RowLink href={`/partners/${r.partner_id}`}>{partnerName(r.partner_id)}</RowLink>
                : partnerName(r.partner_id)),
        },
        { key: 'type', label: 'Type', render: (r) => humanize(r.entry_type) },
        { key: 'order', label: 'Order', render: (r) => (r.order_number
                ? (canOpenOrder && r.order_id
                    ? <RowLink href={`/lab-orders/${r.order_id}`} mono>{r.order_number}</RowLink>
                    : <span className="font-mono text-xs">{r.order_number}</span>)
                : '—') },
        { key: 'gross', label: 'Gross', render: (r) => money(r.gross_amount) },
        { key: 'commission', label: 'Commission', render: (r) => money(r.commission_amount) },
        {
            key: 'amount',
            label: 'Partner amount',
            render: (r) => <span className={Number(r.amount) < 0 ? 'text-danger' : 'text-gray-900'}>{money(r.amount)}</span>,
        },
        { key: 'batch', label: 'Batched', render: (r) => (r.batch_id ? 'Yes' : 'No') },
        { key: 'desc', label: 'Note', render: (r) => <span className="text-xs text-gray-500">{r.description || ''}</span> },
    ];

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
                <SimpleSelect label="Lab" placeholder="All labs" value={partnerId} options={partnerOptions}
                    onChange={(v) => { setPartnerId(v); setPage(1); }} className="w-full sm:w-64" />
                <label className="flex items-center gap-2 text-sm pb-2">
                    <input type="checkbox" checked={unbatched} onChange={(e) => { setUnbatched(e.target.checked); setPage(1); }} />
                    Only not yet batched
                </label>
                {canManage && (
                    <Button size="sm" variant="flat" className="ml-auto" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setAdj({ partner_id: partnerId, amount: '', description: '', order_id: '' }); modal.onOpen(); }}>
                        Manual adjustment
                    </Button>
                )}
            </div>
            {error && <Alert variant="danger" title="Failed to load ledger" message={apiError(error)} />}
            <div className="text-sm text-gray-500">
                {total} entr{total === 1 ? 'y' : 'ies'} · this page nets {money(pageSum)} to partners
            </div>
            <ResponsiveTable
                columns={columns}
                data={entries}
                isLoading={isLoading}
                emptyState={{ icon: 'inbox', title: 'No ledger entries', description: 'Entries are booked when orders are fulfilled or refunded.' }}
            />
            {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <Pagination total={totalPages} page={page} onChange={setPage} showControls />
                </div>
            )}
            <FormModal
                isOpen={modal.isOpen}
                onOpenChange={modal.onOpenChange}
                title="Manual adjustment"
                isLoading={adding}
                isDisabled={!adj.partner_id || !adj.amount || Number(adj.amount) === 0 || !adj.description.trim()}
                onSubmit={async () => {
                    try {
                        await addAdjustment({
                            partner_id: adj.partner_id,
                            amount: adj.amount,
                            description: adj.description.trim(),
                            order_id: adj.order_id || null,
                        }).unwrap();
                        toast.success('Adjustment booked');
                        modal.onOpenChange(false);
                    } catch (err) {
                        toast.error(apiError(err, 'Could not book adjustment'));
                    }
                }}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Lab" isRequired value={adj.partner_id} options={partnerOptions}
                        onChange={(v) => setAdj((p) => ({ ...p, partner_id: v }))} />
                    <Input label="Amount (₹)" type="number" step="0.01" isRequired value={adj.amount}
                        onValueChange={(v) => setAdj((p) => ({ ...p, amount: v }))}
                        description="Positive = we owe the lab more; negative = deduct (e.g. penalty, recollection cost)" />
                    <Textarea label="Description" isRequired minRows={2} value={adj.description}
                        onValueChange={(v) => setAdj((p) => ({ ...p, description: v }))} />
                </div>
            </FormModal>
        </div>
    );
}

function Batches({ initialPartnerId = '', partnerOptions, canManage, canOpenPartner }) {
    const [partnerId, setPartnerId] = useState(initialPartnerId);
    const [status, setStatus] = useState('');
    const { data: batches = [], isLoading, error } = useGetSettlementBatchesQuery({ partner_id: partnerId, status_filter: status });
    const [createBatch, { isLoading: creating }] = useCreateSettlementBatchMutation();
    const [markPaid, { isLoading: paying }] = useMarkSettlementBatchPaidMutation();
    const [cancelBatch] = useCancelSettlementBatchMutation();
    const [runExport] = useExportListCsvMutation();

    const createModal = useDisclosure();
    const [draft, setDraft] = useState({ partner_id: '', period_end: todayYmd() });
    const payModal = useDisclosure();
    const [paying_, setPaying] = useState(null);
    const [payoutRef, setPayoutRef] = useState('');

    const exportBatch = async (batch) => {
        try {
            const csv = await runExport({ path: `/admin/settlements/batches/${batch.id}/export` }).unwrap();
            downloadTextFile(csv, `settlement-${batch.partner_name || 'partner'}-${batch.period_end}-${format(new Date(), 'yyyyMMdd')}.csv`.replace(/\s+/g, '-'));
        } catch (err) {
            toast.error(apiError(err, 'Export failed'));
        }
    };

    const columns = [
        {
            key: 'partner',
            label: 'Lab',
            render: (r) => (canOpenPartner && r.partner_id
                ? <RowLink href={`/partners/${r.partner_id}`}>{r.partner_name || 'Lab'}</RowLink>
                : r.partner_name || '—'),
        },
        { key: 'period', label: 'Period', render: (r) => `${r.period_start} → ${r.period_end}` },
        { key: 'entries', label: 'Entries', render: (r) => r.entry_count },
        { key: 'total', label: 'Payable', render: (r) => <span className="font-medium">{money(r.total_amount)}</span> },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        {
            key: 'paid',
            label: 'Payout',
            render: (r) => (r.paid_at ? (
                <div className="text-xs">
                    <p>{formatInstant(r.paid_at)}</p>
                    <p className="font-mono text-gray-500">{r.payout_reference}</p>
                </div>
            ) : '—'),
        },
    ];

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
                <SimpleSelect label="Lab" placeholder="All labs" value={partnerId} options={partnerOptions} onChange={setPartnerId} className="w-full sm:w-64" />
                <SimpleSelect label="Status" placeholder="Any" value={status} options={toOptions(SETTLEMENT_BATCH_STATUSES)} onChange={setStatus} className="w-full sm:w-48" />
                {canManage && (
                    <Button size="sm" color="primary" className="ml-auto" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setDraft({ partner_id: partnerId, period_end: todayYmd() }); createModal.onOpen(); }}>
                        New payout batch
                    </Button>
                )}
            </div>
            {error && <Alert variant="danger" title="Failed to load batches" message={apiError(error)} />}
            <ResponsiveTable
                columns={columns}
                data={batches}
                isLoading={isLoading}
                emptyState={{ icon: 'inbox', title: 'No batches', description: 'Group unbatched ledger entries into a payout.' }}
                actions={[
                    { label: 'Export CSV', icon: <Download className="w-4 h-4" />, onClick: exportBatch },
                    ...(canManage ? [
                        {
                            label: 'Mark paid',
                            hidden: (r) => r.status !== 'open',
                            onClick: (r) => { setPaying(r); setPayoutRef(''); payModal.onOpen(); },
                        },
                        {
                            label: 'Cancel batch',
                            color: 'danger',
                            hidden: (r) => r.status !== 'open',
                            onClick: async (r) => {
                                try {
                                    await cancelBatch(r.id).unwrap();
                                    toast.success('Batch cancelled — its entries are unbatched again');
                                } catch (err) {
                                    toast.error(apiError(err));
                                }
                            },
                        },
                    ] : []),
                ]}
            />
            <FormModal
                isOpen={createModal.isOpen}
                onOpenChange={createModal.onOpenChange}
                title="New payout batch"
                submitLabel="Create batch"
                isLoading={creating}
                isDisabled={!draft.partner_id || !draft.period_end}
                onSubmit={async () => {
                    try {
                        await createBatch(draft).unwrap();
                        toast.success('Batch created');
                        createModal.onOpenChange(false);
                    } catch (err) {
                        toast.error(apiError(err, 'Could not create batch'));
                    }
                }}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Lab" isRequired value={draft.partner_id} options={partnerOptions}
                        onChange={(v) => setDraft((p) => ({ ...p, partner_id: v }))} />
                    <Input label="Include entries up to" type="date" isRequired value={draft.period_end}
                        onValueChange={(v) => setDraft((p) => ({ ...p, period_end: v }))} />
                    <p className="text-xs text-gray-500">All unbatched entries for this lab dated on or before this day are included.</p>
                </div>
            </FormModal>
            <FormModal
                isOpen={payModal.isOpen}
                onOpenChange={payModal.onOpenChange}
                title={`Mark ${paying_ ? money(paying_.total_amount) : ''} paid`}
                submitLabel="Mark paid"
                isLoading={paying}
                isDisabled={!payoutRef.trim()}
                onSubmit={async () => {
                    try {
                        await markPaid({ batchId: paying_.id, payout_reference: payoutRef.trim() }).unwrap();
                        toast.success('Batch marked paid');
                        payModal.onOpenChange(false);
                    } catch (err) {
                        toast.error(apiError(err, 'Could not mark paid'));
                    }
                }}
            >
                <Input label="Bank / UTR reference" isRequired value={payoutRef} onValueChange={setPayoutRef} />
            </FormModal>
        </div>
    );
}

export default function SettlementsPage() {
    const user = useSelector((state) => state.auth.user);
    const canManage = hasPermission(user, PERMISSIONS.SETTLEMENT_MANAGE_ANY);
    const canView = hasPermission(user, PERMISSIONS.SETTLEMENT_READ_ANY);
    const canOpenPartner = hasPermission(user, PERMISSIONS.PARTNER_READ_ANY);
    const canOpenOrder = hasPermission(user, PERMISSIONS.ORDER_READ_ANY);
    const initialPartnerId = useSearchParams().get('partner_id') || '';
    const [tab, setTab] = useState('ledger');
    const { data: partners } = useGetPartnersQuery({ limit: 200 }, { skip: !canView || !canOpenPartner });
    const partnerList = partners?.items || [];
    const partnerOptions = partnerList.map((p) => ({ value: p.id, label: p.display_name }));
    const partnerName = (id) => partnerList.find((p) => p.id === id)?.display_name || '—';

    if (!canView) {
        return (
            <ListPageLayout title="Settlements" breadcrumbs={[{ label: 'Settlements' }]}>
                <Alert variant="warning" message="You do not have permission to view settlements." />
            </ListPageLayout>
        );
    }

    return (
        <ListPageLayout title="Settlements" breadcrumbs={[{ label: 'Settlements' }]}>
            <Tabs aria-label="Settlement views" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))} variant="underlined">
                <Tab key="ledger" title="Ledger">
                    <div className="pt-4"><Ledger initialPartnerId={initialPartnerId} partnerOptions={partnerOptions} partnerName={partnerName} canManage={canManage}
                        canOpenPartner={canOpenPartner} canOpenOrder={canOpenOrder} /></div>
                </Tab>
                <Tab key="batches" title="Payout batches">
                    <div className="pt-4"><Batches initialPartnerId={initialPartnerId} partnerOptions={partnerOptions} canManage={canManage} canOpenPartner={canOpenPartner} /></div>
                </Tab>
            </Tabs>
        </ListPageLayout>
    );
}
