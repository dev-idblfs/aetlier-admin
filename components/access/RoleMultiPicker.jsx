/**
 * RoleMultiPicker — the roles a user holds, as removable chips plus a
 * searchable "Add role" picker. Controlled: `value` is a Set of role ids.
 * The super admin role can only be granted/removed by a super admin.
 */
'use client';

import { SearchableSelect } from '@/lib/heroui';
import { Shield, X } from '@/lib/icons';
import { cn } from '@/utils/cn';

export default function RoleMultiPicker({ roles = [], value, onChange, canManageSuperAdmin = false, isDisabled = false }) {
    const selected = roles.filter((role) => value.has(role.id));
    const locked = (role) => isDisabled || (role.is_super_admin && !canManageSuperAdmin);
    const addable = roles
        .filter((role) => !value.has(role.id) && !locked(role))
        .map((role) => ({
            id: role.id,
            label: role.name,
            description: role.description || `${role.permissions?.length ?? 0} permissions`,
        }));

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                {selected.length === 0 ? (
                    <p className="text-sm text-gray-500">No roles — this user only has the access of their persona.</p>
                ) : null}
                {selected.map((role) => (
                    <span
                        key={role.id}
                        className={cn(
                            'inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border px-3 text-sm sm:min-h-9',
                            role.is_super_admin ? 'border-danger-200 bg-danger-50 text-danger-700' : 'border-primary-200 bg-primary-50 text-primary-700',
                        )}
                    >
                        <Shield className="h-3.5 w-3.5" />
                        {role.name}
                        {!locked(role) ? (
                            <button
                                type="button"
                                aria-label={`Remove ${role.name}`}
                                onClick={() => onChange([role.id], false)}
                                className="-mr-2 ml-0.5 flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/70"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        ) : null}
                    </span>
                ))}
            </div>
            {!isDisabled ? (
                <SearchableSelect
                    aria-label="Add role"
                    placeholder={addable.length ? 'Add a role…' : 'All roles assigned'}
                    items={addable}
                    selectedKey={null}
                    onSelectionChange={(key) => key && onChange([key], true)}
                    isDisabled={!addable.length}
                    emptyLabel="No matching roles"
                />
            ) : null}
        </div>
    );
}
