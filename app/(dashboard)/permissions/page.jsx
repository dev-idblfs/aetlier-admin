/**
 * Permissions — the catalog of every permission, grouped by module and
 * resource, with the roles that hold each one. Assign permissions from a
 * role (/roles/[id]) or a user's Access tab; this page is for browsing and
 * adding new permission definitions.
 */
'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, SelectItem, Spinner } from '@/lib/heroui';
import { ChevronDown, ChevronRight, Plus } from '@/lib/icons';
import {
    Alert,
    DEFAULT_FORM_OPTIONS,
    EmptyState,
    FormInput,
    FormModal,
    FormSelect,
    FormTextarea,
    ListPageLayout,
    SearchInput,
} from '@/components/ui';
import { permissionCreateSchema } from '@/lib/validation';
import {
    useCreatePermissionMutation,
    useGetPermissionsQuery,
    useGetRolesQuery,
} from '@/redux/services/api';
import { buildCatalog, humanize, moduleLabel, SCOPE_LABELS } from '@/utils/permissionCatalog';
import { hasAnyPermission, hasPermission, PERMISSIONS } from '@/utils/permissions';

const EMPTY_FORM = { resource: '', action: '', scope: 'any', category: 'system', description: '' };

function RolesHolding({ roles }) {
    if (!roles.length) return <span className="text-xs text-gray-400">No roles</span>;
    return (
        <span className="flex flex-wrap gap-1.5 md:justify-end">
            {roles.slice(0, 4).map((role) => (
                <Link
                    key={role.id}
                    href={`/roles/${role.id}`}
                    className="inline-flex min-h-8 items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700 hover:bg-primary-50 hover:text-primary-700"
                >
                    {role.name}
                </Link>
            ))}
            {roles.length > 4 ? <span className="text-xs text-gray-500">+{roles.length - 4}</span> : null}
        </span>
    );
}

