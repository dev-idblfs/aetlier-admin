/**
 * Sign-in of the platform console (`/api/platform/auth`). Its own accounts and tokens: nothing here
 * touches the clinic admin's session.
 */
import axios from "axios";
import Cookies from "js-cookie";
import config from "@/config";
import { usesSharedCookie } from "@/lib/domains";

const ACCESS_COOKIE = "platform_access_token";
const REFRESH_KEY = "platform_refresh_token"; // only without an HttpOnly cookie (local development)

const client = axios.create({ baseURL: `${config.apiUrl}/platform/auth`, withCredentials: true, timeout: 30000 });

export function getPlatformToken() {
  return Cookies.get(ACCESS_COOKIE);
}

function storedRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function clearPlatformSession() {
  Cookies.remove(ACCESS_COOKIE, { path: "/" });
  try {
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    // ignore
  }
}

function keep(session) {
  const secure = typeof window !== "undefined" && usesSharedCookie(window.location.hostname);
  Cookies.set(ACCESS_COOKIE, session.access_token, { path: "/", sameSite: "Strict", secure });
  if (session.refresh_token) {
    try {
      localStorage.setItem(REFRESH_KEY, session.refresh_token);
    } catch {
      // ignore
    }
  }
  return session;
}

const bearer = () => ({ headers: { Authorization: `Bearer ${getPlatformToken()}` } });

export async function platformSignIn({ email, password, code }) {
  const { data } = await client.post("/signin", { email, password, code: code || undefined });
  return keep(data);
}

let inflight = null;

/** Single-flight: concurrent callers share one refresh request. */
export function refreshPlatformSession() {
  if (!inflight) {
    inflight = client
      .post("/refresh", { refresh_token: storedRefreshToken() || undefined })
      .then(({ data }) => keep(data))
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** The signed-in account, restoring an expired session from the refresh token. `null` when signed out. */
export async function loadPlatformAccount() {
  if (getPlatformToken()) {
    try {
      return (await client.get("/me", bearer())).data;
    } catch (error) {
      if (error.response?.status !== 401) throw error;
    }
  }
  try {
    return (await refreshPlatformSession()).account;
  } catch (error) {
    if (error.response?.status !== 401) throw error;
    clearPlatformSession();
    return null;
  }
}

export async function platformSignOut() {
  try {
    await client.post("/signout", {}, bearer());
  } finally {
    clearPlatformSession();
  }
}

export const startPlatformMfaSetup = async () => (await client.post("/mfa/setup", {}, bearer())).data;

export async function enablePlatformMfa(code) {
  const { data } = await client.post("/mfa/enable", { code }, bearer());
  return keep(data);
}
