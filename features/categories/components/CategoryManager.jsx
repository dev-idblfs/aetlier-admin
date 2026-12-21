'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
    Edit,
    Trash2,
    Plus,
    Folder,
    MoreVertical,
    Check,
    X
} from '@/lib/icons';
import {
    Button,
    useDisclosure,
    Chip,
    Dropdown,
    DropdownTrigger,
    DropdownMenu,
    DropdownItem,
    SelectItem,
    Spinner,
    Checkbox,
} from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
    useGetCategoriesQuery,
    useCreateCategoryMutation,
    useUpdateCategoryMutation,
    useDeleteCategoryMutation,
    useBulkDeleteCategoriesMutation,
} from '@/redux/services/api';
import { ConfirmModal, FormModal, BulkActionBar, StatusBadge, EntityLink } from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';
import { Form } from '@/components/ui/Form';
import { FormInput, FormSelect, FormSwitchRow } from '@/components/ui/FormFields';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { categorySchema } from '@/lib/validation';
import useListExport from '@/hooks/useListExport';
import ExportModal from '@/components/ui/ExportModal';
import CatalogCsvImportModal from '@/components/catalog/CatalogCsvImportModal';
import { CATEGORY_EXPORT_COLUMNS } from '@/constants/catalogExportColumns';
import { Download, Upload } from '@/lib/icons';
import { buildCategoryPayload, categoryFormDefaults } from '../categoryFormModel';

