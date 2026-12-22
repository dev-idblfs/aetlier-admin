/**
 * Campaigns — create campaigns, then add channels and trackable links from the detail page.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Chip, Pagination, Switch, useDisclosure } from '@/lib/heroui';
import { Edit, Eye, Plus, Trash2 } from '@/lib/icons';
import { Alert, ConfirmModal, FilterBar, ListPageLayout, ResponsiveTable, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useArchiveCampaignMutation, useGetCampaignsQuery } from '@/redux/services/campaignsApi';
import { apiError, formatInstant, humanize } from '@/features/marketplace/format';
import RowLink from '@/features/marketplace/components/RowLink';
import CampaignFormModal from '@/features/campaigns/CampaignFormModal';
import { CAMPAIGN_OBJECTIVES, CAMPAIGN_STATUSES, campaignError, formatCount, paiseToRupees } from '@/features/campaigns/campaignUtils';

const PAGE_SIZE = 20;

export default function CampaignsPage() {
    const router = useRouter();
    const user = useSelector((state) => state.auth.user);
    const canView = hasPermission(user, PERMISSIONS.CAMPAIGN_READ_ANY);
    const canManage = hasPermission(user, PERMISSIONS.CAMPAIGN_MANAGE_ANY);

    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [objective, setObjective] = useState('');
    const [includeArchived, setIncludeArchived] = useState(false);
    const [page, setPage] = useState(1);
    const debouncedSearch = useDebounce(search, 350);

    const { data, isLoading, error } = useGetCampaignsQuery({
        q: debouncedSearch,
        status,
        objective,
        include_archived: includeArchived || undefined,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
    }, { skip: !canView });
    const campaigns = data?.items || [];
    const total = data?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const form = useDisclosure();
    const [editing, setEditing] = useState(null);
    const [archiveTarget, setArchiveTarget] = useState(null);
    const [archiveCampaign, { isLoading: archiving }] = useArchiveCampaignMutation();

    const openCreate = () => { setEditing(null); form.onOpen(); };
    const openEdit = (row) => { setEditing(row); form.onOpen(); };
    const activeFilters = [status, objective, includeArchived].filter(Boolean).length;
    const clearAll = () => { setSearch(''); setStatus(''); setObjective(''); setIncludeArchived(false); setPage(1); };

    const handleArchive = async () => {
        try {
            await archiveCampaign(archiveTarget.id).unwrap();
            toast.success('Campaign archived');
            setArchiveTarget(null);
        } catch (err) {
            toast.error(campaignError(err, 'Could not archive campaign'));
        }
    };

    const columns = [
        {
            key: 'name',
            label: 'Campaign',
            render: (row) => (
                <div>
                    <RowLink href={`/campaigns/${row.id}`}>{row.name}</RowLink>
                    <p className="text-xs text-gray-500">{humanize(row.objective)} · {row.channel_count} channels · {row.link_count} links</p>
                </div>
            ),
        },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'clicks', label: 'Clicks', render: (row) => formatCount(row.stats?.clicks) },
        { key: 'leads', label: 'Leads', render: (row) => formatCount(row.stats?.leads) },
        { key: 'bookings', label: 'Bookings', render: (row) => formatCount(row.stats?.bookings) },
        { key: 'revenue', label: 'Revenue', render: (row) => paiseToRupees(row.stats?.revenue_paise) },
        { key: 'created_at', label: 'Created', render: (row) => formatInstant(row.created_at) },
    ];

    const actions = [
        { label: 'Open', icon: <Eye className="w-4 h-4" />, onClick: (row) => router.push(`/campaigns/${row.id}`) },
        ...(canManage ? [
            { label: 'Edit', icon: <Edit className="w-4 h-4" />, onClick: openEdit },
            {
                label: 'Archive',
                icon: <Trash2 className="w-4 h-4" />,
                color: 'danger',
                hidden: (row) => row.status === 'archived',
                onClick: (row) => setArchiveTarget(row),
            },
        ] : []),
    ];

    return (
        <ListPageLayout
            title="Campaigns"
            breadcrumbs={[{ label: 'Campaigns' }]}
            actions={canManage ? (
                <Button color="primary" size="sm" startContent={<Plus className="w-4 h-4" />} onPress={openCreate}>
                    <span className="hidden sm:inline">New campaign</span>
                </Button>
            ) : null}
            toolbar={(
                <FilterBar
                    searchValue={search}
                    onSearchChange={(v) => { setSearch(v); setPage(1); }}
                    searchPlaceholder="Search campaigns..."
                    activeFiltersCount={activeFilters}
                    onClearAll={clearAll}
                >
                    <div className="flex flex-wrap gap-2 col-span-full">
                        {['', ...CAMPAIGN_STATUSES].map((s) => (
                            <Chip key={s || 'all'} variant={status === s ? 'solid' : 'bordered'}
                                color={status === s ? 'primary' : 'default'} className="cursor-pointer"
                                onClick={() => { setStatus(s); setPage(1); }}>
                                {s ? humanize(s) : 'All'}
                            </Chip>
                        ))}
                    </div>
                    <div className="flex flex-wrap gap-2 col-span-full">
                        {['', ...CAMPAIGN_OBJECTIVES].map((o) => (
                            <Chip key={o || 'any'} variant={objective === o ? 'solid' : 'bordered'}
                                color={objective === o ? 'primary' : 'default'} className="cursor-pointer"
                                onClick={() => { setObjective(o); setPage(1); }}>
                                {o ? humanize(o) : 'Any objective'}
                            </Chip>
                        ))}
                    </div>
                    <Switch isSelected={includeArchived} onValueChange={(v) => { setIncludeArchived(v); setPage(1); }}>
                        Show archived
                    </Switch>
                </FilterBar>
            )}
        >
            {!canView && <Alert variant="warning" message="You do not have permission to view campaigns." />}
            {error && <Alert variant="danger" title="Failed to load campaigns" message={apiError(error)} />}
            <div className="text-sm text-gray-500">{total} campaign{total === 1 ? '' : 's'}</div>

            <ResponsiveTable
                columns={columns}
                data={campaigns}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/campaigns/${row.id}`)}
                emptyState={{
                    icon: 'inbox',
                    title: activeFilters || search ? 'No campaigns match' : 'No campaigns yet',
                    description: activeFilters || search ? 'Try clearing the filters.' : 'Create a campaign to track links, leads, bookings and revenue.',
                    ...(activeFilters || search
                        ? { onAction: clearAll, actionLabel: 'Clear filters' }
                        : canManage ? { onAction: openCreate, actionLabel: 'New campaign' } : {}),
                }}
                actions={actions}
            />

            {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <Pagination total={totalPages} page={page} onChange={setPage} showControls />
                </div>
            )}

            <CampaignFormModal
                isOpen={form.isOpen}
                onOpenChange={form.onOpenChange}
                campaign={editing}
                onSaved={(saved) => { if (!editing && saved?.id) router.push(`/campaigns/${saved.id}`); }}
            />
            <ConfirmModal
                isOpen={Boolean(archiveTarget)}
                onOpenChange={(open) => { if (!open) setArchiveTarget(null); }}
                onClose={() => setArchiveTarget(null)}
                onConfirm={handleArchive}
                isLoading={archiving}
                type="danger"
                title="Archive campaign?"
                message={`“${archiveTarget?.name}” will be hidden from the list. Its links and reports are kept.`}
                confirmLabel="Archive"
            />
        </ListPageLayout>
    );
}
