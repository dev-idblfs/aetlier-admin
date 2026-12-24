/**
 * The app's MFA prompt controller and the `/auth/mfa/*` calls. These bypass the RTK/axios auth
 * handling on purpose: a wrong code is a 401 there and must not sign the user out.
 */
import { getAccessTokenCookie, setAccessTokenCookie } from '@/lib/authCookies';
import { createMfaStepUp, INVALID_MFA_CODE } from '@/lib/mfaStepUp';
import { postMfa, refreshAccessToken } from '@/services/sessionApi';

export const mfaStepUp = createMfaStepUp(getAccessTokenCookie);

/** POST with the current token; if that token has expired, refresh once and repeat. */
async function postWithSession(path, body) {
  try {
    return await postMfa(path, body, getAccessTokenCookie());
  } catch (error) {
    const { status, data } = error.response || {};
    if (status !== 401 || data?.detail === INVALID_MFA_CODE) throw error;
    const next = (await refreshAccessToken().catch(() => null))?.tokens?.access_token;
    if (!next) throw error;
    setAccessTokenCookie(next);
    return postMfa(path, body, next);
  }
}

/** The replacement token carries the MFA mark and keeps the same session and expiry. */
async function postForVerifiedToken(path, code) {
  const data = await postWithSession(path, { code });
  setAccessTokenCookie(data.access_token);
}

export const verifyMfaCode = (code) => postForVerifiedToken('verify', code);

/** Returns `{ secret, otpauth_url }`. Only for accounts without MFA: replacing one needs a code. */
export const startMfaSetup = () => postWithSession('setup');

export const enableMfa = (code) => postForVerifiedToken('enable', code);
