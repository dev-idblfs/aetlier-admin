/**
 * PageAccessList — which admin pages a role (or user) can open.
 *
 * Pages come from GET /admin/access/pages; a page opens when the holder has ANY
 * of its permissions. Turning a page on grants its default (read/view) permission;
 * turning it off removes all of that page's permissions. Changes go through
 * `onSet` like the permission matrix, so they land in the same draft and save.
 */
'use client';

import { Switch } from '@/lib/heroui';
import { Layout } from '@/lib/icons';
import { actionLabel, groupPages, pageDefaultPermission } from '@/utils/permissionCatalog';

export default function PageAccessList({ pages = [], getState, onSet, readOnly = false, isSuperAdmin = false }) {
    const editable = !readOnly && typeof onSet === 'function';

    if (!pages.length) {
        return <p className="py-6 text-center text-sm text-gray-500">No admin pages are configured.</p>;
    }

    return (
        <div className="space-y-4">
            {isSuperAdmin ? (
                <p className="rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-700">
                    Super admins can open every page regardless of the switches below.
                </p>
            ) : null}
            {groupPages(pages).map((group) => (
                <section key={group.label} className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{group.label}</h4>
                    <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        {group.pages.map((page) => {
                            const ids = page.permissions.map((p) => p.id);
                            const granting = page.permissions.filter((p) => getState(p.id).on);
                            const open = isSuperAdmin || granting.length > 0;
                            const fallback = pageDefaultPermission(page);
                            const toggle = (next) => {
                                if (next && fallback) onSet([fallback.id], true);
                                if (!next) onSet(ids, false);
                            };
                            return (
                                <li
                                    key={page.id}
                                    className="flex min-h-14 items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5"
                                >
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500">
                                        <Layout className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium text-gray-900">{page.label}</p>
                                        <p className="truncate text-xs text-gray-500">
                                            {granting.length
                                                ? `Via ${granting.map(actionLabel).join(', ')}`
                                                : page.permissions.length
                                                    ? `Needs any of: ${page.permissions.map((p) => p.name).join(', ')}`
                                                    : 'No permission configured for this page'}
                                        </p>
                                    </div>
                                    <Switch
                                        aria-label={`${page.label} access`}
                                        isSelected={open}
                                        isDisabled={!editable || isSuperAdmin || !page.permissions.length}
                                        onValueChange={toggle}
                                    />
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
        </div>
    );
}
