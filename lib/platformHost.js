/**
 * Platform console host check. The platform section renders only on the platform host.
 */
import { useSyncExternalStore } from "react";
import config from "@/config";

/** @param {string | null | undefined} host - `location.host` (may include a port) */
export function isPlatformHost(host) {
  if (!host) return false;
  const hostname = host.split(":")[0].toLowerCase();
  return hostname === config.platformHost.toLowerCase();
}

/**
 * True/false on the client once the host is known; null during server render and hydration,
 * so callers can wait instead of redirecting on a value that is not final yet.
 */
export function usePlatformHost() {
  return useSyncExternalStore(
    () => () => {},
    () => isPlatformHost(window.location.host),
    () => null,
  );
}
