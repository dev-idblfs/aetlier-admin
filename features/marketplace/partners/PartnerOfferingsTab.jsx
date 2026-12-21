'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, useDisclosure } from '@/lib/heroui';
import { Edit, Plus } from '@/lib/icons';
import { FormModal, ResponsiveTable, SectionCard, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import {
    useGetDxCatalogItemsQuery,
    useGetPartnerOfferingsQuery,
    useImportPartnerOfferingsMutation,
    useUpsertPartnerOfferingMutation,
} from '@/redux/services/marketplaceApi';
import CsvImportCard from '../components/CsvImportCard';
import SimpleSelect from '../components/SimpleSelect';
import { apiError, formatInstant, money } from '../format';

const EMPTY_OFFERING = {
    catalog_item_id: '', catalog_item_name: '', partner_item_code: '', mrp: '', selling_price: '', partner_cost: '',
    tax_rate: '0', report_tat_hours: '24', supports_home_collection: true, supports_centre_visit: true, is_active: true,
};
const CSV_HEADER =
    'catalog_slug,partner_item_code,mrp,selling_price,partner_cost,tax_rate,report_tat_hours,home_collection,centre_visit,is_active';

const nullable = (v) => (v === '' || v === null || v === undefined ? null : v);

export default function PartnerOfferingsTab({ partner, canManage }) {
    const { data: offerings = [], isLoading } = useGetPartnerOfferingsQuery(partner.id);
    const [upsert, { isLoading: saving }] = useUpsertPartnerOfferingMutation();
    const [importOfferings] = useImportPartnerOfferingsMutation();

    const modal = useDisclosure();
    const [offering, setOffering] = useState(EMPTY_OFFERING);
    const setO = (key) => (value) => setOffering((p) => ({ ...p, [key]: value }));

    const [itemSearch, setItemSearch] = useState('');
    const debouncedSearch = useDebounce(itemSearch, 300);
    const { data: itemResults } = useGetDxCatalogItemsQuery(
        { q: debouncedSearch, limit: 20 },
        { skip: !modal.isOpen || Boolean(offering.id) },
    );
    const listed = new Set(offerings.map((o) => o.catalog_item_id));
    const itemOptions = (itemResults?.items || [])
        .filter((i) => !listed.has(i.id))
        .map((i) => ({ value: i.id, label: `${i.name} (${i.item_type})${i.is_published ? '' : ' · draft'}` }));

    const [filter, setFilter] = useState('');
    const visible = offerings.filter(
        (o) => !filter || `${o.catalog_item_name} ${o.partner_item_code || ''}`.toLowerCase().includes(filter.toLowerCase()),
    );

    const handleSave = async () => {
        try {
            await upsert({
                partnerId: partner.id,
                catalog_item_id: offering.catalog_item_id,
                partner_item_code: nullable(offering.partner_item_code),
                mrp: offering.mrp,
                selling_price: offering.selling_price,
                partner_cost: nullable(offering.partner_cost),
                tax_rate: offering.tax_rate || '0',
                report_tat_hours: Number(offering.report_tat_hours),
                supports_home_collection: offering.supports_home_collection,
                supports_centre_visit: offering.supports_centre_visit,
                is_active: offering.is_active,
            }).unwrap();
            toast.success('Price saved');
            modal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not save price'));
        }
    };

    const columns = useMemo(() => [
        {
            key: 'item',
            label: 'Test / package',
            render: (r) => (
                <div>
                    <p className="font-medium text-gray-900">{r.catalog_item_name}</p>
                    <p className="text-xs text-gray-500">{r.partner_item_code || 'No lab code'}</p>
                </div>
            ),
        },
        {
            key: 'price',
            label: 'Price',
            render: (r) => (
                <div className="text-sm">
                    <span className="font-medium">{money(r.selling_price)}</span>
                    {Number(r.mrp) > Number(r.selling_price) && (
                        <span className="ml-1 text-xs text-gray-400 line-through">{money(r.mrp)}</span>
                    )}
                </div>
            ),
        },
        { key: 'cost', label: 'Lab cost', render: (r) => money(r.partner_cost) },
        { key: 'tat', label: 'Report in', render: (r) => `${r.report_tat_hours} h` },
        {
            key: 'modes',
            label: 'Modes',
            render: (r) => [r.supports_home_collection && 'Home', r.supports_centre_visit && 'Centre'].filter(Boolean).join(' · ') || '—',
        },
        { key: 'active', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
        { key: 'updated', label: 'Price updated', render: (r) => formatInstant(r.price_updated_at) },
    ], []);

    return (
        <div className="space-y-6">
            <SectionCard
                title="Price list"
                description="This lab's price for each master test or package. Checkout always re-prices from here; customers never send prices."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setOffering(EMPTY_OFFERING); setItemSearch(''); modal.onOpen(); }}>
                        Add test
                    </Button>
                ) : null}
            >
                {canManage && (
                    <div className="mb-4">
                        <CsvImportCard
                            title="Import price list"
                            blockOnErrors
                            help="Rows match master items by catalog_slug. Prices are tax-inclusive; tax_rate is the GST % contained in them."
                            templateHeader={CSV_HEADER}
                            onImport={({ file, dryRun }) => importOfferings({ partnerId: partner.id, file, dryRun }).unwrap()}
                            renderResult={(r) => (
                                <div className="text-sm space-y-2">
                                    <p>
                                        {r.dry_run ? 'Preview: ' : ''}{r.created} new · {r.updated} updated · {r.unchanged} unchanged
                                        {r.errors ? ` · ${r.errors} errors` : ''}
                                    </p>
                                    <div className="max-h-64 overflow-y-auto">
                                        <table className="w-full text-xs">
                                            <thead className="text-left text-gray-500">
                                                <tr><th className="py-1 pr-2">Line</th><th className="pr-2">Item</th><th className="pr-2">Action</th><th>Changes / error</th></tr>
                                            </thead>
                                            <tbody>
                                                {r.rows.filter((row) => row.action !== 'unchanged').map((row) => (
                                                    <tr key={row.line} className="border-t border-gray-100 align-top">
                                                        <td className="py-1 pr-2">{row.line}</td>
                                                        <td className="pr-2">{row.catalog_item_slug || row.partner_item_code || '—'}</td>
                                                        <td className="pr-2">{row.action}</td>
                                                        <td className={row.error ? 'text-danger' : ''}>
                                                            {row.error || Object.entries(row.changes || {})
                                                                .map(([k, v]) => `${k}: ${Array.isArray(v) ? `${v[0] ?? '—'} → ${v[1] ?? '—'}` : v}`)
                                                                .join(', ')}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        />
                    </div>
                )}
                <Input aria-label="Filter price list" placeholder="Filter by test name or lab code…" value={filter}
                    onValueChange={setFilter} className="mb-3 max-w-sm" />
                <ResponsiveTable
                    columns={columns}
                    data={visible}
                    isLoading={isLoading}
                    emptyState={{ icon: 'inbox', title: 'No tests listed', description: 'Add tests or import the lab’s price list.' }}
                    actions={canManage ? [{
                        label: 'Edit',
                        icon: <Edit className="w-4 h-4" />,
                        onClick: (row) => {
                            setOffering({
                                ...EMPTY_OFFERING,
                                ...row,
                                partner_item_code: row.partner_item_code || '',
                                partner_cost: row.partner_cost ?? '',
                                mrp: String(row.mrp),
                                selling_price: String(row.selling_price),
                                tax_rate: String(row.tax_rate ?? '0'),
                                report_tat_hours: String(row.report_tat_hours),
                            });
                            modal.onOpen();
                        },
                    }] : []}
                />
            </SectionCard>

            <FormModal
                isOpen={modal.isOpen}
                onOpenChange={modal.onOpenChange}
                title={offering.id ? `Edit ${offering.catalog_item_name}` : 'Add test to price list'}
                onSubmit={handleSave}
                isLoading={saving}
                isDisabled={
                    !offering.catalog_item_id || offering.mrp === '' || offering.selling_price === ''
                    || Number(offering.selling_price) > Number(offering.mrp)
                    || (!offering.supports_home_collection && !offering.supports_centre_visit)
                }
            >
                <div className="space-y-4">
                    {!offering.id && (
                        <>
                            <Input label="Find master test" placeholder="Type to search the catalog…" value={itemSearch}
                                onValueChange={setItemSearch} />
                            <SimpleSelect label="Master item" isRequired value={offering.catalog_item_id} options={itemOptions}
                                onChange={setO('catalog_item_id')} placeholder={itemOptions.length ? 'Select' : 'No unlisted matches'} />
                        </>
                    )}
                    <Input label="Lab item code" value={offering.partner_item_code} onValueChange={setO('partner_item_code')}
                        description="The lab's own code — used to match future CSV imports" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="MRP (₹)" type="number" min="0" step="0.01" isRequired value={offering.mrp} onValueChange={setO('mrp')} />
                        <Input label="Selling price (₹)" type="number" min="0" step="0.01" isRequired value={offering.selling_price}
                            onValueChange={setO('selling_price')}
                            errorMessage={Number(offering.selling_price) > Number(offering.mrp) ? 'Cannot exceed MRP' : undefined}
                            isInvalid={Number(offering.selling_price) > Number(offering.mrp)} />
                        <Input label="Lab cost (₹)" type="number" min="0" step="0.01" value={offering.partner_cost}
                            onValueChange={setO('partner_cost')} description="Needed for the partner-cost commission model" />
                        <Input label="GST % in price" type="number" min="0" max="28" step="0.01" value={offering.tax_rate}
                            onValueChange={setO('tax_rate')} description="0 for exempt diagnostic services" />
                        <Input label="Report turnaround (hours)" type="number" min="1" value={offering.report_tat_hours}
                            onValueChange={setO('report_tat_hours')} />
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm">
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={offering.supports_home_collection}
                                onChange={(e) => setO('supports_home_collection')(e.target.checked)} />
                            Home collection
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={offering.supports_centre_visit}
                                onChange={(e) => setO('supports_centre_visit')(e.target.checked)} />
                            Centre visit
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={offering.is_active} onChange={(e) => setO('is_active')(e.target.checked)} />
                            Active
                        </label>
                    </div>
                </div>
            </FormModal>
        </div>
    );
}
