/**
 * Integrations: each capability (email, SMS, storage, AI, video, Meta, identity) with its provider
 * forms, generated from the provider field schema returned by the backend.
 */

'use client';

import { Spinner } from '@/lib/heroui';
import { ListPageLayout } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import CapabilityCard from '@/features/integrations/components/CapabilityCard';
import { useGetIntegrationsQuery } from '@/redux/services/api';

export default function IntegrationsPage() {
  const { data: views = [], error, isLoading } = useGetIntegrationsQuery();

  return (
    <ListPageLayout
      title="Integrations"
      description="Connect the providers your clinic uses. Each one is tested before it is relied on."
      showDescription
      breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Integrations' }]}
    >
      <ApiErrorNotice error={error} title="Integrations unavailable" />
      {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
      <div className="max-w-4xl space-y-4">
        {views.map((view) => (
          <CapabilityCard key={view.capability} view={view} />
        ))}
      </div>
    </ListPageLayout>
  );
}
