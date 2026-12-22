'use client';

/** One breakdown table (by link / channel / day) from the campaign report. */
import { ResponsiveTable } from '@/components/ui';
import { formatCount, paiseToRupees } from './campaignUtils';

const COLUMNS = [
    { key: 'reach', label: 'Reach', render: (row) => (row.reach == null ? '—' : formatCount(row.reach)) },
    { key: 'clicks', label: 'Clicks', render: (row) => formatCount(row.clicks) },
    { key: 'identified_clicks', label: 'Signed in', render: (row) => formatCount(row.identified_clicks) },
    { key: 'anonymous_clicks', label: 'Anonymous', render: (row) => formatCount(row.anonymous_clicks) },
    { key: 'unique_clicks', label: 'Unique', render: (row) => formatCount(row.unique_clicks) },
    { key: 'leads', label: 'Leads', render: (row) => formatCount(row.leads) },
    { key: 'signups', label: 'Signups', render: (row) => formatCount(row.signups) },
    { key: 'bookings', label: 'Bookings', render: (row) => formatCount(row.bookings) },
    { key: 'orders', label: 'Orders', render: (row) => formatCount(row.orders) },
    { key: 'revenue_paise', label: 'Revenue', render: (row) => paiseToRupees(row.revenue_paise) },
];

export default function ReportTable({ rows = [], labelHeading, isLoading }) {
    const columns = [
        { key: 'label', label: labelHeading, render: (row) => <span className="font-medium">{row.label || row.key}</span> },
        ...COLUMNS,
    ];
    return (
        <ResponsiveTable
            columns={columns}
            data={rows.map((row) => ({ ...row, id: row.key }))}
            isLoading={isLoading}
            emptyState={{ icon: 'inbox', title: 'No data yet', description: 'Numbers appear once the link or channel is used.' }}
        />
    );
}
