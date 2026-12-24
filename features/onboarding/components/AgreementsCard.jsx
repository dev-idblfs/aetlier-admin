/** Agreements the brand admin must accept (version-stamped, logged with IP and time). */

'use client';

import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { Alert, SectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { humanize } from '@/features/platform/format';
import { useAcceptOnboardingAgreementMutation } from '@/redux/services/api';

export default function AgreementsCard({ agreements = [] }) {
  const [accept, { isLoading, error }] = useAcceptOnboardingAgreementMutation();
  const pending = agreements.filter((agreement) => !agreement.accepted);

  const handleAccept = async (agreement) => {
    try {
      await accept({ agreement_key: agreement.key, version: agreement.version }).unwrap();
      toast.success(`${humanize(agreement.key)} accepted`);
    } catch {
      // shown inline from error
    }
  };

  return (
    <SectionCard title="Agreements" description="Accept each current agreement once. Accepting is recorded with your name, time and IP address.">
      <ApiErrorNotice error={error} title="Agreement not accepted" />
      {pending.length === 0 && <Alert variant="success" title="All agreements accepted" />}
      <ul className="divide-y divide-gray-100">
        {agreements.map((agreement) => (
          <li key={agreement.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="text-sm text-gray-900">{humanize(agreement.key)} (version {agreement.version})</span>
            {agreement.accepted ? (
              <span className="text-sm text-success-700">Accepted</span>
            ) : (
              <Button size="sm" color="primary" isLoading={isLoading} onPress={() => handleAccept(agreement)}>Accept</Button>
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
