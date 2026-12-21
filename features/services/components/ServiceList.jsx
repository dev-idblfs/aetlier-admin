/**
 * Services Management Feature Component
 * Mobile-first responsive with card/table view
 */

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
    Plus,
    Edit,
    Trash2,
    Eye,
    Clock,
    X,
    Briefcase,
    Download,
    Upload,
} from '@/lib/icons';
import useListExport from '@/hooks/useListExport';
import WebsiteStatusBadge from '@/components/catalog/WebsiteStatusBadge';
import { WEBSITE_STATUS_FILTERS, matchesWebsiteStatus } from '@/constants/websiteStatus';
import ExportModal from '@/components/ui/ExportModal';
import CatalogCsvImportModal from '@/components/catalog/CatalogCsvImportModal';
import { SERVICE_EXPORT_COLUMNS } from '@/constants/catalogExportColumns';
import {
    Button,
    Select,
    SelectItem,
    useDisclosure,
    Pagination,
} from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import { ListPageLayout, SearchInput, ResponsiveTable, MobileCard, ConfirmModal, DetailModal, LinkButton, ServiceThumbnail, BulkActionBar, FilterBar, Alert } from '@/components/ui';
import {
    useGetServicesQuery,
    useGetServiceQuery,
    useDeleteServiceMutation,
    useBulkDeleteServicesMutation,
    useGetCategoriesQuery,
} from '@/redux/services/api';
import { formatCurrency } from '@/utils/dateFormatters';
import { useSelector } from 'react-redux';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';

