/** Packages as cards: what is in each, its price, and selling it in one click. */
'use client';

import { Button, Chip, Spinner } from '@/lib/heroui';
import { EmptyState, ServiceThumbnail } from '@/components/ui';
import { formatInr, percentOff, sittingCount } from '../packageUtils';

export default function PackageCards({ packages, isLoading, page, totalPages, onPageChange, onOpen, onSell, onActivate, onDeactivate, canUpdate }) {
    if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg" label="Loading packages" /></div>;
    if (!packages.length) return <EmptyState title="No packages found" description="Create a package of services at your own price." />;
    return (
        <div className="space-y-4">
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {packages.map((pkg) => {
                    const off = percentOff(Number(pkg.total_price), pkg.final_price);
                    return (
                        <li key={pkg.id} className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
                            <button type="button" onClick={() => onOpen(pkg)} className="flex items-center gap-3 text-left">
                                <ServiceThumbnail src={pkg.image_url} alt={pkg.name} />
                                <span className="min-w-0 flex-1">
                                    <span className="block break-words text-sm font-semibold text-gray-900 hover:text-primary-700">{pkg.name}</span>
                                    <span className="block text-xs text-gray-500">
                                        {sittingCount(pkg.services)} sittings · {pkg.valid_for_days ? `${pkg.valid_for_days} days` : 'no expiry'}
                                    </span>
                                </span>
                            </button>
                            <ul className="flex flex-wrap gap-1.5">
                                {(pkg.services || []).map((service) => (
                                    <li key={service.id} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                                        {service.quantity}× {service.name}
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
                                <div>
                                    <p className="text-lg font-semibold text-gray-900">{formatInr(pkg.final_price)}</p>
                                    {off > 0 ? (
                                        <p className="text-xs text-green-700">
                                            <span className="text-gray-400 line-through">{formatInr(pkg.total_price)}</span> · {off}% off
                                        </p>
                                    ) : null}
                                </div>
                                <div className="flex gap-1">
                                    {!pkg.is_template ? <Chip size="sm" variant="flat">One-off</Chip> : null}
                                    {!pkg.is_active ? <Chip size="sm" variant="flat" color="warning">Inactive</Chip> : null}
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                                {onSell && pkg.is_active ? <Button size="sm" color="primary" className="min-h-11 sm:min-h-8" onPress={() => onSell(pkg)}>Sell</Button> : null}
                                <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" onPress={() => onOpen(pkg)}>{canUpdate ? 'Edit' : 'View'}</Button>
                                {onActivate && !pkg.is_active ? <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" onPress={() => onActivate(pkg)}>Activate</Button> : null}
                                {onDeactivate && pkg.is_active ? <Button size="sm" variant="light" color="danger" className="ms-auto min-h-11 sm:min-h-8" onPress={() => onDeactivate(pkg)}>Deactivate</Button> : null}
                            </div>
                        </li>
                    );
                })}
            </ul>
            {totalPages > 1 ? (
                <div className="flex items-center justify-center gap-3">
                    <Button size="sm" variant="flat" isDisabled={page <= 1} onPress={() => onPageChange(page - 1)}>Previous</Button>
                    <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
                    <Button size="sm" variant="flat" isDisabled={page >= totalPages} onPress={() => onPageChange(page + 1)}>Next</Button>
                </div>
            ) : null}
        </div>
    );
}
