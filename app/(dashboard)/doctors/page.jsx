/**
 * Doctors Management Page
 * Mobile-first responsive with card/table view
 */

'use client';

// Force dynamic rendering - no SSR/static optimization needed for admin
export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo } from 'react';
import { doctorDisplayName } from '@/utils/pickerOptions';
import { useDebounce } from '@/hooks/useDebounce';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    Calendar,
    Plus,
    Search,
    Edit,
    Trash2,
    Eye,
    Mail,
    Phone,
    X,
    ShieldCheck,
} from '@/lib/icons';
import { useSelector } from 'react-redux';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import { getDoctorDisplayStatus } from '@/utils/doctorStatus';
import {
    Button,
    useDisclosure,
    Avatar,
    Pagination,
    Select,
    SelectItem,
} from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import {
    ListPageLayout,
    StatusBadge,
    EntityLink,
    FilterBar,
    Alert,
    ResponsiveTable,
    MobileCard,
    ConfirmModal,
    DetailModal,
    DetailRow,
    BulkActionBar,
} from '@/components/ui';
import {
    useGetDoctorsQuery,
    useGetSpecializationsQuery,
    useDeleteDoctorMutation,
    useBulkDeleteDoctorsMutation,
} from '@/redux/services/api';
import { normalizeApiList } from '@/utils/normalizeApiList';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';

