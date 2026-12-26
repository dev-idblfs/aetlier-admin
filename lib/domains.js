/** Domains the admin app is served from, and which API each one talks to. */

export const PLATFORM_DOMAIN = "peqla.com";
const SHARED_COOKIE_DOMAINS = ["aetlier.com", PLATFORM_DOMAIN];

const isOnDomain = (hostname, domain) =>
  hostname === domain || hostname.endsWith(`.${domain}`);

/** Production hosts, where the API keeps the refresh token in a domain cookie. */
export function usesSharedCookie(hostname = "") {
  return SHARED_COOKIE_DOMAINS.some((domain) => isOnDomain(hostname, domain));
}

/**
 * The refresh cookie only sticks when the API shares the page's domain, so peqla.com
 * hosts use api.peqla.com. Every other host uses the configured URL.
 */
export function resolveApiUrl(hostname, configured) {
  return hostname && isOnDomain(hostname, PLATFORM_DOMAIN)
    ? `https://api.${PLATFORM_DOMAIN}/api`
    : configured;
}
