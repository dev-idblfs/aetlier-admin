/**
 * Partners (labs) — onboarding list.
 * Admin-managed in v1: staff create the lab, collect KYC, then activate it.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Chip, Input, Pagination, useDisclosure } from '@/lib/heroui';
import { Eye, Plus } from '@/lib/icons';
import { Alert, FilterBar, FormModal, ListPageLayout, ResponsiveTable, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useCreatePartnerMutation, useGetPartnersQuery } from '@/redux/services/marketplaceApi';
import RowLink from '@/features/marketplace/components/RowLink';
import { PARTNER_STATUSES } from '@/features/marketplace/constants';
import { apiError, formatInstant, humanize } from '@/features/marketplace/format';

const PAGE_SIZE = 20;
const EMPTY_FORM = { display_name: '', legal_name: '', support_phone: '', support_email: '', gstin: '', pan: '' };

export default function PartnersPage() {
    const router = useRouter();
    const user = useSelector((state) => state.auth.user);
    const canManage = hasPermission(user, PERMISSIONS.PARTNER_MANAGE_ANY);
    const canView = hasPermission(user, PERMISSIONS.PARTNER_READ_ANY);
    const canOpenOrders = hasPermission(user, PERMISSIONS.ORDER_READ_ANY);
    const canOpenSettlements = hasPermission(user, PERMISSIONS.SETTLEMENT_READ_ANY);

    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const debouncedSearch = useDebounce(search, 300);

    const { data, isLoading, error } = useGetPartnersQuery({
        q: debouncedSearch,
        status_filter: status,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
    }, { skip: !canView });
    const partners = data?.items || [];
    const total = data?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const { isOpen, onOpen, onOpenChange } = useDisclosure();
    const [form, setForm] = useState(EMPTY_FORM);
    const [createPartner, { isLoading: isCreating }] = useCreatePartnerMutation();
    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

    const handleCreate = async () => {
        const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== ''));
        try {
            const created = await createPartner({ partner_type: 'diagnostic_lab', ...body }).unwrap();
            toast.success('Partner created — add KYC, bank and commercial terms next');
            onOpenChange(false);
            setForm(EMPTY_FORM);
            router.push(`/partners/${created.id}`);
        } catch (err) {
            toast.error(apiError(err, 'Could not create partner'));
        }
    };

    const clearAll = () => { setSearch(''); setStatus(''); setPage(1); };

    const columns = [
        {
            key: 'name',
            label: 'Lab',
            render: (row) => (
                <div>
                    <RowLink href={`/partners/${row.id}`}>{row.display_name}</RowLink>
                    <p className="text-xs text-gray-500">{row.legal_name}</p>
                </div>
            ),
        },
        {
            key: 'accreditations',
            label: 'Accreditation',
            render: (row) =>
                row.accreditations?.length ? (
                    <div className="flex flex-wrap gap-1">
                        {row.accreditations.map((a) => (
                            <Chip key={a} size="sm" variant="flat" color="success">{a}</Chip>
                        ))}
                    </div>
                ) : (
                    <span className="text-xs text-gray-400">None valid</span>
                ),
        },
        { key: 'offering_count', label: 'Tests listed', render: (row) => row.offering_count ?? 0 },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'created_at', label: 'Created', render: (row) => formatInstant(row.created_at, { hour: undefined, minute: undefined }) },
    ];

    return (
        <ListPageLayout
            title="Partners"
            breadcrumbs={[{ label: 'Partners' }]}
            actions={canManage ? (
                <Button color="primary" size="sm" startContent={<Plus className="w-4 h-4" />} onPress={onOpen}>
                    <span className="hidden sm:inline">Add lab</span>
                </Button>
            ) : null}
            toolbar={(
                <FilterBar
                    searchValue={search}
                    onSearchChange={(v) => { setSearch(v); setPage(1); }}
                    searchPlaceholder="Search by name, legal name or GSTIN..."
                    activeFiltersCount={status ? 1 : 0}
                    onClearAll={clearAll}
                >
                    <div className="flex flex-wrap gap-2 col-span-full">
                        {['', ...PARTNER_STATUSES].map((s) => (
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
            {!canView && <Alert variant="warning" message="You do not have permission to view partners." />}
            {error && <Alert variant="danger" title="Failed to load partners" message={apiError(error)} />}
            <div className="text-sm text-gray-500">{total} partner{total === 1 ? '' : 's'}</div>

            <ResponsiveTable
                columns={columns}
                data={partners}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/partners/${row.id}`)}
                emptyState={{
                    icon: 'inbox',
                    title: search || status ? 'No partners match' : 'No partners yet',
                    description: search || status ? 'Try clearing the filters.' : 'Add a diagnostic lab to start listing its tests.',
                    ...(search || status
                        ? { onAction: clearAll, actionLabel: 'Clear filters' }
                        : canManage ? { onAction: onOpen, actionLabel: 'Add lab' } : {}),
                }}
                actions={(row) => [
                    { label: 'Open', icon: <Eye className="w-4 h-4" />, onClick: () => router.push(`/partners/${row.id}`) },
                    ...(canOpenOrders ? [{ label: 'View orders', onClick: () => router.push(`/lab-orders?partner_id=${row.id}`) }] : []),
                    ...(canOpenSettlements ? [{ label: 'View settlements', onClick: () => router.push(`/settlements?partner_id=${row.id}`) }] : []),
                ]}
            />

            {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <Pagination total={totalPages} page={page} onChange={setPage} showControls />
                </div>
            )}

            <FormModal
                isOpen={isOpen}
                onOpenChange={onOpenChange}
                title="Add diagnostic lab"
                submitLabel="Create"
                onSubmit={handleCreate}
                isLoading={isCreating}
                isDisabled={!form.display_name.trim() || !form.legal_name.trim()}
            >
                <div className="space-y-4">
                    <Input label="Display name" isRequired value={form.display_name} onValueChange={set('display_name')}
                        description="Shown to customers, e.g. “Acme Diagnostics”" />
                    <Input label="Legal name" isRequired value={form.legal_name} onValueChange={set('legal_name')}
                        description="As on GST / registration — shown as the seller at checkout" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Support phone" value={form.support_phone} onValueChange={set('support_phone')} />
                        <Input label="Support email" type="email" value={form.support_email} onValueChange={set('support_email')} />
                        <Input label="GSTIN" value={form.gstin} onValueChange={(v) => set('gstin')(v.toUpperCase())} />
                        <Input label="PAN" value={form.pan} onValueChange={(v) => set('pan')(v.toUpperCase())} />
                    </div>
                    <p className="text-xs text-gray-500">
                        The lab starts as a draft. It can only go live once KYC documents, a verified bank
                        account and commercial terms are in place.
                    </p>
                </div>
            </FormModal>
        </ListPageLayout>
    );
}
