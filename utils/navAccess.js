/**
 * Filter sidebar navigation using the same rules as RoutePermissionGuard.
 */
import { isSuperAdmin } from '@/utils/permissions';
import { resolveAdminRouteAccess } from '@/utils/routeAccess';
import { MODULE_BY_HREF } from '@/constants/planModules';
import { filterNavTree } from '@/lib/features';

export function canAccessNavHref(href, user) {
  if (!user || !href) return false;
  const normalized = href.replace(/\/$/, '') || '/';
  return resolveAdminRouteAccess(normalized, user).allowed;
}

/** Merge top-level auth permissions when user.permissions is not yet populated. */
export function withUserPermissions(user, permissions = []) {
  if (!user) return null;
  if (user.permissions?.length) return user;
  if (permissions?.length) {
    return { ...user, permissions };
  }
  return user;
}

/**
 * Returns only nav items the user may view. Parent sections stay visible when
 * at least one child is accessible; parent href is dropped when denied.
 */
export function filterNavItemsByPermission(items, user) {
  if (!items?.length) return [];
  if (isSuperAdmin(user)) return items;

  const filtered = [];

  for (const item of items) {
    const children = item.children?.length
      ? filterNavItemsByPermission(item.children, user)
      : [];

    const hrefAllowed = item.href ? canAccessNavHref(item.href, user) : false;

    if (children.length > 0) {
      filtered.push({
        ...item,
        href: hrefAllowed ? item.href : null,
        children,
      });
      continue;
    }

    if (item.href && hrefAllowed) {
      filtered.push({ ...item, children: undefined });
    }
  }

  return filtered;
}

/**
 * Hides nav items whose plan module is not in the brand's plan. `planModules` is undefined until
 * the bootstrap provides it, in which case nothing is hidden (the server still enforces the plan).
 */
export function filterNavItemsByPlan(items, planModules) {
  if (!items?.length || !Array.isArray(planModules)) return items || [];
  const included = new Set(planModules);
  const moduleFor = (href) => {
    const normalized = href.replace(/\/$/, '') || '/';
    const key = Object.keys(MODULE_BY_HREF).find(
      (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
    );
    return key ? MODULE_BY_HREF[key] : null;
  };
  return filterNavTree(items, (href) => {
    const moduleKey = moduleFor(href);
    return moduleKey !== null && !included.has(moduleKey);
  });
}
