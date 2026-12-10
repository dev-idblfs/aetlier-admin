'use client';

export const dynamic = 'force-dynamic';

import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Spinner } from '@/lib/heroui';
import { Alert, ListPageLayout } from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useGetDxCatalogItemQuery } from '@/redux/services/marketplaceApi';
import CatalogItemEditor from '@/features/marketplace/catalog/CatalogItemEditor';
import { apiError, money } from '@/features/marketplace/format';

export default function CatalogItemPage() {
    const { id } = useParams();
    const user = useSelector((state) => state.auth.user);
    const { data: item, isLoading, error } = useGetDxCatalogItemQuery(id);

    return (
        <ListPageLayout
            title={item?.name || 'Catalog item'}
            breadcrumbs={[{ label: 'Lab catalog', href: '/lab-catalog' }, { label: item?.name || '…' }]}
        >
            {error && <Alert variant="danger" title="Failed to load item" message={apiError(error)} />}
            {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
            {item && (
                <>
                    {item.offerings?.length > 0 && (
                        <div className="rounded-xl border border-gray-100 p-4 text-sm">
                            <p className="font-medium text-gray-900 mb-2">Listed by {item.offerings.length} lab{item.offerings.length === 1 ? '' : 's'}</p>
                            <ul className="space-y-1">
                                {item.offerings.map((o) => (
                                    <li key={o.partner_slug} className="flex justify-between gap-3">
                                        <span>{o.partner_name}{o.accreditations?.length ? ` · ${o.accreditations.join(', ')}` : ''}</span>
                                        <span>{money(o.selling_price)} · {o.report_tat_hours} h</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <CatalogItemEditor item={item} canManage={hasPermission(user, PERMISSIONS.DX_CATALOG_MANAGE_ANY)} />
                </>
            )}
        </ListPageLayout>
    );
}
