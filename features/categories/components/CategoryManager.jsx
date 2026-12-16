'use client';

import { useState, useMemo } from 'react';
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
    useUploadCatalogImageMutation,
} from '@/redux/services/api';
import { ConfirmModal, FormModal, BulkActionBar, StatusBadge, EntityLink, FormRepeater, FormFileUpload, SeoSnippetPreview, lengthHint } from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';
import { Form } from '@/components/ui/Form';
import { FormInput, FormSelect, FormSwitchRow, FormTextarea, FormTagInput, FormDivider } from '@/components/ui/FormFields';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { categorySchema } from '@/lib/validation';

const PAGE_META_KEYS = ['image_url', 'headline', 'intro', 'seo_title', 'seo_description', 'keywords', 'faqs'];
const FAQ_FIELDS = [
    { key: 'question', label: 'Question', type: 'text', required: true, fullWidth: true },
    { key: 'answer', label: 'Answer', type: 'textarea', required: true, fullWidth: true },
];

/** Form values for the public page fields kept in a SERVICE category's meta_data. */
function pageMetaValues(meta = {}) {
    return {
        image_url: meta.image_url || '',
        headline: meta.headline || '',
        intro: meta.intro || '',
        seo_title: meta.seo_title || '',
        seo_description: meta.seo_description || '',
        keywords: meta.keywords || [],
        faqs: (meta.faqs || []).map(({ question, answer }) => ({ question, answer })),
    };
}

/** Merge edited page fields over existing meta_data (unknown keys are kept; blanks removed). */
function mergePageMeta(existing = {}, values = {}) {
    const merged = { ...existing };
    PAGE_META_KEYS.forEach((key) => delete merged[key]);
    const text = (v) => (typeof v === 'string' ? v.trim() : '');
    ['image_url', 'headline', 'intro', 'seo_title', 'seo_description'].forEach((key) => {
        if (text(values[key])) merged[key] = text(values[key]);
    });
    const keywords = (values.keywords || []).map(text).filter(Boolean);
    if (keywords.length) merged.keywords = keywords;
    const faqs = (values.faqs || [])
        .map((f) => ({ question: text(f.question), answer: text(f.answer) }))
        .filter((f) => f.question && f.answer);
    if (faqs.length) merged.faqs = faqs;
    return merged;
}

