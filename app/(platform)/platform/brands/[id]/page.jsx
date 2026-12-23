/**
 * Platform console: one brand. Status actions, then overview, onboarding, domains, API keys and plan.
 */

'use client';

import { useParams } from 'next/navigation';
import { Spinner, Tab, Tabs } from '@/lib/heroui';
import { Alert, PageHeader, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import BrandStatusPanel from '@/features/platform/brand/BrandStatusPanel';
import BrandOverviewTab from '@/features/platform/brand/BrandOverviewTab';
import BrandOnboardingTab from '@/features/platform/brand/BrandOnboardingTab';
import BrandDomainsTab from '@/features/platform/brand/BrandDomainsTab';
import BrandApiKeysTab from '@/features/platform/brand/BrandApiKeysTab';
import BrandPlanTab from '@/features/platform/brand/BrandPlanTab';
import { BRAND_STATUS_BADGE } from '@/features/platform/constants';
import { humanize } from '@/features/platform/format';
import { useGetPlatformBrandQuery } from '@/redux/services/api';

export default function PlatformBrandPage() {
  const { id } = useParams();
  const { data: brand, error, isLoading } = useGetPlatformBrandQuery(id);

  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>;
  if (error) return <ApiErrorNotice error={error} title="Brand unavailable" />;
  if (!brand) return null;

  return (
    <div className="space-y-4">
      <PageHeader
        title={brand.trade_name || brand.legal_name}
        description={brand.legal_name}
        breadcrumbs={[{ label: 'Brands', href: '/platform/brands' }, { label: brand.trade_name || brand.slug }]}
        actions={<StatusBadge status={BRAND_STATUS_BADGE[brand.status] || brand.status} label={humanize(brand.status)} />}
      />
      {brand.status === 'draft' && (
        <Alert variant="info" title="Not provisioned yet" message="Provisioning did not finish. Retry it from the Overview tab." />
      )}
      <BrandStatusPanel brand={brand} />
      <Tabs aria-label="Brand sections" variant="underlined">
        <Tab title="Overview"><BrandOverviewTab brand={brand} /></Tab>
        <Tab title="Onboarding"><BrandOnboardingTab brand={brand} /></Tab>
        <Tab title="Domains"><BrandDomainsTab brandId={brand.id} /></Tab>
        <Tab title="API keys"><BrandApiKeysTab brandId={brand.id} /></Tab>
        <Tab title="Plan & billing"><BrandPlanTab brandId={brand.id} /></Tab>
      </Tabs>
    </div>
  );
}
