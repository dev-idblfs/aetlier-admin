/**
 * Shows a failed API request using the backend's error shape. Plan and provider gates get their own
 * notices (upgrade, connect provider); everything else is shown, never swallowed.
 */

'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui';
import {
  getErrorMessages,
  getGoLiveBlockers,
  isModuleNotInPlan,
  isProviderNotConfigured,
} from '@/lib/apiErrors';

/** Human text for backend error codes. Unknown codes are shown as sent. */
const ERROR_TEXT = {
  mfa_required: 'Turn on two-factor sign-in for your account to use the platform console.',
  mfa_verification_required: 'Your authenticator code is needed. Repeat the action to be asked again.',
  document_not_found: 'Document not found.',
  document_download_failed: 'The file could not be read from storage. Try again.',
  profile_locked: 'Business details can only be changed during onboarding.',
  legal_name_required: 'Legal name is required.',
  not_a_platform_operator: 'Your account is not a platform operator.',
  insufficient_platform_role: 'Your platform role does not allow this action.',
  platform_not_available: 'The platform console is only available on the platform host.',
  brand_not_found: 'Brand not found.',
  go_live_blocked: 'Resolve the blockers below before requesting go-live.',
  go_live_already_requested: 'A go-live request is already waiting for review.',
  agreement_version_mismatch: 'The agreement changed. Reload the page and accept the current version.',
  invalid_step_action: 'That action is not valid for this step.',
  subscription_not_found: 'This brand has no subscription yet.',
  step_not_found: 'Unknown setup step.',
  brand_slug_taken: 'That web address name is taken. Choose another.',
  signup_not_awaiting_approval: 'This signup is no longer waiting for approval. Reload the page.',
  signup_status_changed: 'This signup has changed. Reload the page.',
};

export default function ApiErrorNotice({ error, title = 'Something went wrong', className = '' }) {
  if (!error) return null;

  if (isModuleNotInPlan(error)) {
    return (
      <Alert
        variant="warning"
        title="Upgrade required"
        message="This module is not included in your current plan. Ask your Aetlier account manager to upgrade."
        className={className}
      />
    );
  }

  if (isProviderNotConfigured(error)) {
    return (
      <Alert variant="warning" title="Provider not connected" message="This feature needs a provider that is not connected yet." className={className}>
        <Link href="/settings/integrations" className="mt-2 inline-block text-sm font-medium text-primary-700 underline">
          Connect provider
        </Link>
      </Alert>
    );
  }

  const blockers = getGoLiveBlockers(error);
  const messages = getErrorMessages(error).map((code) => ERROR_TEXT[code] || code);
  return (
    <Alert variant="danger" title={title} message={messages.join('. ')} className={className}>
      {blockers.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm text-danger-700">
          {blockers.map((blocker) => (
            <li key={`${blocker.code}-${blocker.capability || ''}`}>{blocker.message}</li>
          ))}
        </ul>
      )}
    </Alert>
  );
}
