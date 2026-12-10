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
import { Alert, ListPageLayout, StatusBadge } from '@/components/ui';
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
    const [tab, setTab] = useState('profile');
    const { data: partner, isLoading, error } = useGetPartnerQuery(id);

    return (
        <ListPageLayout
            title={partner?.display_name || 'Partner'}
            breadcrumbs={[{ label: 'Partners', href: '/partners' }, { label: partner?.display_name || '…' }]}
            actions={partner ? <StatusBadge status={partner.status} /> : null}
        >
            {error && <Alert variant="danger" title="Failed to load partner" message={apiError(error)} />}
            {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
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
