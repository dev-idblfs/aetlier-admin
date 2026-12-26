/** What can be created from anywhere. Add a type here and every picker can offer it. */
import dynamic from 'next/dynamic';
import { PERMISSIONS } from '@/utils/permissions';

// Loaded on first use: these forms also use pickers that import this registry.
const lazy = (load) => dynamic(load, { ssr: false });

export const QUICK_CREATE = {
    audience: {
        label: 'New audience',
        permission: PERMISSIONS.WHATSAPP_AUDIENCE_MANAGE,
        Component: lazy(() => import('./forms/QuickAudience')),
    },
    template: {
        label: 'New template',
        permission: PERMISSIONS.WHATSAPP_TEMPLATE_MANAGE,
        Component: lazy(() => import('./forms/QuickTemplate')),
    },
    marketingCampaign: {
        label: 'New marketing campaign',
        permission: PERMISSIONS.CAMPAIGN_MANAGE_ANY,
        Component: lazy(() => import('./forms/QuickMarketingCampaign')),
    },
    package: {
        label: 'New package',
        permission: PERMISSIONS.PACKAGE_CREATE,
        Component: lazy(() => import('./forms/QuickPackage')),
    },
    service: {
        label: 'New service',
        permission: PERMISSIONS.SERVICE_CREATE,
        Component: lazy(() => import('./forms/QuickService')),
    },
    serviceCategory: {
        label: 'New category',
        permission: PERMISSIONS.CATEGORY_CREATE,
        Component: lazy(() => import('./forms/QuickServiceCategory')),
    },
};
