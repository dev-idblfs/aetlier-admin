/**
 * Unsaved-changes guard for the admin shell.
 *
 * Pages opt in with `useUnsavedChangesGuard(isDirty)`. While active:
 * - reload / tab close shows the browser's native "leave site?" prompt;
 * - clicking an in-app link (sidebar, breadcrumbs, related links) asks first;
 * - the header back button asks first (via `guardNavigation`).
 * Navigation a page performs itself (e.g. router.push after a successful save)
 * is not intercepted. The browser's own back gesture is not covered (no App Router API).
 */
'use client';

import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import ConfirmModal from '@/components/ui/ConfirmModal';

const NavigationGuardContext = createContext({
    setGuard: () => { }, // (id, isDirty)
    guardNavigation: (go) => go(),
});

export function useNavigationGuard() {
    return useContext(NavigationGuardContext);
}

/** Register the current page's dirty state with the shell guard. */
export function useUnsavedChangesGuard(isDirty) {
    const { setGuard } = useNavigationGuard();
    const id = useId();
    useEffect(() => {
        setGuard(id, Boolean(isDirty));
        return () => setGuard(id, false);
    }, [id, isDirty, setGuard]);
}

function internalHref(anchor) {
    if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return null;
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    const next = `${url.pathname}${url.search}`;
    const current = `${window.location.pathname}${window.location.search}`;
    return next === current ? null : `${next}${url.hash}`;
}

export function NavigationGuardProvider({ children }) {
    const router = useRouter();
    // Several forms can be on one page (e.g. appointment + prescription): track each.
    const [dirtyForms, setDirtyForms] = useState(() => new Set());
    const [pending, setPending] = useState(null); // () => void
    const isGuarded = dirtyForms.size > 0;

    const setGuard = useCallback((id, dirty) => {
        setDirtyForms((prev) => {
            if (prev.has(id) === dirty) return prev;
            const next = new Set(prev);
            if (dirty) next.add(id);
            else next.delete(id);
            return next;
        });
    }, []);

    const guardNavigation = useCallback((go) => {
        if (isGuarded) setPending(() => go);
        else go();
    }, [isGuarded]);

    useEffect(() => {
        if (!isGuarded) return undefined;

        const onBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = '';
        };
        // Capture phase on document runs before React's root listener, so the
        // Next <Link> handler never starts the transition.
        const onClick = (event) => {
            if (event.defaultPrevented || event.button !== 0) return;
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
            const href = internalHref(anchor);
            if (!href) return;
            event.preventDefault();
            event.stopPropagation();
            setPending(() => () => router.push(href));
        };

        window.addEventListener('beforeunload', onBeforeUnload);
        document.addEventListener('click', onClick, true);
        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload);
            document.removeEventListener('click', onClick, true);
        };
    }, [isGuarded, router]);

    const leave = () => {
        const go = pending;
        setPending(null);
        setDirtyForms(new Set());
        go?.();
    };

    return (
        <NavigationGuardContext.Provider value={{ setGuard, guardNavigation }}>
            {children}
            <ConfirmModal
                isOpen={Boolean(pending)}
                onOpenChange={(open) => !open && setPending(null)}
                onConfirm={leave}
                title="Discard unsaved changes?"
                message="You have changes on this page that haven't been saved. If you leave now they will be lost."
                confirmLabel="Discard and leave"
                cancelLabel="Keep editing"
                type="warning"
            />
        </NavigationGuardContext.Provider>
    );
}
