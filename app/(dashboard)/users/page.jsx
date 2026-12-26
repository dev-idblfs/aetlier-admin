/**
 * Users Management Page
 * Mobile-first responsive with card/table view switching at md breakpoint
 */

'use client';

import { bookingHref } from '@/features/appointments/bookingLink';
import { useState, useMemo, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Shield, Eye, Edit, Trash2, UserPlus, Key, Download, Upload, Coins, Calendar } from '@/lib/icons';
import {
    Button,
    Select,
    SelectItem,
    useDisclosure,
    Avatar,
    Chip,
    Pagination,
} from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import {
    ListPageLayout,
    StatusBadge,
    ResponsiveTable,
    MobileCard,
    ConfirmModal,
    ExportModal,
    BulkActionBar,
    FilterBar,
    Alert,
} from '@/components/ui';
import {
    useGetUsersQuery,
    useGetRolesQuery,
    useDeleteUserMutation,
    useBulkDeleteUsersMutation,
} from '@/redux/services/api';
import QuickRolesModal from '@/features/users/QuickRolesModal';
import { formatDate } from '@/utils/dateFormatters';
import { useSelector } from 'react-redux';
import { hasAnyPermission, hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';
import useListExport from '@/hooks/useListExport';
import { USER_EXPORT_COLUMNS } from '@/constants/exportColumns';
import { WalletSummaryModal } from '@/components/wallet/WalletSummary';
import { toCoinNumber } from '@/utils/wallet';

export default function UsersPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    // Deep links: /users?q=<name|email>&role_id=<id>
    const [search, setSearch] = useState(() => searchParams.get('q') || searchParams.get('search') || '');
    const [roleFilter, setRoleFilter] = useState(() => searchParams.get('role_id') || '');
    const [selectedUser, setSelectedUser] = useState(null);
    const [rolesUser, setRolesUser] = useState(null);
    const [walletUser, setWalletUser] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Modals
    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onOpenChange: onDeleteOpenChange, onClose: onDeleteClose } = useDisclosure();
    const { isOpen: isWalletOpen, onOpen: onWalletOpen, onOpenChange: onWalletOpenChange } = useDisclosure();

    const authUser = useSelector((s) => s.auth.user);
    const canDelete = hasPermission(authUser, PERMISSIONS.USER_DELETE);
    const canBook = hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE);
    const canCreate = hasPermission(authUser, PERMISSIONS.USER_CREATE);
    const canUpdate = hasPermission(authUser, PERMISSIONS.USER_UPDATE_ANY);
    const canView = hasPermission(authUser, PERMISSIONS.USER_READ_ANY);
    const canManageRoles = hasPermission(authUser, PERMISSIONS.USER_MANAGE_ROLES);
    const { isOn } = useBrandFeatures();
    const canViewWallet = hasPermission(authUser, PERMISSIONS.COIN_WALLET_READ_ANY) && isOn('coins');
    const canSeeAccess = hasAnyPermission(authUser, [
        PERMISSIONS.USER_MANAGE_ROLES,
        PERMISSIONS.PERMISSION_READ,
        PERMISSIONS.PERMISSION_ASSIGN,
    ]);

    // API hooks
    // Role filter runs on the server; text search filters the loaded page.
    const { data: usersData, isLoading, isError, error, refetch } = useGetUsersQuery(
        { limit: 500, role_id: roleFilter || undefined },
        { skip: !canView },
    );
    const { data: rolesData } = useGetRolesQuery(undefined, { skip: !canView });
    const [deleteUser, { isLoading: isDeleting }] = useDeleteUserMutation();

    // Reset page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [search, roleFilter]);

    const roles = useMemo(() => rolesData || [], [rolesData]);

    // Extract users array from response
    const usersArray = useMemo(() => {
        if (Array.isArray(usersData)) return usersData;
        if (usersData?.users && Array.isArray(usersData.users)) return usersData.users;
        return [];
    }, [usersData]);

    // Filter users
    const filteredUsers = useMemo(() => {
        let filtered = usersArray;
        if (search) {
            const searchLower = search.toLowerCase();
            filtered = filtered.filter(user =>
                user.name?.toLowerCase().includes(searchLower) ||
                user.email?.toLowerCase().includes(searchLower)
            );
        }
        return filtered;
    }, [usersArray, search]);

    // Pagination
    const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;

    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
        pageItems: users,
    } = useBulkSelection(filteredUsers, currentPage, itemsPerPage);
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkDeleteUsersMutation, 'users');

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
        path: '/admin/users/export',
        filenameStem: 'users',
        params: { role_id: roleFilter, q: search.trim() },
        selectedIds,
        totalCount: filteredUsers.length,
        entityLabel: 'user',
    });

    // Role filter options: every role, so empty roles can be found too
    const roleOptions = useMemo(
        () => roles.map((role) => ({ value: role.id, label: `${role.name} (${role.user_count ?? 0})` })),
        [roles],
    );

    // Active filters count
    const activeFiltersCount = [search, roleFilter].filter(Boolean).length;

    const handleClearFilters = () => {
        setSearch('');
        setRoleFilter('');
    };

    // Handlers
    const handleAddUser = () => {
        router.push('/users/new');
    };

    const handleEditUser = (user) => {
        router.push(`/users/${user.id}/edit`);
    };

    const handleViewDetails = (user) => {
        router.push(`/users/${user.id}`);
    };

    const handleManageAccess = (user) => {
        router.push(`/users/${user.id}?tab=access`);
    };

    const handleDeleteClick = (user) => {
        setSelectedUser(user);
        onDeleteOpen();
    };

    const handleViewWallet = (user) => {
        setWalletUser(user);
        onWalletOpen();
    };

    const handleDeleteConfirm = async () => {
        if (!selectedUser) return;
        try {
            await deleteUser(selectedUser.id).unwrap();
            toast.success('User deleted successfully');
            onDeleteClose();
            refetch();
        } catch (error) {
            toast.error(error.data?.detail || 'Failed to delete user');
        }
    };

    const columns = [
        {
            key: 'user',
            label: 'User',
            render: (row) => {
                if (!row) return null;
                return (
                    <div className="flex items-center gap-3">
                        <Avatar
                            src={row.picture || row.photo_url}
                            name={row.name || 'U'}
                            size="sm"
                        />
                        <div className="min-w-0">
                            {canView ? (
                                <Link href={`/users/${row.id}`} className="font-medium text-primary-600 hover:underline underline-offset-2">
                                    {row.name || 'Unknown'}
                                </Link>
                            ) : (
                                <p className="font-medium text-gray-900">{row.name || 'Unknown'}</p>
                            )}
                            <p className="text-sm text-gray-500">{row.email}</p>
                        </div>
                    </div>
                );
            },
        },
        {
            key: 'type',
            label: 'Type',
            render: (row) => (
                <Chip size="sm" variant="flat" color="default">
                    {row.user_type || 'PATIENT'}
                </Chip>
            ),
        },
        {
            key: 'roles',
            label: 'Roles',
            render: (row) => {
                if (!row) return null;
                return (
                    <div className="flex flex-wrap gap-1">
                        {(row.roles || []).length > 0 ? (
                            row.roles.map((role) => (
                                <StatusBadge key={role.id} status={role.name} />
                            ))
                        ) : (
                            <span className="text-gray-400 text-sm">No roles</span>
                        )}
                    </div>
                );
            },
        },
        canViewWallet && {
            key: 'coins',
            label: 'Coins',
            render: (row) => {
                if (!row) return null;
                if (row.coin_balance == null) return <span className="text-gray-400 text-sm">—</span>;
                return (
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-warning-700">
                        <Coins className="w-3.5 h-3.5" />
                        {toCoinNumber(row.coin_balance).toLocaleString('en-IN')}
                    </span>
                );
            },
        },
        {
            key: 'status',
            label: 'Status',
            render: (row) => {
                if (!row) return null;
                return <StatusBadge status={row.is_active !== false ? 'active' : 'inactive'} />;
            },
        },
        {
            key: 'joined',
            label: 'Joined',
            sortable: true,
            render: (row) => {
                if (!row) return null;
                return <span className="text-gray-600">{formatDate(row.created_at)}</span>;
            },
        },
    ].filter(Boolean);

    return (
        <ListPageLayout
            title="Users"
            breadcrumbs={[{ label: 'Users' }]}
            actions={(canCreate || canView) ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                    {canCreate && (
                        <Button
                            color="primary"
                            size="sm"
                            startContent={<UserPlus className="w-4 h-4" />}
                            onPress={handleAddUser}
                            className="min-h-11"
                        >
                            Add User
                        </Button>
                    )}
                    {canCreate && (
                        <Button
                            variant="flat"
                            size="sm"
                            startContent={<Upload className="w-4 h-4" />}
                            onPress={() => router.push('/users/import')}
                            className="min-h-11"
                        >
                            <span className="hidden sm:inline">Import CSV</span>
                        </Button>
                    )}
                    {canView && (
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
                    )}
                </div>
            ) : null}
        >
            {isError && (
                <Alert
                    variant="danger"
                    title="Failed to load users"
                    message={error?.data?.detail || error?.message || 'Unable to fetch users. Please try again.'}
                    className="mb-4"
                />
            )}

            <FilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search users..."
                activeFiltersCount={activeFiltersCount}
                onClearAll={handleClearFilters}
            >
                <Select
                    label="Role"
                    placeholder="All roles"
                    selectedKeys={roleFilter ? [roleFilter] : ['all']}
                    onSelectionChange={(keys) => {
                        const value = Array.from(keys)[0] || ''
                        setRoleFilter(value === 'all' ? '' : value)
                    }}
                    size="sm"
                    classNames={{ trigger: 'bg-white' }}
                >
                    <SelectItem key="all" value="all">All roles</SelectItem>
                    {roleOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </Select>
            </FilterBar>

            {/* Results count */}
            <div className="text-sm text-gray-500">
                Showing {filteredUsers.length === 0 ? 0 : startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredUsers.length)} of {filteredUsers.length} user{filteredUsers.length !== 1 ? 's' : ''}
            </div>

            <BulkActionBar
                count={selectedCount}
                onDelete={onBulkOpen}
                onClear={clearSelection}
                canDelete={canDelete}
                canExport={canView}
                onExport={onExportOpen}
                totalCount={filteredUsers.length}
                pageSelectableCount={users.length}
                allMatching={allMatching}
                onAllMatchingChange={setAllMatching}
                entityLabel="users"
            />

            {/* Table/Cards */}
            <ResponsiveTable
                columns={columns}
                data={users}
                isLoading={isLoading}
                selectable={canDelete || canView}
                selectedIds={selectedIds}
                onSelectionChange={onSelectionChange}
                onRowClick={canView ? (row) => router.push(`/users/${row.id}`) : undefined}
                emptyState={{
                    icon: 'search',
                    title: 'No users found',
                    description: search || roleFilter ? 'Try adjusting your filters' : 'No users in the system yet',
                    ...(search || roleFilter
                        ? { action: true, actionLabel: 'Clear filters', onAction: () => { setSearch(''); setRoleFilter(''); } }
                        : canCreate
                            ? { action: true, actionLabel: 'Add user', onAction: () => router.push('/users/new') }
                            : {}),
                }}
                actions={[
                    { key: 'view', label: 'View details', icon: <Eye className="w-4 h-4" />, onClick: handleViewDetails },
                    ...(canBook
                        ? [{ key: 'book', label: 'Book appointment', icon: <Calendar className="w-4 h-4" />, onClick: (row) => router.push(bookingHref(row.id)) }]
                        : []),
                    ...(canViewWallet
                        ? [{ key: 'wallet', label: 'Coin wallet', icon: <Coins className="w-4 h-4" />, onClick: handleViewWallet }]
                        : []),
                    ...(canManageRoles
                        ? [{ key: 'role', label: 'Change roles', icon: <Shield className="w-4 h-4" />, onClick: setRolesUser }]
                        : []),
                    ...(canSeeAccess
                        ? [{ key: 'access', label: 'Manage access', icon: <Key className="w-4 h-4" />, onClick: handleManageAccess }]
                        : []),
                    ...(canUpdate
                        ? [{ key: 'edit', label: 'Edit user', icon: <Edit className="w-4 h-4" />, onClick: handleEditUser }]
                        : []),
                    ...(canDelete
                        ? [{ key: 'delete', label: 'Delete', icon: <Trash2 className="w-4 h-4" />, onClick: handleDeleteClick, danger: true }]
                        : []),
                ]}
                renderMobileCard={(user, { actions, isSelected, onSelect }) => (
                    <UserMobileCard
                        user={user}
                        onClick={() => handleViewDetails(user)}
                        actions={actions}
                        isSelected={isSelected}
                        onSelect={(canDelete || canView) ? onSelect : undefined}
                    />
                )}
            />

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-center mt-6 max-w-full overflow-x-auto">
                    <Pagination
                        total={totalPages}
                        page={currentPage}
                        onChange={(page) => {
                            setCurrentPage(page);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        showControls
                        classNames={{
                            wrapper: "gap-2",
                            item: "w-9 h-9 sm:w-8 sm:h-8 text-sm",
                        }}
                    />
                </div>
            )}

            <QuickRolesModal user={rolesUser} onClose={() => setRolesUser(null)} />

            {canViewWallet && (
                <WalletSummaryModal
                    isOpen={isWalletOpen}
                    onOpenChange={onWalletOpenChange}
                    userId={walletUser?.id}
                    customerName={walletUser?.name}
                />
            )}

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                isOpen={isDeleteOpen}
                onOpenChange={onDeleteOpenChange}
                onConfirm={handleDeleteConfirm}
                title="Delete User"
                message={`Are you sure you want to delete "${selectedUser?.name}"? This action cannot be undone.`}
                confirmLabel="Delete"
                type="danger"
                isLoading={isDeleting}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Delete ${selectedCount} users?`}
                message="Selected users will be soft-deleted and hidden from listings."
                confirmLabel="Delete"
                type="danger"
                isLoading={isBulkLoading}
            />

            <ExportModal
                isOpen={isExportOpen}
                onOpenChange={onExportOpenChange}
                title="Export users"
                description={`${exportDescription} Meta value-based audience format.`}
                columns={USER_EXPORT_COLUMNS}
                basicLabel="Audience fields only"
                onExport={handleExport}
                isLoading={isExporting}
            />
        </ListPageLayout>
    );
}

// Mobile User Card
function UserMobileCard({ user, onClick, actions, isSelected, onSelect }) {
    return (
        <MobileCard onClick={onClick} actions={actions} isSelected={isSelected} onSelect={onSelect}>
            <MobileCard.Header>
                <Avatar src={user.picture || user.photo_url} name={user.name} size="sm" className="w-10 h-10" />
                <div className="flex-1 min-w-0">
                    <MobileCard.Title>{user.name}</MobileCard.Title>
                    <MobileCard.Subtitle>{user.email}</MobileCard.Subtitle>
                </div>
                <StatusBadge status={user.is_active !== false ? 'active' : 'inactive'} />
            </MobileCard.Header>
            <MobileCard.Meta>
                <StatusBadge status={user.user_type || 'PATIENT'} showIcon={false} size="sm" />
                {(user.roles || []).map(role => (
                    <StatusBadge key={role.id} status={role.name} showIcon={false} size="sm" />
                ))}
                {(!user.roles || user.roles.length === 0) && <span className="text-gray-400">No roles</span>}
            </MobileCard.Meta>
        </MobileCard>
    );
}
