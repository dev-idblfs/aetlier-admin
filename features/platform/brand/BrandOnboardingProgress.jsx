/** "3 / 8 steps" for one brand, read from the platform onboarding view. */

'use client';

import { useGetPlatformOnboardingQuery } from '@/redux/services/api';

export default function BrandOnboardingProgress({ brandId }) {
  const { data, error, isLoading } = useGetPlatformOnboardingQuery(brandId);
  if (isLoading) return <span className="text-sm text-gray-400">Loading…</span>;
  if (error) return <span className="text-sm text-danger-600">Unavailable</span>;
  const steps = data?.steps || [];
  const done = steps.filter((step) => step.status === 'done').length;
  return <span className="text-sm text-gray-700">{done} / {steps.length} steps</span>;
}
