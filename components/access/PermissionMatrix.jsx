/**
 * PermissionMatrix — grouped, searchable permission editor shared by the role
 * editor and the user access tab.
 *
 * Permissions are grouped module → resource. Each permission is a toggle chip;
 * modules and resources have a tri-state "select all". Layout is chip-based so
 * it reflows from phone to desktop without horizontal scrolling.
 *
 * Props:
 * - permissions: [{ id, name, resource, action, scope, category, description }]
 * - getState(id) → { on: boolean, source?: 'role' | 'granted' | 'denied', hint?: string }
 * - onSet(ids: string[], on: boolean) — bulk change; omitted / readOnly disables editing
 * - legend: optional node shown under the toolbar
 */
'use client';

import { useMemo, useState } from 'react';
import { Button, Checkbox, Switch } from '@/lib/heroui';
import { Check, ChevronDown, ChevronRight, Search, X } from '@/lib/icons';
import { cn } from '@/utils/cn';
import { actionLabel, buildCatalog, permissionLabel } from '@/utils/permissionCatalog';

function countOn(ids, getState) {
    return ids.reduce((n, id) => n + (getState(id).on ? 1 : 0), 0);
}

function GroupCheckbox({ ids, getState, onSet, disabled, label }) {
    const on = countOn(ids, getState);
    const all = on === ids.length && ids.length > 0;
    return (
        <Checkbox
            aria-label={`Select all ${label}`}
            isSelected={all}
            isIndeterminate={on > 0 && !all}
            isDisabled={disabled}
            onValueChange={() => onSet(ids, !all)}
        />
    );
}

const SOURCE_STYLES = {
    granted: 'border-success-300 bg-success-50 text-success-700',
    denied: 'border-danger-300 bg-danger-50 text-danger-700 line-through',
};

function PermissionChip({ permission, state, onToggle, disabled }) {
    const tone = SOURCE_STYLES[state.source]
        || (state.on ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50');
    const hint = [permissionLabel(permission), permission.description, state.hint].filter(Boolean).join('\n');
    return (
        <button
            type="button"
            aria-pressed={state.on}
            title={hint}
            disabled={disabled}
            onClick={onToggle}
            className={cn(
                'inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs sm:min-h-9 sm:px-3 font-medium transition-colors',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 disabled:cursor-default',
                tone,
            )}
        >
            {state.on && state.source !== 'denied' ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
            {state.source === 'denied' ? <X className="h-3.5 w-3.5 shrink-0" /> : null}
            <span>{actionLabel(permission)}</span>
            {state.source === 'role' && state.on ? (
                <span className="rounded bg-white/70 px-1 text-[10px] font-normal text-gray-500">role</span>
            ) : null}
        </button>
    );
}

export default function PermissionMatrix({ permissions = [], getState, onSet, readOnly = false, legend = null }) {
    const [query, setQuery] = useState('');
    const [onlyOn, setOnlyOn] = useState(false);
    const [collapsed, setCollapsed] = useState(() => new Set());
    const editable = !readOnly && typeof onSet === 'function';

    const modules = useMemo(
        () => buildCatalog(permissions, { query, include: onlyOn ? (p) => getState(p.id).on : undefined }),
        [permissions, query, onlyOn, getState],
    );
    const totalOn = useMemo(() => countOn(permissions.map((p) => p.id), getState), [permissions, getState]);
    const searching = Boolean(query.trim());

    const toggleModule = (key) => setCollapsed((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
    });

    return (
        <div className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search permissions (e.g. invoice, delete, own)"
                        className="h-11 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-3 text-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
                    />
                </label>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <Switch isSelected={onlyOn} onValueChange={setOnlyOn} size="sm">
                        <span className="text-sm text-gray-600">Enabled only</span>
                    </Switch>
                    <span className="whitespace-nowrap text-sm text-gray-500">
                        <strong className="text-gray-900">{totalOn}</strong> of {permissions.length}
                    </span>
                </div>
            </div>
            {legend}

            {modules.length === 0 ? (
                <p className="rounded-lg border border-dashed border-gray-200 py-8 text-center text-sm text-gray-500">
                    {onlyOn ? 'Nothing enabled yet.' : 'No permissions match your search.'}
                </p>
            ) : null}

            {modules.map((module) => {
                const open = searching || !collapsed.has(module.key);
                const on = countOn(module.ids, getState);
                return (
                    <section key={module.key} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <header className="flex items-center gap-3 bg-gray-50/80 px-3 py-2 sm:px-4">
                            {editable ? (
                                <GroupCheckbox ids={module.ids} getState={getState} onSet={onSet} label={module.label} />
                            ) : null}
                            <button
                                type="button"
                                onClick={() => toggleModule(module.key)}
                                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
                                aria-expanded={open}
                            >
                                <span className="min-w-0 truncate font-semibold text-gray-900">{module.label}</span>
                                <span className="rounded-full bg-white px-2 py-0.5 text-xs text-gray-500 ring-1 ring-gray-200">
                                    {on}/{module.ids.length}
                                </span>
                                <span className="ml-auto text-gray-400">
                                    {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                </span>
                            </button>
                        </header>
                        {open ? (
                            <ul className="divide-y divide-gray-100">
                                {module.resources.map((resource) => (
                                    <li key={resource.key} className="flex flex-col gap-2 px-3 py-3 sm:px-4 md:flex-row md:items-start md:gap-4">
                                        <div className="flex items-center gap-3 md:w-56 md:shrink-0 md:pt-1">
                                            {editable ? (
                                                <GroupCheckbox ids={resource.ids} getState={getState} onSet={onSet} label={resource.label} />
                                            ) : null}
                                            <span className="min-w-0 break-words text-sm font-medium text-gray-800">{resource.label}</span>
                                            <span className="text-xs text-gray-400">{countOn(resource.ids, getState)}/{resource.ids.length}</span>
                                        </div>
                                        <div className="flex min-w-0 flex-wrap gap-2">
                                            {resource.permissions.map((permission) => {
                                                const state = getState(permission.id);
                                                return (
                                                    <PermissionChip
                                                        key={permission.id}
                                                        permission={permission}
                                                        state={state}
                                                        disabled={!editable}
                                                        onToggle={() => onSet([permission.id], !state.on)}
                                                    />
                                                );
                                            })}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                    </section>
                );
            })}

            {editable && modules.length > 1 ? (
                <div className="flex flex-wrap justify-end gap-2">
                    <Button size="sm" variant="light" className="min-h-11 sm:min-h-8" onPress={() => setCollapsed(new Set(modules.map((m) => m.key)))}>
                        Collapse all
                    </Button>
                    <Button size="sm" variant="light" className="min-h-11 sm:min-h-8" onPress={() => setCollapsed(new Set())}>
                        Expand all
                    </Button>
                </div>
            ) : null}
        </div>
    );
}
