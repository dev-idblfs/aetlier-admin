/**
 * Brand admin: publishable API keys for the brand's own website. Issue and revoke.
 */

'use client';

import { ListPageLayout } from '@/components/ui';
import ApiKeysPanel from '@/features/api-keys/ApiKeysPanel';
import {
  useGetBrandApiKeysQuery,
  useIssueBrandApiKeyMutation,
  useRevokeBrandApiKeyMutation,
} from '@/redux/services/api';

export default function ApiKeysSettingsPage() {
  const { data: keys = [], error, isLoading } = useGetBrandApiKeysQuery();
  const [issueKey, issueState] = useIssueBrandApiKeyMutation();
  const [revokeKey, revokeState] = useRevokeBrandApiKeyMutation();

  return (
    <ListPageLayout
      title="API keys"
      description="Keys let your website call the public booking API."
      showDescription
      breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'API keys' }]}
    >
      <div className="max-w-4xl">
        <ApiKeysPanel
          keys={keys}
          isLoading={isLoading}
          error={error}
          issueState={issueState}
          revokeState={revokeState}
          onIssue={(allowed_origins) => issueKey({ allowed_origins }).unwrap()}
          onRevoke={(keyId) => revokeKey(keyId).unwrap()}
        />
      </div>
    </ListPageLayout>
  );
}
