'use client';

export const dynamic = 'force-dynamic';

import { useSelector } from 'react-redux';
import AccessDenied from '@/components/AccessDenied';
import PackageEditor from '@/features/packages/components/PackageEditor';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import { PACKAGE_FEATURE } from '@/features/packages/packageUtils';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';

export default function NewPackagePage() {
    const authUser = useSelector((s) => s.auth.user);
    const { isOn } = useBrandFeatures();
    if (!hasPermission(authUser, PERMISSIONS.PACKAGE_CREATE) || !isOn(PACKAGE_FEATURE)) {
        return <AccessDenied title="Access denied" message="You need package create permission to open this page." />;
    }
    return <PackageEditor />;
}
