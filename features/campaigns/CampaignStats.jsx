'use client';

/** Headline stat cards + funnel for a stats/totals object. */
import { Coins, Contact, Eye, Receipt, TrendingUp, UserPlus } from '@/lib/icons';
import { StatsCard } from '@/components/ui';
import { Funnel } from '@/components/whatsapp/shared';
import { formatCount, paiseToRupees, toFunnelStages } from './campaignUtils';

export default function CampaignStats({ stats = {} }) {
    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
                <StatsCard title="Clicks" value={formatCount(stats.clicks)} icon={Eye}
                    trend={`${formatCount(stats.unique_clicks)} unique · ${formatCount(stats.identified_clicks)} signed in`} />
                <StatsCard title="Leads" value={formatCount(stats.leads)} icon={Contact} />
                <StatsCard title="Signups" value={formatCount(stats.signups)} icon={UserPlus} />
                <StatsCard title="Bookings" value={formatCount(stats.bookings)} icon={TrendingUp} />
                <StatsCard title="Orders" value={formatCount(stats.orders)} icon={Receipt} />
                <StatsCard title="Revenue" value={paiseToRupees(stats.revenue_paise)} icon={Coins} />
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-4">
                <h2 className="mb-3 text-sm font-semibold text-gray-900">Funnel</h2>
                <Funnel stages={toFunnelStages(stats)} />
            </div>
        </div>
    );
}
