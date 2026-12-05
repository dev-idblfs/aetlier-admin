/**
 * UserAccessPanel — a user's roles, effective permissions and per-user
 * overrides, edited as one draft and saved with one PUT /admin/users/{id}/access.
 *
 * Effective access = permissions of the (draft) roles, then overrides:
 * a grant adds a permission just for this user, a deny removes it.
 * Clicking a permission flips its effective state; clicking again returns it
 * to "inherit from roles".
 */
'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Spinner } from '@/lib/heroui';
import { Alert, SectionCard } from '@/components/ui';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import PermissionMatrix from '@/components/access/PermissionMatrix';
import PageAccessList from '@/components/access/PageAccessList';
import RoleMultiPicker from '@/components/access/RoleMultiPicker';
import SaveBar from '@/components/access/SaveBar';
import { useDraftMap, useDraftSet } from '@/hooks/useDraft';
import useRefreshOwnAccess from '@/hooks/useRefreshOwnAccess';
import {
    useGetAccessPagesQuery,
    useGetPermissionsQuery,
    useGetRolesQuery,
    useGetUserAccessQuery,
    useUpdateUserAccessMutation,
} from '@/redux/services/api';
import { hasPermission, isSuperAdmin, PERMISSIONS } from '@/utils/permissions';

const LEGEND = (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-primary-300 align-middle" />From a role</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-success-400 align-middle" />Granted to this user</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-danger-400 align-middle" />Denied for this user</span>
    </div>
);

export default function UserAccessPanel({ userId }) {
    const authUser = useSelector((s) => s.auth.user);
    const { me, refreshIf } = useRefreshOwnAccess();
    const canManageRoles = hasPermission(authUser, PERMISSIONS.USER_MANAGE_ROLES);
    const canOverride = hasPermission(authUser, PERMISSIONS.PERMISSION_ASSIGN);

    const { data: access, isLoading, isError } = useGetUserAccessQuery(userId);
    const { data: roles = [] } = useGetRolesQuery();
    const { data: permissions = [] } = useGetPermissionsQuery();
    const { data: pages = [] } = useGetAccessPagesQuery();
    const [updateAccess, { isLoading: saving }] = useUpdateUserAccessMutation();

    const serverRoleIds = useMemo(() => access?.roles?.map((r) => r.id) || [], [access]);
    const serverOverrides = useMemo(
        () => Object.fromEntries((access?.overrides || []).map((o) => [o.permission_id, o.is_granted])),
        [access],
    );
    const roleDraft = useDraftSet(serverRoleIds);
    const overrideDraft = useDraftMap(serverOverrides);
    const draftRoleIds = roleDraft.current;
    const draftOverrides = overrideDraft.current;
    const changes = roleDraft.changes + overrideDraft.changes;
    useUnsavedChangesGuard(changes > 0 && !saving);

    // Permissions the draft roles give, with the role names that give each one.
    const { inherited, draftIsSuper } = useMemo(() => {
        const map = new Map();
        let isSuper = false;
        for (const role of roles) {
            if (!draftRoleIds.has(role.id)) continue;
            if (role.is_super_admin) isSuper = true;
            for (const permission of role.permissions || []) {
                map.set(permission.id, [...(map.get(permission.id) || []), role.name]);
            }
        }
        return { inherited: map, draftIsSuper: isSuper };
    }, [roles, draftRoleIds]);

    const getState = useMemo(() => {
        const overrides = draftOverrides;
        return (id) => {
            const fromRoles = inherited.get(id);
            const override = overrides.get(id);
            if (override === true) return { on: true, source: 'granted', hint: 'Granted to this user only' };
            if (override === false) return { on: false, source: 'denied', hint: `Denied for this user${fromRoles ? ` (roles: ${fromRoles.join(', ')})` : ''}` };
            if (fromRoles) return { on: true, source: 'role', hint: `From role: ${fromRoles.join(', ')}` };
            return { on: false };
        };
    }, [inherited, draftOverrides]);

    const setPermissions = (ids, on) => {
        // Matching what the roles give means "inherit" (no override).
        overrideDraft.assign(ids.map((id) => [id, Boolean(inherited.get(id)) === on ? undefined : on]));
    };

    const save = async () => {
        const overrides = overrideDraft.changed.length
            ? Object.fromEntries(overrideDraft.changed.map((id) => [id, overrideDraft.current.has(id) ? overrideDraft.current.get(id) : null]))
            : undefined;
        try {
            await updateAccess({
                userId,
                role_ids: roleDraft.changes ? [...roleDraft.current] : undefined,
                overrides,
            }).unwrap();
            roleDraft.reset();
            overrideDraft.reset();
            toast.success('Access updated');
            refreshIf(userId === me?.id);
        } catch (err) {
            toast.error(typeof err?.data?.detail === 'string' ? err.data.detail : 'Failed to update access');
        }
    };

    const discard = () => {
        roleDraft.reset();
        overrideDraft.reset();
    };

    if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;
    if (isError || !access) {
        return <Alert variant="danger" title="Could not load access" message="You may not have permission to view this user's access." />;
    }

    const legacyRole = access.role_source === 'legacy' ? access.roles[0]?.name : null;
    const overrideCount = [...overrideDraft.current.keys()].length;

    return (
        <div className="space-y-4">
            <SectionCard
                title="Roles"
                description="Roles bundle permissions. Most access should come from roles."
            >
                {legacyRole ? (
                    <Alert
                        variant="info"
                        className="mb-3"
                        message={`This user's access comes from the legacy "${legacyRole}" role setting. Saving roles here makes it explicit.`}
                    />
                ) : null}
                <RoleMultiPicker
                    roles={roles}
                    value={roleDraft.current}
                    onChange={roleDraft.set}
                    canManageSuperAdmin={isSuperAdmin(authUser)}
                    isDisabled={!canManageRoles}
                />
                <p className="mt-3 text-xs text-gray-500">
                    Need a new combination? <Link href="/roles/new" className="text-primary-600 hover:underline">Create a role</Link>.
                </p>
            </SectionCard>

            <SectionCard
                title="Pages this user can open"
                description="Follows from the roles and overrides below."
            >
                <PageAccessList pages={pages} getState={getState} readOnly isSuperAdmin={draftIsSuper} />
            </SectionCard>

            <SectionCard
                title="Permissions"
                description={draftIsSuper
                    ? 'Super admins have every permission.'
                    : `Click a permission to grant or deny it for this user only${overrideCount ? ` · ${overrideCount} override${overrideCount === 1 ? '' : 's'}` : ''}.`}
            >
                <PermissionMatrix
                    permissions={permissions}
                    getState={getState}
                    onSet={canOverride && !draftIsSuper ? setPermissions : undefined}
                    readOnly={!canOverride || draftIsSuper}
                    legend={LEGEND}
                />
            </SectionCard>

            <SaveBar
                changes={changes}
                isSaving={saving}
                onSave={save}
                onDiscard={discard}
                summary={[
                    roleDraft.changes ? `${roleDraft.changes} role change${roleDraft.changes === 1 ? '' : 's'}` : null,
                    overrideDraft.changes ? `${overrideDraft.changes} permission override${overrideDraft.changes === 1 ? '' : 's'}` : null,
                ].filter(Boolean).join(' · ')}
            />
        </div>
    );
}
