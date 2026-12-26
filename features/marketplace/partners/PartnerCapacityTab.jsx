'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, useDisclosure } from '@/lib/heroui';
import { Edit, Plus, Trash2 } from '@/lib/icons';
import { FormModal, ResponsiveTable, SectionCard } from '@/components/ui';
import {
    useAddPartnerCapacityExceptionMutation,
    useDeletePartnerCapacityExceptionMutation,
    useDeletePartnerCapacityTemplateMutation,
    useGetPartnerCapacityExceptionsQuery,
    useGetPartnerCapacityTemplatesQuery,
    useGetPartnerSlotsQuery,
    useSavePartnerCapacityTemplateMutation,
} from '@/redux/services/marketplaceApi';
import SimpleSelect from '../components/SimpleSelect';
import { FULFILLMENT_MODES, WEEKDAYS } from '../constants';
import { apiError, formatSlot, humanize, toOptions } from '../format';

const hhmm = (t) => (t ? String(t).slice(0, 5) : '');
const todayYmd = () => new Date().toISOString().slice(0, 10);
const EMPTY_TEMPLATE = {
    fulfillment_mode: 'home_collection', partner_location_id: '', weekdays: [0, 1, 2, 3, 4, 5],
    start_time: '07:00', end_time: '11:00', slot_minutes: '30', capacity: '4', is_active: true,
};
const EMPTY_EXCEPTION = {
    on_date: '', fulfillment_mode: '', partner_location_id: '', start_time: '', end_time: '', capacity_override: '0', reason: '',
};

