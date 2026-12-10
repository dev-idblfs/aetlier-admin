'use client';

export const dynamic = 'force-dynamic';

import { useSelector } from 'react-redux';
import { ListPageLayout } from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import CatalogItemEditor from '@/features/marketplace/catalog/CatalogItemEditor';

export default function NewCatalogItemPage() {
    const user = useSelector((state) => state.auth.user);
    return (
        <ListPageLayout title="New test or package" breadcrumbs={[{ label: 'Lab catalog', href: '/lab-catalog' }, { label: 'New' }]}>
            <CatalogItemEditor canManage={hasPermission(user, PERMISSIONS.DX_CATALOG_MANAGE_ANY)} />
        </ListPageLayout>
    );
}
