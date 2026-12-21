/**
 * Partner (lab) detail — onboarding workspace:
 * profile & lifecycle · KYC & accreditation · bank & commercials · coverage · capacity · price list.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Spinner, Tab, Tabs } from '@/lib/heroui';
import { Alert, ListPageLayout, RelatedLinks, StatusBadge } from '@/components/ui';
import { auditHistoryHref } from '@/components/audit/entityRoutes';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useGetPartnerQuery } from '@/redux/services/marketplaceApi';
import { apiError } from '@/features/marketplace/format';
import PartnerProfileTab from '@/features/marketplace/partners/PartnerProfileTab';
import PartnerKycTab from '@/features/marketplace/partners/PartnerKycTab';
import PartnerFinanceTab from '@/features/marketplace/partners/PartnerFinanceTab';
import PartnerCoverageTab from '@/features/marketplace/partners/PartnerCoverageTab';
import PartnerCapacityTab from '@/features/marketplace/partners/PartnerCapacityTab';
import PartnerOfferingsTab from '@/features/marketplace/partners/PartnerOfferingsTab';

const TABS = [
    { key: 'profile', title: 'Profile', Component: PartnerProfileTab },
    { key: 'kyc', title: 'KYC & accreditation', Component: PartnerKycTab },
    { key: 'finance', title: 'Bank & commercials', Component: PartnerFinanceTab },
    { key: 'coverage', title: 'Centres & areas', Component: PartnerCoverageTab },
    { key: 'capacity', title: 'Capacity', Component: PartnerCapacityTab },
    { key: 'offerings', title: 'Price list', Component: PartnerOfferingsTab },
];

export default function PartnerDetailPage() {
    const { id } = useParams();
    const user = useSelector((state) => state.auth.user);
    const canManage = hasPermission(user, PERMISSIONS.PARTNER_MANAGE_ANY);
    const canView = hasPermission(user, PERMISSIONS.PARTNER_READ_ANY);
    const can = (perm) => hasPermission(user, perm);
    const [tab, setTab] = useState('profile');
    const { data: partner, isLoading, error } = useGetPartnerQuery(id, { skip: !canView });

    return (
        <ListPageLayout
            title={partner?.display_name || 'Partner'}
            breadcrumbs={[{ label: 'Partners', href: '/partners' }, { label: partner?.display_name || '…' }]}
            actions={partner ? <StatusBadge status={partner.status} /> : null}
        >
            {error && <Alert variant="danger" title="Failed to load partner" message={apiError(error)} />}
            {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
            {!canView && <Alert variant="warning" message="You do not have permission to view partners." />}
            {partner && (
                <RelatedLinks
                    title="Related records"
                    items={[
                        ...(can(PERMISSIONS.ORDER_READ_ANY) ? [{ label: 'Orders for this lab', href: `/lab-orders?partner_id=${id}` }] : []),
                        ...(can(PERMISSIONS.SETTLEMENT_READ_ANY) ? [{ label: 'Settlements & payouts', href: `/settlements?partner_id=${id}` }] : []),
                        ...(can(PERMISSIONS.DX_CATALOG_READ_ANY) ? [{ label: 'Lab test catalog', href: '/lab-catalog' }] : []),
                        ...(auditHistoryHref(user, 'partner', id) ? [{ label: 'Audit history', href: auditHistoryHref(user, 'partner', id) }] : []),
                    ]}
                />
            )}
            {partner && (
                <Tabs aria-label="Partner sections" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))} variant="underlined">
                    {TABS.map(({ key, title, Component }) => (
                        <Tab key={key} title={title}>
                            <div className="pt-4">
                                <Component partner={partner} canManage={canManage} />
                            </div>
                        </Tab>
                    ))}
                </Tabs>
            )}
        </ListPageLayout>
    );
}
