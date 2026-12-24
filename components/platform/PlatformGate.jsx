/**
 * Renders platform console pages only on the platform host and for platform operators.
 * Operator capability has no profile flag in the backend, so it is probed with a support-level read.
 */

'use client';

import { Button, Spinner } from '@/lib/heroui';
import { Alert } from '@/components/ui';
import ApiErrorNotice from './ApiErrorNotice';
import MfaEnrollment from './MfaEnrollment';
import { getErrorCode } from '@/lib/apiErrors';
import { useGetPlatformPlansQuery } from '@/redux/services/api';
import { usePlatformHost } from '@/lib/platformHost';

export default function PlatformGate({ children }) {
  const onPlatformHost = usePlatformHost();
  const probe = useGetPlatformPlansQuery(undefined, { skip: onPlatformHost !== true });

  if (onPlatformHost === null) {
    return <div className="flex justify-center py-12"><Spinner /></div>;
  }
  if (!onPlatformHost) {
    return (
      <Alert variant="warning" title="Not available here" message="The platform console is only available on the platform host." />
    );
  }
  if (probe.isLoading) {
    return <div className="flex justify-center py-12"><Spinner /></div>;
  }
  if (probe.error) {
    const code = getErrorCode(probe.error);
    if (code === 'mfa_required') return <MfaEnrollment onEnabled={probe.refetch} />;
    return (
      <div className="space-y-3">
        <ApiErrorNotice error={probe.error} title="Platform console unavailable" />
        {code === 'mfa_verification_required' && (
          <Button color="primary" isLoading={probe.isFetching} onPress={probe.refetch}>Enter code</Button>
        )}
      </div>
    );
  }
  return children;
}