export default function PartnerCapacityTab({ partner, canManage }) {
    const partnerId = partner.id;
    const locations = partner.locations || [];
    const locationName = (id) => locations.find((l) => l.id === id)?.name || 'Home visits';
    const locationOptions = locations.map((l) => ({ value: l.id, label: l.name }));

    const { data: templates = [], isLoading } = useGetPartnerCapacityTemplatesQuery(partnerId);
    const { data: exceptions = [] } = useGetPartnerCapacityExceptionsQuery({ partnerId, fromDate: todayYmd() });
    const [saveTemplate, { isLoading: savingTemplate }] = useSavePartnerCapacityTemplateMutation();
    const [deleteTemplate] = useDeletePartnerCapacityTemplateMutation();
    const [addException, { isLoading: addingException }] = useAddPartnerCapacityExceptionMutation();
    const [deleteException] = useDeletePartnerCapacityExceptionMutation();

    const templateModal = useDisclosure();
    const [template, setTemplate] = useState(EMPTY_TEMPLATE);
    const setT = (key) => (value) => setTemplate((p) => ({ ...p, [key]: value }));
    const exceptionModal = useDisclosure();
    const [exception, setException] = useState(EMPTY_EXCEPTION);
    const setE = (key) => (value) => setException((p) => ({ ...p, [key]: value }));

    const [previewDate, setPreviewDate] = useState(todayYmd());
    const [previewMode, setPreviewMode] = useState('home_collection');
    const [previewLocation, setPreviewLocation] = useState('');
    const { data: slots = [], isFetching: slotsLoading } = useGetPartnerSlotsQuery(
        { partnerId, mode: previewMode, on: previewDate, locationId: previewLocation },
        { skip: !previewDate || (previewMode === 'centre_visit' && !previewLocation) },
    );

    const isCentre = template.fulfillment_mode === 'centre_visit';

    const handleTemplate = async () => {
        const { id: templateId, weekdays, ...rest } = template;
        const base = {
            ...rest,
            partner_location_id: isCentre ? rest.partner_location_id : null,
            slot_minutes: Number(rest.slot_minutes),
            capacity: Number(rest.capacity),
        };
        try {
            // Editing changes one weekday row; creating fans out one row per selected weekday.
            const days = templateId ? [template.weekday] : weekdays;
            for (const weekday of days) {
                await saveTemplate({ partnerId, templateId, ...base, weekday }).unwrap();
            }
            toast.success('Capacity saved');
            templateModal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not save capacity'));
        }
    };

    const handleException = async () => {
        try {
            await addException({
                partnerId,
                on_date: exception.on_date,
                fulfillment_mode: exception.fulfillment_mode || null,
                partner_location_id: exception.partner_location_id || null,
                start_time: exception.start_time || null,
                end_time: exception.end_time || null,
                capacity_override: Number(exception.capacity_override),
                reason: exception.reason || null,
            }).unwrap();
            toast.success('Exception added');
            exceptionModal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not add exception'));
        }
    };

    const templateColumns = useMemo(() => [
        { key: 'weekday', label: 'Day', render: (r) => WEEKDAYS[r.weekday] },
        { key: 'mode', label: 'Mode', render: (r) => humanize(r.fulfillment_mode) },
        { key: 'where', label: 'Where', render: (r) => locationName(r.partner_location_id) },
        { key: 'window', label: 'Window', render: (r) => `${hhmm(r.start_time)}–${hhmm(r.end_time)}` },
        { key: 'slot', label: 'Slot', render: (r) => `${r.slot_minutes} min` },
        { key: 'capacity', label: 'Per slot', render: (r) => r.capacity },
        { key: 'active', label: 'Active', render: (r) => (r.is_active ? 'Yes' : 'No') },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    ], [locations]);

    const sortedTemplates = [...templates].sort(
        (a, b) => a.weekday - b.weekday || hhmm(a.start_time).localeCompare(hhmm(b.start_time)),
    );

    return (
        <div className="space-y-6">
            <SectionCard
                title="Weekly capacity"
                description="Bookable windows per weekday. Slots are local time; capacity is how many bookings each slot accepts."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setTemplate(EMPTY_TEMPLATE); templateModal.onOpen(); }}>
                        Add window
                    </Button>
                ) : null}
            >
                <ResponsiveTable
                    columns={templateColumns}
                    data={sortedTemplates}
                    isLoading={isLoading}
                    emptyState={{ icon: 'inbox', title: 'No capacity', description: 'Without capacity windows no slots are offered.' }}
                    bulkActions={canManage ? [{
                        key: 'delete', label: 'Delete', danger: true,
                        run: (row) => deleteTemplate({ partnerId, templateId: row.id }).unwrap(),
                        confirm: 'No slots are offered in the deleted windows.',
                    }] : []}
                    actions={canManage ? [
                        {
                            label: 'Edit',
                            icon: <Edit className="w-4 h-4" />,
                            onClick: (row) => {
                                setTemplate({
                                    ...EMPTY_TEMPLATE,
                                    ...row,
                                    partner_location_id: row.partner_location_id || '',
                                    start_time: hhmm(row.start_time),
                                    end_time: hhmm(row.end_time),
                                    slot_minutes: String(row.slot_minutes),
                                    capacity: String(row.capacity),
                                });
                                templateModal.onOpen();
                            },
                        },
                        {
                            label: 'Delete',
                            icon: <Trash2 className="w-4 h-4" />,
                            color: 'danger',
                            onClick: async (row) => {
                                try {
                                    await deleteTemplate({ partnerId, templateId: row.id }).unwrap();
                                } catch (err) {
                                    toast.error(apiError(err));
                                }
                            },
                        },
                    ] : []}
                />
            </SectionCard>

            <SectionCard
                title="Holidays & exceptions"
                description="Override capacity on a date (0 = closed). Leave mode/centre empty to apply to everything."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setException(EMPTY_EXCEPTION); exceptionModal.onOpen(); }}>
                        Add exception
                    </Button>
                ) : null}
            >
                {exceptions.length ? (
                    <ul className="divide-y divide-gray-100">
                        {exceptions.map((x) => (
                            <li key={x.id} className="py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                                <div>
                                    <p className="font-medium text-gray-900">
                                        {x.on_date} · {x.capacity_override === 0 ? 'Closed' : `Capacity ${x.capacity_override}`}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        {x.fulfillment_mode ? humanize(x.fulfillment_mode) : 'All modes'}
                                        {x.partner_location_id ? ` · ${locationName(x.partner_location_id)}` : ''}
                                        {x.start_time ? ` · ${hhmm(x.start_time)}–${hhmm(x.end_time)}` : ' · all day'}
                                        {x.reason ? ` · ${x.reason}` : ''}
                                    </p>
                                </div>
                                {canManage && (
                                    <Button isIconOnly className="min-w-11 min-h-11 sm:min-w-8 sm:min-h-8" size="sm" variant="light" color="danger" aria-label="Delete exception"
                                        onPress={async () => {
                                            try {
                                                await deleteException({ partnerId, exceptionId: x.id }).unwrap();
                                            } catch (err) {
                                                toast.error(apiError(err));
                                            }
                                        }}>
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">No upcoming exceptions.</p>
                )}
            </SectionCard>

            <SectionCard title="Slot preview" description="What customers will see for a date, after holds and bookings.">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                    <Input label="Date" type="date" value={previewDate} onValueChange={setPreviewDate} />
                    <SimpleSelect label="Mode" value={previewMode} options={toOptions(FULFILLMENT_MODES)}
                        onChange={(v) => setPreviewMode(v || 'home_collection')} />
                    {previewMode === 'centre_visit' && (
                        <SimpleSelect label="Centre" value={previewLocation} options={locationOptions} onChange={setPreviewLocation} />
                    )}
                </div>
                {slotsLoading ? (
                    <p className="text-sm text-gray-500">Loading slots…</p>
                ) : slots.length ? (
                    <div className="flex flex-wrap gap-2">
                        {slots.map((s) => (
                            <span key={s.start_at}
                                className={`text-xs rounded-lg px-2 py-1 border ${s.available > 0 ? 'border-success-300 text-success-700' : 'border-gray-200 text-gray-400 line-through'}`}>
                                {formatSlot(s.start_at, s.end_at).split(', ').pop()} · {s.available}/{s.capacity}
                            </span>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-gray-500">No slots on this date.</p>
                )}
            </SectionCard>

            <FormModal
                isOpen={templateModal.isOpen}
                onOpenChange={templateModal.onOpenChange}
                title={template.id ? `Edit ${WEEKDAYS[template.weekday]} window` : 'Add capacity window'}
                onSubmit={handleTemplate}
                isLoading={savingTemplate}
                isDisabled={(isCentre && !template.partner_location_id) || (!template.id && !template.weekdays.length)}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Mode" value={template.fulfillment_mode} options={toOptions(FULFILLMENT_MODES)}
                        onChange={(v) => setT('fulfillment_mode')(v || 'home_collection')} />
                    {isCentre && (
                        <SimpleSelect label="Centre" isRequired value={template.partner_location_id} options={locationOptions}
                            onChange={setT('partner_location_id')} />
                    )}
                    {!template.id && (
                        <div className="flex flex-wrap gap-3 text-sm">
                            {WEEKDAYS.map((day, index) => (
                                <label key={day} className="flex items-center gap-1">
                                    <input
                                        type="checkbox"
                                        checked={template.weekdays.includes(index)}
                                        onChange={(e) => setT('weekdays')(
                                            e.target.checked
                                                ? [...template.weekdays, index]
                                                : template.weekdays.filter((d) => d !== index),
                                        )}
                                    />
                                    {day}
                                </label>
                            ))}
                        </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="From" type="time" value={template.start_time} onValueChange={setT('start_time')} />
                        <Input label="To" type="time" value={template.end_time} onValueChange={setT('end_time')} />
                        <Input label="Slot length (min)" type="number" min="10" step="5" value={template.slot_minutes}
                            onValueChange={setT('slot_minutes')} />
                        <Input label="Bookings per slot" type="number" min="0" value={template.capacity} onValueChange={setT('capacity')} />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={template.is_active} onChange={(e) => setT('is_active')(e.target.checked)} />
                        Active
                    </label>
                </div>
            </FormModal>

            <FormModal
                isOpen={exceptionModal.isOpen}
                onOpenChange={exceptionModal.onOpenChange}
                title="Add capacity exception"
                onSubmit={handleException}
                isLoading={addingException}
                isDisabled={!exception.on_date || (Boolean(exception.start_time) !== Boolean(exception.end_time))}
            >
                <div className="space-y-4">
                    <Input label="Date" type="date" isRequired value={exception.on_date} onValueChange={setE('on_date')} />
                    <SimpleSelect label="Mode (optional)" placeholder="All modes" value={exception.fulfillment_mode}
                        options={toOptions(FULFILLMENT_MODES)} onChange={setE('fulfillment_mode')} />
                    <SimpleSelect label="Centre (optional)" placeholder="All" value={exception.partner_location_id}
                        options={locationOptions} onChange={setE('partner_location_id')} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="From (optional)" type="time" value={exception.start_time} onValueChange={setE('start_time')} />
                        <Input label="To (optional)" type="time" value={exception.end_time} onValueChange={setE('end_time')} />
                    </div>
                    <Input label="Capacity per slot" type="number" min="0" value={exception.capacity_override}
                        onValueChange={setE('capacity_override')} description="0 closes the window" />
                    <Input label="Reason" value={exception.reason} onValueChange={setE('reason')} placeholder="e.g. Diwali" />
                </div>
            </FormModal>
        </div>
    );
}
