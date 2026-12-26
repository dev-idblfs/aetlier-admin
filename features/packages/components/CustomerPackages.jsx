/**
 * A customer's packages: prepaid sittings, "Custom package", "Sell package" and
 * "Schedule sittings". Used on customer pages and while booking. Renders nothing
 * when the brand has no session packages or the user may do none of it.
 */

'use client';

import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Plus } from '@/lib/icons';
import { Button, Spinner } from '@/lib/heroui';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import useEntityHref from '@/hooks/useEntityHref';
import { EntityLink } from '@/components/ui';
import { useGetCustomerServiceCreditsQuery } from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import CustomPackageDrawer from './CustomPackageDrawer';
import SellPackageDrawer from './SellPackageDrawer';
import ScheduleSittingsDrawer from './ScheduleSittingsDrawer';
import { PACKAGE_FEATURE } from '../packageUtils';

export default function CustomerPackages({ customerId, customerName, className = '' }) {
    const authUser = useSelector((s) => s.auth.user);
    const hrefFor = useEntityHref();
    const { isOn } = useBrandFeatures();
    const canSell = hasPermission(authUser, PERMISSIONS.PAYMENT_RECORD_ANY);
    const canCreate = hasPermission(authUser, PERMISSIONS.PACKAGE_CREATE);
    const canSchedule = hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE);
    const visible = isOn(PACKAGE_FEATURE) && (canSell || canSchedule);

    const [customOpen, setCustomOpen] = useState(false);
    const [sale, setSale] = useState(null); // { pkg? } while the sell drawer is open
    const [scheduling, setScheduling] = useState(null); // credit
    const saleAttempts = useRef(new Map()); // unconfirmed sales and their Idempotency-Keys

    const { data: credits = [], isLoading, isError } = useGetCustomerServiceCreditsQuery(customerId, {
        skip: !visible || !customerId,
    });

    if (!visible || !customerId) return null;

    return (
        <section className={`rounded-xl border border-gray-200 bg-white px-3 py-3 sm:px-4 ${className}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-gray-900">Packages and sittings</h3>
                <div className="flex flex-wrap gap-2">
                    {canCreate && canSell ? (
                        <Button type="button" size="sm" variant="flat" className="min-h-11" startContent={<Plus className="h-4 w-4" />} onPress={() => setCustomOpen(true)}>
                            Custom package
                        </Button>
                    ) : null}
                    {canSell ? (
                        <Button type="button" size="sm" color="primary" className="min-h-11" onPress={() => setSale({})}>
                            Sell package
                        </Button>
                    ) : null}
                </div>
            </div>

            {isLoading ? <Spinner size="sm" className="mt-2" /> : null}
            {isError ? <p className="mt-2 text-sm text-danger">Could not load sittings.</p> : null}
            {!isLoading && !isError && credits.length === 0 ? (
                <p className="mt-2 text-sm text-gray-500">No package sittings yet.</p>
            ) : null}
            <ul className="mt-2 divide-y divide-gray-100">
                {credits.map((credit) => (
                    <li key={credit.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900">{credit.service_name}</p>
                            <p className="truncate text-xs text-gray-500">
                                <EntityLink href={hrefFor('packages', credit.package_id)}>{credit.package_name}</EntityLink>
                                {hrefFor('commerce_order', credit.order_id) ? (
                                    <> · <EntityLink href={hrefFor('commerce_order', credit.order_id)}>Order</EntityLink></>
                                ) : null}
                                {' · '}{credit.sessions_remaining} of {credit.sessions_total} left
                                {credit.upcoming_visits?.length ? ` · ${credit.upcoming_visits.length} upcoming` : ''}
                                {!credit.is_usable && credit.unusable_reason ? ` · ${credit.unusable_reason}` : ''}
                            </p>
                        </div>
                        {canSchedule && credit.is_usable && credit.sessions_remaining > 0 ? (
                            <Button type="button" size="sm" variant="flat" className="min-h-11" onPress={() => setScheduling(credit)}>
                                Schedule sittings
                            </Button>
                        ) : null}
                    </li>
                ))}
            </ul>

            <CustomPackageDrawer
                isOpen={customOpen}
                onClose={() => setCustomOpen(false)}
                onCreated={(pkg) => setSale({ pkg })}
                submitLabel="Create and continue to payment"
            />
            <SellPackageDrawer
                isOpen={Boolean(sale)}
                customerId={customerId}
                customerName={customerName}
                initialPackage={sale?.pkg}
                attempts={saleAttempts}
                onClose={() => setSale(null)}
                onSold={(result) => {
                    // Straight on to scheduling; other services stay listed here.
                    const first = result.credits?.find((c) => c.is_usable && c.sessions_remaining > 0);
                    if (first && canSchedule) setScheduling(first);
                }}
            />
            <ScheduleSittingsDrawer credit={scheduling} onClose={() => setScheduling(null)} />
        </section>
    );
}
