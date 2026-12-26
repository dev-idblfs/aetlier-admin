import axios from "axios";
import config from "@/config";
import { usesSharedCookie } from "@/lib/domains";
import { clearBookingDraft } from "@/features/appointments/bookingLink";

const sessionClient = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
});

export function usesCookieAuth() {
  if (typeof window === "undefined") return false;
  return usesSharedCookie(new URL(config.apiUrl, window.location.origin).hostname);
}

const REFRESH_KEY = "aetlier_refresh_token";

export function storeRefreshToken(token) {
  if (!token || usesCookieAuth()) return;
  try {
    localStorage.setItem(REFRESH_KEY, token);
  } catch {
    // ignore
  }
}

export function getRefreshToken() {
  if (usesCookieAuth()) return null;
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function clearRefreshToken() {
  // Every sign-out path comes through here.
  clearBookingDraft();
  try {
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    // ignore
  }
}

/** True when a refresh request can succeed (shared cookie or stored token). */
export function canRefreshSession() {
  // Shared cookie auth only applies on real production hosts — not when a
  // local admin points NEXT_PUBLIC_API_URL at production (that caused endless
  // refresh attempts with no cookie).
  if (usesCookieAuth() && typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return Boolean(getRefreshToken());
    }
    return true;
  }
  return Boolean(getRefreshToken());
}

/**
 * True only when the server definitively rejected the session (or there is
 * nothing to refresh with). Network errors / 5xx are transient: never log out.
 */
export function isRefreshAuthFailure(error) {
  const status = error?.response?.status;
  if (status === 401 || status === 403) return true;
  return error?.message === "No refresh token available";
}

let inflightRefresh = null;

/** Single-flight: concurrent callers (axios + RTK) share one refresh request. */
export function refreshAccessToken() {
  if (!inflightRefresh) {
    inflightRefresh = doRefreshAccessToken().finally(() => {
      inflightRefresh = null;
    });
  }
  return inflightRefresh;
}

async function doRefreshAccessToken() {
  if (!canRefreshSession()) {
    throw new Error('No refresh token available');
  }

  const body = {};
  const stored = getRefreshToken();
  if (stored) body.refresh_token = stored;

  const { data } = await sessionClient.post("/auth/refresh", body, {
    headers: { "X-Client-App": "admin" },
  });
  if (data?.tokens?.refresh_token) {
    storeRefreshToken(data.tokens.refresh_token);
  }
  return data;
}

export async function fetchAuthSession(accessToken) {
  const { data } = await sessionClient.get("/auth/session", {
    headers: accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : undefined,
  });
  return data;
}

/**
 * End this session on the server, which also clears the refresh cookie. Without it
 * the login page signs straight back in. An expired access token is refreshed once.
 */
export async function endSession(accessToken) {
  const revoke = (token) =>
    sessionClient.post("/auth/logout", {}, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      timeout: 8000,
    });
  try {
    try {
      await revoke(accessToken);
    } catch (error) {
      if (error.response?.status !== 401) throw error;
      const refreshed = await refreshAccessToken();
      await revoke(refreshed?.tokens?.access_token);
    }
  } catch {
    // Signing out here must not depend on the server answering.
  }
}

export async function logoutAllSessions(accessToken) {
  await sessionClient.post(
    "/auth/logout/all",
    {},
    {
      headers: accessToken
        ? { Authorization: `Bearer ${accessToken}` }
        : undefined,
    }
  );
}

/** `/auth/mfa/{verify,setup,enable}` with an explicit token. */
export async function postMfa(path, body, accessToken) {
  const headers = { "X-Client-App": "admin" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  // Same brand resolution fallback as the RTK base query.
  if (typeof window !== "undefined") headers["X-Forwarded-Host"] = window.location.host;
  const { data } = await sessionClient.post(`/auth/mfa/${path}`, body, { headers });
  return data;
}
