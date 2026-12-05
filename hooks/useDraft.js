/**
 * Draft state over server data for the access editors: edits stay local until
 * Save, `changes` counts what differs from the server, and `reset()` drops the
 * draft (after a save the refetched server data becomes the new baseline).
 */
'use client';

import { useCallback, useMemo, useState } from 'react';
import { diffIds } from '@/utils/permissionCatalog';

/** Draft of a set of ids (e.g. a role's permission ids, a user's role ids). */
export function useDraftSet(serverIds) {
    const base = useMemo(() => new Set(serverIds || []), [serverIds]);
    const [draft, setDraft] = useState(null);
    const current = draft ?? base;

    const set = useCallback((ids, on) => {
        setDraft((prev) => {
            const next = new Set(prev ?? base);
            ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
            return next;
        });
    }, [base]);

    const reset = useCallback(() => setDraft(null), []);
    const { added, removed } = useMemo(() => diffIds(base, current), [base, current]);

    return { current, set, reset, added, removed, changes: added.length + removed.length };
}

/** Draft of a key → value map (e.g. per-user overrides: id → true | false). */
export function useDraftMap(serverMap) {
    const base = useMemo(() => new Map(Object.entries(serverMap || {})), [serverMap]);
    const [draft, setDraft] = useState(null);
    const current = draft ?? base;

    const assign = useCallback((entries) => {
        setDraft((prev) => {
            const next = new Map(prev ?? base);
            entries.forEach(([key, value]) => (value === undefined ? next.delete(key) : next.set(key, value)));
            return next;
        });
    }, [base]);

    const reset = useCallback(() => setDraft(null), []);
    const changed = useMemo(() => {
        const keys = new Set([...base.keys(), ...current.keys()]);
        return [...keys].filter((key) => base.get(key) !== current.get(key));
    }, [base, current]);

    return { current, assign, reset, changed, changes: changed.length };
}
