/**
 * Lab order detail — commercial view (items, price breakdown, payments, refunds)
 * plus fulfilment (lab bookings, agent, reports) and the full status history.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Input, Spinner, Textarea, useDisclosure } from '@/lib/heroui';
import { Alert, EntityLink, FormModal, ListPageLayout, RelatedLinks, SectionCard, StatusBadge } from '@/components/ui';
import { auditHistoryHref } from '@/components/audit/entityRoutes';
import useEntityHref from '@/hooks/useEntityHref';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import {
    useCancelLabOrderMutation,
    useGetLabOrderQuery,
    useRecordLabOrderOfflinePaymentMutation,
    useRefundLabOrderMutation,
} from '@/redux/services/marketplaceApi';
import KeyValueGrid from '@/features/marketplace/components/KeyValueGrid';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import BookingPanel from '@/features/marketplace/orders/BookingPanel';
import StatusTimeline from '@/features/marketplace/orders/StatusTimeline';
import { OFFLINE_PAYMENT_METHODS, ORDER_CANCEL_REASONS } from '@/features/marketplace/constants';
import { apiError, formatInstant, formatSlot, humanize, money, toOptions } from '@/features/marketplace/format';

// Clinic orders share this page: their lines point at a service or a session package.
const ITEM_ENTITY = { clinic_service: 'services', clinic_package: 'packages' };

const REFUND_REASONS = ['customer_request', 'order_cancelled', 'service_issue', 'duplicate_payment', 'goodwill', 'other'];

export default function LabOrderDetailPage() {
    const { id } = useParams();
    const hrefFor = useEntityHref();
    const user = useSelector((state) => state.auth.user);
    const can = (perm) => hasPermission(user, perm);
    const canManageOrder = can(PERMISSIONS.ORDER_MANAGE_ANY);
    const canRefund = can(PERMISSIONS.PAYMENT_REFUND_ANY);
    const canRecord = can(PERMISSIONS.PAYMENT_RECORD_ANY);
    const canView = can(PERMISSIONS.ORDER_READ_ANY);

    const { data: order, isLoading, error } = useGetLabOrderQuery(id, { skip: !canView });
    const [cancelOrder, { isLoading: cancelling }] = useCancelLabOrderMutation();
    const [refundOrder, { isLoading: refunding }] = useRefundLabOrderMutation();
    const [recordPayment, { isLoading: recording }] = useRecordLabOrderOfflinePaymentMutation();

    const cancelModal = useDisclosure();
    const [cancel, setCancel] = useState({ reason_code: 'customer_request', note: '', refund: true });
    const refundModal = useDisclosure();
    const [refund, setRefund] = useState({ payment_id: '', amount: '', reason_code: 'customer_request', note: '' });
    const payModal = useDisclosure();
    const [offline, setOffline] = useState({ amount: '', method: 'cash', external_reference: '' });

    const run = async (fn, success, modal) => {
        try {
            await fn();
            toast.success(success);
            modal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err));
        }
    };

    const refundable = (order?.payments || []).filter(
        (p) => p.status === 'succeeded' && Number(p.amount) > Number(p.amount_refunded),
    );
    const canCancelNow = order && ['pending_payment', 'confirmed'].includes(order.status);
    const anyCollected = order?.bookings?.some((b) => !['scheduled', 'agent_assigned', 'customer_unavailable', 'cancelled'].includes(b.status));

    return (
        <ListPageLayout
            title={order ? `Order ${order.order_number}` : 'Order'}
            breadcrumbs={[{ label: 'Lab orders', href: '/lab-orders' }, { label: order?.order_number || '…' }]}
            actions={order && canManageOrder && canCancelNow ? (
                <Button size="sm" color="danger" variant="flat"
                    onPress={() => { setCancel({ reason_code: 'customer_request', note: '', refund: !anyCollected }); cancelModal.onOpen(); }}>
                    Cancel order
                </Button>
            ) : null}
        >
            {error && <Alert variant="danger" title="Failed to load order" message={apiError(error)} />}
            {!canView && <Alert variant="warning" message="You do not have permission to view lab orders." />}
            {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
            {order && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    <div className="xl:col-span-2 space-y-6">
                        <SectionCard
                            title={order.title}
                            description={`Placed ${formatInstant(order.created_at)}`}
                            headerAction={(
                                <div className="flex flex-wrap gap-2">
                                    <StatusBadge status={order.status} />
                                    <StatusBadge status={order.payment_state} />
                                </div>
                            )}
                        >
                            <KeyValueGrid
                                columns={3}
                                items={[
                                    { label: 'Customer', value: order.user_id && can(PERMISSIONS.USER_READ_ANY) ? <EntityLink href={`/users/${order.user_id}`}>{order.billing_name}</EntityLink> : order.billing_name },
                                    { label: 'Phone', value: order.billing_phone },
                                    { label: 'Email', value: order.billing_email },
                                    { label: 'Pay by', value: order.payment_preference === 'online' ? 'Online (prepaid)' : 'At collection' },
                                    { label: 'Payment hold until', value: order.status === 'pending_payment' ? formatInstant(order.hold_expires_at) : null },
                                    { label: 'Cancellation', value: order.cancel_reason ? `${humanize(order.cancel_reason)}${order.cancel_note ? ` — ${order.cancel_note}` : ''}` : null },
                                ]}
                            />

                        </SectionCard>

                        <RelatedLinks
                            title="Related records"
                            items={[
                                ...(order.invoice_id && can(PERMISSIONS.INVOICE_READ_ANY)
                                    ? [{ label: 'Invoice', href: `/invoices/${order.invoice_id}` }] : []),
                                ...(order.user_id && can(PERMISSIONS.USER_READ_ANY)
                                    ? [{ label: order.billing_name || 'Customer', meta: 'Customer', href: `/users/${order.user_id}` }] : []),
                                ...(order.visits || []).map((v) => ({
                                    label: v.service_name || 'Visit', meta: `Visit · ${formatSlot(v.slot_start_at)}`,
                                    href: hrefFor('appointments', v.appointment_id),
                                })).filter((item) => item.href),
                                ...(can(PERMISSIONS.PARTNER_READ_ANY)
                                    ? Array.from(new Map((order.bookings || []).map((b) => [b.partner_id, b.partner_name])))
                                        .map(([pid, name]) => ({ label: name, meta: 'Lab', href: `/partners/${pid}` })) : []),
                                ...(can(PERMISSIONS.PAYMENT_READ_ANY) && order.payments.length
                                    ? [{ label: 'All payments', meta: `${order.payments.length} on this order`, href: '/payments' }] : []),
                                ...(can(PERMISSIONS.SETTLEMENT_READ_ANY) ? [{ label: 'Partner settlements', href: '/settlements' }] : []),
                                ...(auditHistoryHref(user, 'commerce_order', order.id)
                                    ? [{ label: 'Audit history', href: auditHistoryHref(user, 'commerce_order', order.id) }] : []),
                            ]}
                        />

                        {order.bookings.map((booking) => (
                            <BookingPanel
                                key={booking.id}
                                booking={booking}
                                order={order}
                                canManageBookings={can(PERMISSIONS.DX_BOOKING_MANAGE_ANY)}
                                canUploadReports={can(PERMISSIONS.DX_REPORT_UPLOAD_ANY)}
                            />
                        ))}

                        <SectionCard title="Tests">
                            <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-sm min-w-[420px]">
                                <thead className="text-left text-xs text-gray-500">
                                    <tr><th className="py-1">Test</th><th>Patient</th><th className="text-right">MRP</th><th className="text-right">Price</th></tr>
                                </thead>
                                <tbody>
                                    {order.items.map((i) => (
                                        <tr key={i.id} className="border-t border-gray-100">
                                            <td className="py-2"><EntityLink href={hrefFor(ITEM_ENTITY[i.item_type], i.item_ref_id)}>{i.name}</EntityLink>{i.quantity > 1 ? ` × ${i.quantity}` : ''}</td>
                                            <td>{i.beneficiary_name}</td>
                                            <td className="text-right text-gray-400 line-through">{Number(i.mrp) > Number(i.unit_price) ? money(i.mrp) : ''}</td>
                                            <td className="text-right">{money(i.line_total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table></div>
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard title="Amount">
                            <dl className="text-sm space-y-1">
                                <div className="flex justify-between gap-3"><dt className="text-gray-500">MRP total</dt><dd>{money(order.mrp_total)}</dd></div>
                                <div className="flex justify-between gap-3"><dt className="text-gray-500">Tests</dt><dd>{money(order.subtotal)}</dd></div>
                                {order.adjustments.map((a) => (
                                    <div key={`${a.adjustment_type}-${a.label}`} className="flex justify-between gap-3">
                                        <dt className="text-gray-500">{a.label}</dt><dd>{money(a.amount)}</dd>
                                    </div>
                                ))}
                                <div className="flex justify-between font-semibold border-t border-gray-100 pt-1">
                                    <dt>Total</dt><dd>{money(order.grand_total)}</dd>
                                </div>
                                <div className="flex justify-between text-xs text-gray-500"><dt>Includes GST</dt><dd>{money(order.tax_total)}</dd></div>
                                <div className="flex justify-between gap-3"><dt className="text-gray-500">Paid</dt><dd>{money(order.amount_paid)}</dd></div>
                                {Number(order.amount_refunded) > 0 && (
                                    <div className="flex justify-between gap-3"><dt className="text-gray-500">Refunded</dt><dd>−{money(order.amount_refunded)}</dd></div>
                                )}
                                {Number(order.amount_due) > 0 && (
                                    <div className="flex justify-between text-warning-700 font-medium"><dt>Due</dt><dd>{money(order.amount_due)}</dd></div>
                                )}
                            </dl>
                            <div className="flex flex-wrap gap-2 mt-4">
                                {canRecord && order.status === 'confirmed' && Number(order.amount_due) > 0 && (
                                    <Button size="sm" color="primary"
                                        onPress={() => { setOffline({ amount: String(order.amount_due), method: 'cash', external_reference: '' }); payModal.onOpen(); }}>
                                        Record collection payment
                                    </Button>
                                )}
                                {canRefund && refundable.length > 0 && (
                                    <Button size="sm" variant="flat" color="warning"
                                        onPress={() => {
                                            const p = refundable[0];
                                            setRefund({ payment_id: p.id, amount: '', reason_code: 'customer_request', note: '' });
                                            refundModal.onOpen();
                                        }}>
                                        Refund
                                    </Button>
                                )}
                            </div>
                        </SectionCard>

                        <SectionCard title="Payments">
                            {order.payments.length ? (
                                <ul className="divide-y divide-gray-100">
                                    {order.payments.map((p) => (
                                        <li key={p.id} className="py-2 text-sm">
                                            <div className="flex justify-between gap-2">
                                                <span>{humanize(p.provider_key)}{p.method ? ` · ${humanize(p.method)}` : ''}</span>
                                                <StatusBadge status={p.status} />
                                            </div>
                                            <p className="text-xs text-gray-500">
                                                {money(p.amount)} · {formatInstant(p.succeeded_at || p.created_at)}
                                                {Number(p.amount_refunded) > 0 ? ` · refunded ${money(p.amount_refunded)}` : ''}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-sm text-gray-500">No payment attempts.</p>
                            )}
                        </SectionCard>

                        <SectionCard title="Order history">
                            <StatusTimeline events={order.history} />
                        </SectionCard>
                    </div>
                </div>
            )}

            <FormModal
                isOpen={cancelModal.isOpen}
                onOpenChange={cancelModal.onOpenChange}
                title="Cancel order"
                submitLabel="Cancel order"
                submitColor="danger"
                isLoading={cancelling}
                onSubmit={() => run(
                    () => cancelOrder({ orderId: id, reason_code: cancel.reason_code, note: cancel.note || null, refund: cancel.refund }).unwrap(),
                    'Order cancelled',
                    cancelModal,
                )}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Reason" value={cancel.reason_code} options={toOptions(ORDER_CANCEL_REASONS)}
                        onChange={(v) => setCancel((p) => ({ ...p, reason_code: v || 'other' }))} />
                    <Textarea label="Note" minRows={2} value={cancel.note} onValueChange={(v) => setCancel((p) => ({ ...p, note: v }))} />
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={cancel.refund} onChange={(e) => setCancel((p) => ({ ...p, refund: e.target.checked }))} />
                        Refund online payments in full
                    </label>
                    {anyCollected && (
                        <Alert variant="warning" compact
                            message="A sample has already been collected. The lab may still charge for it — refund only if agreed." />
                    )}
                    <p className="text-xs text-gray-500">Cash collected offline is never auto-refunded; settle it manually.</p>
                </div>
            </FormModal>

            <FormModal
                isOpen={refundModal.isOpen}
                onOpenChange={refundModal.onOpenChange}
                title="Refund payment"
                submitLabel="Issue refund"
                submitColor="warning"
                isLoading={refunding}
                isDisabled={!refund.payment_id}
                onSubmit={() => run(
                    () => refundOrder({
                        orderId: id,
                        payment_id: refund.payment_id,
                        amount: refund.amount === '' ? null : refund.amount,
                        reason_code: refund.reason_code,
                        note: refund.note || null,
                    }).unwrap(),
                    'Refund initiated — status updates when the provider confirms',
                    refundModal,
                )}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Payment" value={refund.payment_id}
                        options={refundable.map((p) => ({
                            value: p.id,
                            label: `${humanize(p.provider_key)} · ${money(Number(p.amount) - Number(p.amount_refunded))} refundable`,
                        }))}
                        onChange={(v) => setRefund((p) => ({ ...p, payment_id: v }))} />
                    <Input label="Amount (₹)" type="number" min="0" step="0.01" value={refund.amount}
                        onValueChange={(v) => setRefund((p) => ({ ...p, amount: v }))} description="Leave empty for the full refundable amount" />
                    <SimpleSelect label="Reason" value={refund.reason_code} options={toOptions(REFUND_REASONS)}
                        onChange={(v) => setRefund((p) => ({ ...p, reason_code: v || 'other' }))} />
                    <Textarea label="Note" minRows={2} value={refund.note} onValueChange={(v) => setRefund((p) => ({ ...p, note: v }))} />
                </div>
            </FormModal>

            <FormModal
                isOpen={payModal.isOpen}
                onOpenChange={payModal.onOpenChange}
                title="Record payment collected"
                isLoading={recording}
                isDisabled={!(Number(offline.amount) > 0)}
                onSubmit={() => run(
                    () => recordPayment({
                        orderId: id,
                        amount: offline.amount,
                        method: offline.method,
                        external_reference: offline.external_reference || null,
                    }).unwrap(),
                    'Payment recorded',
                    payModal,
                )}
            >
                <div className="space-y-4">
                    <Input label="Amount (₹)" type="number" min="0" step="0.01" isRequired value={offline.amount}
                        onValueChange={(v) => setOffline((p) => ({ ...p, amount: v }))} />
                    <SimpleSelect label="Method" value={offline.method} options={toOptions(OFFLINE_PAYMENT_METHODS)}
                        onChange={(v) => setOffline((p) => ({ ...p, method: v || 'cash' }))} />
                    <Input label="Reference" value={offline.external_reference} placeholder="UPI txn id / receipt no."
                        onValueChange={(v) => setOffline((p) => ({ ...p, external_reference: v }))} />
                </div>
            </FormModal>
        </ListPageLayout>
    );
}
