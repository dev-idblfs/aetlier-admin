/** Platform console: the range within which brands may set each feature's values. */

'use client';

import { Spinner } from '@/lib/heroui';
import { Alert, PageHeader } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import FeatureLimitCard from '@/features/platform/FeatureLimitCard';
import { limitFields } from '@/lib/features';
import { useGetPlatformFeatureLimitsQuery } from '@/redux/services/api';

export default function PlatformFeatureLimitsPage() {
  const { data, error, isLoading } = useGetPlatformFeatureLimitsQuery();
  const items = (data?.items ?? []).filter((item) => limitFields(item.fields).length > 0);

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader
        title="Feature limits"
        description="The lowest and highest value a brand may set. Leave a box blank for no bound."
      />
      {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
      <ApiErrorNotice error={error} title="Feature limits unavailable" />
      {data && !items.length && <Alert variant="info" title="No limits to set" />}
      {items.map((item) => <FeatureLimitCard key={item.key} item={item} />)}
    </div>
  );
}
