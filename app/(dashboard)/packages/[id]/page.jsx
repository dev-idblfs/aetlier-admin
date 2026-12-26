'use client';

export const dynamic = 'force-dynamic';

import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Spinner } from '@/lib/heroui';
import { Alert, FormPageLayout } from '@/components/ui';
import AccessDenied from '@/components/AccessDenied';
import PackageEditor from '@/features/packages/components/PackageEditor';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import { PACKAGE_FEATURE } from '@/features/packages/packageUtils';
import { useGetPackageQuery } from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';

export default function PackagePage() {
    const { id } = useParams();
    const authUser = useSelector((s) => s.auth.user);
    const { isOn } = useBrandFeatures();
    const canUpdate = hasPermission(authUser, PERMISSIONS.PACKAGE_UPDATE);
    const canView = (canUpdate || hasPermission(authUser, PERMISSIONS.PACKAGE_CREATE)) && isOn(PACKAGE_FEATURE);
    const { data: pkg, isLoading, isError } = useGetPackageQuery(id, { skip: !canView });

    if (!canView) {
        return <AccessDenied title="Access denied" message="You need package permissions to open this page." />;
    }
    if (isLoading) return <div className="flex justify-center py-24"><Spinner size="lg" /></div>;
    if (isError || !pkg) {
        return (
            <FormPageLayout title="Package" breadcrumbs={[{ label: 'Packages', href: '/packages' }, { label: 'Not found' }]}>
                <Alert variant="warning" title="Package not found" message="It may have been removed." />
            </FormPageLayout>
        );
    }
    return <PackageEditor key={pkg.id} pkg={pkg} readOnly={!canUpdate} />;
}
