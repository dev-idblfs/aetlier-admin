/**
 * Access-token cookie helpers for admin Bearer auth.
 *
 * Production refresh tokens should be HttpOnly Set-Cookie from the backend
 * (JS cannot set HttpOnly). These helpers only manage the access
 * token cookie used for Authorization headers.
 */

import Cookies from "js-cookie";
import config from "@/config";
import { usesSharedCookie } from "@/lib/domains";

function getAccessTokenCookieOptions() {
  const isBrowser = typeof window !== "undefined";
  const hostname = isBrowser ? window.location.hostname : "";
  const onSharedDomain = usesSharedCookie(hostname);
  const secure =
    isBrowser &&
    (window.location.protocol === "https:" || onSharedDomain);

  return {
    expires: 400, // browser max; renewed on every refresh
    path: "/",
    secure,
    sameSite: onSharedDomain ? "None" : "Lax",
  };
}

export function setAccessTokenCookie(token) {
  if (!token) return;
  Cookies.set(config.tokenKey, token, getAccessTokenCookieOptions());
}

export function getAccessTokenCookie() {
  return Cookies.get(config.tokenKey);
}

export function removeAccessTokenCookie() {
  const opts = { path: "/" };
  Cookies.remove(config.tokenKey, opts);
  Cookies.remove(config.refreshTokenKey, opts);
}
