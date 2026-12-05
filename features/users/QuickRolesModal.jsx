/**
 * QuickRolesModal — change a user's roles straight from the users list.
 * Edits are a draft; Save sends one PUT /admin/users/{id}/access.
 * Overrides and page access live on the user's Access tab.
 */
'use client';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Avatar } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import RoleMultiPicker from '@/components/access/RoleMultiPicker';
import { useDraftSet } from '@/hooks/useDraft';
import useRefreshOwnAccess from '@/hooks/useRefreshOwnAccess';
import { useGetRolesQuery, useUpdateUserAccessMutation } from '@/redux/services/api';
import { isSuperAdmin } from '@/utils/permissions';
import { useMemo } from 'react';

function QuickRolesForm({ user, onClose }) {
    const authUser = useSelector((s) => s.auth.user);
    const { me, refreshIf } = useRefreshOwnAccess();
    const { data: roles = [] } = useGetRolesQuery();
    const [updateAccess, { isLoading }] = useUpdateUserAccessMutation();
    const serverIds = useMemo(() => (user.roles || []).map((r) => r.id), [user]);
    const draft = useDraftSet(serverIds);

    const save = async () => {
        if (!draft.changes) {
            onClose();
            return;
        }
        try {
            await updateAccess({ userId: user.id, role_ids: [...draft.current] }).unwrap();
            toast.success('Roles updated');
            refreshIf(user.id === me?.id);
            onClose();
        } catch (err) {
            toast.error(typeof err?.data?.detail === 'string' ? err.data.detail : 'Failed to update roles');
        }
    };

    return (
        <FormModal
            isOpen
            onOpenChange={(open) => !open && onClose()}
            onClose={onClose}
            onSubmit={save}
            title="Roles"
            submitLabel={draft.changes ? `Save ${draft.changes} change${draft.changes === 1 ? '' : 's'}` : 'Done'}
            isLoading={isLoading}
        >
            <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-3">
                    <Avatar src={user.picture || undefined} name={user.name || user.email} size="sm" />
                    <div className="min-w-0">
                        <p className="truncate font-medium">{user.name || user.email}</p>
                        <p className="truncate text-sm text-gray-500">{user.email}</p>
                    </div>
                </div>
                <RoleMultiPicker
                    roles={roles}
                    value={draft.current}
                    onChange={draft.set}
                    canManageSuperAdmin={isSuperAdmin(authUser)}
                />
                <p className="text-xs text-gray-500">
                    Need to grant or deny a single permission?{' '}
                    <Link href={`/users/${user.id}?tab=access`} className="text-primary-600 hover:underline">
                        Open full access settings
                    </Link>
                </p>
            </div>
        </FormModal>
    );
}

/** Mount the form only while open so its draft starts from the user's current roles. */
export default function QuickRolesModal({ user, onClose }) {
    return user ? <QuickRolesForm key={user.id} user={user} onClose={onClose} /> : null;
}
