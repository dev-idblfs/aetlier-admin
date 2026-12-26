'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Edit, Eye, Plus, Trash2 } from '@/lib/icons';
import { Button, Chip, Select, SelectItem } from '@/lib/heroui';
import {
    Alert,
    ConfirmModal,
    EntityLink,
    ListPageLayout,
    ResponsiveTable,
    SearchInput,
    ServiceThumbnail,
    StatusBadge,
} from '@/components/ui';
import AccessDenied from '@/components/AccessDenied';
import CustomPackageDrawer from '@/features/packages/components/CustomPackageDrawer';
import { describeServices, formatInr, PACKAGE_FEATURE } from '@/features/packages/packageUtils';
import { useDebounce } from '@/hooks/useDebounce';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import { useDeletePackageMutation, useGetPackagesQuery, useUpdatePackageMutation } from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { getApiErrorMessage } from '@/lib/apiErrors';

const PAGE_SIZE = 20;
const TYPES = [
    { key: 'all', label: 'All packages' },
    { key: 'true', label: 'Reusable' },
    { key: 'false', label: 'One-off' },
];

export default function PackagesPage() {
    const router = useRouter();
    const authUser = useSelector((s) => s.auth.user);
    const { isOn } = useBrandFeatures();
    const canCreate = hasPermission(authUser, PERMISSIONS.PACKAGE_CREATE);
    const canUpdate = hasPermission(authUser, PERMISSIONS.PACKAGE_UPDATE);
    const canDelete = hasPermission(authUser, PERMISSIONS.SERVICE_DELETE);
    const canView = (canCreate || canUpdate) && isOn(PACKAGE_FEATURE);

    const [search, setSearch] = useState('');
    const [type, setType] = useState('all');
    const [page, setPage] = useState(1);
    const [customOpen, setCustomOpen] = useState(false);
    const [toDeactivate, setToDeactivate] = useState(null);
    const debounced = useDebounce(search, 350);

    const { data, isLoading, isError, error } = useGetPackagesQuery(
        {
            page,
            size: PAGE_SIZE,
            ...(debounced ? { search: debounced } : {}),
            ...(type !== 'all' ? { is_template: type } : {}),
        },
        { skip: !canView },
    );
    const [deletePackage, { isLoading: deleting }] = useDeletePackageMutation();
    const [updatePackage] = useUpdatePackageMutation();

    if (!canView) {
        return <AccessDenied title="Access denied" message="Packages need package permissions and the session packages feature." />;
    }

    const open = (row) => router.push(`/packages/${row.id}`);

    const deactivate = async () => {
        try {
            await deletePackage(toDeactivate.id).unwrap();
            toast.success('Package deactivated');
            setToDeactivate(null);
        } catch (err) {
            toast.error(getApiErrorMessage(err, 'Failed to deactivate package'));
        }
    };

    const activate = async (row) => {
        try {
            await updatePackage({ id: row.id, is_active: true }).unwrap();
            toast.success('Package activated');
        } catch (err) {
            toast.error(getApiErrorMessage(err, 'Failed to activate package'));
        }
    };

    const columns = [
        {
            key: 'name',
            label: 'Package',
            render: (row) => (
                <div className="flex items-center gap-3">
                    <ServiceThumbnail src={row.image_url} alt={row.name} />
                    <div className="min-w-0">
                        <span onClick={(e) => e.stopPropagation()}>
                            <EntityLink href={`/packages/${row.id}`}>{row.name}</EntityLink>
                        </span>
                        <p className="line-clamp-2 text-xs text-gray-500">{describeServices(row.services)}</p>
                    </div>
                </div>
            ),
        },
        {
            key: 'price',
            label: 'Price',
            render: (row) => (
                <div className="text-sm">
                    <p className="font-medium text-gray-900">{formatInr(row.final_price)}</p>
                    {Number(row.total_price) > Number(row.final_price) ? (
                        <p className="text-xs text-gray-400 line-through">{formatInr(row.total_price)}</p>
                    ) : null}
                </div>
            ),
        },
        {
            key: 'validity',
            label: 'Validity',
            render: (row) => <span className="text-sm">{row.valid_for_days ? `${row.valid_for_days} days` : 'No expiry'}</span>,
        },
        {
            key: 'type',
            label: 'Type',
            render: (row) => <Chip size="sm" variant="flat">{row.is_template ? 'Reusable' : 'One-off'}</Chip>,
        },
        {
            key: 'status',
            label: 'Status',
            render: (row) => <StatusBadge status={row.is_active ? 'active' : 'inactive'} />,
        },
    ];

    return (
        <ListPageLayout
            title="Packages"
            breadcrumbs={[{ label: 'Packages' }]}
            actions={canCreate ? (
                <div className="flex gap-2">
                    <Button size="sm" variant="flat" className="min-h-11" onPress={() => setCustomOpen(true)}>
                        Custom package
                    </Button>
                    <Button color="primary" size="sm" className="min-h-11" startContent={<Plus className="h-4 w-4" />} onPress={() => router.push('/packages/new')}>
                        New package
                    </Button>
                </div>
            ) : null}
            toolbar={(
                <>
                    <SearchInput
                        value={search}
                        onChange={(v) => { setSearch(v); setPage(1); }}
                        placeholder="Search packages..."
                        className="w-full sm:flex-1"
                    />
                    <Select
                        aria-label="Package type"
                        selectedKeys={[type]}
                        onSelectionChange={(keys) => { setType(Array.from(keys)[0] || 'all'); setPage(1); }}
                        className="w-full sm:w-44"
                    >
                        {TYPES.map((t) => <SelectItem key={t.key}>{t.label}</SelectItem>)}
                    </Select>
                </>
            )}
        >
            {isError ? <Alert variant="danger" title="Could not load packages" message={getApiErrorMessage(error, 'Please try again.')} /> : null}
            <ResponsiveTable
                columns={columns}
                data={data?.packages || []}
                isLoading={isLoading}
                onRowClick={open}
                page={page}
                totalPages={Math.ceil((data?.total || 0) / PAGE_SIZE)}
                onPageChange={setPage}
                emptyState={{ title: 'No packages found', description: 'Create a package of services at your own price.' }}
                actions={(row) => [
                    canUpdate
                        ? { label: 'Edit', icon: <Edit className="h-4 w-4" />, onClick: open }
                        : { label: 'View', icon: <Eye className="h-4 w-4" />, onClick: open },
                    canUpdate && !row.is_active ? { label: 'Activate', onClick: activate } : null,
                    canDelete && row.is_active ? { label: 'Deactivate', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: setToDeactivate } : null,
                ]}
            />
            <ConfirmModal
                isOpen={Boolean(toDeactivate)}
                onOpenChange={(isOpen) => !isOpen && setToDeactivate(null)}
                onConfirm={deactivate}
                isLoading={deleting}
                title="Deactivate package?"
                message={`${toDeactivate?.name || 'This package'} can no longer be sold. Sittings already sold are unaffected.`}
                confirmLabel="Deactivate"
                type="warning"
            />
            <CustomPackageDrawer isOpen={customOpen} onClose={() => setCustomOpen(false)} />
        </ListPageLayout>
    );
}
