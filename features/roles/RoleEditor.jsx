/**
 * RoleEditor — create or edit a role on one page.
 *
 * Tabs: Details · Permissions (grouped matrix) · Pages (admin page access) ·
 * Members. Details, permissions and pages are drafts saved together from the
 * sticky SaveBar; member changes apply immediately.
 */
'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { Button, Chip, SearchableSelect, Spinner, Tab, Tabs } from '@/lib/heroui';
import { Copy, Key, Layout, Shield, Trash2, Users } from '@/lib/icons';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import {
    Alert,
    ConfirmModal,
    Form,
    FormInput,
    FormPageLayout,
    FormSwitchRow,
    FormTextarea,
} from '@/components/ui';
import PermissionMatrix from '@/components/access/PermissionMatrix';
import PageAccessList from '@/components/access/PageAccessList';
import SaveBar from '@/components/access/SaveBar';
import RoleMembers from '@/features/roles/RoleMembers';
import { useDraftSet } from '@/hooks/useDraft';
import useRefreshOwnAccess from '@/hooks/useRefreshOwnAccess';
import { roleSchema } from '@/lib/validation';
import {
    useCreateRoleMutation,
    useDeleteRoleMutation,
    useGetAccessPagesQuery,
    useGetPermissionsQuery,
    useGetRoleQuery,
    useGetRolesQuery,
    useSetRolePermissionsMutation,
    useUpdateRoleMutation,
} from '@/redux/services/api';
import Link from 'next/link';
import { hasPermission, isSuperAdmin, PERMISSIONS } from '@/utils/permissions';

const EMPTY_DETAILS = {
    name: '',
    description: '',
    grants_admin_portal: false,
    prefer_admin_redirect_on_login: false,
};

function detailsOf(role) {
    if (!role) return EMPTY_DETAILS;
    return {
        name: role.name || '',
        description: role.description || '',
        grants_admin_portal: Boolean(role.grants_admin_portal),
        prefer_admin_redirect_on_login: Boolean(role.prefer_admin_redirect_on_login),
    };
}

function errorText(err, fallback) {
    const detail = err?.data?.detail;
    return typeof detail === 'string' ? detail : fallback;
}

