/** First-time authenticator setup for a platform operator who has none (403 `mfa_required`). */

'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Input } from '@/lib/heroui';
import { SectionCard } from '@/components/ui';
import ApiErrorNotice from './ApiErrorNotice';
import { enablePlatformMfa, startPlatformMfaSetup } from '@/services/platformSession';

export default function MfaEnrollment({ onEnabled }) {
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  const start = () => run(async () => setSetup(await startPlatformMfaSetup()));

  const confirm = (event) => {
    event.preventDefault();
    if (code.length < 6 || busy) return;
    run(async () => {
      await enablePlatformMfa(code);
      onEnabled();
    });
  };

  return (
    <SectionCard title="Set up two-factor sign-in" description="The platform console needs an authenticator app on your account. Without it, nothing here opens.">
      <ApiErrorNotice error={error} title="Setup not completed" className="mb-3" />
      {!setup ? (
        <Button color="primary" isLoading={busy} onPress={start}>Set up authenticator</Button>
      ) : (
        <form onSubmit={confirm} className="max-w-sm space-y-3">
          <p className="text-sm text-gray-700">Scan this with your authenticator app, then enter the 6-digit code.</p>
          <QRCodeSVG value={setup.otpauth_url} size={176} />
          <p className="text-sm">Or enter the secret: <code className="break-all rounded bg-gray-100 px-1">{setup.secret}</code></p>
          <Input
            label="Authenticator code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={code}
            onValueChange={(value) => setCode(value.replace(/\D/g, ''))}
          />
          <Button type="submit" color="primary" isLoading={busy} isDisabled={code.length < 6}>Turn on</Button>
        </form>
      )}
    </SectionCard>
  );
}
