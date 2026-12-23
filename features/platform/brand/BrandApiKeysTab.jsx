/** Publishable API keys. The secret is shown once, straight after issue. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { Alert, SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { formatDateTime } from '@/features/platform/format';
import {
  useGetPlatformApiKeysQuery,
  useIssuePlatformApiKeyMutation,
  useRevokePlatformApiKeyMutation,
} from '@/redux/services/api';

/** One origin per line or comma-separated. */
function parseOrigins(text) {
  return text.split(/[\n,]/).map((origin) => origin.trim()).filter(Boolean);
}

export default function BrandApiKeysTab({ brandId }) {
  const { data: keys = [], error, isLoading } = useGetPlatformApiKeysQuery(brandId);
  const [issueKey, issueState] = useIssuePlatformApiKeyMutation();
  const [revokeKey, revokeState] = useRevokePlatformApiKeyMutation();
  const [originsText, setOriginsText] = useState('');
  const [issued, setIssued] = useState(null);

  const handleIssue = async () => {
    try {
      const result = await issueKey({ brandId, allowed_origins: parseOrigins(originsText) }).unwrap();
      setIssued(result);
      setOriginsText('');
    } catch {
      // shown inline from issueState.error
    }
  };

  const handleRevoke = async (keyId) => {
    try {
      await revokeKey({ brandId, keyId }).unwrap();
      toast.success('Key revoked');
    } catch {
      // shown inline from revokeState.error
    }
  };

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(issued.secret);
      toast.success('Key copied');
    } catch {
      toast.error('Could not copy. Select the key and copy it manually.');
    }
  };

  return (
    <div className="space-y-4">
      {issued && (
        <Alert variant="warning" title="Copy this key now" message="It is shown once and cannot be retrieved later. Store it with the brand's website.">
          <code className="mt-2 block break-all rounded bg-white px-2 py-1 text-sm text-gray-900">{issued.secret}</code>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="secondary" onPress={copySecret}>Copy key</Button>
            <Button size="sm" variant="secondary" onPress={() => setIssued(null)}>I have stored it</Button>
          </div>
        </Alert>
      )}

      <SectionCard title="Keys" description="Publishable keys look like pk_live_… and only answer for the allowed origins.">
        <ApiErrorNotice error={error || revokeState.error} title="API keys" />
        {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
        {!isLoading && keys.length === 0 && <p className="text-sm text-gray-500">No keys issued.</p>}
        <ul className="divide-y divide-gray-100">
          {keys.map((key) => (
            <li key={key.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="text-sm font-mono text-gray-900">{key.prefix}…</p>
                <p className="text-xs text-gray-500 break-all">{key.allowed_origins.join(', ') || 'No origins allowed'}</p>
                <p className="text-xs text-gray-500">Created {formatDateTime(key.created_at)} · last used {formatDateTime(key.last_used_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={key.revoked_at ? 'cancelled' : 'active'} label={key.revoked_at ? 'Revoked' : 'Active'} />
                {!key.revoked_at && (
                  <Button size="sm" variant="secondary" color="danger" isLoading={revokeState.isLoading} onPress={() => handleRevoke(key.id)}>
                    Revoke
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Issue a key" description="One origin per line, for example https://www.clinic.example">
        <textarea
          aria-label="Allowed origins"
          className="w-full min-h-24 rounded-lg border border-gray-300 p-2 text-sm"
          value={originsText}
          onChange={(event) => setOriginsText(event.target.value)}
        />
        <div className="mt-3">
          <Button color="primary" isLoading={issueState.isLoading} onPress={handleIssue}>Issue key</Button>
        </div>
        <ApiErrorNotice error={issueState.error} title="Key not issued" className="mt-3" />
      </SectionCard>
    </div>
  );
}
