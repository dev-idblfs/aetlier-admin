'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, useDisclosure } from '@/lib/heroui';
import { Download, Upload } from '@/lib/icons';
import { FormModal, SectionCard, StatusBadge } from '@/components/ui';
import {
    useAssignDxBookingAgentMutation,
    useLazyGetDxReportUrlQuery,
    useRescheduleDxBookingMutation,
    useTransitionDxBookingMutation,
    useUploadDxReportMutation,
} from '@/redux/services/marketplaceApi';
import KeyValueGrid from '../components/KeyValueGrid';
import SimpleSelect from '../components/SimpleSelect';
import { DX_BOOKING_MANUAL_ACTIONS } from '../constants';
import { apiError, formatInstant, formatSlot, humanize, localInputToWallClock } from '../format';
import StatusTimeline from './StatusTimeline';

const ACTION_LABELS = {
    sample_collected: 'Mark sample collected',
    customer_unavailable: 'Customer unavailable',
    in_processing: 'Mark in processing',
    sample_rejected: 'Sample rejected (recollect)',
    completed: 'Mark completed',
};
const RESCHEDULABLE = ['scheduled', 'agent_assigned', 'customer_unavailable', 'sample_rejected'];
const REPORTABLE = ['sample_collected', 'in_processing', 'report_partial', 'report_ready', 'completed'];

