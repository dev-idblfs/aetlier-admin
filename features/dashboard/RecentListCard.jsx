/**
 * RecentListCard — a dashboard card listing the latest few records of one
 * kind (appointments, invoices, expenses) with a "View all" link.
 */
'use client';

import Link from 'next/link';
import { Skeleton } from '@/lib/heroui';
import { ChevronRight } from '@/lib/icons';
import { SectionCard } from '@/components/ui';

export default function RecentListCard({
    title,
    viewAllHref,
    items,
    isLoading,
    isError,
    emptyIcon: EmptyIcon,
    emptyLabel,
    getHref,
    renderItem,
    className,
}) {
    let body;
    if (isLoading) {
        body = (
            <div className="space-y-2">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
            </div>
        );
    } else if (isError) {
        body = <p className="py-6 text-center text-sm text-danger-600">Could not load. Please refresh.</p>;
    } else if (!items.length) {
        body = (
            <div className="py-8 text-center text-gray-500">
                {EmptyIcon ? <EmptyIcon className="mx-auto mb-3 h-10 w-10 text-gray-300" /> : null}
                <p className="text-sm">{emptyLabel}</p>
            </div>
        );
    } else {
        body = (
            <ul className="space-y-2">
                {items.map((item) => (
                    <li key={item.id}>
                        <Link
                            href={getHref(item)}
                            className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-gray-50 p-3 transition-colors hover:bg-gray-100"
                        >
                            {renderItem(item)}
                        </Link>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <SectionCard
            title={title}
            className={className}
            headerAction={(
                <Link
                    href={viewAllHref}
                    className="flex min-h-11 shrink-0 items-center gap-1 px-1 text-sm font-medium text-primary-600 hover:text-primary-700"
                >
                    View all
                    <ChevronRight className="h-4 w-4" />
                </Link>
            )}
        >
            {body}
        </SectionCard>
    );
}
