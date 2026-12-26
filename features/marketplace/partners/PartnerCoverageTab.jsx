'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, useDisclosure } from '@/lib/heroui';
import { Edit as Pencil, Plus, Trash2 } from '@/lib/icons';
import { FormModal, ResponsiveTable, SectionCard, StatusBadge } from '@/components/ui';
import {
    useDeletePartnerServiceAreaMutation,
    useGetPartnerServiceAreasQuery,
    useImportPartnerServiceAreasMutation,
    useSavePartnerLocationMutation,
    useUpsertPartnerServiceAreasMutation,
} from '@/redux/services/marketplaceApi';
import CsvImportCard from '../components/CsvImportCard';
import SimpleSelect from '../components/SimpleSelect';
import { FULFILLMENT_MODES } from '../constants';
import { apiError, humanize, money, toOptions } from '../format';

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const EMPTY_LOCATION = {
    name: '', line1: '', line2: '', landmark: '', pincode: '', phone: '',
    opens: '07:00', closes: '19:00', sundays: false, is_walk_in_enabled: true, is_active: true,
};

/** Simple editor model ↔ API `opening_hours` ({ mon: [["07:00","19:00"]], ... }). */
const toHours = ({ opens, closes, sundays }) =>
    Object.fromEntries(DAY_KEYS.filter((d) => d !== 'sun' || sundays).map((d) => [d, [[opens, closes]]]));
const fromHours = (hours) => {
    const first = hours && Object.values(hours)[0]?.[0];
    return { opens: first?.[0] || '07:00', closes: first?.[1] || '19:00', sundays: Boolean(hours?.sun) };
};
const describeHours = (hours) => {
    if (!hours || !Object.keys(hours).length) return 'Hours not set';
    const { opens, closes, sundays } = fromHours(hours);
    return `${sundays ? 'Mon–Sun' : 'Mon–Sat'} ${opens}–${closes}`;
};

