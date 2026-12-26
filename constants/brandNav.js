/**
 * Brand admin pages the sidebar adds to the Settings section when the server menu does not send
 * them (the default brand's menu does not). An item the server already sends is not repeated.
 */
export const BRAND_NAV_ITEMS = [
  { label: 'Features', href: '/settings/features', icon: 'Settings' },
  { label: 'Calendar sync', href: '/settings/calendar', icon: 'Calendar' },
  { label: 'Integrations', href: '/settings/integrations', icon: 'Plug' },
  { label: 'API keys', href: '/settings/api-keys', icon: 'Key' },
];

/** Only for brands with an onboarding record (the default brand has none). */
export const SETUP_NAV_ITEM = { label: 'Setup', href: '/onboarding', icon: 'ListChecks' };

const collectHrefs = (items) =>
  (items || []).flatMap((item) => [item.href, ...collectHrefs(item.children)]).filter(Boolean);

/** Append `extras` to the Settings section, or to the end of the menu when there is none. */
export function addSettingsNavItems(items, extras) {
  const present = new Set(collectHrefs(items));
  const missing = extras.filter((extra) => !present.has(extra.href));
  if (!missing.length) return items;
  const index = items.findIndex((item) => item.label === 'Settings' && item.children?.length);
  if (index === -1) return [...items, ...missing];
  return items.map((item, position) =>
    position === index ? { ...item, children: [...item.children, ...missing] } : item,
  );
}
