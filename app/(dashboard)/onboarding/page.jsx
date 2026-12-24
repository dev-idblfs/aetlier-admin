/**
 * Brand setup wizard: the checklist, agreements, documents and go-live request.
 * Data entry happens on the existing admin pages, linked from each step.
 */

'use client';

import { Spinner } from '@/lib/heroui';
import { ListPageLayout, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SetupStepsCard from '@/features/onboarding/components/SetupStepsCard';
import AgreementsCard from '@/features/onboarding/components/AgreementsCard';
import BusinessProfileCard from '@/features/onboarding/components/BusinessProfileCard';
import BrandDocumentsCard from '@/features/onboarding/components/BrandDocumentsCard';
import GoLiveCard from '@/features/onboarding/components/GoLiveCard';
import { humanize } from '@/features/platform/format';
import { useGetOnboardingQuery } from '@/redux/services/api';

export default function OnboardingPage() {
  const { data, error, isLoading } = useGetOnboardingQuery();

  return (
    <ListPageLayout title="Set up your workspace" breadcrumbs={[{ label: 'Setup' }]}>
      {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
      {error && (
        <ApiErrorNotice
          error={error}
          title={error.status === 404 ? 'Setup is not available for this workspace' : 'Setup checklist unavailable'}
        />
      )}
      {data && (
        <div className="max-w-4xl space-y-4">
          <div className="flex items-center gap-2 text-sm text-gray-700">
            Workspace status: <StatusBadge status={data.brand.status === 'live' ? 'active' : 'pending'} label={humanize(data.brand.status)} />
          </div>
          <SetupStepsCard steps={data.steps} />
          <AgreementsCard agreements={data.agreements} />
          <BusinessProfileCard />
          <BrandDocumentsCard />
          <GoLiveCard blockers={data.go_live_blockers} request={data.go_live_request} brandStatus={data.brand.status} />
        </div>
      )}
    </ListPageLayout>
  );
}
