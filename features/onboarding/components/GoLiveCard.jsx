/** Blockers before go-live, and the request button. A 409 go_live_blocked answer lists what is missing. */

'use client';

import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { Alert, SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { formatDate, humanize } from '@/features/platform/format';
import { useRequestGoLiveMutation } from '@/redux/services/api';

export default function GoLiveCard({ blockers = [], request, brandStatus }) {
  const [requestGoLive, { isLoading, error }] = useRequestGoLiveMutation();
  const isLive = brandStatus === 'live';
  const isPending = request?.status === 'pending';

  const handleRequest = async () => {
    try {
      await requestGoLive().unwrap();
      toast.success('Go-live requested. Aetlier will review it.');
    } catch {
      // shown inline from error (blockers included)
    }
  };

  return (
    <SectionCard title="Go live" description="Aetlier approves go-live once every item below is complete.">
      {isLive && <Alert variant="success" title="Your workspace is live" />}
      {!isLive && request && (
        <p className="mb-3 text-sm text-gray-700">
          Latest request: <StatusBadge status={isPending ? 'pending' : 'active'} label={humanize(request.status)} /> · {formatDate(request.requested_at)}
        </p>
      )}
      {!isLive && blockers.length > 0 && (
        <Alert variant="warning" title="Still to do" message="Resolve these before requesting go-live.">
          <ul className="mt-2 list-disc pl-5 text-sm">
            {blockers.map((blocker) => (
              <li key={`${blocker.code}-${blocker.capability || ''}`}>{blocker.message}</li>
            ))}
          </ul>
        </Alert>
      )}
      {!isLive && (
        <div className="mt-3">
          <Button color="primary" isLoading={isLoading} isDisabled={blockers.length > 0 || isPending} onPress={handleRequest}>
            Request go-live
          </Button>
        </div>
      )}
      <ApiErrorNotice error={error} title="Go-live not requested" className="mt-3" />
    </SectionCard>
  );
}