export default function PartnerCoverageTab({ partner, canManage }) {
    const [saveLocation, { isLoading: savingLocation }] = useSavePartnerLocationMutation();
    const locationModal = useDisclosure();
    const [location, setLocation] = useState(EMPTY_LOCATION);
    const setLoc = (key) => (value) => setLocation((p) => ({ ...p, [key]: value }));

    const [modeFilter, setModeFilter] = useState('');
    const { data: areas = [], isLoading: areasLoading } = useGetPartnerServiceAreasQuery({ partnerId: partner.id, mode: modeFilter });
    const [upsertAreas, { isLoading: addingArea }] = useUpsertPartnerServiceAreasMutation();
    const [importAreas] = useImportPartnerServiceAreasMutation();
    const [deleteArea] = useDeletePartnerServiceAreaMutation();
    const [newArea, setNewArea] = useState({ pincode: '', fulfillment_mode: 'home_collection', fee_override: '' });

    const handleLocation = async () => {
        const { id: locationId, opens, closes, sundays, city_name, state_name, ...rest } = location;
        try {
            await saveLocation({
                partnerId: partner.id,
                locationId,
                ...rest,
                line2: rest.line2 || null,
                landmark: rest.landmark || null,
                phone: rest.phone || null,
                opening_hours: toHours({ opens, closes, sundays }),
            }).unwrap();
            toast.success('Location saved');
            locationModal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not save location'));
        }
    };

    const handleAddArea = async () => {
        try {
            const result = await upsertAreas({
                partnerId: partner.id,
                rows: [{
                    pincode: newArea.pincode,
                    fulfillment_mode: newArea.fulfillment_mode,
                    fee_override: newArea.fee_override === '' ? null : newArea.fee_override,
                }],
            }).unwrap();
            if (result.errors?.length) toast.error(result.errors.join('; '));
            else toast.success('Service area saved');
            setNewArea((p) => ({ ...p, pincode: '', fee_override: '' }));
        } catch (err) {
            toast.error(apiError(err, 'Could not save service area'));
        }
    };

    const areaColumns = useMemo(() => [
        { key: 'pincode', label: 'PIN code', render: (r) => <span className="font-mono">{r.pincode}</span> },
        { key: 'city', label: 'City', render: (r) => r.city_name || '—' },
        { key: 'mode', label: 'Mode', render: (r) => humanize(r.fulfillment_mode) },
        { key: 'fee', label: 'Collection fee', render: (r) => (r.fee_override === null || r.fee_override === undefined ? 'Default' : money(r.fee_override)) },
        { key: 'active', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
    ], []);

    return (
        <div className="space-y-6">
            <SectionCard
                title="Collection centres"
                description="Walk-in locations customers can choose for centre visits."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setLocation(EMPTY_LOCATION); locationModal.onOpen(); }}>
                        Add centre
                    </Button>
                ) : null}
            >
                {partner.locations?.length ? (
                    <ul className="divide-y divide-gray-100">
                        {partner.locations.map((l) => (
                            <li key={l.id} className="py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                                <div className="min-w-0">
                                    <p className="font-medium text-gray-900">{l.name}</p>
                                    <p className="text-xs text-gray-500">
                                        {[l.line1, l.line2, l.landmark, l.city_name, l.pincode].filter(Boolean).join(', ')}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        {describeHours(l.opening_hours)} · {l.is_walk_in_enabled ? 'Walk-ins accepted' : 'Appointment only'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <StatusBadge status={l.is_active ? 'active' : 'inactive'} />
                                    {canManage && (
                                        <Button isIconOnly className="min-w-11 min-h-11 sm:min-w-8 sm:min-h-8" size="sm" variant="light" aria-label="Edit centre"
                                            onPress={() => {
                                                setLocation({
                                                    ...EMPTY_LOCATION,
                                                    ...l,
                                                    line2: l.line2 || '', landmark: l.landmark || '', phone: l.phone || '',
                                                    ...fromHours(l.opening_hours),
                                                });
                                                locationModal.onOpen();
                                            }}>
                                            <Pencil className="w-4 h-4" />
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">No collection centres.</p>
                )}
            </SectionCard>

            <SectionCard
                title="Service areas"
                description="PIN codes served per mode. Customers only see this lab where it serves their PIN code."
                headerAction={(
                    <SimpleSelect aria-label="Filter by mode" placeholder="All modes" value={modeFilter}
                        options={toOptions(FULFILLMENT_MODES)} onChange={setModeFilter} className="w-full sm:w-48" />
                )}
            >
                {canManage && (
                    <div className="space-y-4 mb-4">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                            <Input label="PIN code" maxLength={6} value={newArea.pincode}
                                onValueChange={(v) => setNewArea((p) => ({ ...p, pincode: v.replace(/\D/g, '') }))} />
                            <SimpleSelect label="Mode" value={newArea.fulfillment_mode} options={toOptions(FULFILLMENT_MODES)}
                                onChange={(v) => setNewArea((p) => ({ ...p, fulfillment_mode: v || 'home_collection' }))} />
                            <Input label="Fee override (₹)" type="number" min="0" value={newArea.fee_override}
                                onValueChange={(v) => setNewArea((p) => ({ ...p, fee_override: v }))} />
                            <Button color="primary" isDisabled={newArea.pincode.length !== 6} isLoading={addingArea} onPress={handleAddArea}>
                                Add PIN code
                            </Button>
                        </div>
                        <CsvImportCard
                            title="Bulk import PIN codes"
                            help="Adds or updates rows; existing PIN codes not in the file are left as they are. Unknown PIN codes are reported and skipped."
                            templateHeader="pincode,fulfillment_mode,fee_override,is_active"
                            onImport={({ file, dryRun }) => importAreas({ partnerId: partner.id, file, dryRun }).unwrap()}
                            renderResult={(r) => (
                                <div className="text-sm">
                                    <p>
                                        {r.dry_run ? 'Preview: ' : ''}{r.created} new · {r.updated} updated · {r.unchanged} unchanged
                                        {r.errors?.length ? ` · ${r.errors.length} errors` : ''}
                                    </p>
                                    {r.errors?.length > 0 && (
                                        <ul className="mt-2 max-h-40 overflow-y-auto text-xs text-danger list-disc pl-5">
                                            {r.errors.map((e) => <li key={e}>{e}</li>)}
                                        </ul>
                                    )}
                                </div>
                            )}
                        />
                    </div>
                )}
                <ResponsiveTable
                    columns={areaColumns}
                    data={areas}
                    searchable
                    bulkActions={canManage ? [{
                        key: 'remove', label: 'Remove', danger: true,
                        run: (row) => deleteArea({ partnerId: partner.id, areaId: row.id }).unwrap(),
                        confirm: 'This lab stops serving the removed PIN codes.',
                    }] : []}
                    isLoading={areasLoading}
                    emptyState={{ icon: 'inbox', title: 'No service areas', description: 'Add PIN codes to make this lab serviceable.' }}
                    actions={canManage ? [{
                        label: 'Remove',
                        icon: <Trash2 className="w-4 h-4" />,
                        color: 'danger',
                        onClick: async (row) => {
                            try {
                                await deleteArea({ partnerId: partner.id, areaId: row.id }).unwrap();
                            } catch (err) {
                                toast.error(apiError(err));
                            }
                        },
                    }] : []}
                />
            </SectionCard>

            <FormModal
                isOpen={locationModal.isOpen}
                onOpenChange={locationModal.onOpenChange}
                title={location.id ? 'Edit centre' : 'Add collection centre'}
                onSubmit={handleLocation}
                isLoading={savingLocation}
                isDisabled={!location.name.trim() || !location.line1.trim() || location.pincode.length !== 6}
            >
                <div className="space-y-4">
                    <Input label="Centre name" isRequired value={location.name} onValueChange={setLoc('name')} />
                    <Input label="Address line 1" isRequired value={location.line1} onValueChange={setLoc('line1')} />
                    <Input label="Address line 2" value={location.line2} onValueChange={setLoc('line2')} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Landmark" value={location.landmark} onValueChange={setLoc('landmark')} />
                        <Input label="PIN code" isRequired maxLength={6} value={location.pincode}
                            onValueChange={(v) => setLoc('pincode')(v.replace(/\D/g, ''))} />
                        <Input label="Phone" value={location.phone} onValueChange={setLoc('phone')} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Opens" type="time" value={location.opens} onValueChange={setLoc('opens')} />
                        <Input label="Closes" type="time" value={location.closes} onValueChange={setLoc('closes')} />
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm">
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={location.sundays} onChange={(e) => setLoc('sundays')(e.target.checked)} />
                            Open on Sundays
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={location.is_walk_in_enabled}
                                onChange={(e) => setLoc('is_walk_in_enabled')(e.target.checked)} />
                            Accepts walk-ins
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={location.is_active} onChange={(e) => setLoc('is_active')(e.target.checked)} />
                            Active
                        </label>
                    </div>
                </div>
            </FormModal>
        </div>
    );
}
