/**
 * Roles — searchable card grid. Open a role to edit its details, permissions,
 * page access and members (/roles/[id]); users' roles are managed from Users.
 */
'use client';

export const dynamic = 'force-dynamic';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Chip, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Spinner } from '@/lib/heroui';
import { Copy, Key, MoreVertical, Plus, Shield, Trash2, Users } from '@/lib/icons';
import { Alert, ConfirmModal, EmptyState, ListPageLayout, SearchInput } from '@/components/ui';
import { useDeleteRoleMutation, useGetRolesQuery } from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { cn } from '@/utils/cn';

function RoleCard({ role, onDuplicate, onDelete }) {
    const actions = [
        onDuplicate && { key: 'duplicate', label: 'Duplicate', icon: <Copy className="h-4 w-4" />, onPress: () => onDuplicate(role) },
        onDelete && !role.is_system_role && { key: 'delete', label: 'Delete', icon: <Trash2 className="h-4 w-4" />, danger: true, onPress: () => onDelete(role) },
    ].filter(Boolean);

    return (
        <li className="group relative flex flex-col rounded-xl border border-gray-200 bg-white p-4 transition-shadow hover:border-primary-200 hover:shadow-sm">
            <div className="flex items-start gap-3">
                <span
                    className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                        role.is_super_admin ? 'bg-danger-50 text-danger-600' : 'bg-primary-50 text-primary-600',
                    )}
                >
                    <Shield className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                    <Link href={`/roles/${role.id}`} className="break-words font-semibold text-gray-900 after:absolute after:inset-0 hover:underline">
                        {role.name}
                    </Link>
                    <p className="mt-0.5 line-clamp-2 text-sm text-gray-500">{role.description || 'No description'}</p>
                </div>
                {actions.length ? (
                    <Dropdown placement="bottom-end">
                        <DropdownTrigger>
                            <Button isIconOnly size="sm" variant="light" aria-label={`${role.name} actions`} className="relative z-10 min-h-11 min-w-11 sm:min-h-9 sm:min-w-9">
                                <MoreVertical className="h-4 w-4 text-gray-500" />
                            </Button>
                        </DropdownTrigger>
                        <DropdownMenu aria-label={`${role.name} actions`}>
                            {actions.map((action) => (
                                <DropdownItem
                                    key={action.key}
                                    id={action.key}
                                    startContent={action.icon}
                                    className={action.danger ? 'text-danger' : undefined}
                                    color={action.danger ? 'danger' : 'default'}
                                    onPress={action.onPress}
                                >
                                    {action.label}
                                </DropdownItem>
                            ))}
                        </DropdownMenu>
                    </Dropdown>
                ) : null}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
                <span className="flex items-center gap-1.5"><Key className="h-4 w-4 text-gray-400" />{role.is_super_admin ? 'All' : role.permissions.length} permissions</span>
                <span className="flex items-center gap-1.5"><Users className="h-4 w-4 text-gray-400" />{role.user_count} member{role.user_count === 1 ? '' : 's'}</span>
                <span className="flex gap-1 sm:ml-auto">
                    {role.is_system_role ? <Chip size="sm" variant="flat" color="warning">System</Chip> : null}
                    {role.grants_admin_portal ? <Chip size="sm" variant="flat" color="primary">Admin</Chip> : null}
                </span>
            </div>
        </li>
    );
}

export default function RolesPage() {
    const router = useRouter();
    const authUser = useSelector((s) => s.auth.user);
    const canCreate = hasPermission(authUser, PERMISSIONS.ROLE_CREATE);
    const canDelete = hasPermission(authUser, PERMISSIONS.ROLE_DELETE);

    const { data: roles = [], isLoading, error } = useGetRolesQuery();
    const [deleteRole, { isLoading: deleting }] = useDeleteRoleMutation();
    const [query, setQuery] = useState('');
    const [toDelete, setToDelete] = useState(null);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        const list = q
            ? roles.filter((r) => `${r.name} ${r.description || ''}`.toLowerCase().includes(q))
            : roles;
        // System roles first, then by name.
        return [...list].sort((a, b) => Number(b.is_system_role) - Number(a.is_system_role) || a.name.localeCompare(b.name));
    }, [roles, query]);

    const confirmDelete = async () => {
        try {
            await deleteRole(toDelete.id).unwrap();
            toast.success(`Deleted "${toDelete.name}"`);
            setToDelete(null);
        } catch (err) {
            toast.error(typeof err?.data?.detail === 'string' ? err.data.detail : 'Failed to delete role');
        }
    };

    return (
        <ListPageLayout
            title="Roles"
            breadcrumbs={[{ label: 'Roles' }]}
            actions={canCreate ? (
                <Button color="primary" size="sm" className="min-h-11 sm:min-h-8" startContent={<Plus className="h-4 w-4" />} onPress={() => router.push('/roles/new')}>
                    New role
                </Button>
            ) : null}
            toolbar={<SearchInput value={query} onChange={setQuery} placeholder="Search roles…" />}
        >
            {isLoading ? <div className="flex justify-center py-16"><Spinner size="lg" /></div> : null}
            {error ? <Alert variant="danger" title="Failed to load roles" message="Please try again." /> : null}
            {!isLoading && !error && filtered.length === 0 ? (
                <EmptyState
                    icon="search"
                    title={query ? 'No roles match' : 'No roles yet'}
                    description={query ? 'Try another name.' : 'Create a role to group permissions.'}
                    onAction={canCreate && !query ? () => router.push('/roles/new') : undefined}
                    actionLabel="New role"
                />
            ) : null}

            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((role) => (
                    <RoleCard
                        key={role.id}
                        role={role}
                        onDuplicate={canCreate ? (r) => router.push(`/roles/new?from=${r.id}`) : null}
                        onDelete={canDelete ? setToDelete : null}
                    />
                ))}
            </ul>

            <ConfirmModal
                isOpen={Boolean(toDelete)}
                onClose={() => setToDelete(null)}
                onConfirm={confirmDelete}
                title={`Delete "${toDelete?.name}"?`}
                message={toDelete?.user_count
                    ? `${toDelete.user_count} member(s) will lose the access this role gives them.`
                    : 'This role has no members.'}
                confirmLabel="Delete role"
                type="danger"
                isLoading={deleting}
            />
        </ListPageLayout>
    );
}
