/**
 * RoleMembers — who holds a role; add or remove members (applies immediately).
 * Uses the same PUT /admin/users/{id}/access endpoint as the user Access tab,
 * so the backend guardrails (last super admin, self-lockout) always apply.
 */
'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, OptionImage, SearchableSelect, Spinner } from '@/lib/heroui';
import { X } from '@/lib/icons';
import useRefreshOwnAccess from '@/hooks/useRefreshOwnAccess';
import {
    useGetRoleMembersQuery,
    useGetUsersQuery,
    useUpdateUserAccessMutation,
} from '@/redux/services/api';
import { hasPermission, isSuperAdmin, PERMISSIONS } from '@/utils/permissions';

function MemberLink({ href, children }) {
    const cls = 'min-w-0 flex-1';
    return href ? <Link href={href} className={`${cls} hover:underline`}>{children}</Link> : <div className={cls}>{children}</div>;
}

export default function RoleMembers({ role }) {
    const authUser = useSelector((s) => s.auth.user);
    const canOpenUser = hasPermission(authUser, PERMISSIONS.USER_READ_ANY);
    const { me, refreshIf } = useRefreshOwnAccess();
    const canManage = hasPermission(authUser, PERMISSIONS.USER_MANAGE_ROLES)
        && (!role.is_super_admin || isSuperAdmin(authUser));

    const { data: members = [], isLoading } = useGetRoleMembersQuery(role.id);
    const { data: usersData } = useGetUsersQuery({ limit: 500 }, { skip: !canManage });
    const [updateAccess, { isLoading: saving }] = useUpdateUserAccessMutation();

    const users = useMemo(() => usersData?.users || [], [usersData]);
    const memberIds = useMemo(() => new Set(members.map((m) => m.id)), [members]);
    const candidates = useMemo(
        () => users
            .filter((u) => !memberIds.has(u.id))
            .map((u) => ({
                id: u.id,
                label: u.name || u.email,
                description: u.email,
                imageUrl: u.picture || undefined,
                imageShape: 'circle',
            })),
        [users, memberIds],
    );

    const change = async (userId, add) => {
        const user = users.find((u) => u.id === userId);
        if (!user) {
            toast.error('Open this user\'s Access tab to change their roles.');
            return;
        }
        const current = new Set((user.roles || []).map((r) => r.id));
        if (add) current.add(role.id);
        else current.delete(role.id);
        try {
            await updateAccess({ userId, role_ids: [...current] }).unwrap();
            toast.success(add ? `Added to ${role.name}` : `Removed from ${role.name}`);
            refreshIf(userId === me?.id);
        } catch (err) {
            toast.error(typeof err?.data?.detail === 'string' ? err.data.detail : 'Failed to update member');
        }
    };

    return (
        <div className="space-y-4">
            {canManage ? (
                <SearchableSelect
                    label="Add a member"
                    placeholder="Search users by name or email"
                    items={candidates}
                    selectedKey={null}
                    onSelectionChange={(key) => key && change(key, true)}
                    isDisabled={saving}
                    withImages
                    emptyLabel="No matching users"
                />
            ) : null}

            {isLoading ? (
                <div className="flex justify-center py-8"><Spinner /></div>
            ) : members.length === 0 ? (
                <p className="rounded-lg border border-dashed border-gray-200 py-8 text-center text-sm text-gray-500">
                    Nobody has this role yet.
                </p>
            ) : (
                <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {members.map((member) => (
                        <li key={member.id} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2">
                            <OptionImage src={member.picture} name={member.name || member.email} className="size-9 shrink-0" />
                            <MemberLink href={canOpenUser ? `/users/${member.id}` : null}>
                                <p className="truncate text-sm font-medium text-gray-900">{member.name || member.email}</p>
                                <p className="truncate text-xs text-gray-500">{member.email}</p>
                            </MemberLink>
                            {canManage && users.length ? (
                                <Button
                                    isIconOnly
                                    size="sm"
                                    variant="light"
                                    className="min-h-11 min-w-11 shrink-0 sm:min-h-8 sm:min-w-8"
                                    aria-label={`Remove ${member.name || member.email}`}
                                    isDisabled={saving}
                                    onPress={() => change(member.id, false)}
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            ) : null}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