export default function CategoryManager({ type, title = 'Manage Categories' }) {
    const router = useRouter();
    // SERVICE categories have a public page: they are created and edited on full pages.
    const hasPublicPage = type === 'SERVICE';
    const [editingCategory, setEditingCategory] = useState(null);
    const [categoryToDelete, setCategoryToDelete] = useState(null);

    const {
        isOpen: isFormOpen,
        onOpen: onFormOpen,
        onClose: onFormClose
    } = useDisclosure();

    const {
        isOpen: isDeleteOpen,
        onOpen: onDeleteOpen,
        onOpenChange: onDeleteOpenChange,
        onClose: onDeleteClose
    } = useDisclosure();

    const authUser = useSelector((s) => s.auth.user);
    const canView = hasPermission(authUser, PERMISSIONS.SERVICE_READ_ANY);

    // API Hooks
    const { data: categories = [], isLoading, refetch } = useGetCategoriesQuery({
        type,
        active_only: false // Fetch all to manage them
    }, { skip: !canView });

    const [createCategory, { isLoading: isCreating }] = useCreateCategoryMutation();
    const [updateCategory, { isLoading: isUpdating }] = useUpdateCategoryMutation();
    const [deleteCategory, { isLoading: isDeleting }] = useDeleteCategoryMutation();

    const canDelete = hasPermission(authUser, PERMISSIONS.CATEGORY_DELETE);
    const canCreate = hasPermission(authUser, PERMISSIONS.CATEGORY_CREATE);
    const canUpdate = hasPermission(authUser, PERMISSIONS.CATEGORY_UPDATE);
    const canExport = hasPermission(authUser, PERMISSIONS.CATEGORY_READ_ANY);

    const itemsPerPage = categories.length || 1;
    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
        pageItems: pageCategories,
    } = useBulkSelection(categories, 1, itemsPerPage);
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkDeleteCategoriesMutation, 'categories');

    // CSV tools are offered for service categories only (the public catalog).
    const categoryExport = useListExport({
        path: '/categories/export',
        filenameStem: 'service-categories',
        selectedIds,
        totalCount: categories.length,
        entityLabel: 'category',
    });
    const { isOpen: isImportOpen, onOpen: onImportOpen, onOpenChange: onImportOpenChange } = useDisclosure();

    const handleSelectAll = () => {
        if (selectedIds.length === pageCategories.length) {
            onSelectionChange([]);
        } else {
            onSelectionChange(pageCategories.map((c) => c.id));
        }
    };

    const handleSelectRow = (id) => {
        if (selectedIds.includes(id)) {
            onSelectionChange(selectedIds.filter((i) => i !== id));
        } else {
            onSelectionChange([...selectedIds, id]);
        }
    };

    // Form (modal) — used by non-public category types only
    const methods = useForm({
        resolver: zodResolver(categorySchema),
        defaultValues: categoryFormDefaults(),
    });
    const { reset, handleSubmit } = methods;

    // Derived state
    const parentOptions = useMemo(() => {
        // Prevent selecting self as parent or circular deps (simple check: valid existing categories)
        // Also handling basic hierarchy display in options would be nice
        return categories
            .filter(c => c.id !== editingCategory?.id)
            .map(c => ({ value: c.id, label: c.name }));
    }, [categories, editingCategory]);

    // Handlers
    const handleAddClick = () => {
        if (hasPublicPage) {
            router.push('/services/categories/new');
            return;
        }
        setEditingCategory(null);
        reset(categoryFormDefaults());
        onFormOpen();
    };

    const handleEditClick = (category) => {
        if (hasPublicPage) {
            router.push(`/services/categories/${category.id}/edit`);
            return;
        }
        setEditingCategory(category);
        reset(categoryFormDefaults(category));
        onFormOpen();
    };

    const handleDeleteClick = (category) => {
        setCategoryToDelete(category);
        onDeleteOpen();
    };

    const onSubmit = async (formData) => {
        const payload = buildCategoryPayload(formData, { type, existing: editingCategory, withPage: false });

        try {
            if (editingCategory) {
                await updateCategory({ id: editingCategory.id, ...payload }).unwrap();
                toast.success('Category updated successfully');
            } else {
                await createCategory(payload).unwrap();
                toast.success('Category created successfully');
            }
            onFormClose();
            refetch();
        } catch (error) {
            console.error('Category operation error:', error);
            if (error?.status === 422 && error?.data?.detail) {
                const details = Array.isArray(error.data.detail) ? error.data.detail : [error.data.detail];
                details.forEach((err) => {
                    const fieldName = err.loc?.[1];
                    if (fieldName && methods.getValues(fieldName) !== undefined) {
                        methods.setError(fieldName, {
                            type: 'server',
                            message: err.msg || 'Invalid value'
                        });
                    } else {
                        toast.error(err.msg || 'Validation error');
                    }
                });
            } else {
                toast.error(error.data?.detail || `Failed to ${editingCategory ? 'update' : 'create'} category`);
            }
        }
    };

    const handleDeleteConfirm = async () => {
        if (!categoryToDelete) return;
        try {
            await deleteCategory(categoryToDelete.id).unwrap();
            toast.success('Category deleted successfully');
            onDeleteClose();
            refetch();
        } catch (error) {
            toast.error(error.data?.detail || 'Failed to delete category');
        }
    };

    // Simple list rendering for now
    // TODO: Implement tree view for hierarchy
    const renderCategoryItem = (category) => (
        <div key={category.id} className={`flex items-start sm:items-center justify-between gap-3 p-3 bg-white border border-gray-100 rounded-xl hover:border-gray-300 transition-colors group min-w-0 ${selectedIds.includes(category.id) ? 'border-primary-200 bg-primary-50' : ''}`}>
            <div className="flex items-center gap-3 min-w-0 flex-1">
                {canDelete && (
                    <Checkbox
                        isSelected={selectedIds.includes(category.id)}
                        onValueChange={() => handleSelectRow(category.id)}
                        aria-label={`Select ${category.name}`}
                        classNames={{ wrapper: 'w-5 h-5' }}
                    />
                )}
                <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm shrink-0"
                    style={{ backgroundColor: category.color || '#666' }}
                >
                    {category.icon || <Folder className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-medium text-gray-900 truncate">{category.name}</h4>
                        {hasPublicPage ? (
                            <Chip size="sm" variant="flat" color={category.is_active ? 'success' : 'default'}
                                  title={category.is_active
                                      ? 'Shown on aetlier.com with its live services'
                                      : 'Hidden from aetlier.com until it is active again'}>
                                {category.is_active ? 'Live on website' : 'Hidden from website'}
                            </Chip>
                        ) : (
                            <StatusBadge status={category.is_active ? 'active' : 'inactive'} />
                        )}
                        {typeof category.service_count === 'number' ? (
                            <span className="text-xs text-gray-400">
                                {category.service_count} service{category.service_count !== 1 ? 's' : ''}
                            </span>
                        ) : null}
                    </div>
                    {category.description && (
                        <p className="text-sm text-gray-500 line-clamp-2">{category.description}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-0.5">
                        {type === 'EXPENSE' ? (
                            <EntityLink href={`/expenses?category_id=${category.id}`}>View expenses</EntityLink>
                        ) : (
                            <EntityLink href={`/services?category=${encodeURIComponent(category.slug || category.name)}`}>View services</EntityLink>
                        )}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
                <Dropdown placement="bottom-end">
                    <DropdownTrigger>
                        <Button isIconOnly size="md" variant="light" className="min-w-11 min-h-11" aria-label={`Actions for ${category.name}`}>
                            <MoreVertical className="w-4 h-4 text-gray-500" />
                        </Button>
                    </DropdownTrigger>
                    <DropdownMenu aria-label="Category actions">
                        <DropdownItem key="edit" startContent={<Edit className="w-4 h-4" />} onPress={() => handleEditClick(category)}>
                            Edit
                        </DropdownItem>
                        {canDelete ? (
                            <DropdownItem key="delete" startContent={<Trash2 className="w-4 h-4" />} className="text-danger" color="danger" onPress={() => handleDeleteClick(category)}>
                                Delete
                            </DropdownItem>
                        ) : null}
                    </DropdownMenu>
                </Dropdown>
            </div>
        </div>
    );

    return (
        <div className="space-y-3">
            <div className="flex justify-between items-center gap-2 flex-wrap">
                <h2 className="text-lg font-semibold">{title}</h2>
                <div className="flex flex-wrap gap-2">
                    {hasPublicPage && canCreate && canUpdate ? (
                        <Button variant="flat" size="sm" className="min-h-11 sm:min-h-9" onPress={onImportOpen} startContent={<Upload className="w-4 h-4" />}>
                            Import CSV
                        </Button>
                    ) : null}
                    {hasPublicPage && canExport ? (
                        <Button variant="flat" size="sm" className="min-h-11 sm:min-h-9" onPress={categoryExport.onExportOpen} startContent={<Download className="w-4 h-4" />}>
                            Export
                        </Button>
                    ) : null}
                    <Button
                        color="primary"
                        startContent={<Plus className="w-4 h-4" />}
                        onPress={handleAddClick}
                        size="sm"
                        className="min-h-11 sm:min-h-9"
                    >
                        New Category
                    </Button>
                </div>
            </div>

            {isLoading ? (
                <div className="flex justify-center p-8">
                    <Spinner label="Loading categories..." />
                </div>
            ) : categories.length === 0 ? (
                <div className="text-center p-8 bg-gray-50 rounded-lg border border-dashed border-gray-300">
                    <Folder className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 mb-4">No categories found</p>
                    <Button variant="flat" onPress={handleAddClick}>
                        Create your first category
                    </Button>
                </div>
            ) : (
                <div className="grid gap-2">
                    {canDelete && pageCategories.length > 0 && (
                        <div className="flex min-h-11 items-center gap-2 px-1">
                            <Checkbox
                                isSelected={pageCategories.length > 0 && selectedIds.length === pageCategories.length}
                                isIndeterminate={selectedIds.length > 0 && selectedIds.length < pageCategories.length}
                                onValueChange={handleSelectAll}
                                aria-label="Select all categories"
                            />
                            <span className="text-sm text-gray-500">Select all</span>
                        </div>
                    )}
                    <BulkActionBar
                        count={selectedCount}
                        onDelete={onBulkOpen}
                        onClear={clearSelection}
                        canDelete={canDelete}
                    />
                    {pageCategories.map(renderCategoryItem)}
                </div>
            )}

            {hasPublicPage && (
                <>
                    <ExportModal
                        isOpen={categoryExport.isExportOpen}
                        onOpenChange={categoryExport.onExportOpenChange}
                        title="Export service categories"
                        description={categoryExport.exportDescription}
                        columns={CATEGORY_EXPORT_COLUMNS}
                        onExport={categoryExport.handleExport}
                        isLoading={categoryExport.isExporting}
                    />
                    <CatalogCsvImportModal
                        isOpen={isImportOpen}
                        onOpenChange={onImportOpenChange}
                        entityLabel="service categories"
                        help="Matches rows by ID, then slug, then name. Parent categories are matched by slug and must already exist."
                        importPath="/categories/import"
                        templatePath="/categories/import/template"
                        templateFilename="service-categories-import-template.csv"
                        onImported={() => refetch()}
                    />
                </>
            )}

            {/* Form Modal */}
            <FormModal
                isOpen={isFormOpen}
                onClose={onFormClose}
                title={editingCategory ? 'Edit Category' : 'New Category'}
                onSubmit={handleSubmit(onSubmit)}
                submitLabel={editingCategory ? 'Update' : 'Create'}
                isLoading={isCreating || isUpdating}
            >
                <Form methods={methods} onSubmit={onSubmit} className="space-y-3">
                    <FormInput
                        name="name"
                        label="Name"
                        placeholder="e.g., Consultation"
                        isRequired
                    />

                    <FormInput
                        name="description"
                        label="Description"
                        placeholder="Optional description"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormInput
                            name="icon"
                            label="Icon (Emoji)"
                            placeholder="e.g., 👨‍⚕️"
                        />
                        <FormInput
                            name="color"
                            label="Color (Hex)"
                            placeholder="#000000"
                            type="color"
                        />
                    </div>

                    <FormSelect
                        name="parent_id"
                        label="Parent Category"
                        placeholder="None (Top Level)"
                    >
                        {parentOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </FormSelect>

                    <FormSwitchRow
                        name="is_active"
                        label="Active"
                        description="Enable or disable this category"
                    />

                </Form>
            </FormModal>

            {/* Delete Confirmation */}
            <ConfirmModal
                isOpen={isDeleteOpen}
                onOpenChange={onDeleteOpenChange}
                onConfirm={handleDeleteConfirm}
                title="Delete Category"
                message={`Are you sure you want to delete "${categoryToDelete?.name}"?`}
                confirmLabel="Delete"
                type="danger"
                isLoading={isDeleting}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Delete ${selectedCount} categories?`}
                message="Selected categories will be soft-deleted and hidden from listings."
                confirmLabel="Delete"
                type="danger"
                isLoading={isBulkLoading}
            />
        </div>
    );
}
