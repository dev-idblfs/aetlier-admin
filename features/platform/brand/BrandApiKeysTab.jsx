/** Platform view of one brand's publishable keys (issue, revoke). */

'use client';

import ApiKeysPanel from '@/features/api-keys/ApiKeysPanel';
import {
  useGetPlatformApiKeysQuery,
  useIssuePlatformApiKeyMutation,
  useRevokePlatformApiKeyMutation,
} from '@/redux/services/api';

export default function BrandApiKeysTab({ brandId }) {
  const { data: keys = [], error, isLoading } = useGetPlatformApiKeysQuery(brandId);
  const [issueKey, issueState] = useIssuePlatformApiKeyMutation();
  const [revokeKey, revokeState] = useRevokePlatformApiKeyMutation();

  return (
    <ApiKeysPanel
      keys={keys}
      isLoading={isLoading}
      error={error}
      issueState={issueState}
      revokeState={revokeState}
      onIssue={(allowed_origins) => issueKey({ brandId, allowed_origins }).unwrap()}
      onRevoke={(keyId) => revokeKey({ brandId, keyId }).unwrap()}
    />
  );
}
