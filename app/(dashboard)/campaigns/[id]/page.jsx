/**
 * Campaign detail — results (funnel + breakdowns), channels and tracking links.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Input, Spinner, Tab, Tabs } from '@/lib/heroui';
import { Clock, Copy, Edit, Eye, Plus, Trash2 } from '@/lib/icons';
import { Alert, ConfirmModal, ListPageLayout, ResponsiveTable, SectionCard, StatusBadge } from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import {
    useDeleteLinkMutation,
    useGetCampaignChannelsQuery,
    useGetCampaignLinksQuery,
    useGetCampaignQuery,
    useGetCampaignReportQuery,
} from '@/redux/services/campaignsApi';
import { apiError, formatInstant, humanize } from '@/features/marketplace/format';
import { copyText } from '@/features/vouchers/voucherUtils';
import CampaignFormModal from '@/features/campaigns/CampaignFormModal';
import CampaignStats from '@/features/campaigns/CampaignStats';
import ChannelFormModal from '@/features/campaigns/ChannelFormModal';
import LinkClicksModal from '@/features/campaigns/LinkClicksModal';
import DestinationHistoryModal from '@/features/campaigns/DestinationHistoryModal';
import LinkFormModal from '@/features/campaigns/LinkFormModal';
import LinkShareModal from '@/features/campaigns/LinkShareModal';
import ReportTable from '@/features/campaigns/ReportTable';
import { campaignError, formatCount, paiseToRupees } from '@/features/campaigns/campaignUtils';

export default function CampaignDetailPage() {
    const { id } = useParams();
    const user = useSelector((state) => state.auth.user);
    const canView = hasPermission(user, PERMISSIONS.CAMPAIGN_READ_ANY);
    const canManage = hasPermission(user, PERMISSIONS.CAMPAIGN_MANAGE_ANY);

    const [tab, setTab] = useState('results');
    const [range, setRange] = useState({ date_from: '', date_to: '' });
    const [editOpen, setEditOpen] = useState(false);
    const [channelOpen, setChannelOpen] = useState(false);
    const [linkForm, setLinkForm] = useState({ open: false, link: null });
    const [shareLink, setShareLink] = useState(null);
    const [historyLink, setHistoryLink] = useState(null);
    const [clicksLink, setClicksLink] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const skip = !canView;
    const campaign = useGetCampaignQuery(id, { skip });
    const channels = useGetCampaignChannelsQuery(id, { skip });
    const links = useGetCampaignLinksQuery({ campaignId: id, limit: 100 }, { skip });
    const report = useGetCampaignReportQuery({ id, ...range }, { skip });
    const [deleteLink, { isLoading: deleting }] = useDeleteLinkMutation();

    const data = campaign.data;
    const channelItems = channels.data?.items || (Array.isArray(channels.data) ? channels.data : []);
    const linkItems = links.data?.items || (Array.isArray(links.data) ? links.data : []);

    const handleDelete = async () => {
        try {
            await deleteLink({ id: deleteTarget.id, campaignId: id }).unwrap();
            toast.success('Link deleted');
            setDeleteTarget(null);
        } catch (err) {
            toast.error(campaignError(err, 'Could not delete link'));
        }
    };

    const channelColumns = [
        { key: 'channel', label: 'Channel', render: (row) => <span className="font-medium">{humanize(row.channel)}</span> },
        { key: 'label', label: 'Label', render: (row) => row.label || '—' },
        { key: 'utm', label: 'UTM', render: (row) => <span className="text-xs text-gray-600">{[row.utm_source, row.utm_medium].filter(Boolean).join(' / ') || '—'}</span> },
        { key: 'external_ref', label: 'Reference', render: (row) => <span className="font-mono text-xs">{row.external_ref || '—'}</span> },
    ];

    const linkColumns = [
        {
            key: 'title',
            label: 'Link',
            render: (row) => (
                <div className="min-w-0">
                    <p className="font-medium">{row.title || row.slug}</p>
                    <p className="font-mono text-xs text-gray-500">{row.short_url}</p>
                    <p className="max-w-xs truncate text-xs text-gray-400" title={row.destination_url}>→ {row.destination_url}</p>
                    {row.logged_in_destination_url && (
                        <p className="max-w-xs truncate text-xs text-gray-400" title={row.logged_in_destination_url}>
                            Signed in → {row.logged_in_destination_url}
                        </p>
                    )}
                </div>
            ),
        },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'clicks', label: 'Clicks', render: (row) => `${formatCount(row.clicks)} (${formatCount(row.identified_clicks)} signed in)` },
        { key: 'expires_at', label: 'Expires', render: (row) => (row.expires_at ? formatInstant(row.expires_at) : '—') },
    ];

    const linkActions = [
        { label: 'Share / QR', icon: <Eye className="w-4 h-4" />, onClick: (row) => setShareLink(row) },
        { label: 'Copy link', icon: <Copy className="w-4 h-4" />, onClick: (row) => copyText(row.short_url, 'Link') },
        { label: 'Click log', icon: <Eye className="w-4 h-4" />, onClick: (row) => setClicksLink(row) },
        { label: 'Destination history', icon: <Clock className="w-4 h-4" />, onClick: (row) => setHistoryLink(row) },
        ...(canManage ? [
            { label: 'Edit', icon: <Edit className="w-4 h-4" />, onClick: (row) => setLinkForm({ open: true, link: row }) },
            { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, color: 'danger', onClick: (row) => setDeleteTarget(row) },
        ] : []),
    ];

    const reportData = report.data;
    const unattributed = reportData?.unattributed;

    return (
        <ListPageLayout
            title={data?.name || 'Campaign'}
            breadcrumbs={[{ label: 'Campaigns', href: '/campaigns' }, { label: data?.name || 'Campaign' }]}
            actions={canManage && data ? (
                <Button color="primary" size="sm" variant="flat" startContent={<Edit className="w-4 h-4" />} onPress={() => setEditOpen(true)}>
                    <span className="hidden sm:inline">Edit</span>
                </Button>
            ) : null}
        >
            {!canView && <Alert variant="warning" message="You do not have permission to view campaigns." />}
            {campaign.error && <Alert variant="danger" title="Failed to load campaign" message={apiError(campaign.error)} />}
            {campaign.isLoading && <div className="flex justify-center py-10"><Spinner /></div>}

            {data && (
                <>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
                        <StatusBadge status={data.status} />
                        {data.objective && <span>{data.objective}</span>}
                        <span className="font-mono text-xs">utm_campaign={data.utm_campaign}</span>
                        {data.starts_at && <span>From {formatInstant(data.starts_at)}</span>}
                        {data.ends_at && <span>Until {formatInstant(data.ends_at)}</span>}
                    </div>
                    {data.description && <p className="text-sm text-gray-600">{data.description}</p>}

                    <Tabs aria-label="Campaign sections" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))} variant="underlined">
                        <Tab key="results" title="Results" />
                        <Tab key="links" title={`Links (${data.link_count ?? linkItems.length})`} />
                        <Tab key="channels" title={`Channels (${data.channel_count ?? channelItems.length})`} />
                    </Tabs>

                    {tab === 'results' && (
                        <div className="space-y-4">
                            <CampaignStats stats={reportData?.totals || data.stats} />
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:max-w-md">
                                <Input label="From" type="date" value={range.date_from}
                                    onValueChange={(v) => setRange((p) => ({ ...p, date_from: v }))} />
                                <Input label="To" type="date" value={range.date_to}
                                    onValueChange={(v) => setRange((p) => ({ ...p, date_to: v }))} />
                            </div>
                            {report.error && <Alert variant="danger" message={apiError(report.error, 'Could not load report')} />}
                            <SectionCard title="By link">
                                <ReportTable rows={reportData?.by_link} labelHeading="Link" isLoading={report.isLoading} />
                            </SectionCard>
                            <SectionCard title="By channel">
                                <ReportTable rows={reportData?.by_channel} labelHeading="Channel" isLoading={report.isLoading} />
                            </SectionCard>
                            <SectionCard title="By day">
                                <ReportTable rows={reportData?.by_day} labelHeading="Day" isLoading={report.isLoading} />
                            </SectionCard>
                            {unattributed && (
                                <p className="text-xs text-gray-500">
                                    Unattributed: {formatCount(unattributed.clicks)} clicks · {formatCount(unattributed.leads)} leads · {formatCount(unattributed.bookings)} bookings · {paiseToRupees(unattributed.revenue_paise)}
                                </p>
                            )}
                        </div>
                    )}

                    {tab === 'links' && (
                        <div className="space-y-3">
                            {canManage && (
                                <div className="flex justify-end">
                                    <Button color="primary" size="sm" startContent={<Plus className="w-4 h-4" />}
                                        onPress={() => setLinkForm({ open: true, link: null })}>New link</Button>
                                </div>
                            )}
                            {links.error && <Alert variant="danger" message={apiError(links.error, 'Could not load links')} />}
                            <ResponsiveTable
                                columns={linkColumns}
                                data={linkItems}
                                isLoading={links.isLoading}
                                actions={linkActions}
                                searchable
                                bulkActions={canManage ? [{
                                    key: 'delete', label: 'Delete', danger: true,
                                    run: (row) => deleteLink({ id: row.id, campaignId: id }).unwrap(),
                                    confirm: 'These links stop working for anyone who has them.',
                                }] : []}
                                emptyState={{
                                    icon: 'inbox',
                                    title: 'No links yet',
                                    description: 'Create a short link to share and track.',
                                    ...(canManage ? { onAction: () => setLinkForm({ open: true, link: null }), actionLabel: 'New link' } : {}),
                                }}
                            />
                        </div>
                    )}

                    {tab === 'channels' && (
                        <div className="space-y-3">
                            {canManage && (
                                <div className="flex justify-end">
                                    <Button color="primary" size="sm" startContent={<Plus className="w-4 h-4" />}
                                        onPress={() => setChannelOpen(true)}>Add channel</Button>
                                </div>
                            )}
                            {channels.error && <Alert variant="danger" message={apiError(channels.error, 'Could not load channels')} />}
                            <ResponsiveTable
                                columns={channelColumns}
                                data={channelItems}
                                isLoading={channels.isLoading}
                                emptyState={{
                                    icon: 'inbox',
                                    title: 'No channels yet',
                                    description: 'Add WhatsApp, email, QR or other channels to compare them.',
                                    ...(canManage ? { onAction: () => setChannelOpen(true), actionLabel: 'Add channel' } : {}),
                                }}
                            />
                        </div>
                    )}
                </>
            )}

            {canManage && data && (
                <>
                    <CampaignFormModal isOpen={editOpen} onOpenChange={setEditOpen} campaign={data} />
                    <ChannelFormModal isOpen={channelOpen} onOpenChange={setChannelOpen} campaignId={id} />
                    <LinkFormModal
                        isOpen={linkForm.open}
                        onOpenChange={(open) => setLinkForm((p) => ({ ...p, open }))}
                        campaignId={id}
                        link={linkForm.link}
                        channels={channelItems}
                        onSaved={(saved) => { if (!linkForm.link) setShareLink(saved); }}
                    />
                    <ConfirmModal
                        isOpen={Boolean(deleteTarget)}
                        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
                        onClose={() => setDeleteTarget(null)}
                        onConfirm={handleDelete}
                        isLoading={deleting}
                        type="danger"
                        title="Delete link?"
                        message="The short link stops redirecting. Past clicks stay in the report."
                        confirmLabel="Delete"
                    />
                </>
            )}
            <LinkShareModal link={shareLink} isOpen={Boolean(shareLink)} onOpenChange={(open) => { if (!open) setShareLink(null); }} />
            <LinkClicksModal link={clicksLink} isOpen={Boolean(clicksLink)} onOpenChange={(open) => { if (!open) setClicksLink(null); }} />
            <DestinationHistoryModal link={historyLink} isOpen={Boolean(historyLink)} onOpenChange={(open) => { if (!open) setHistoryLink(null); }} />
        </ListPageLayout>
    );
}