export default function PermissionsPage() {
    const authUser = useSelector((s) => s.auth.user);
    const canView = hasPermission(authUser, PERMISSIONS.PERMISSION_READ);
    const canCreate = hasAnyPermission(authUser, [PERMISSIONS.PERMISSION_CREATE, PERMISSIONS.PERMISSION_ASSIGN]);

    const { data: permissions = [], isLoading, error } = useGetPermissionsQuery(undefined, { skip: !canView });
    const { data: roles = [] } = useGetRolesQuery(undefined, { skip: !canView });
    const [createPermission, { isLoading: creating }] = useCreatePermissionMutation();

    const [query, setQuery] = useState('');
    const [collapsed, setCollapsed] = useState(() => new Set());
    const [isCreateOpen, setCreateOpen] = useState(false);

    const methods = useForm({
        ...DEFAULT_FORM_OPTIONS,
        resolver: zodResolver(permissionCreateSchema),
        defaultValues: EMPTY_FORM,
    });
    const draft = useWatch({ control: methods.control });
    const preview = `${draft.resource || 'resource'}.${draft.action || 'action'}.${draft.scope || 'any'}`;

    const modules = useMemo(() => buildCatalog(permissions, { query }), [permissions, query]);
    const categories = useMemo(
        () => [...new Set(['system', ...permissions.map((p) => p.category).filter(Boolean)])],
        [permissions],
    );
    const rolesByPermission = useMemo(() => {
        const map = new Map();
        for (const role of roles) {
            for (const permission of role.permissions || []) {
                map.set(permission.id, [...(map.get(permission.id) || []), role]);
            }
        }
        return map;
    }, [roles]);

    const openCreate = () => {
        methods.reset(EMPTY_FORM);
        setCreateOpen(true);
    };

    const submit = methods.handleSubmit(async (data) => {
        try {
            await createPermission({
                resource: data.resource,
                action: data.action,
                scope: data.scope,
                category: data.category || undefined,
                description: data.description || undefined,
            }).unwrap();
            toast.success(`Created ${data.resource}.${data.action}.${data.scope}`);
            setCreateOpen(false);
        } catch (err) {
            toast.error(typeof err?.data?.detail === 'string' ? err.data.detail : 'Failed to create permission');
        }
    });

    if (!canView) {
        return (
            <ListPageLayout title="Permissions" breadcrumbs={[{ label: 'Permissions' }]}>
                <Alert variant="warning" title="Access denied" message="You do not have permission to view permissions." />
            </ListPageLayout>
        );
    }

    const toggle = (key) => setCollapsed((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
    });

    return (
        <ListPageLayout
            title="Permissions"
            breadcrumbs={[{ label: 'Permissions' }]}
            actions={canCreate ? (
                <Button color="primary" size="sm" className="min-h-11 sm:min-h-8" startContent={<Plus className="h-4 w-4" />} onPress={openCreate}>
                    Add permission
                </Button>
            ) : null}
            toolbar={<SearchInput value={query} onChange={setQuery} placeholder="Search permissions…" />}
        >
            <p className="text-sm text-gray-500">
                {permissions.length} permissions. Assign them from a <Link href="/roles" className="text-primary-600 hover:underline">role</Link> or a user&apos;s Access tab.
            </p>

            {isLoading ? <div className="flex justify-center py-16"><Spinner size="lg" /></div> : null}
            {error ? <Alert variant="danger" title="Failed to load permissions" message={error?.data?.detail || 'Please try again.'} /> : null}
            {!isLoading && !error && modules.length === 0 ? (
                <EmptyState icon="search" title="No permissions found" description="Try another search." />
            ) : null}

            {modules.map((module) => {
                const open = Boolean(query.trim()) || !collapsed.has(module.key);
                return (
                    <section key={module.key} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <button
                            type="button"
                            onClick={() => toggle(module.key)}
                            aria-expanded={open}
                            className="flex min-h-12 w-full items-center gap-2 bg-gray-50/80 px-4 text-left"
                        >
                            <span className="min-w-0 truncate font-semibold text-gray-900">{module.label}</span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-xs text-gray-500 ring-1 ring-gray-200">{module.ids.length}</span>
                            <span className="ml-auto text-gray-400">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</span>
                        </button>
                        {open ? (
                            <div className="divide-y divide-gray-100">
                                {module.resources.map((resource) => (
                                    <div key={resource.key} className="px-4 py-3">
                                        <h3 className="mb-2 text-sm font-semibold text-gray-800">{resource.label}</h3>
                                        <ul className="space-y-2">
                                            {resource.permissions.map((permission) => (
                                                <li key={permission.id} className="flex flex-col gap-1 rounded-lg bg-gray-50 px-3 py-2 md:flex-row md:items-center md:gap-4">
                                                    <div className="min-w-0 md:w-1/3">
                                                        <p className="text-sm font-medium text-gray-900">
                                                            {humanize(permission.action)} · {SCOPE_LABELS[permission.scope] || permission.scope}
                                                        </p>
                                                        <p className="truncate font-mono text-xs text-gray-500">{permission.name}</p>
                                                    </div>
                                                    <p className="min-w-0 flex-1 text-xs text-gray-500">{permission.description || '—'}</p>
                                                    <div className="md:w-1/4 md:text-right">
                                                        <RolesHolding roles={rolesByPermission.get(permission.id) || []} />
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        ) : null}
                    </section>
                );
            })}

            <FormModal
                isOpen={isCreateOpen}
                onOpenChange={setCreateOpen}
                onClose={() => setCreateOpen(false)}
                onSubmit={submit}
                title="Add permission"
                submitLabel="Create"
                isLoading={creating}
            >
                <FormProvider {...methods}>
                    <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <FormInput name="resource" label="Resource" placeholder="e.g. invoice" isRequired />
                            <FormInput name="action" label="Action" placeholder="e.g. export" isRequired />
                            <FormSelect name="scope" label="Scope" isRequired>
                                {Object.entries(SCOPE_LABELS).map(([value, label]) => (
                                    <SelectItem key={value} value={value} textValue={label}>{label}</SelectItem>
                                ))}
                            </FormSelect>
                        </div>
                        <FormSelect name="category" label="Module">
                            {categories.map((category) => (
                                <SelectItem key={category} value={category} textValue={moduleLabel(category)}>
                                    {moduleLabel(category)}
                                </SelectItem>
                            ))}
                        </FormSelect>
                        <FormTextarea name="description" label="Description" placeholder="What does this allow?" minRows={2} />
                        <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
                            Will be created as <code className="font-mono text-gray-900">{preview}</code>. New permissions do nothing until the app checks them in code.
                        </p>
                    </div>
                </FormProvider>
            </FormModal>
        </ListPageLayout>
    );
}