export default function CategoryManager({ type, title = 'Manage Categories' }) {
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

    // Form
    const methods = useForm({
        resolver: zodResolver(categorySchema),
        defaultValues: {
            name: '',
            description: '',
            parent_id: '',
            icon: '',
            color: '#000000',
            is_active: true,
            slug: '',
            meta: pageMetaValues(),
        }
    });

    const { reset, handleSubmit, watch, control, setValue } = methods;
    const [uploadCatalogImage, { isLoading: isUploadingBanner }] = useUploadCatalogImageMutation();

    // Banner uploads as soon as it is picked; the form keeps only the returned URL.
    const handleBannerSelect = async (file) => {
        if (!file) {
            setValue('meta.image_url', '', { shouldDirty: true });
            return;
        }
        try {
            const { url } = await uploadCatalogImage({ file, folder: 'category-images' }).unwrap();
            setValue('meta.image_url', url, { shouldDirty: true });
        } catch (error) {
            toast.error(error?.data?.detail || 'Failed to upload banner');
        }
    };
    const [formName, formSlug, seoTitle, seoDescription, formDescription] = watch([
        'name', 'slug', 'meta.seo_title', 'meta.seo_description', 'description',
    ]);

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
        setEditingCategory(null);
        reset({
            name: '',
            description: '',
            parent_id: '',
            icon: '',
            color: '#000000',
            is_active: true,
            slug: '',
            meta: pageMetaValues(),
        });
        onFormOpen();
    };

    const handleEditClick = (category) => {
        setEditingCategory(category);
        reset({
            name: category.name,
            description: category.description || '',
            parent_id: category.parent_id || '',
            icon: category.icon || '',
            color: category.color || '#000000',
            is_active: category.is_active,
            slug: category.slug || '',
            meta: pageMetaValues(category.meta_data || {}),
        });
        onFormOpen();
    };

    const handleDeleteClick = (category) => {
        setCategoryToDelete(category);
        onDeleteOpen();
    };

    const onSubmit = async (formData) => {
        const { meta, ...fields } = formData;
        const payload = {
            ...fields,
            type, // Ensure type is set
            parent_id: fields.parent_id || null, // Handle empty string as null
            slug: (fields.slug || '').trim() || undefined, // blank → generated from the name on create
        };
        if (hasPublicPage) {
            payload.meta_data = mergePageMeta(editingCategory?.meta_data || {}, meta);
        }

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
                        <StatusBadge status={category.is_active ? 'active' : 'inactive'} />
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
                        <EntityLink href="/services">View services</EntityLink>
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
                <Dropdown placement="bottom-end">
                    <DropdownTrigger>
                        <Button isIconOnly size="md" variant="light" className="min-w-10 min-h-10" aria-label={`Actions for ${category.name}`}>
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
            <div className="flex justify-between items-center gap-2">
                <h2 className="text-lg font-semibold">{title}</h2>
                <Button
                    color="primary"
                    startContent={<Plus className="w-4 h-4" />}
                    onPress={handleAddClick}
                    size="sm"
                    className="shrink-0"
                >
                    New Category
                </Button>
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
                        <div className="flex items-center gap-2 px-1">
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

            {/* Form Modal */}
            <FormModal
                isOpen={isFormOpen}
                onClose={onFormClose}
                title={editingCategory ? 'Edit Category' : 'New Category'}
                size={hasPublicPage ? '2xl' : undefined}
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

                    <div className="grid grid-cols-2 gap-3">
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

                    {hasPublicPage && (
                        <>
                            <FormDivider />
                            <p className="text-sm font-semibold text-gray-900">Public page</p>
                            <FormInput
                                name="slug"
                                label="URL slug"
                                placeholder="Generated from the name"
                                description={`aetlier.com/services/${formSlug || 'slug'} · changing it moves the page and its services`}
                            />
                            <Controller
                                name="meta.image_url"
                                control={control}
                                render={({ field }) => (
                                    <FormFileUpload
                                        compact
                                        label="Banner image"
                                        description="PNG, JPEG, WebP · 5MB"
                                        accept="image/*"
                                        value={field.value}
                                        onChange={field.onChange}
                                        onFileSelect={handleBannerSelect}
                                        disabled={isUploadingBanner}
                                    />
                                )}
                            />
                            <FormInput name="meta.headline" label="Page heading (H1)" placeholder={formName ? `${formName} in Gurugram` : ''} />
                            <FormTextarea name="meta.intro" label="Intro paragraph" minRows={3} />
                            <FormRepeater
                                name="meta.faqs"
                                label="FAQs"
                                emptyItem={{ question: '', answer: '' }}
                                fields={FAQ_FIELDS}
                                addLabel="Add FAQ"
                                compact
                                reorderable
                            />

                            <FormDivider />
                            <p className="text-sm font-semibold text-gray-900">Search engine listing</p>
                            <FormInput
                                name="meta.seo_title"
                                label="SEO title"
                                description={lengthHint(seoTitle, 60)}
                            />
                            <FormTextarea
                                name="meta.seo_description"
                                label="Meta description"
                                minRows={2}
                                description={lengthHint(seoDescription, 160)}
                            />
                            <FormTagInput name="meta.keywords" label="Target keywords" placeholder="Type and press Enter" />
                            <SeoSnippetPreview
                                title={seoTitle || formName}
                                description={seoDescription || formDescription}
                                path={`services/${formSlug || 'slug'}`}
                            />
                        </>
                    )}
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