export default function BookingPanel({ booking, order, canManageBookings, canUploadReports }) {
    const orderId = order.id;
    const [transition, { isLoading: moving }] = useTransitionDxBookingMutation();
    const [assignAgent, { isLoading: assigning }] = useAssignDxBookingAgentMutation();
    const [reschedule, { isLoading: rescheduling }] = useRescheduleDxBookingMutation();
    const [uploadReport, { isLoading: uploading }] = useUploadDxReportMutation();
    const [getReportUrl] = useLazyGetDxReportUrlQuery();

    const agentModal = useDisclosure();
    const [agent, setAgent] = useState({ agent_name: '', agent_phone: '', partner_reference: '' });
    const noteModal = useDisclosure();
    const [pendingStatus, setPendingStatus] = useState(null);
    const [note, setNote] = useState('');
    const rescheduleModal = useDisclosure();
    const [newSlot, setNewSlot] = useState('');
    const reportModal = useDisclosure();
    const [report, setReport] = useState({ file: null, title: '', isPartial: false, orderItemId: '' });

    const isActiveOrder = order.status === 'confirmed';
    const isHome = booking.fulfillment_mode === 'home_collection';
    const actions = isActiveOrder ? DX_BOOKING_MANUAL_ACTIONS[booking.status] || [] : [];

    const run = async (fn, success) => {
        try {
            await fn();
            toast.success(success);
            return true;
        } catch (err) {
            toast.error(apiError(err));
            return false;
        }
    };

    const openReport = async (reportId) => {
        try {
            const res = await getReportUrl({ bookingId: booking.id, reportId }).unwrap();
            if (res?.url) window.open(res.url, '_blank', 'noopener,noreferrer');
        } catch (err) {
            toast.error(apiError(err, 'Could not open report'));
        }
    };

    return (
        <SectionCard
            title={`${booking.partner_name} · ${humanize(booking.fulfillment_mode)}`}
            description={formatSlot(booking.slot_start_at, booking.slot_end_at)}
            headerAction={<StatusBadge status={booking.status} />}
        >
            <KeyValueGrid
                columns={3}
                items={[
                    { label: 'Patient contact', value: [booking.contact_name, booking.contact_phone].filter(Boolean).join(' · ') },
                    isHome
                        ? { label: 'Collection address', value: [booking.service_address, booking.service_pincode].filter(Boolean).join(' – ') }
                        : { label: 'Centre', value: [booking.location_name, booking.location_address].filter(Boolean).join(', ') },
                    { label: 'Agent', value: booking.agent_name ? `${booking.agent_name}${booking.agent_phone ? ` · ${booking.agent_phone}` : ''}` : null },
                    { label: 'Collected at', value: booking.collected_at ? formatInstant(booking.collected_at) : null },
                    { label: 'Report ready at', value: booking.report_ready_at ? formatInstant(booking.report_ready_at) : null },
                    { label: 'Customer reschedule', value: booking.can_reschedule ? 'Allowed' : booking.reschedule_blocked_reason },
                ]}
            />

            {canManageBookings && isActiveOrder && (
                <div className="flex flex-wrap gap-2 mt-4">
                    {isHome && ['scheduled', 'agent_assigned'].includes(booking.status) && (
                        <Button size="sm" color="primary" variant={booking.agent_name ? 'flat' : 'solid'}
                            onPress={() => {
                                setAgent({ agent_name: booking.agent_name || '', agent_phone: booking.agent_phone || '', partner_reference: '' });
                                agentModal.onOpen();
                            }}>
                            {booking.agent_name ? 'Change agent' : 'Assign agent'}
                        </Button>
                    )}
                    {actions.map((target) => (
                        <Button key={target} size="sm" variant="flat"
                            color={['customer_unavailable', 'sample_rejected'].includes(target) ? 'warning' : 'default'}
                            isDisabled={moving}
                            onPress={() => { setPendingStatus(target); setNote(''); noteModal.onOpen(); }}>
                            {ACTION_LABELS[target] || humanize(target)}
                        </Button>
                    ))}
                    {RESCHEDULABLE.includes(booking.status) && (
                        <Button size="sm" variant="flat" onPress={() => { setNewSlot(''); rescheduleModal.onOpen(); }}>
                            Reschedule
                        </Button>
                    )}
                </div>
            )}

            {(booking.reports?.length > 0 || (canUploadReports && isActiveOrder && REPORTABLE.includes(booking.status))) && (
                <div className="mt-5">
                    <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-gray-900">Reports</p>
                        {canUploadReports && isActiveOrder && REPORTABLE.includes(booking.status) && booking.status !== 'completed' && (
                            <Button size="sm" variant="flat" color="primary" startContent={<Upload className="w-4 h-4" />}
                                onPress={() => {
                                    setReport({ file: null, title: '', isPartial: false, orderItemId: '' });
                                    reportModal.onOpen();
                                }}>
                                Upload report
                            </Button>
                        )}
                    </div>
                    {booking.reports?.length ? (
                        <ul className="divide-y divide-gray-100">
                            {booking.reports.map((r) => (
                                <li key={r.id} className="py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                                    <div>
                                        <p className="text-sm text-gray-900">
                                            {r.title} <span className="text-xs text-gray-500">v{r.version}{r.is_partial ? ' · partial' : ''}</span>
                                        </p>
                                        <p className="text-xs text-gray-500">Released {formatInstant(r.released_at || r.created_at)}</p>
                                    </div>
                                    <Button size="sm" variant="light" isIconOnly className="min-w-11 min-h-11 sm:min-w-8 sm:min-h-8" aria-label="View report" onPress={() => openReport(r.id)}>
                                        <Download className="w-4 h-4" />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-gray-500">No report uploaded yet.</p>
                    )}
                </div>
            )}

            {booking.history?.length > 0 && (
                <details className="mt-5">
                    <summary className="text-sm text-gray-600 cursor-pointer">Booking history</summary>
                    <StatusTimeline events={booking.history} />
                </details>
            )}

            <FormModal
                isOpen={agentModal.isOpen}
                onOpenChange={agentModal.onOpenChange}
                title="Assign collection agent"
                isLoading={assigning}
                isDisabled={!agent.agent_name.trim()}
                onSubmit={async () => {
                    const ok = await run(() => assignAgent({
                        orderId,
                        bookingId: booking.id,
                        agent_name: agent.agent_name.trim(),
                        agent_phone: agent.agent_phone || null,
                        partner_reference: agent.partner_reference || null,
                    }).unwrap(), 'Agent assigned — the customer is notified');
                    if (ok) agentModal.onOpenChange(false);
                }}
            >
                <div className="space-y-4">
                    <Input label="Agent name" isRequired value={agent.agent_name} onValueChange={(v) => setAgent((p) => ({ ...p, agent_name: v }))} />
                    <Input label="Agent phone" value={agent.agent_phone} onValueChange={(v) => setAgent((p) => ({ ...p, agent_phone: v }))} />
                    <Input label="Lab booking reference" value={agent.partner_reference}
                        onValueChange={(v) => setAgent((p) => ({ ...p, partner_reference: v }))} />
                </div>
            </FormModal>

            <FormModal
                isOpen={noteModal.isOpen}
                onOpenChange={noteModal.onOpenChange}
                title={ACTION_LABELS[pendingStatus] || humanize(pendingStatus)}
                submitLabel="Confirm"
                isLoading={moving}
                onSubmit={async () => {
                    const ok = await run(
                        () => transition({ orderId, bookingId: booking.id, status: pendingStatus, note: note || null }).unwrap(),
                        'Booking updated',
                    );
                    if (ok) noteModal.onOpenChange(false);
                }}
            >
                <Input label="Note (optional)" value={note} onValueChange={setNote}
                    description={pendingStatus === 'sample_rejected' ? 'Explain why; then reschedule a recollection.' : undefined} />
            </FormModal>

            <FormModal
                isOpen={rescheduleModal.isOpen}
                onOpenChange={rescheduleModal.onOpenChange}
                title="Reschedule booking"
                isLoading={rescheduling}
                isDisabled={!newSlot}
                onSubmit={async () => {
                    const ok = await run(
                        () => reschedule({ orderId, bookingId: booking.id, slot_start_at: localInputToWallClock(newSlot) }).unwrap(),
                        'Rescheduled — the customer is notified',
                    );
                    if (ok) rescheduleModal.onOpenChange(false);
                }}
            >
                <Input label="New slot start (local time)" type="datetime-local" value={newSlot} onValueChange={setNewSlot}
                    description="Must match a slot with free capacity (see the lab's Capacity tab)." />
            </FormModal>

            <FormModal
                isOpen={reportModal.isOpen}
                onOpenChange={reportModal.onOpenChange}
                title="Upload report"
                submitLabel="Upload & release"
                isLoading={uploading}
                isDisabled={!report.file}
                onSubmit={async () => {
                    const ok = await run(() => uploadReport({
                        orderId,
                        bookingId: booking.id,
                        file: report.file,
                        title: report.title || undefined,
                        isPartial: report.isPartial,
                        orderItemId: report.orderItemId || undefined,
                    }).unwrap(), report.isPartial ? 'Partial report released' : 'Report released to the customer');
                    if (ok) reportModal.onOpenChange(false);
                }}
            >
                <div className="space-y-4">
                    <input type="file" accept="application/pdf" className="text-sm"
                        onChange={(e) => setReport((p) => ({ ...p, file: e.target.files?.[0] || null }))} />
                    <Input label="Title" value={report.title} onValueChange={(v) => setReport((p) => ({ ...p, title: v }))}
                        placeholder="Defaults to the test names" />
                    <SimpleSelect
                        label="For test (optional)"
                        placeholder="Whole booking"
                        value={report.orderItemId}
                        options={order.items.map((i) => ({ value: i.id, label: `${i.name} · ${i.beneficiary_name}` }))}
                        onChange={(v) => setReport((p) => ({ ...p, orderItemId: v }))}
                    />
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={report.isPartial} onChange={(e) => setReport((p) => ({ ...p, isPartial: e.target.checked }))} />
                        Partial report (more results to follow)
                    </label>
                    <p className="text-xs text-gray-500">
                        PDF only. A new upload for the same test supersedes the previous version. The customer gets a
                        notification with an in-app link — never a public file link.
                    </p>
                </div>
            </FormModal>
        </SectionCard>
    );
}
