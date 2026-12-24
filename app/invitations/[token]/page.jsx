/**
 * Brand admin invitation. Public: the one-time token in the link is the credential.
 * Steps: review the brand and agreements, set a password, then enrol two-factor sign-in.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button, Input, Spinner } from '@/lib/heroui';
import { Alert, SectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { humanize } from '@/features/platform/format';
import { useAcceptBrandInvitationMutation, useGetBrandInvitationQuery } from '@/redux/services/api';

export default function InvitationPage() {
  const { token } = useParams();
  const { data: preview, error, isLoading } = useGetBrandInvitationQuery(token);
  const [accept, { isLoading: accepting, error: acceptError }] = useAcceptBrandInvitationMutation();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState({});
  const [mfa, setMfa] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const [finished, setFinished] = useState(false);
  const [mismatch, setMismatch] = useState(false);

  const agreements = preview?.agreements || [];
  const allAgreed = agreements.length > 0 && agreements.every((item) => agreed[item.key]);
  const agreementPayload = () => Object.fromEntries(agreements.map((item) => [item.key, item.version]));

  const submitPassword = async () => {
    if (password !== confirmPassword) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    try {
      const result = await accept({ token, password, agreements: agreementPayload() }).unwrap();
      if (result.status === 'mfa_setup_required') setMfa(result);
      else setFinished(true);
    } catch {
      // shown inline from acceptError
    }
  };

  const submitMfa = async () => {
    try {
      await accept({ token, password, agreements: agreementPayload(), mfa_code: mfaCode.trim() }).unwrap();
      setFinished(true);
    } catch {
      // shown inline from acceptError
    }
  };

  if (isLoading) return <div className="flex justify-center py-16"><Spinner /></div>;

  if (error) {
    const expired = error.status === 410;
    return (
      <main className="mx-auto max-w-lg p-6">
        <Alert
          variant="danger"
          title={expired ? 'This invitation is no longer valid' : 'Invitation not found'}
          message={expired ? 'It has expired or was already used. Ask Aetlier to send a new invitation.' : 'Check the link you were sent.'}
        />
      </main>
    );
  }

  if (finished) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <SectionCard title="You're all set" description="Your account is ready. Sign in to start setting up the workspace.">
          <Link href="/login" className="text-sm font-medium text-primary-700 underline">Go to sign in</Link>
        </SectionCard>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <SectionCard title={`Join ${preview.brand_name}`} description={`Invitation for ${preview.email}. Expires ${new Date(preview.expires_at).toLocaleString('en-IN')}.`}>
        {!mfa && (
          <div className="space-y-4">
            <Input label="Password" type="password" autoComplete="new-password" value={password} onValueChange={setPassword} description="At least 8 characters" isRequired />
            <Input label="Confirm password" type="password" autoComplete="new-password" value={confirmPassword} onValueChange={setConfirmPassword} isRequired
              isInvalid={mismatch} errorMessage={mismatch ? 'Passwords do not match' : undefined} />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-gray-700">Agreements</legend>
              {agreements.map((item) => (
                <label key={item.key} className="flex items-start gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={Boolean(agreed[item.key])}
                    onChange={(event) => setAgreed((prev) => ({ ...prev, [item.key]: event.target.checked }))}
                  />
                  <span>I accept the {humanize(item.key)} (version {item.version}).</span>
                </label>
              ))}
            </fieldset>
            <ApiErrorNotice error={acceptError} title="Could not accept the invitation" />
            <Button color="primary" isLoading={accepting} isDisabled={!password || !allAgreed} onPress={submitPassword}>
              Continue
            </Button>
          </div>
        )}

        {mfa && (
          <div className="space-y-4">
            <p className="text-sm text-gray-700">
              Two-factor sign-in is required. Add this account to an authenticator app, then enter the 6-digit code.
            </p>
            <p className="text-sm">Secret: <code className="break-all rounded bg-gray-100 px-1">{mfa.mfa_secret}</code></p>
            {mfa.otpauth_url && (
              <a href={mfa.otpauth_url} className="text-sm font-medium text-primary-700 underline">Open in authenticator app</a>
            )}
            <Input label="Authenticator code" inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onValueChange={setMfaCode} isRequired />
            <ApiErrorNotice error={acceptError} title="Code not accepted" />
            <Button color="primary" isLoading={accepting} isDisabled={mfaCode.trim().length < 6} onPress={submitMfa}>
              Finish setup
            </Button>
          </div>
        )}
      </SectionCard>
    </main>
  );
}
