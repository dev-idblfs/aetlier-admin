/**
 * Schedule every sitting of a prepaid credit at once: choose a pattern, preview conflicts,
 * adjust any date, then book all (the server books all or none).
 */

'use client';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Trash2 } from '@/lib/icons';
import { Button, Chip, Input, SearchableSelect, Select, SelectItem } from '@/lib/heroui';
import SideDrawer from '@/components/ui/SideDrawer';
import SlotPicker from '@/features/appointments/components/SlotPicker';
import {
    useBookSittingsMutation,
    useGetAppointmentDateAvailabilityQuery,
    useGetDoctorsQuery,
} from '@/redux/services/api';
import { formatInstant } from '@/features/marketplace/format';
import { doctorOptions } from '@/utils/pickerOptions';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';

const hhmm = (value) => String(value || '').slice(0, 5);
// The API's limit for one booking request (MAX_SITTINGS).
const MAX_SITTINGS = 60;

function ScheduleContent({ credit, onClose }) {
    const authUser = useSelector((s) => s.auth.user);
    const remaining = credit.sessions_remaining;
    const bookable = Math.min(remaining, MAX_SITTINGS);
    const [form, setForm] = useState({
        doctor_id: '',
        consultation_mode: 'in_person',
        count: String(bookable),
        start_date: '',
        time: '',
        interval_days: '7',
    });
    const [sittings, setSittings] = useState(null);
    const [edited, setEdited] = useState(false);

    const { data: doctors } = useGetDoctorsQuery(
        { is_active: true, is_published: true },
        { skip: !hasPermission(authUser, PERMISSIONS.DOCTOR_READ_ANY) },
    );
    const doctorItems = useMemo(() => doctorOptions(doctors), [doctors]);
    const { data: slots, isFetching: loadingSlots } = useGetAppointmentDateAvailabilityQuery(
        { serviceId: credit.service_id, date: form.start_date, doctorId: form.doctor_id },
        { skip: !form.doctor_id || !form.start_date },
    );
    const openSlots = useMemo(
        () => (Array.isArray(slots) ? slots : [])
            .filter((s) => s.is_available !== false)
            .map((s) => ({ time: hhmm(s.start_time) })),
        [slots],
    );
    const [bookSittings, { isLoading }] = useBookSittingsMutation();

    // Changing the pattern throws the preview away.
    const update = (patch) => {
        setForm((prev) => ({ ...prev, ...patch }));
        setSittings(null);
        setEdited(false);
    };
    const editRow = (index, patch) => {
        setSittings((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch, conflict: null, available: null } : row)));
        setEdited(true);
    };
    const removeRow = (index) => {
        setSittings((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== index) : null));
        setEdited(true);
    };

    const count = Number(form.count);
    const interval = Number(form.interval_days);
    const patternReady = form.doctor_id && form.start_date && form.time
        && Number.isInteger(count) && count >= 1 && count <= bookable
        && Number.isInteger(interval) && interval >= 1;
    const readyToBook = sittings && !edited && sittings.every((s) => s.available);

    const send = async (preview) => {
        const base = { creditId: credit.id, doctor_id: form.doctor_id, consultation_mode: form.consultation_mode, preview };
        const pattern = sittings
            ? { slots: sittings.map(({ date, time }) => ({ date, time: hhmm(time) })) }
            : { start_date: form.start_date, time: form.time, interval_days: interval, count };
        try {
            const result = await bookSittings({ ...base, ...pattern }).unwrap();
            if (result.booked) {
                toast.success(`${result.sittings.length} sittings booked`);
                onClose();
                return;
            }
            setSittings(result.sittings.map((s) => ({ ...s, time: hhmm(s.time) })));
            setEdited(false);
            if (!preview) toast.error('Nothing was booked. Fix the dates marked below.');
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to schedule sittings'));
        }
    };

    return (
        <SideDrawer
            isOpen
            onOpenChange={(open) => !open && onClose()}
            title={`Schedule sittings · ${credit.service_name}`}
            footer={(
                <>
                    <Button variant="flat" type="button" onPress={onClose}>Cancel</Button>
                    {readyToBook ? (
                        <Button color="primary" type="button" isLoading={isLoading} onPress={() => send(false)}>
                            Book all {sittings.length}
                        </Button>
                    ) : (
                        <Button
                            color="primary"
                            type="button"
                            isLoading={isLoading}
                            isDisabled={sittings ? sittings.some((s) => !s.date || !s.time) : !patternReady}
                            onPress={() => send(true)}
                        >
                            {sittings ? 'Check again' : 'Preview dates'}
                        </Button>
                    )}
                </>
            )}
        >
            <div className="space-y-4">
                <p className="text-sm text-gray-500">
                    {credit.package_name} · {remaining} of {credit.sessions_total} sittings left
                    {credit.expires_at ? ` · expires ${formatInstant(credit.expires_at, { hour: undefined, minute: undefined })}` : ''}
                </p>
                <SearchableSelect
                    label="Doctor"
                    placeholder="Search doctor"
                    items={doctorItems}
                    selectedKey={form.doctor_id}
                    onSelectionChange={(key) => update({ doctor_id: key || '' })}
                    withImages
                    isRequired
                    emptyLabel="No active doctors"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Select
                        label="Mode"
                        selectedKeys={[form.consultation_mode]}
                        onSelectionChange={(keys) => update({ consultation_mode: Array.from(keys)[0] || 'in_person' })}
                    >
                        <SelectItem key="in_person">In-clinic</SelectItem>
                        <SelectItem key="online">Online</SelectItem>
                    </Select>
                    <Input label="Sittings" type="number" min={1} max={bookable} value={form.count} onValueChange={(v) => update({ count: v })} />
                    <Input label="First date" type="date" value={form.start_date} onValueChange={(v) => update({ start_date: v })} />
                    <Input label="Every (days)" type="number" min={1} value={form.interval_days} onValueChange={(v) => update({ interval_days: v })} />
                    <Input label="Time" type="time" value={form.time} onValueChange={(v) => update({ time: v })} />
                </div>
                {form.doctor_id && form.start_date ? (
                    <SlotPicker
                        label="Open slots on the first date"
                        slots={openSlots}
                        value={form.time}
                        isLoading={loadingSlots}
                        onChange={(time) => update({ time })}
                    />
                ) : null}

                {sittings ? (
                    <ol className="space-y-2">
                        {sittings.map((row, index) => (
                            <li key={index} className="rounded-xl border border-gray-200 p-2.5">
                                <div className="flex items-center gap-2">
                                    <span className="w-5 shrink-0 text-sm text-gray-500">{index + 1}</span>
                                    <Input type="date" aria-label={`Sitting ${index + 1} date`} value={row.date} onValueChange={(date) => editRow(index, { date })} className="min-w-0 flex-1" />
                                    <Input type="time" aria-label={`Sitting ${index + 1} time`} value={row.time} onValueChange={(time) => editRow(index, { time })} className="w-28 shrink-0" />
                                    <Button isIconOnly type="button" variant="light" aria-label={`Remove sitting ${index + 1}`} onPress={() => removeRow(index)}>
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                                {row.available === true ? <Chip size="sm" color="success" variant="flat" className="ms-7 mt-1">Free</Chip> : null}
                                {row.available === false ? <p className="ms-7 mt-1 text-xs text-danger">{row.conflict || 'Not available'}</p> : null}
                            </li>
                        ))}
                    </ol>
                ) : null}
            </div>
        </SideDrawer>
    );
}

export default function ScheduleSittingsDrawer({ credit, onClose }) {
    return credit ? <ScheduleContent key={credit.id} credit={credit} onClose={onClose} /> : null;
}