export default function RoleEditor({ roleId = null, startFromRoleId = null }) {
    const isNew = !roleId;
    const router = useRouter();
    const { me, refreshIf } = useRefreshOwnAccess();
    const authUser = useSelector((s) => s.auth.user);
    const meIsSuper = isSuperAdmin(authUser);
    const canEditDetails = hasPermission(authUser, isNew ? PERMISSIONS.ROLE_CREATE : PERMISSIONS.ROLE_UPDATE);
    const canAssign = hasPermission(authUser, PERMISSIONS.PERMISSION_ASSIGN);
    const canRevoke = hasPermission(authUser, PERMISSIONS.PERMISSION_REVOKE);
    const canDelete = hasPermission(authUser, PERMISSIONS.ROLE_DELETE);

    const { data: role, isLoading: loadingRole, isError } = useGetRoleQuery(roleId, { skip: isNew });
    const { data: roles = [] } = useGetRolesQuery();
    const { data: permissions = [] } = useGetPermissionsQuery();
    const { data: pages = [] } = useGetAccessPagesQuery();
    const [createRole] = useCreateRoleMutation();
    const [updateRole] = useUpdateRoleMutation();
    const [setRolePermissions] = useSetRolePermissionsMutation();
    const [deleteRole, { isLoading: deleting }] = useDeleteRoleMutation();

    const [tab, setTab] = useState('permissions');
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const startFrom = useMemo(
        () => (isNew && startFromRoleId ? roles.find((r) => r.id === startFromRoleId) : null),
        [isNew, startFromRoleId, roles],
    );
    const serverPermissionIds = useMemo(
        () => (role || startFrom)?.permissions?.map((p) => p.id) || [],
        [role, startFrom],
    );
    // Baseline: the saved role, or for a new role the template it starts from.
    const perms = useDraftSet(serverPermissionIds);
    const permissionIds = perms.current;

    const methods = useForm({
        resolver: zodResolver(roleSchema),
        values: isNew
            ? { ...EMPTY_DETAILS, description: startFrom ? `Based on ${startFrom.name}` : '' }
            : detailsOf(role),
        resetOptions: { keepDirtyValues: true },
    });
    const detailsDirty = methods.formState.isDirty;

    const isSystem = Boolean(role?.is_system_role);
    const isSuperRole = Boolean(role?.is_super_admin);
    const permsLocked = !canAssign || (isSuperRole && !meIsSuper);
    const pendingChanges = (detailsDirty ? 1 : 0) + perms.changes;
    useUnsavedChangesGuard(pendingChanges > 0 && !saving);

    const getState = useMemo(() => {
        const set = permissionIds;
        return (id) => ({ on: set.has(id) });
    }, [permissionIds]);

    const onSet = (ids, on) => {
        if (!on && !canRevoke && !isNew) {
            toast.error('You need the permission.revoke.any permission to remove permissions.');
            return;
        }
        perms.set(ids, on);
    };

    const save = methods.handleSubmit(async (details) => {
        setSaving(true);
        try {
            if (isNew) {
                const created = await createRole(details).unwrap();
                if (permissionIds.size) {
                    await setRolePermissions({ roleId: created.id, permissionIds: [...permissionIds] }).unwrap();
                }
                toast.success(`Role "${created.name}" created`);
                methods.reset(details);
                perms.reset();
                router.replace(`/roles/${created.id}`);
                return;
            }
            if (detailsDirty) await updateRole({ id: roleId, ...details }).unwrap();
            if (perms.changes) {
                await setRolePermissions({ roleId, permissionIds: [...perms.current] }).unwrap();
            }
            methods.reset(details);
            perms.reset();
            toast.success('Role saved');
            refreshIf(me?.roles?.some((name) => (typeof name === 'string' ? name : name?.name) === role?.name));
        } catch (err) {
            toast.error(errorText(err, 'Failed to save role'));
        } finally {
            setSaving(false);
        }
    }, () => {
        setTab('details');
        toast.error('Check the role details');
    });

    const discard = () => {
        methods.reset();
        perms.reset();
    };

    const handleDelete = async () => {
        try {
            await deleteRole(roleId).unwrap();
            toast.success('Role deleted');
            router.push('/roles');
        } catch (err) {
            toast.error(errorText(err, 'Failed to delete role'));
        }
    };

    if (!isNew && loadingRole) {
        return <div className="flex justify-center py-24"><Spinner size="lg" /></div>;
    }
    if (!isNew && (isError || !role)) {
        return (
            <FormPageLayout title="Role" breadcrumbs={[{ label: 'Roles', href: '/roles' }, { label: 'Not found' }]}>
                <Alert variant="warning" title="Role not found" message="It may have been deleted." />
            </FormPageLayout>
        );
    }

    const title = isNew ? 'New role' : role.name;
    const headerActions = !isNew ? (
        <div className="flex flex-wrap gap-2">
            {hasPermission(authUser, PERMISSIONS.ROLE_CREATE) ? (
                <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" startContent={<Copy className="h-4 w-4" />} onPress={() => router.push(`/roles/new?from=${roleId}`)}>
                    Duplicate
                </Button>
            ) : null}
            {canDelete && !isSystem ? (
                <Button size="sm" variant="flat" color="danger" className="min-h-11 sm:min-h-8" startContent={<Trash2 className="h-4 w-4" />} onPress={() => setConfirmDelete(true)}>
                    Delete
                </Button>
            ) : null}
        </div>
    ) : null;

    return (
        <FormPageLayout
            title={title}
            breadcrumbs={[{ label: 'Roles', href: '/roles' }, { label: title }]}
            cancelHref="/roles"
            actions={headerActions}
        >
            <div className="mb-3 flex flex-wrap items-center gap-2">
                {isSystem ? <Chip size="sm" color="warning" variant="flat">System role</Chip> : null}
                {isSuperRole ? <Chip size="sm" color="danger" variant="flat">Full access</Chip> : null}
                {role?.grants_admin_portal ? <Chip size="sm" color="primary" variant="flat">Admin portal</Chip> : null}
                {!isNew ? <span className="text-sm text-gray-500">{role.user_count} member{role.user_count === 1 ? '' : 's'}</span> : null}
                {!isNew && hasPermission(authUser, PERMISSIONS.PERMISSION_READ) ? (
                    <Link href="/permissions" className="text-sm font-medium text-primary-600 hover:underline">Permission catalogue</Link>
                ) : null}
                {!isNew && hasPermission(authUser, PERMISSIONS.AUDIT_READ_ANY) ? (
                    <Link href={`/audit?entity_type=roles&entity_id=${roleId}`} className="text-sm font-medium text-primary-600 hover:underline">Audit history</Link>
                ) : null}
            </div>

            {isSuperRole && !meIsSuper ? (
                <Alert variant="warning" className="mb-3" message="Only a super admin can change the super admin role." />
            ) : null}

            <Form methods={methods} onSubmit={save}>
                <Tabs
                    aria-label="Role sections"
                    selectedKey={tab}
                    onSelectionChange={setTab}
                    variant="underlined"
                    classNames={{ tabList: 'w-full overflow-x-auto', tab: 'min-h-11 shrink-0 whitespace-nowrap', panel: 'pt-4' }}
                >
                    <Tab key="details" title={<span className="flex items-center gap-2"><Shield className="h-4 w-4" />Details{detailsDirty ? ' •' : ''}</span>}>
                        <div className="grid max-w-3xl grid-cols-1 gap-3">
                            <FormInput
                                name="name"
                                label="Role name"
                                placeholder="e.g. front_desk"
                                isRequired
                                isDisabled={!canEditDetails || isSystem}
                                description={isSystem ? 'System role names cannot change.' : undefined}
                            />
                            <FormTextarea
                                name="description"
                                label="Description"
                                placeholder="What is this role for?"
                                minRows={2}
                                isDisabled={!canEditDetails}
                            />
                            <FormSwitchRow
                                name="grants_admin_portal"
                                label="Admin portal access"
                                description="Members can sign in to this admin app (they also need the admin.portal.access permission)."
                                isDisabled={!canEditDetails || (isSystem && !meIsSuper)}
                            />
                            <FormSwitchRow
                                name="prefer_admin_redirect_on_login"
                                label="Open the admin app after login"
                                description="Members land here instead of the patient site when it is their main context."
                                isDisabled={!canEditDetails || (isSystem && !meIsSuper)}
                            />
                            {isNew ? (
                                <SearchableSelect
                                    label="Start from an existing role"
                                    placeholder="Blank role"
                                    description="Copies that role's permissions as a starting point."
                                    items={roles.map((r) => ({ id: r.id, label: r.name, description: `${r.permissions.length} permissions` }))}
                                    selectedKey={startFromRoleId}
                                    onSelectionChange={(key) => router.replace(key ? `/roles/new?from=${key}` : '/roles/new')}
                                />
                            ) : null}
                        </div>
                    </Tab>
                    <Tab key="permissions" title={<span className="flex items-center gap-2"><Key className="h-4 w-4" />Permissions <span className="text-xs text-gray-400">{permissionIds.size}</span></span>}>
                        <PermissionMatrix
                            permissions={permissions}
                            getState={getState}
                            onSet={permsLocked ? undefined : onSet}
                            readOnly={permsLocked}
                        />
                    </Tab>
                    <Tab key="pages" title={<span className="flex items-center gap-2"><Layout className="h-4 w-4" />Pages</span>}>
                        <p className="mb-3 text-sm text-gray-500">
                            Choose which admin pages members can open. Turning a page on grants its view permission; fine-tune actions in Permissions.
                        </p>
                        <PageAccessList
                            pages={pages}
                            getState={getState}
                            onSet={permsLocked ? undefined : onSet}
                            readOnly={permsLocked}
                            isSuperAdmin={isSuperRole}
                        />
                    </Tab>
                    {!isNew ? (
                        <Tab key="members" title={<span className="flex items-center gap-2"><Users className="h-4 w-4" />Members <span className="text-xs text-gray-400">{role.user_count}</span></span>}>
                            <RoleMembers role={role} />
                        </Tab>
                    ) : null}
                </Tabs>

                <SaveBar
                    changes={isNew ? Math.max(1, pendingChanges) : pendingChanges}
                    isSaving={saving}
                    onSave={save}
                    onDiscard={isNew ? () => router.push('/roles') : discard}
                    saveLabel={isNew ? 'Create role' : 'Save changes'}
                    summary={perms.changes ? `+${perms.added.length} / −${perms.removed.length} permissions` : undefined}
                />
            </Form>

            <ConfirmModal
                isOpen={confirmDelete}
                onClose={() => setConfirmDelete(false)}
                onConfirm={handleDelete}
                title={`Delete "${role?.name}"?`}
                message={role?.user_count
                    ? `${role.user_count} member(s) will lose the access this role gives them.`
                    : 'This role has no members.'}
                confirmLabel="Delete role"
                type="danger"
                isLoading={deleting}
            />
        </FormPageLayout>
    );
}
