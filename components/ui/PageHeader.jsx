/**
 * Reusable Page Header Component
 * Syncs title, breadcrumbs, and optional actions to the sticky Header (desktop).
 * Renders a mobile action bar in the page body when actions are header-synced.
 */

'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/lib/heroui';
import { useSidebar } from '@/components/layout';
import { cn } from '@/utils/cn';

/**
 * PageHeader - Page title with breadcrumbs and actions
 */
export default function PageHeader({
    title,
    description,
    showDescription,
    syncActionsToHeader = false,
    cancelHref,
    breadcrumbs = [],
    actions,
    actionsKey,
    mobileActions,
    className = '',
}) {
    const { setPageTitle, setBreadcrumbs, setHeaderActions, setMobileActions } = useSidebar();

    const crumbsKey = breadcrumbs.map(c => `${c.label}:${c.href || ''}`).join('|');

    const cancelAction = useMemo(() => {
        if (!cancelHref) return null;
        return (
            <Link href={cancelHref} className="w-full sm:w-auto">
                <Button variant="flat" size="sm" className="w-full sm:w-auto">
                    Cancel
                </Button>
            </Link>
        );
    }, [cancelHref]);

    const syncedActions = actions ?? cancelAction;
    const syncedActionsKey = actionsKey ?? (cancelHref ? `cancel:${cancelHref}` : 'none');

    useEffect(() => {
        setPageTitle(title || '');
        setBreadcrumbs(breadcrumbs);
        if (syncActionsToHeader) {
            setHeaderActions(syncedActions);
            setMobileActions(mobileActions?.length ? mobileActions : null);
        }
        return () => {
            setPageTitle('');
            setBreadcrumbs([]);
            setHeaderActions(null);
            setMobileActions(null);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [title, crumbsKey, syncActionsToHeader, syncedActionsKey]);

    const shouldShowDescription = showDescription ?? Boolean(description);
    const showDesktopBodyActions = syncedActions && !syncActionsToHeader;
    // Phones: a registered bottom bar replaces the in-page block; a lone Cancel link is
    // dropped (the header has a back button and forms keep Cancel in their footer).
    const showMobileSyncedActions =
        syncedActions && syncActionsToHeader && !mobileActions?.length && Boolean(actions);

    const hasBodyContent = shouldShowDescription || showDesktopBodyActions || showMobileSyncedActions;

    if (!hasBodyContent) return null;

    return (
        <div className={cn('space-y-2 mb-1', className)}>
            {(shouldShowDescription || showDesktopBodyActions) && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    {shouldShowDescription && description && (
                        <p className="text-sm text-gray-500 flex-1">{description}</p>
                    )}
                    {showDesktopBodyActions && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            {syncedActions}
                        </div>
                    )}
                </div>
            )}

            {showMobileSyncedActions && (
                <div className="md:hidden w-full [&_button]:min-h-11 [&_button]:w-full [&_a]:block [&>.flex]:grid [&>.flex]:w-full [&>.flex]:grid-cols-2 [&>.flex]:gap-2 [&>.flex>*:last-child:nth-child(odd)]:col-span-2">
                    {syncedActions}
                </div>
            )}
        </div>
    );
}