export default function DoctorsPage() {
    const router = useRouter();
    const authUser = useSelector((s) => s.auth.user);
    const canView = hasPermission(authUser, PERMISSIONS.DOCTOR_READ_ANY);
    const canCreate = hasPermission(authUser, PERMISSIONS.DOCTOR_CREATE);
    const canUpdate = hasPermission(authUser, PERMISSIONS.DOCTOR_UPDATE);
    const canDelete = hasPermission(authUser, PERMISSIONS.DOCTOR_DELETE);
    const canReviewVerification = hasPermission(authUser, PERMISSIONS.VERIFICATION_VERIFY_ANY);
    const canViewAppointments = canReadAppointments(authUser);
    const searchParams = useSearchParams();
    // Deep links: /doctors?q=<text>&verification_status=pending
    const [search, setSearch] = useState(() => searchParams.get('q') || '');
    const debouncedSearch = useDebounce(search, 350);
    const [verificationFilter, setVerificationFilter] = useState(() => searchParams.get('verification_status') || '');
    const [activeFilter, setActiveFilter] = useState('');
    const [publishedFilter, setPublishedFilter] = useState('');
    const [specializationFilter, setSpecializationFilter] = useState('');
    const [selectedDoctor, setSelectedDoctor] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const { data: specializations = [] } = useGetSpecializationsQuery({ is_active: true });

    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onOpenChange: onDeleteOpenChange } = useDisclosure();
    const { isOpen: isDetailOpen, onOpen: onDetailOpen, onOpenChange: onDetailOpenChange } = useDisclosure();

    const handleSearchChange = (value) => {
        setSearch(value);
        setCurrentPage(1);
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [verificationFilter, activeFilter, publishedFilter, specializationFilter]);

    const queryArgs = useMemo(() => {
        const args = {};
        if (verificationFilter) args.verification_status = verificationFilter;
        if (activeFilter === 'true') args.is_active = true;
        if (activeFilter === 'false') args.is_active = false;
        if (publishedFilter === 'true') args.is_published = true;
        if (publishedFilter === 'false') args.is_published = false;
        if (specializationFilter) args.specialization = specializationFilter;
        if (debouncedSearch.trim()) args.q = debouncedSearch.trim();
        return args;
    }, [verificationFilter, activeFilter, publishedFilter, specializationFilter, debouncedSearch]);


    const { data, isLoading, isError, error, refetch } = useGetDoctorsQuery(queryArgs, {
        skip: !canView,
    });
    const [deleteDoctor, { isLoading: isDeleting }] = useDeleteDoctorMutation();

    const filteredDoctors = useMemo(() => normalizeApiList(data), [data]);

    // Client-side pagination — backend GET /doctors does not currently support page/page_size params
    // TODO: Add server-side pagination when backend supports it
    const totalPages = Math.ceil(filteredDoctors.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;

    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
        pageItems: doctors,
    } = useBulkSelection(filteredDoctors, currentPage, itemsPerPage);
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkDeleteDoctorsMutation, 'doctors');

    const columns = [
        {
            key: 'doctor',
            label: 'Doctor',
            render: (row) => (
                <div className="flex items-center gap-3">
                    <Avatar
                        src={row?.avatar_url || row?.profile_image}
                        name={`${row?.first_name || ''} ${row?.last_name || ''}`.trim()}
                        size="sm"
                    />
                    <div>
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleViewDetails(row); }}
                            className="min-h-11 text-left font-medium text-primary-600 hover:underline underline-offset-2 sm:min-h-0"
                        >
                            {row?.first_name} {row?.last_name}
                        </button>
                        <p className="text-sm text-gray-500">{row?.specializations?.join(', ')}</p>
                    </div>
                </div>
            ),
        },
        {
            key: 'email',
            label: 'Contact',
            render: (row) => (
                <div>
                    <p className="text-gray-900">{row?.email}</p>
                    <p className="text-sm text-gray-500">{row?.phone}</p>
                </div>
            ),
        },
        {
            key: 'verification',
            label: 'Verification',
            render: (row) =>
                row?.verification_status ? (
                    canReviewVerification && row.verification_id ? (
                        <EntityLink href={`/verification/${row.verification_id}`} className="no-underline">
                            <StatusBadge status={row.verification_status} />
                        </EntityLink>
                    ) : (
                        <StatusBadge status={row.verification_status} />
                    )
                ) : (
                    <span className="text-xs text-gray-400">—</span>
                ),
        },
        {
            key: 'status',
            label: 'Profile',
            render: (row) => <StatusBadge status={getDoctorDisplayStatus(row)} />,
        },
    ];

    const handleViewDetails = (doctor) => {
        setSelectedDoctor(doctor);
        onDetailOpen();
    };

    const handleAdd = () => {
        router.push('/doctors/new');
    };

    const handleEdit = (doctor) => {
        router.push(`/doctors/${doctor.id}/edit`);
    };

    const handleFormSubmit = async () => {
        try {
            refetch();
        } catch (error) {
            toast.error(error.data?.detail || `Failed to ${isEditing ? 'update' : 'create'} doctor`);
        }
    };

    const handleDeleteClick = (doctor) => {
        setSelectedDoctor(doctor);
        onDeleteOpen();
    };

    const handleDeleteConfirm = async () => {
        if (!selectedDoctor?.id) return;
        try {
            await deleteDoctor(selectedDoctor.id).unwrap();
            toast.success('Doctor deleted successfully');
            setSelectedDoctor(null);
            onDeleteOpenChange(false);
            refetch();
        } catch (error) {
            const detail = error?.data?.detail;
            const message =
                typeof detail === 'string'
                    ? detail
                    : Array.isArray(detail)
                        ? detail.map((d) => d.msg || d).join(', ')
                        : 'Failed to delete doctor';
            toast.error(message);
        }
    };

    return (
        <ListPageLayout
            title="Doctors"
            breadcrumbs={[{ label: 'Doctors' }]}
            actions={
                canCreate ? (
                    <Button
                        color="primary"
                        size="sm"
                        className="min-h-11 sm:min-h-0"
                        startContent={<Plus className="w-4 h-4" />}
                        onPress={handleAdd}
                    >
                        <span className="hidden sm:inline">Add Doctor</span>
                        <span className="sm:hidden">Add</span>
                    </Button>
                ) : null
            }
            toolbar={(
                <FilterBar
                    searchValue={search}
                    onSearchChange={handleSearchChange}
                    searchPlaceholder="Search doctors..."
                    activeFiltersCount={
                        (verificationFilter ? 1 : 0) +
                        (activeFilter ? 1 : 0) +
                        (publishedFilter ? 1 : 0) +
                        (specializationFilter ? 1 : 0)
                    }
                    onClearAll={() => {
                        setVerificationFilter('');
                        setActiveFilter('');
                        setPublishedFilter('');
                        setSpecializationFilter('');
                    }}
                >
                    <Select
                        aria-label="Specialization filter"
                        placeholder="Specialization"
                        selectedKeys={specializationFilter ? [specializationFilter] : ['all']}
                        onSelectionChange={(keys) => {
                            const value = Array.from(keys)[0] || 'all';
                            setSpecializationFilter(value === 'all' ? '' : value);
                        }}
                        size="sm"
                    >
                        <SelectItem key="all" value="all" textValue="All specialties">All specialties</SelectItem>
                        {specializations.map((spec) => (
                            <SelectItem key={spec.name} value={spec.name} textValue={spec.name}>
                                {spec.name}
                            </SelectItem>
                        ))}
                    </Select>
                    <Select
                        aria-label="Verification status"
                        placeholder="Verification"
                        selectedKeys={verificationFilter ? [verificationFilter] : ['all']}
                        onSelectionChange={(keys) => {
                            const value = Array.from(keys)[0] || 'all';
                            setVerificationFilter(value === 'all' ? '' : value);
                        }}
                        size="sm"
                    >
                        <SelectItem key="all" value="all" textValue="All verification">All verification</SelectItem>
                        <SelectItem key="pending" value="pending" textValue="Pending">Pending</SelectItem>
                        <SelectItem key="verified" value="verified" textValue="Verified">Verified</SelectItem>
                        <SelectItem key="rejected" value="rejected" textValue="Rejected">Rejected</SelectItem>
                        <SelectItem key="expired" value="expired" textValue="Expired">Expired</SelectItem>
                        <SelectItem key="none" value="none" textValue="No record">No record</SelectItem>
                    </Select>
                    <Select
                        aria-label="Active filter"
                        placeholder="Active"
                        selectedKeys={activeFilter ? [activeFilter] : ['all']}
                        onSelectionChange={(keys) => {
                            const value = Array.from(keys)[0] || 'all';
                            setActiveFilter(value === 'all' ? '' : value);
                        }}
                        size="sm"
                    >
                        <SelectItem key="all" value="all" textValue="All active">All active</SelectItem>
                        <SelectItem key="true" value="true" textValue="Active">Active</SelectItem>
                        <SelectItem key="false" value="false" textValue="Inactive">Inactive</SelectItem>
                    </Select>
                    <Select
                        aria-label="Published filter"
                        placeholder="Published"
                        selectedKeys={publishedFilter ? [publishedFilter] : ['all']}
                        onSelectionChange={(keys) => {
                            const value = Array.from(keys)[0] || 'all';
                            setPublishedFilter(value === 'all' ? '' : value);
                        }}
                        size="sm"
                    >
                        <SelectItem key="all" value="all" textValue="All published">All published</SelectItem>
                        <SelectItem key="true" value="true" textValue="Published">Published</SelectItem>
                        <SelectItem key="false" value="false" textValue="Unpublished">Unpublished</SelectItem>
                    </Select>

                </FilterBar>
            )}
        >
            {!canView && (
                <Alert
                    variant="warning"
                    title="Permission required"
                    message="You do not have permission to view doctors."
                />
            )}

            {isError && (
                <Alert
                    variant="danger"
                    title="Failed to load doctors"
                    message={error?.data?.detail || 'Check that the API is running and NEXT_PUBLIC_API_URL is correct.'}
                />
            )}

            {/* Results count */}
            <div className="flex items-center justify-between text-sm text-gray-500">
                <span>
                    Showing {filteredDoctors.length === 0 ? 0 : startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredDoctors.length)} of {filteredDoctors.length} doctor{filteredDoctors.length !== 1 ? 's' : ''}
                </span>
            </div>

            <BulkActionBar
                count={selectedCount}
                onDelete={onBulkOpen}
                onClear={clearSelection}
                canDelete={canDelete}
            />

            {/* Responsive Table/Cards */}
            <ResponsiveTable
                columns={columns}
                data={doctors}
                isLoading={isLoading}
                selectable={canDelete}
                selectedIds={selectedIds}
                onSelectionChange={onSelectionChange}
                emptyState={{
                    icon: 'file',
                    title: 'No doctors found',
                    description: search || verificationFilter || activeFilter || publishedFilter || specializationFilter
                        ? 'Try adjusting your search or filters'
                        : 'Add your first doctor to get started',
                    ...(search || verificationFilter || activeFilter || publishedFilter || specializationFilter
                        ? {
                            action: true,
                            actionLabel: 'Clear filters',
                            onAction: () => {
                                setSearch('');
                                setVerificationFilter('');
                                setActiveFilter('');
                                setPublishedFilter('');
                                setSpecializationFilter('');
                            },
                        }
                        : canCreate
                            ? { action: true, actionLabel: 'Add Doctor', onAction: handleAdd }
                            : {}),
                }}
                actions={[
                    {
                        label: 'View Details',
                        icon: <Eye className="w-4 h-4" />,
                        onClick: handleViewDetails,
                    },
                    ...(canViewAppointments
                        ? [{
                            label: 'View appointments',
                            icon: <Calendar className="w-4 h-4" />,
                            onClick: (row) => router.push(`/appointments?doctor_id=${row.user_id || row.id}`),
                        }]
                        : []),
                    ...(canReviewVerification
                        ? [{
                            label: 'Review verification',
                            icon: <ShieldCheck className="w-4 h-4" />,
                            onClick: (row) => {
                                if (row.verification_id) {
                                    router.push(`/verification/${row.verification_id}`);
                                } else {
                                    router.push(`/doctors/${row.id}/edit`);
                                }
                            },
                        }]
                        : []),
                    ...(canUpdate
                        ? [{
                            label: 'Edit',
                            icon: <Edit className="w-4 h-4" />,
                            onClick: handleEdit,
                        }]
                        : []),
                    ...(canDelete
                        ? [{
                            label: 'Delete',
                            icon: <Trash2 className="w-4 h-4" />,
                            color: 'danger',
                            onClick: handleDeleteClick,
                        }]
                        : []),
                ]}
                renderMobileCard={(doctor, { onClick, actions }) => (
                    <DoctorMobileCard
                        doctor={doctor}
                        onClick={() => handleViewDetails(doctor)}
                        actions={actions}
                    />
                )}
            />

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-center mt-6 max-w-full overflow-x-auto pb-1">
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
                            item: "w-10 h-10 sm:w-8 sm:h-8 text-sm",
                        }}
                    />
                </div>
            )}

            {/* Add/Edit Modal - REMOVED, using dedicated pages now */}

            {/* Detail Modal */}
            <DetailModal
                isOpen={isDetailOpen}
                onOpenChange={onDetailOpenChange}
                title="Doctor Details"
                onEdit={canUpdate ? () => handleEdit(selectedDoctor) : undefined}
            >
                {selectedDoctor && (
                    <div className="space-y-4 md:space-y-6">
                        <div className="flex items-center gap-3 md:gap-4">
                            <Avatar
                                src={selectedDoctor.avatar_url || selectedDoctor.profile_image}
                                name={`${selectedDoctor.first_name || ''} ${selectedDoctor.last_name || ''}`.trim()}
                                className="w-16 h-16 md:w-20 md:h-20"
                            />
                            <div className="min-w-0">
                                <h3 className="text-base md:text-lg font-semibold break-words">{selectedDoctor.first_name} {selectedDoctor.last_name}</h3>
                                <p className="text-sm md:text-base text-primary-600">{selectedDoctor.specializations?.join(', ')}</p>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    {selectedDoctor.verification_status && (
                                        <StatusBadge status={selectedDoctor.verification_status} />
                                    )}
                                    <StatusBadge status={getDoctorDisplayStatus(selectedDoctor)} />
                                </div>
                            </div>
                        </div>

                        {canReviewVerification && selectedDoctor.verification_id && (
                            <Button
                                color="primary"
                                variant="flat"
                                size="sm"
                                className="w-full sm:w-auto min-h-11 sm:min-h-0"
                                startContent={<ShieldCheck className="w-4 h-4" />}
                                onPress={() => {
                                    onDetailOpenChange(false);
                                    router.push(`/verification/${selectedDoctor.verification_id}`);
                                }}
                            >
                                Open verification review
                            </Button>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                            <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                                <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-xs text-gray-500">Email</p>
                                    <p className="text-sm font-medium text-gray-900 break-all">{selectedDoctor.email || 'N/A'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                                <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-xs text-gray-500">Phone</p>
                                    <p className="text-sm font-medium text-gray-900">{selectedDoctor.phone || 'N/A'}</p>
                                </div>
                            </div>
                        </div>

                        {selectedDoctor.qualifications?.length > 0 && (
                            <DetailRow
                                label="Qualifications"
                                value={selectedDoctor.qualifications.join(', ')}
                            />
                        )}
                        {selectedDoctor.languages?.length > 0 && (
                            <DetailRow
                                label="Languages"
                                value={selectedDoctor.languages.join(', ')}
                            />
                        )}
                        {selectedDoctor.experience_years != null && (
                            <DetailRow
                                label="Experience"
                                value={`${selectedDoctor.experience_years} years`}
                            />
                        )}
                        {selectedDoctor.consultation_fee != null && (
                            <DetailRow
                                label="Consultation fee"
                                value={`₹${selectedDoctor.consultation_fee}`}
                            />
                        )}
                        {canViewAppointments && (selectedDoctor.user_id || selectedDoctor.id) && (
                            <DetailRow
                                label="Appointments"
                                value={
                                    <EntityLink
                                        href={`/appointments?doctor_id=${selectedDoctor.user_id || selectedDoctor.id}`}
                                        label="View this doctor's appointments"
                                    />
                                }
                            />
                        )}
                        {canReviewVerification && selectedDoctor.verification_id && (
                            <DetailRow
                                label="Verification"
                                value={
                                    <EntityLink
                                        href={`/verification/${selectedDoctor.verification_id}`}
                                        label="View verification record"
                                    />
                                }
                            />
                        )}
                        {selectedDoctor.bio && (
                            <DetailRow label="Bio" value={selectedDoctor.bio} />
                        )}
                    </div>
                )}
            </DetailModal>

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                isOpen={isDeleteOpen}
                onOpenChange={onDeleteOpenChange}
                onConfirm={handleDeleteConfirm}
                title="Delete Doctor"
                message={`${doctorDisplayName(selectedDoctor)} will be removed from the doctor list, booking and every doctor picker, and can no longer sign in. Past appointments, invoices and prescriptions keep their history. Doctors with upcoming appointments must have them reassigned or cancelled first.`}
                confirmLabel="Delete"
                type="danger"
                isLoading={isDeleting}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Delete ${selectedCount} doctors?`}
                message="Selected doctors will be soft-deleted and hidden from listings."
                confirmLabel="Delete"
                type="danger"
                isLoading={isBulkLoading}
            />
        </ListPageLayout>
    );
}

// Doctor Mobile Card Component
function DoctorMobileCard({ doctor, onClick, actions }) {
    return (
        <MobileCard onClick={onClick} actions={actions}>
            <MobileCard.Header>
                <Avatar
                    src={doctor.avatar_url || doctor.profile_image}
                    name={`${doctor.first_name || ''} ${doctor.last_name || ''}`.trim()}
                    size="sm"
                    className="w-10 h-10"
                />
                <div className="flex-1 min-w-0">
                    <MobileCard.Title>{doctor.first_name} {doctor.last_name}</MobileCard.Title>
                    <MobileCard.Subtitle>{doctor.specializations?.join(', ')}</MobileCard.Subtitle>
                </div>
                <StatusBadge status={getDoctorDisplayStatus(doctor)} />
            </MobileCard.Header>
            <MobileCard.Meta>
                {doctor.email && (
                    <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        <span className="truncate max-w-36">{doctor.email}</span>
                    </span>
                )}
                {doctor.phone && (
                    <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {doctor.phone}
                    </span>
                )}
            </MobileCard.Meta>
        </MobileCard>
    );
}
