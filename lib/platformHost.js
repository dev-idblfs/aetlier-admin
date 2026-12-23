/**
 * Platform console host check. The platform section renders only on the platform host.
 */
import config from "@/config";

/** @param {string | null | undefined} host - `location.host` (may include a port) */
export function isPlatformHost(host) {
  if (!host) return false;
  const hostname = host.split(":")[0].toLowerCase();
  return hostname === config.platformHost.toLowerCase();
}