export default function ServiceList() {
    const router = useRouter();
    const searchParams = useSearchParams();
    // Deep links: /services?q=<text>&category=<category slug>
    const [search, setSearch] = useState(() => searchParams.get('q') || '');
    const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category') || '');
    const [statusFilter, setStatusFilter] = useState('');
    const [selectedService, setSelectedService] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onOpenChange: onDeleteOpenChange } = useDisclosure();
    const { isOpen: isDetailOpen, onOpen: onDetailOpen, onOpenChange: onDetailOpenChange } = useDisclosure();

    const authUser = useSelector((s) => s.auth.user);
    const canView = hasPermission(authUser, PERMISSIONS.SERVICE_READ_ANY);

    // The admin list includes inactive services so they can be found and reactivated.
    const { data, isLoading, error, refetch } = useGetServicesQuery({ activeOnly: false }, { skip: !canView });
    const { data: categories } = useGetCategoriesQuery({ type: 'SERVICE' }, { skip: !canView });
    const { data: detailService, isLoading: isDetailLoading } = useGetServiceQuery(
        selectedService?.id,
        { skip: !selectedService?.id || !isDetailOpen }
    );

    const [deleteService, { isLoading: isDeleting }] = useDeleteServiceMutation();
    const canDelete = hasPermission(authUser, PERMISSIONS.SERVICE_DELETE);
    const canCreate = hasPermission(authUser, PERMISSIONS.SERVICE_CREATE);
    const canUpdate = hasPermission(authUser, PERMISSIONS.SERVICE_UPDATE);
    const canViewCategories = hasPermission(authUser, PERMISSIONS.CATEGORY_READ_ANY);
    const canViewAppointments = canReadAppointments(authUser);

    const categoryOptions = [
        { value: '', label: 'All Categories' },
        ...(categories || []).map((cat) => ({
            value: cat.slug || cat.name,
            label: cat.name,
        })),
    ];

    // Reset page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [search, categoryFilter]);

    // Client-side filtering since backend returns all services
    const allServices = data?.services || data || [];
    const filteredServices = useMemo(
        () => allServices.filter((service) => {
            const matchesSearch = !search
                || service.name?.toLowerCase().includes(search.toLowerCase())
                || service.description?.toLowerCase().includes(search.toLowerCase());
            const matchesCategory =
                !categoryFilter ||
                service.category === categoryFilter ||
                service.category_name === categoryFilter;
            return matchesSearch && matchesCategory && matchesWebsiteStatus(service, statusFilter);
        }),
        [allServices, search, categoryFilter],
    );

    const totalPages = Math.ceil(filteredServices.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;

    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
        pageItems: services,
    } = useBulkSelection(filteredServices, currentPage, itemsPerPage);

    const serviceExport = useListExport({
        path: '/services/export',
        filenameStem: 'services',
        params: { category: categoryFilter },
        selectedIds,
        totalCount: filteredServices.length,
        entityLabel: 'service',
    });
    const { isOpen: isImportOpen, onOpenChange: onImportOpenChange, onOpen: onImportOpen } = useDisclosure();
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkDeleteServicesMutation, 'services');

    const getDisplayPrice = (service) =>
        service?.selling_price ?? service?.price;

    const columns = [
        {
            key: 'name',
            label: 'Service',
            render: (row) => (
                <div className="flex items-center gap-3">
                    <ServiceThumbnail src={row.image_url} alt={row.name} size="sm" />
                    <div>
                        {canUpdate ? (
                            <Link href={`/services/${row.id}/edit`} className="font-medium text-primary-600 hover:underline underline-offset-2">
                                {row.name}
                            </Link>
                        ) : (
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleViewDetails(row); }}
                                className="min-h-11 text-left font-medium text-primary-600 hover:underline underline-offset-2 sm:min-h-0"
                            >
                                {row.name}
                            </button>
                        )}
                        <p className="text-sm text-gray-500 line-clamp-1">{row.description}</p>
                    </div>
                </div>
            ),
        },
        {
            key: 'category',
            label: 'Category',
            render: (row) => (
                <span className="capitalize text-gray-600">{row.category || 'N/A'}</span>
            ),
        },
        {
            key: 'price',
            label: 'Price',
            render: (row) => (
                <span className="text-gray-900">
                    {getDisplayPrice(row)
                        ? formatCurrency(getDisplayPrice(row))
                        : 'N/A'}
                </span>
            ),
        },
        {
            key: 'duration',
            label: 'Duration',
            render: (row) => (
                <div className="flex items-center gap-1 text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span>{row.duration ? `${row.duration} min` : 'N/A'}</span>
                </div>
            ),
        },
        {
            key: 'status',
            label: 'Website',
            render: (row) => <WebsiteStatusBadge row={row} />,
        },
    ];

    const handleViewDetails = (service) => {
        setSelectedService(service);
        onDetailOpen();
    };

    const handleAdd = () => {
        router.push('/services/new');
    };

    const handleEdit = (service) => {
        router.push(`/services/${service.id}/edit`);
    };

    const handleDeleteClick = (service) => {
        setSelectedService(service);
        onDeleteOpen();
    };

    const handleDeleteConfirm = async () => {
        try {
            await deleteService(selectedService.id).unwrap();
            toast.success('Service deleted successfully');
            onDeleteOpenChange(false);
            refetch();
        } catch (error) {
            toast.error(error.data?.detail || 'Failed to delete service');
        }
    };

    return (
        <ListPageLayout
            title="Services"
            breadcrumbs={[{ label: 'Services' }]}
            actions={
                <div className="flex flex-wrap gap-2">
                    {canUpdate && canCreate ? (
                        <Button variant="flat" size="sm" onPress={onImportOpen} startContent={<Upload className="w-4 h-4" />} className="min-h-11">
                            <span className="hidden sm:inline">Import CSV</span>
                        </Button>
                    ) : null}
                    {canView ? (
                        <Button variant="flat" size="sm" onPress={serviceExport.onExportOpen} startContent={<Download className="w-4 h-4" />} className="min-h-11">
                            <span className="hidden sm:inline">Export</span>
                        </Button>
                    ) : null}
                    {canViewCategories ? (
                    <LinkButton
                        href="/services/categories"
                        variant="flat"
                        size="sm"
                        startContent={<Briefcase className="w-4 h-4" />}
                        className="min-h-11"
                    >
                        Categories
                    </LinkButton>
                    ) : null}
                    {canCreate ? (
                        <Button
                            color="primary"
                            size="sm"
                            startContent={<Plus className="w-4 h-4" />}
                            onPress={handleAdd}
                            className="min-h-11 sm:w-auto"
                        >
                            <span className="hidden sm:inline">Add Service</span>
                            <span className="sm:hidden">Add</span>
                        </Button>
                    ) : null}
                </div>
            }
            toolbar={(
                <FilterBar
                    searchValue={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Search services..."
                    activeFiltersCount={(categoryFilter ? 1 : 0) + (statusFilter ? 1 : 0)}
                    onClearAll={() => {
                        setSearch('');
                        setCategoryFilter('');
                        setStatusFilter('');
                    }}
                >
                    <Select
                        placeholder="Website status"
                        selectedKeys={statusFilter ? [statusFilter] : []}
                        onSelectionChange={(keys) => setStatusFilter(Array.from(keys)[0] || '')}
                        className="w-full"
                        size="sm"
                        label="Website status"
                        classNames={{ trigger: 'bg-white' }}
                    >
                        {WEBSITE_STATUS_FILTERS.map((option) => (
                            <SelectItem key={option.key} value={option.key}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </Select>
                    <Select
                        placeholder="Category"
                        selectedKeys={categoryFilter ? [categoryFilter] : []}
                        onSelectionChange={(keys) => setCategoryFilter(Array.from(keys)[0] || '')}
                        className="w-full"
                        size="sm"
                        label="Category"
                        classNames={{
                            trigger: 'bg-white',
                        }}
                    >
                        {categoryOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </Select>
                </FilterBar>
            )}
        >
            {error && (
                <Alert
                    variant="danger"
                    title="Failed to load services"
                    message={error?.data?.detail || error?.message || 'An error occurred while loading services.'}
                />
            )}

            {/* Results count */}
            <div className="flex items-center justify-between text-sm text-gray-500">
                <span>
                    Showing {filteredServices.length === 0 ? 0 : startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredServices.length)} of {filteredServices.length} service{filteredServices.length !== 1 ? 's' : ''}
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
                data={services}
                isLoading={isLoading}
                selectable={canDelete}
                selectedIds={selectedIds}
                onSelectionChange={onSelectionChange}
                emptyState={{
                    icon: 'file',
                    title: 'No services found',
                    description: search || categoryFilter || statusFilter ? 'Try adjusting your filters' : 'Add your first service to get started',
                    ...(search || categoryFilter || statusFilter
                        ? { action: true, actionLabel: 'Clear filters', onAction: () => { setSearch(''); setCategoryFilter(''); setStatusFilter(''); } }
                        : canCreate
                            ? { action: true, actionLabel: 'Add Service', onAction: handleAdd }
                            : {}),
                }}
                actions={[
                    {
                        key: 'view',
                        label: 'View Details',
                        icon: <Eye className="w-4 h-4" />,
                        onClick: handleViewDetails,
                    },
                    ...(canUpdate
                        ? [{
                            key: 'edit',
                            label: 'Edit',
                            icon: <Edit className="w-4 h-4" />,
                            onClick: handleEdit,
                        }]
                        : []),
                    ...(canDelete
                        ? [{
                            key: 'delete',
                            label: 'Delete',
                            icon: <Trash2 className="w-4 h-4" />,
                            color: 'danger',
                            onClick: handleDeleteClick,
                        }]
                        : []),
                ]}
                renderMobileCard={(service, { onClick, actions }) => (
                    <ServiceMobileCard
                        service={service}
                        onClick={() => handleViewDetails(service)}
                        actions={actions}
                    />
                )}
            />

            {/* Pagination */}
            {
                totalPages > 1 && (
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
                )
            }

            {/* Detail Modal */}
            <DetailModal
                isOpen={isDetailOpen}
                onOpenChange={onDetailOpenChange}
                title="Service Details"
                actions={
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                        {canViewAppointments && selectedService?.id ? (
                            <Button
                                variant="flat"
                                className="min-h-11 w-full sm:w-auto"
                                onPress={() => router.push(`/appointments?service_id=${selectedService.id}`)}
                            >
                                View appointments
                            </Button>
                        ) : null}
                        {canUpdate ? (
                            <Button
                                color="primary"
                                startContent={<Edit className="w-4 h-4" />}
                                onPress={() => {
                                    onDetailOpenChange(false);
                                    handleEdit(selectedService);
                                }}
                                className="min-h-11 w-full sm:w-auto"
                            >
                                Edit
                            </Button>
                        ) : null}
                    </div>
                }
            >
                {selectedService && (
                    <div className="space-y-4">
                        {isDetailLoading ? (
                            <p className="text-sm text-gray-500">Loading details...</p>
                        ) : (
                            <>
                                <div className="flex items-start gap-3">
                                    <ServiceThumbnail
                                        src={detailService?.image_url || selectedService.image_url}
                                        alt={selectedService.name}
                                        size="md"
                                    />
                                    <div className="min-w-0">
                                        <h3 className="text-base md:text-lg font-semibold break-words">{selectedService.name}</h3>
                                        <p className="text-sm text-gray-500 capitalize">{selectedService.category || 'Uncategorized'}</p>
                                    </div>
                                    <div className="ml-auto shrink-0">
                                        <WebsiteStatusBadge row={selectedService} />
                                    </div>
                                </div>

                                {(detailService?.description || selectedService.description) && (
                                    <div className="p-3 bg-gray-50 rounded-lg">
                                        <span className="block text-xs text-gray-500 mb-1">Description</span>
                                        <p className="text-sm text-gray-900">
                                            {detailService?.description || selectedService.description}
                                        </p>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                                    <div className="p-3 bg-gray-50 rounded-lg">
                                        <p className="text-xs text-gray-500">Selling price</p>
                                        <p className="text-sm font-medium text-gray-900">
                                            {getDisplayPrice(detailService || selectedService)
                                                ? formatCurrency(getDisplayPrice(detailService || selectedService))
                                                : 'N/A'}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-gray-50 rounded-lg">
                                        <p className="text-xs text-gray-500">Duration</p>
                                        <p className="text-sm font-medium text-gray-900">
                                            {selectedService.duration ? `${selectedService.duration} min` : 'N/A'}
                                        </p>
                                    </div>
                                    {detailService?.base_price != null && (
                                        <div className="p-3 bg-gray-50 rounded-lg">
                                            <p className="text-xs text-gray-500">Base price</p>
                                            <p className="text-sm font-medium text-gray-900">
                                                {formatCurrency(detailService.base_price)}
                                            </p>
                                        </div>
                                    )}
                                    {detailService?.total_amount != null && (
                                        <div className="p-3 bg-gray-50 rounded-lg">
                                            <p className="text-xs text-gray-500">Total amount</p>
                                            <p className="text-sm font-medium text-gray-900">
                                                {formatCurrency(detailService.total_amount)}
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {detailService?.fees?.length > 0 && (
                                    <div className="p-3 bg-gray-50 rounded-lg space-y-2">
                                        <span className="block text-xs text-gray-500">Additional charges</span>
                                        {detailService.fees.map((fee, index) => (
                                            <div key={`${fee.name}-${index}`} className="flex justify-between gap-3 text-sm">
                                                <span className="text-gray-700">{fee.name}</span>
                                                <span className="font-medium text-gray-900">
                                                    {formatCurrency(fee.amount)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {detailService?.content_blocks?.length > 0 && (
                                    <div className="space-y-3">
                                        {[...detailService.content_blocks]
                                            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                                            .map((block, index) => (
                                                <div key={`${block.title}-${index}`} className="p-3 bg-gray-50 rounded-lg">
                                                    <span className="block text-xs text-gray-500 mb-1">{block.title}</span>
                                                    {block.type === 'list' ? (
                                                        <ul className="list-disc list-inside text-sm text-gray-900 space-y-1">
                                                            {(block.items || []).map((item, itemIndex) => (
                                                                <li key={`${item}-${itemIndex}`}>{item}</li>
                                                            ))}
                                                        </ul>
                                                    ) : (
                                                        <p className="text-sm text-gray-900 whitespace-pre-wrap">
                                                            {block.body}
                                                        </p>
                                                    )}
                                                </div>
                                            ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </DetailModal>

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                isOpen={isDeleteOpen}
                onClose={() => onDeleteOpenChange(false)}
                onConfirm={handleDeleteConfirm}
                title="Delete Service"
                message={`Are you sure you want to delete "${selectedService?.name}"? This action cannot be undone.`}
                confirmLabel="Delete"
                type="danger"
                isLoading={isDeleting}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Delete ${selectedCount} services?`}
                message="Selected services will be soft-deleted and hidden from listings."
                confirmLabel="Delete"
                type="danger"
                isLoading={isBulkLoading}
            />
            <ExportModal
                isOpen={serviceExport.isExportOpen}
                onOpenChange={serviceExport.onExportOpenChange}
                title="Export services"
                description={serviceExport.exportDescription}
                columns={SERVICE_EXPORT_COLUMNS}
                onExport={serviceExport.handleExport}
                isLoading={serviceExport.isExporting}
            />
            <CatalogCsvImportModal
                isOpen={isImportOpen}
                onOpenChange={onImportOpenChange}
                entityLabel="services"
                help="Matches rows by ID, then slug, then category + name. New rows need name, category slug, description, duration and selling price."
                importPath="/services/import"
                templatePath="/services/import/template"
                templateFilename="services-import-template.csv"
                onImported={() => refetch()}
            />
        </ListPageLayout>
    );
}

// Service Mobile Card Component
function ServiceMobileCard({ service, onClick, actions }) {
    const displayPrice = service.selling_price ?? service.price;

    return (
        <MobileCard onClick={onClick} actions={actions}>
            <MobileCard.Header>
                <ServiceThumbnail src={service.image_url} alt={service.name} size="sm" />
                <div className="flex-1 min-w-0">
                    <MobileCard.Title>{service.name}</MobileCard.Title>
                    <MobileCard.Subtitle className="capitalize">{service.category || 'Uncategorized'}</MobileCard.Subtitle>
                </div>
                <WebsiteStatusBadge row={service} />
            </MobileCard.Header>
            <MobileCard.Meta>
                <span>
                    {displayPrice ? formatCurrency(displayPrice) : 'N/A'}
                </span>
                <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-blue-500" />
                    {service.duration ? `${service.duration} min` : 'N/A'}
                </span>
            </MobileCard.Meta>
        </MobileCard>
    );
}
