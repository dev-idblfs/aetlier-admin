/**
 * Leads Management Page
 * Admin view of captured leads with status filters and inline update.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    Trash2,
    Eye,
    Mail,
    Phone,
    Download,
} from '@/lib/icons';
import {
    Button,
    useDisclosure,
    Chip,
    Pagination,
    Select,
    SelectItem,
} from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import {
    ListPageLayout,
    ResponsiveTable,
    ConfirmModal,
    ExportModal,
    SearchInput,
    BulkActionBar,
    FilterBar,
    Alert,
    StatusBadge,
    EntityLink,
} from '@/components/ui';
import {
    useGetLeadsQuery,
    useUpdateLeadMutation,
    useDeleteLeadMutation,
    useBulkDeleteLeadsMutation,
} from '@/redux/services/api';
import { useSelector } from 'react-redux';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';
import useListExport from '@/hooks/useListExport';
import { LEAD_EXPORT_COLUMNS } from '@/constants/exportColumns';

const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];

const STATUS_COLORS = {
    NEW: 'primary',
    CONTACTED: 'warning',
    QUALIFIED: 'secondary',
    CONVERTED: 'success',
    LOST: 'danger',
};

const SOURCE_LABELS = {
    WEBSITE_POPUP: 'Website Popup',
    GOOGLE_ONE_TAP: 'Google One Tap',
    CONTACT_FORM: 'Contact Form',
    HOMEPAGE_FORM: 'Homepage Form',
    CLINIC_CAMP: 'Women Health Camp',
    MANUAL: 'Manual',
};

export default function LeadsPage() {
    const router = useRouter();
    const user = useSelector((s) => s.auth.user);

    const canView = hasPermission(user, PERMISSIONS.LEAD_READ_ANY);
    const canWrite = hasPermission(user, PERMISSIONS.LEAD_WRITE);
    const canDelete = hasPermission(user, PERMISSIONS.LEAD_DELETE);
    const canViewUsers = hasPermission(user, PERMISSIONS.USER_READ_ANY);

    const searchParams = useSearchParams();
    // Deep links: /leads?status=NEW&search=<text>
    const [search, setSearch] = useState(() => searchParams.get('search') || '');
    const debouncedSearch = useDebounce(search, 350);
    const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
    const [currentPage, setCurrentPage] = useState(1);
    const [selectedLead, setSelectedLead] = useState(null);
    const pageSize = 20;

    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onOpenChange: onDeleteOpenChange } = useDisclosure();

    const { data, isLoading, error, refetch } = useGetLeadsQuery({
        page: currentPage,
        page_size: pageSize,
        status: statusFilter || undefined,
        search: debouncedSearch || undefined,
    }, { skip: !canView });

    const [updateLead] = useUpdateLeadMutation();
    const [deleteLead, { isLoading: isDeleting }] = useDeleteLeadMutation();

    const leads = data?.leads || [];
    const totalPages = data?.total_pages || 1;
    const totalCount = data?.total || 0;

    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
        pageItems: pageLeads,
    } = useBulkSelection(leads, 1, leads.length || pageSize);
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkDeleteLeadsMutation, 'leads');

    const {
        isExportOpen,
        onExportOpen,
        onExportOpenChange,
        handleExport,
        isExporting,
        allMatching,
        setAllMatching,
        exportsSelection,
        exportCount,
        exportDescription,
    } = useListExport({
        path: '/admin/leads/export',
        filenameStem: 'leads',
        params: { status: statusFilter, search: debouncedSearch },
        selectedIds,
        totalCount,
        entityLabel: 'lead',
    });

    const handleSearchChange = (value) => {
        setSearch(value);
        setCurrentPage(1);
    };

    const handleStatusFilterChange = (status) => {
        setStatusFilter(prev => prev === status ? '' : status);
        setCurrentPage(1);
    };

    const handleStatusUpdate = async (lead, newStatus) => {
        try {
            await updateLead({ id: lead.id, status: newStatus }).unwrap();
            toast.success('Status updated');
        } catch {
            toast.error('Failed to update status');
        }
    };

    const handleDeleteClick = (lead) => {
        setSelectedLead(lead);
        onDeleteOpen();
    };

    const handleDeleteConfirm = async () => {
        try {
            await deleteLead(selectedLead.id).unwrap();
            toast.success('Lead deleted');
            onDeleteOpenChange(false);
            refetch();
        } catch {
            toast.error('Failed to delete lead');
        }
    };

    const columns = [
        {
            key: 'contact',
            label: 'Contact',
            render: (row) => {
                const name = row.user?.full_name || row.user?.name || '—';
                const userEmail = row.user?.email;
                const userId = row.user_id || row.user?.id;
                const userHref = !canViewUsers
                    ? null
                    : userId
                        ? `/users/${userId}`
                        : userEmail
                            ? `/users?q=${encodeURIComponent(userEmail)}`
                            : null;
                return (
                    <div className="min-w-0 break-words">
                        <EntityLink href={`/leads/${row.id}`} className="font-medium">{name}</EntityLink>
                        {userHref && (
                            <p className="text-xs">
                                <EntityLink href={userHref}>View user</EntityLink>
                            </p>
                        )}
                        {row.user?.email && (
                            <p className="text-xs text-gray-500 flex items-center gap-1 break-all">
                                <Mail className="w-3 h-3" />
                                {row.user.email}
                            </p>
                        )}
                        {row.user?.phone && (
                            <p className="text-xs text-gray-500 flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {row.user.phone}
                            </p>
                        )}
                    </div>
                );
            },
        },
        {
            key: 'verified',
            label: 'Verified',
            render: (row) => (
                <StatusBadge
                    status={row.user?.is_verified ? 'verified' : 'unverified'}
                />
            ),
        },
        {
            key: 'interest',
            label: 'Interest',
            render: (row) => (
                <span className="text-sm text-gray-700">{row.interest || '—'}</span>
            ),
        },
        {
            key: 'source',
            label: 'Source',
            render: (row) => (
                <Chip size="sm" variant="flat" color="default">
                    {SOURCE_LABELS[row.source] || row.source}
                </Chip>
            ),
        },
        {
            key: 'status',
            label: 'Status',
            render: (row) =>
                canWrite ? (
                    <Select
                        size="sm"
                        aria-label="Lead status"
                        selectedKeys={[row.status]}
                        onSelectionChange={(keys) => {
                            const val = [...keys][0];
                            if (val && val !== row.status) handleStatusUpdate(row, val);
                        }}
                        classNames={{ trigger: 'min-h-11 sm:min-h-8 h-auto sm:h-8', base: 'min-w-32' }}
                    >
                        {LEAD_STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                                {s}
                            </SelectItem>
                        ))}
                    </Select>
                ) : (
                    <StatusBadge status={row.status.toLowerCase()} />
                ),
        },
        {
            key: 'created_at',
            label: 'Created',
            render: (row) =>
                row.created_at
                    ? new Date(row.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                    })
                    : '—',
        },
    ];

    return (
        <ListPageLayout
            title="Leads"
            breadcrumbs={[{ label: 'Leads' }]}
            actions={canView ? (
                <Button
                    variant="flat"
                    size="sm"
                    startContent={<Download className="w-4 h-4" />}
                    onPress={onExportOpen}
                    aria-label={exportsSelection ? `Export ${exportCount} selected` : 'Export all'}
                    isDisabled={!exportCount}
                    className="min-h-11"
                >
                    <span className="hidden sm:inline">
                        {exportsSelection ? `Export (${exportCount})` : 'Export all'}
                    </span>
                </Button>
            ) : null}
            toolbar={(
                <FilterBar
                    searchValue={search}
                    onSearchChange={handleSearchChange}
                    searchPlaceholder="Search by name, email or phone..."
                    activeFiltersCount={statusFilter ? 1 : 0}
                    onClearAll={() => {
                        setSearch('');
                        setStatusFilter('');
                        setCurrentPage(1);
                    }}
                >
                    <div className="flex flex-wrap gap-2 col-span-full">
                        <Chip
                            key="all"
                            variant={!statusFilter ? 'solid' : 'bordered'}
                            color={!statusFilter ? 'primary' : 'default'}
                            className="cursor-pointer min-h-9 sm:min-h-0"
                            onClick={() => { setStatusFilter(''); setCurrentPage(1); }}
                        >
                            All
                        </Chip>
                        {LEAD_STATUSES.map((s) => (
                            <Chip
                                key={s}
                                variant={statusFilter === s ? 'solid' : 'bordered'}
                                color={statusFilter === s ? STATUS_COLORS[s] : 'default'}
                                className="cursor-pointer min-h-9 sm:min-h-0"
                                onClick={() => handleStatusFilterChange(s)}
                            >
                                {s}
                            </Chip>
                        ))}
                    </div>
                </FilterBar>
            )}
        >
            {error && (
                <Alert
                    variant="danger"
                    title="Failed to load leads"
                    message={error?.data?.detail || error?.message || 'An error occurred while loading leads.'}
                />
            )}

            {/* Count */}
            <div className="text-sm text-gray-500">
                {totalCount} lead{totalCount !== 1 ? 's' : ''} found
            </div>

            <BulkActionBar
                count={selectedCount}
                onDelete={onBulkOpen}
                onClear={clearSelection}
                canDelete={canDelete}
                canExport={canView}
                onExport={onExportOpen}
                totalCount={totalCount}
                pageSelectableCount={pageLeads.length}
                allMatching={allMatching}
                onAllMatchingChange={setAllMatching}
                entityLabel="leads"
            />

            {/* Table */}
            <ResponsiveTable
                columns={columns}
                data={pageLeads}
                isLoading={isLoading}
                selectable={canDelete || canView}
                selectedIds={selectedIds}
                onSelectionChange={onSelectionChange}
                onRowClick={(lead) => router.push(`/leads/${lead.id}`)}
                emptyState={{
                    icon: 'file',
                    title: 'No leads found',
                    description: search || statusFilter
                        ? 'Try adjusting your search or filter'
                        : 'Leads captured from the website will appear here',
                    ...(search || statusFilter
                        ? { action: true, actionLabel: 'Clear filters', onAction: () => { setSearch(''); setStatusFilter(''); } }
                        : {}),
                }}
                actions={[
                    {
                        label: 'View',
                        icon: <Eye className="w-4 h-4" />,
                        onClick: (lead) => router.push(`/leads/${lead.id}`),
                    },
                    ...(canDelete
                        ? [{
                            label: 'Delete',
                            icon: <Trash2 className="w-4 h-4" />,
                            color: 'danger',
                            onClick: handleDeleteClick,
                        }]
                        : []),
                ]}
            />

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <Pagination
                        total={totalPages}
                        page={currentPage}
                        onChange={(page) => {
                            setCurrentPage(page);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        showControls
                    />
                </div>
            )}

            {/* Delete confirmation */}
            <ConfirmModal
                isOpen={isDeleteOpen}
                onOpenChange={onDeleteOpenChange}
                title="Delete Lead"
                description={`Are you sure you want to permanently delete this lead? This cannot be undone.`}
                confirmLabel="Delete"
                confirmColor="danger"
                onConfirm={handleDeleteConfirm}
                isLoading={isDeleting}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Delete ${selectedCount} leads?`}
                message="Selected leads will be soft-deleted and hidden from listings."
                confirmLabel="Delete"
                type="danger"
                isLoading={isBulkLoading}
            />

            <ExportModal
                isOpen={isExportOpen}
                onOpenChange={onExportOpenChange}
                title="Export leads"
                description={exportDescription}
                columns={LEAD_EXPORT_COLUMNS}
                onExport={handleExport}
                isLoading={isExporting}
            />
        </ListPageLayout>
    );
}
