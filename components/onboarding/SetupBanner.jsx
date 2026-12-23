/**
 * Brand setup reminder shown above every dashboard page until the brand is live.
 * The default (Aetlier) brand has no onboarding record, so the request returns 404 and nothing shows.
 */

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Alert } from '@/components/ui';
import { useGetOnboardingQuery } from '@/redux/services/api';

export default function SetupBanner() {
  const pathname = usePathname();
  const { data, error } = useGetOnboardingQuery();
  if (error || !data || pathname.startsWith('/onboarding')) return null;

  const status = data.brand?.status;
  if (status === 'live') return null;

  if (status === 'suspended') {
    return <Alert variant="danger" title="Workspace suspended" message="Contact Aetlier to restore access." className="mb-3" />;
  }
  if (status === 'onboarding' || status === 'provisioning') {
    return (
      <Alert variant="info" title="Finish setting up your workspace" message="Complete the setup checklist to go live." className="mb-3">
        <Link href="/onboarding" className="mt-2 inline-block text-sm font-medium text-primary-700 underline">
          Open setup checklist
        </Link>
      </Alert>
    );
  }
  return null;
}
