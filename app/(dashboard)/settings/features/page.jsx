/**
 * Features: what the brand has switched on and its reward values, limited by plan and platform.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useSelector } from 'react-redux';
import { Spinner } from '@/lib/heroui';
import { ListPageLayout } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import AppSwitches from '@/features/brand-features/AppSwitches';
import BrandFeatureCard from '@/features/brand-features/BrandFeatureCard';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useGetBrandFeaturesQuery } from '@/redux/services/api';

export default function FeaturesPage() {
    const user = useSelector((state) => state.auth.user);
    const canUpdate = hasPermission(user, PERMISSIONS.SETTINGS_UPDATE);
    const { data, isLoading, error } = useGetBrandFeaturesQuery();
    const features = data?.items ?? [];

    return (
        <ListPageLayout title="Features" breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Features' }]}>
            <div className="max-w-3xl space-y-4">
                {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
                <ApiErrorNotice error={error} title="Features unavailable" />
                {features.map((item) => (
                    <BrandFeatureCard key={item.key} item={item} features={features} canUpdate={canUpdate} />
                ))}
                <AppSwitches canUpdate={canUpdate} />
            </div>
        </ListPageLayout>
    );
}
