/**
 * Dynamic admin route rules — loaded from backend presets on app init.
 * Fallback: constants/routePermissions.js (static).
 */
import {
  hasAnyPermission,
  isSuperAdmin,
} from '@/utils/permissions';
import {
  ADMIN_DASHBOARD_PATHS,
  ADMIN_ROUTE_RULES,
  ADMIN_SERVER_GATED_PREFIXES,
} from '@/constants/routePermissions';

let dynamicRouteRules = null;

/** Called once when /settings/navigation/permission-presets loads. */
export function setDynamicRouteRules(rules) {
  if (Array.isArray(rules) && rules.length > 0) {
    dynamicRouteRules = rules;
  }
}

function getActiveRouteRules() {
  if (!dynamicRouteRules) return ADMIN_ROUTE_RULES;
  // Pages the server presets do not list (e.g. /settings/integrations) keep their static rule
  // instead of falling back to the parent section's permissions.
  const listed = new Set(dynamicRouteRules.map((rule) => rule.prefix));
  return [...dynamicRouteRules, ...ADMIN_ROUTE_RULES.filter((rule) => !listed.has(rule.prefix))];
}

export function resolveAdminRouteAccess(pathname, user) {
  if (!user) {
    return { allowed: false };
  }

  if (isSuperAdmin(user)) {
    return { allowed: true };
  }

  const permissions = user.permissions || [];
  const normalized =
    !pathname || pathname === '' ? '/' : pathname.replace(/\/$/, '') || '/';

  if (ADMIN_DASHBOARD_PATHS.includes(normalized)) {
    return { allowed: true };
  }

  if (ADMIN_SERVER_GATED_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))) {
    return { allowed: true };
  }

  if (!permissions.length) {
    return { allowed: false, reason: 'no_permissions' };
  }

  const rules = [...getActiveRouteRules()].sort(
    (a, b) => b.prefix.length - a.prefix.length,
  );

  const rule = rules.find(
    (r) =>
      normalized === r.prefix || normalized.startsWith(`${r.prefix}/`),
  );

  if (!rule) {
    return { allowed: false, reason: 'unknown_route' };
  }

  const allowed = hasAnyPermission(user, rule.any);
  return { allowed, required: rule.any };
}

/** Lookup preset permission strings for a href (create form hint). */
export function getPresetPermissionsForHref(href, presets) {
  if (!presets?.by_href || !href) return [];
  const key = href.replace(/\/$/, '') || '/';
  return presets.by_href[key] || [];
}

export function getPresetPermissionsForLabel(label, presets) {
  if (!presets?.by_label || !label) return [];
  return presets.by_label[label] || [];
}

/**
 * First route (in sidebar order) the user may open, for landing users who
 * lack dashboard access. `items` is the (already filtered) nav tree.
 */
export function findFirstAccessibleHref(items, user) {
  for (const item of items || []) {
    if (item.href && item.href !== '/' && resolveAdminRouteAccess(item.href, user).allowed) {
      return item.href;
    }
    const nested = findFirstAccessibleHref(item.children, user);
    if (nested) return nested;
  }
  return null;
}

/** True when the user may see the dashboard home widgets (backend: dashboard.view.any). */
export function canViewDashboardHome(user) {
  return isSuperAdmin(user) || hasAnyPermission(user, ['dashboard.view.any']);
}
