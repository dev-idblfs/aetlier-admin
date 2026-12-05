/**
 * Pure helpers that turn the flat permission list from GET /admin/permissions
 * ({ id, name, resource, action, scope, category, description }) into
 * human-friendly groups for the access editors.
 *
 * Permission names are resource.action.scope where the action may itself
 * contain dots (e.g. mobile.promotion.read.any) — always read the API's
 * resource/action/scope fields instead of splitting the name.
 */

const MODULE_LABELS = {
  clinical: 'Clinical',
  finance: 'Finance',
  user_management: 'Users & access',
  content: 'Content',
  system: 'System',
};

const MODULE_ORDER = ['clinical', 'finance', 'user_management', 'content', 'system'];

const ACTION_ORDER = ['view', 'read', 'create', 'update', 'delete'];

export const SCOPE_LABELS = {
  any: 'All records',
  own: 'Own records',
  assigned: 'Assigned records',
};

export function humanize(value) {
  const text = String(value || '').replace(/[._]+/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

export function moduleLabel(category) {
  return MODULE_LABELS[category] || humanize(category || 'Other');
}

/** Short label for one permission inside its resource row, e.g. "Read · Own". */
export function actionLabel(permission) {
  const scope = permission.scope === 'any' ? '' : ` · ${humanize(permission.scope)}`;
  return `${humanize(permission.action)}${scope}`;
}

/** Full label, e.g. "Appointment · Read · All records". */
export function permissionLabel(permission) {
  return `${humanize(permission.resource)} · ${humanize(permission.action)} · ${SCOPE_LABELS[permission.scope] || humanize(permission.scope)}`;
}

export function matchesQuery(permission, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  return [permission.name, permission.description, permissionLabel(permission), moduleLabel(permission.category)]
    .filter(Boolean)
    .some((text) => text.toLowerCase().includes(q));
}

function rank(list, value) {
  const i = list.indexOf(value);
  return i === -1 ? list.length : i;
}

function comparePermissions(a, b) {
  const firstAction = (p) => String(p.action).split('.').pop();
  return (
    rank(ACTION_ORDER, firstAction(a)) - rank(ACTION_ORDER, firstAction(b)) ||
    String(a.action).localeCompare(String(b.action)) ||
    rank(['any', 'assigned', 'own'], a.scope) - rank(['any', 'assigned', 'own'], b.scope)
  );
}

/**
 * Group permissions: module (category) → resource → permissions.
 * @returns {{ key, label, ids, resources: { key, label, ids, permissions }[] }[]}
 */
export function buildCatalog(permissions = [], { query = '', include } = {}) {
  const modules = new Map();
  for (const permission of permissions) {
    if (!matchesQuery(permission, query)) continue;
    if (include && !include(permission)) continue;
    const moduleKey = permission.category || 'system';
    if (!modules.has(moduleKey)) modules.set(moduleKey, new Map());
    const resources = modules.get(moduleKey);
    if (!resources.has(permission.resource)) resources.set(permission.resource, []);
    resources.get(permission.resource).push(permission);
  }

  return [...modules.entries()]
    .sort(([a], [b]) => rank(MODULE_ORDER, a) - rank(MODULE_ORDER, b) || a.localeCompare(b))
    .map(([key, resources]) => {
      const resourceList = [...resources.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([resource, perms]) => {
          const sorted = [...perms].sort(comparePermissions);
          return { key: resource, label: humanize(resource), permissions: sorted, ids: sorted.map((p) => p.id) };
        });
      return {
        key,
        label: moduleLabel(key),
        resources: resourceList,
        ids: resourceList.flatMap((r) => r.ids),
      };
    });
}

/** { added, removed } between two id collections. */
export function diffIds(before, after) {
  const a = new Set(before);
  const b = new Set(after);
  return {
    added: [...b].filter((id) => !a.has(id)),
    removed: [...a].filter((id) => !b.has(id)),
  };
}

/** The permission to grant when a page is switched on: prefer read/view on all records. */
export function pageDefaultPermission(page) {
  const perms = page?.permissions || [];
  return (
    perms.find((p) => /(^|\.)(read|view)$/.test(p.action) && p.scope === 'any') ||
    perms.find((p) => p.scope === 'any') ||
    perms[0] ||
    null
  );
}

/** Group pages ({ section }) for display, keeping API order. */
export function groupPages(pages = []) {
  const groups = new Map();
  for (const page of pages) {
    const key = page.section || 'General';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(page);
  }
  return [...groups.entries()].map(([label, items]) => ({ label, pages: items }));
}
