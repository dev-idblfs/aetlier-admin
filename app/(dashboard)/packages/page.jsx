'use client';

export const dynamic = 'force-dynamic';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Plus } from '@/lib/icons';
import { Button, Chip, Select, SelectItem } from '@/lib/heroui';
import {
    Alert,
    ConfirmModal,
    ListPageLayout,
    SearchInput,
} from '@/components/ui';
import AccessDenied from '@/components/AccessDenied';
import PackageCards from '@/features/packages/components/PackageCards';
import SellPackageDrawer from '@/features/packages/components/SellPackageDrawer';
import ScheduleSittingsDrawer from '@/features/packages/components/ScheduleSittingsDrawer';
import CustomPackageDrawer from '@/features/packages/components/CustomPackageDrawer';
import { PACKAGE_FEATURE } from '@/features/packages/packageUtils';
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
    const [sale, setSale] = useState(null); // { pkg } while the sell drawer is open
    const [scheduling, setScheduling] = useState(null); // credit
    const saleAttempts = useRef(new Map()); // unconfirmed sales and their Idempotency-Keys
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
            <PackageCards
                packages={data?.packages || []}
                isLoading={isLoading}
                page={page}
                totalPages={Math.ceil((data?.total || 0) / PAGE_SIZE)}
                onPageChange={setPage}
                onOpen={open}
                onSell={hasPermission(authUser, PERMISSIONS.PAYMENT_RECORD_ANY) ? (pkg) => setSale({ pkg }) : undefined}
                onActivate={canUpdate ? activate : undefined}
                onDeactivate={canDelete ? setToDeactivate : undefined}
                canUpdate={canUpdate}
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
            <CustomPackageDrawer isOpen={customOpen} onClose={() => setCustomOpen(false)} onCreated={hasPermission(authUser, PERMISSIONS.PAYMENT_RECORD_ANY) ? (pkg) => setSale({ pkg }) : undefined} />
            <SellPackageDrawer
                isOpen={Boolean(sale)}
                initialPackage={sale?.pkg}
                attempts={saleAttempts}
                onClose={() => setSale(null)}
                onSold={(result) => {
                    const first = result.credits?.find((c) => c.is_usable && c.sessions_remaining > 0);
                    if (first && hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE)) setScheduling(first);
                }}
            />
            <ScheduleSittingsDrawer credit={scheduling} onClose={() => setScheduling(null)} />
        </ListPageLayout>
    );
}
