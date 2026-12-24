/**
 * MFA step-up coordination. Platform API calls answer 403 `mfa_verification_required` until the
 * session has proved a TOTP code (a refreshed token loses the mark, so this repeats).
 * All failing requests share one prompt. No imports, so it can be tested directly.
 */

/** Resends per request: one after the token changed under it, one after the prompt, one spare. */
export const MAX_MFA_RESENDS = 3;

export const INVALID_MFA_CODE = 'Invalid MFA code';

export function isMfaVerificationRequired(status, data) {
  return status === 403 && data?.detail === 'mfa_verification_required';
}

/** Message for a failed `POST /auth/mfa/verify`. */
export function describeMfaError(status, detail) {
  if (status === 401 && detail === INVALID_MFA_CODE) {
    return 'That code is not correct. Enter the current code from your authenticator app.';
  }
  if (status === 401) return 'Your session has expired. Sign in again.';
  if (status === 429) return 'Too many attempts. Wait a minute, then try again.';
  if (status === 400 && detail === 'MFA is not enabled') {
    return 'Two-factor sign-in is not turned on for this account. Cancel and set it up first.';
  }
  return typeof detail === 'string' ? detail : 'Could not verify the code. Try again.';
}

/** @param {() => (string | undefined)} getToken - current access token */
export function createMfaStepUp(getToken) {
  const listeners = new Set();
  let pending = null;
  let dismissals = 0;
  const emit = () => listeners.forEach((listener) => listener());

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isOpen: () => pending !== null,
    /** Take just before sending a request. */
    snapshot: () => ({ token: getToken(), dismissals }),
    /** Resolves true when a request refused for missing MFA should be sent again. */
    shouldResend(sent) {
      // Verified or refreshed since it was sent: try the new token before asking.
      if (getToken() !== sent.token) return Promise.resolve(true);
      // The user cancelled while this request was in flight: do not ask again for it.
      if (sent.dismissals !== dismissals) return Promise.resolve(false);
      if (!pending) {
        // Nothing can show a prompt, so never leave the request hanging.
        if (!listeners.size) return Promise.resolve(false);
        let resolve;
        const promise = new Promise((done) => {
          resolve = done;
        });
        pending = { promise, resolve };
        emit();
      }
      return pending.promise;
    },
    /** Close the prompt: `true` after a successful verify, `false` on cancel. */
    settle(verified) {
      if (!pending) return;
      const { resolve } = pending;
      pending = null;
      if (!verified) dismissals += 1;
      emit();
      resolve(verified);
    },
  };
}

/** Run `send`, prompting and resending while the result is an MFA refusal. */
export async function sendWithMfaStepUp(stepUp, send, isRefused) {
  let sent = stepUp.snapshot();
  let result = await send();
  for (let attempt = 0; attempt < MAX_MFA_RESENDS && isRefused(result); attempt += 1) {
    if (!(await stepUp.shouldResend(sent))) break;
    sent = stepUp.snapshot();
    result = await send();
  }
  return result;
}
