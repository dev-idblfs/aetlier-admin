/** Console sign-in: email and password, then the authenticator code when the account has one. */

'use client';

import { useState } from 'react';
import { Button, Input } from '@/lib/heroui';
import { Alert } from '@/components/ui';
import { platformSignIn } from '@/services/platformSession';

const MESSAGES = {
  invalid_credentials: 'Wrong email or password.',
  invalid_mfa_code: 'That code is not right. Try the current one.',
};

export default function PlatformSignIn({ onSignedIn }) {
  const [form, setForm] = useState({ email: '', password: '', code: '' });
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const session = await platformSignIn(form);
      onSignedIn(session.account);
    } catch (failure) {
      const detail = failure.response?.data?.detail;
      if (detail === 'mfa_code_required') setNeedsCode(true);
      else setError(MESSAGES[detail] || (typeof detail === 'string' ? detail : 'Sign in failed. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center bg-gray-50 px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-xl border border-gray-200 bg-white p-6">
        <h1 className="text-lg font-semibold text-gray-900">Peqla Platform</h1>
        {error && <Alert variant="danger" title="Not signed in" message={error} />}
        <Input label="Email" type="email" autoComplete="username" value={form.email} onValueChange={set('email')} />
        <Input label="Password" type="password" autoComplete="current-password" value={form.password} onValueChange={set('password')} />
        {needsCode && (
          <Input
            label="Authenticator code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={8}
            value={form.code}
            onValueChange={(value) => set('code')(value.replace(/\D/g, ''))}
          />
        )}
        <Button
          type="submit"
          color="primary"
          className="w-full"
          isLoading={busy}
          isDisabled={!form.email || !form.password || (needsCode && form.code.length < 6)}
        >
          Sign in
        </Button>
      </form>
    </div>
  );
}
