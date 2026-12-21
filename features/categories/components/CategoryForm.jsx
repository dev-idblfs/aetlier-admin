'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Save, Lock } from '@/lib/icons';
import { Button, SelectItem, Tab, Tabs } from '@/lib/heroui';
import {
    useGetCategoriesQuery,
    useCreateCategoryMutation,
    useUpdateCategoryMutation,
    useUploadCatalogImageMutation,
    useSuggestCategoryPageMutation,
} from '@/redux/services/api';
import { categorySchema } from '@/lib/validation';
import { Form } from '@/components/ui/Form';
import { FormInput, FormSelect, FormSwitchRow, FormTextarea, FormTagInput } from '@/components/ui/FormFields';
import {
    FormPageLayout,
    FormCompactCard,
    FormActions,
    FormSectionCard,
    FormFileUpload,
    FormRepeater,
    SeoSnippetPreview,
    RelatedLinks,
    lengthHint,
} from '@/components/ui';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import { useCatalogAutofill } from '@/hooks/useCatalogAutofill';
import { applyServerErrors, parseApiValidationErrors, getApiErrorMessage } from '@/lib/apiErrors';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import {
    CATEGORY_COLOR_PRESETS,
    CATEGORY_ICON_PRESETS,
    buildCategoryPayload,
    categoryFormDefaults,
} from '../categoryFormModel';

const FAQ_FIELDS = [
    { key: 'question', label: 'Question', type: 'text', required: true, fullWidth: true },
    { key: 'answer', label: 'Answer', type: 'textarea', required: true, fullWidth: true },
];

const SEO_TITLE_MAX = 60;
const SEO_DESCRIPTION_MAX = 160;

// Create: slug + page copy. Edit: the slug is the live URL, so only copy fields fill.
const FILLABLE_ON_CREATE = ['slug', 'meta.headline', 'meta.seo_title', 'meta.seo_description', 'meta.keywords'];
const FILLABLE_ON_EDIT = ['meta.headline', 'meta.seo_title', 'meta.seo_description', 'meta.keywords'];
const AUTO_NOTE = 'Auto-filled from the name. Edit to use your own wording.';

// Which tab owns which field, so errors can be counted per tab.
const TABS = [
    { key: 'details', label: 'Details', fields: ['name', 'description', 'parent_id', 'sort_order', 'is_active'] },
    { key: 'appearance', label: 'Appearance', fields: ['icon', 'color', 'meta'] },
    { key: 'page', label: 'Public page', fields: ['slug', 'meta'] },
    { key: 'seo', label: 'Search', fields: ['meta'] },
];

function tabForError(field) {
    const root = String(field).split(/[.[]/)[0];
    if (field.startsWith('meta.image_url')) return 'appearance';
    if (field.startsWith('meta.seo_') || field.startsWith('meta.keywords')) return 'seo';
    if (field.startsWith('meta.')) return 'page';
    return TABS.find((t) => t.fields.includes(root))?.key || 'details';
}

function TabTitle({ label, count }) {
    return (
        <span className="flex items-center gap-1.5">
            {label}
            {count > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-500 px-1 text-[10px] font-semibold text-white">
                    {count}
                </span>
            )}
        </span>
    );
}

const withAuto = (text, auto) => (auto ? `${AUTO_NOTE} ${text || ''}`.trim() : text);

export default function CategoryForm({ category = null, type = 'SERVICE' }) {
    const router = useRouter();
    const authUser = useSelector((s) => s.auth.user);
    const canCreate = hasPermission(authUser, PERMISSIONS.CATEGORY_CREATE);
    const isEdit = Boolean(category);
    const [activeTab, setActiveTab] = useState('details');
    const [slugUnlocked, setSlugUnlocked] = useState(!isEdit);

    const { data: categories = [] } = useGetCategoriesQuery({ type, active_only: false });
    const [createCategory, { isLoading: isCreating }] = useCreateCategoryMutation();
    const [updateCategory, { isLoading: isUpdating }] = useUpdateCategoryMutation();
    const [uploadCatalogImage, { isLoading: isUploading }] = useUploadCatalogImageMutation();
    const [suggestCategoryPage] = useSuggestCategoryPageMutation();

    const parentOptions = useMemo(
        () => categories.filter((c) => c.id !== category?.id).map((c) => ({ value: c.id, label: c.name })),
        [categories, category]
    );

    const methods = useForm({
        resolver: zodResolver(categorySchema),
        defaultValues: categoryFormDefaults(category),
    });
    const { watch, setValue, formState: { isDirty, errors, submitCount, isSubmitting } } = methods;
    useUnsavedChangesGuard(isDirty);

    const [name, description, metaHeadline, metaIntro, formSlug, seoTitle, seoDescription, icon, color] = watch([
        'name', 'description', 'meta.headline', 'meta.intro', 'slug', 'meta.seo_title', 'meta.seo_description', 'icon', 'color',
    ]);
    const bannerUrl = watch('meta.image_url');

    const { isAuto } = useCatalogAutofill({
        methods,
        inputs: { name, description, exclude_id: category?.id },
        fillable: isEdit ? FILLABLE_ON_EDIT : FILLABLE_ON_CREATE,
        suggest: suggestCategoryPage,
    });

    // Per-tab error counts, and jump to the first broken tab after a failed save.
    const errorCounts = {};
    Object.keys(errors).forEach((field) => {
        const tab = tabForError(field);
        errorCounts[tab] = (errorCounts[tab] || 0) + 1;
    });
    useEffect(() => {
        if (!submitCount) return;
        const first = TABS.find((t) => errorCounts[t.key]);
        if (first) setActiveTab(first.key);
        // Runs on submit attempts only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [submitCount]);

    const uploadBanner = useCallback(
        async (file) => {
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
        },
        [setValue, uploadCatalogImage]
    );

    const onSubmit = async (values) => {
        const payload = buildCategoryPayload(values, { type, existing: category });
        try {
            if (isEdit) {
                await updateCategory({ id: category.id, ...payload }).unwrap();
                toast.success('Category updated');
            } else {
                await createCategory(payload).unwrap();
                toast.success('Category created');
            }
            router.push('/services/categories');
        } catch (error) {
            if (error?.status === 422) {
                const { fieldErrors, formError } = parseApiValidationErrors(error?.data);
                applyServerErrors(methods, fieldErrors);
                if (formError) methods.setError('root', { type: 'server', message: formError });
            } else {
                toast.error(getApiErrorMessage(error, `Failed to ${isEdit ? 'update' : 'create'} category`));
            }
        }
    };

    const relatedItems = [
        { label: 'All categories', href: '/services/categories', meta: 'List' },
        { label: 'Services', href: '/services', meta: 'Services' },
    ];
    const pagePath = `services/${formSlug || category?.slug || 'slug'}`;
    const busy = isCreating || isUpdating || isSubmitting || isUploading;

    return (
        <FormPageLayout
            title={isEdit ? `Edit ${category.name}` : 'New service category'}
            breadcrumbs={[
                { label: 'Services', href: '/services' },
                { label: 'Categories', href: '/services/categories' },
                { label: isEdit ? category.name : 'New' },
            ]}
            cancelHref="/services/categories"
        >
            <Form methods={methods} onSubmit={onSubmit}>
                <FormCompactCard
                    footer={(
                        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-gray-500">
                                {Object.keys(errors).length
                                    ? `${Object.keys(errors).length} field(s) need attention`
                                    : isDirty ? 'Unsaved changes' : 'All changes saved'}
                            </p>
                            <FormActions inline>
                                <Button
                                    color="primary"
                                    type="submit"
                                    isLoading={busy}
                                    isDisabled={!isEdit && !canCreate}
                                    startContent={!busy && <Save className="w-4 h-4" />}
                                    className="w-full sm:w-auto"
                                >
                                    {isEdit ? 'Save changes' : 'Create category'}
                                </Button>
                            </FormActions>
                        </div>
                    )}
                >
                    <RelatedLinks title="Related" items={relatedItems} />

                    <Tabs
                        aria-label="Category sections"
                        selectedKey={activeTab}
                        onSelectionChange={(key) => setActiveTab(String(key))}
                        variant="underlined"
                        fullWidth
                        classNames={{
                            tabList: 'max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                            tab: 'shrink-0 whitespace-nowrap min-h-11 px-3',
                        }}
                    >
                        <Tab key="details" title={<TabTitle label="Details" count={errorCounts.details || 0} />}>
                            <div className="space-y-4 pt-3">
                                <FormSectionCard embedded title="Details" description="How the category is named and grouped on the website.">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <FormInput name="name" label="Name" placeholder="e.g. Skin Care" isRequired />
                                        <FormSelect name="parent_id" label="Parent category" placeholder="None (top level)">
                                            {parentOptions.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </FormSelect>
                                    </div>
                                    <div className="mt-3">
                                        <FormTextarea
                                            name="description"
                                            label="Description"
                                            placeholder="One or two lines about this group of services."
                                            minRows={2}
                                            description={`${(description || '').length}/255`}
                                        />
                                    </div>
                                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                                        <FormInput
                                            name="sort_order"
                                            label="Display order"
                                            type="number"
                                            placeholder="0"
                                            description="Lower numbers appear first"
                                        />
                                        <FormSwitchRow
                                            name="is_active"
                                            label="Active"
                                            description="Hidden from the website and booking when off"
                                        />
                                    </div>
                                </FormSectionCard>
                            </div>
                        </Tab>

                        <Tab key="appearance" title={<TabTitle label="Appearance" count={errorCounts.appearance || 0} />}>
                            <div className="space-y-4 pt-3">
                                <FormSectionCard embedded title="Banner" description="Shown at the top of the category page and on cards.">
                                    <div className="flex flex-col sm:flex-row gap-4 sm:items-start">
                                        <Controller
                                            name="meta.image_url"
                                            render={({ field }) => (
                                                <FormFileUpload
                                                    compact
                                                    label="Banner image"
                                                    description="PNG, JPEG, WebP · 5MB"
                                                    accept="image/*"
                                                    value={field.value}
                                                    onChange={field.onChange}
                                                    onFileSelect={uploadBanner}
                                                    disabled={isUploading}
                                                />
                                            )}
                                        />
                                        {bannerUrl && (
                                            <img
                                                src={bannerUrl}
                                                alt=""
                                                className="w-full sm:w-64 aspect-video rounded-lg object-cover border border-gray-200"
                                            />
                                        )}
                                    </div>
                                </FormSectionCard>

                                <FormSectionCard embedded title="Icon and colour" description="Used on category badges when there is no banner.">
                                    <div className="space-y-3">
                                        <div>
                                            <p className="text-xs font-medium text-gray-600 mb-1.5">Icon</p>
                                            <div className="flex flex-wrap gap-2 sm:gap-1.5">
                                                {CATEGORY_ICON_PRESETS.map((emoji) => (
                                                    <button
                                                        key={emoji}
                                                        type="button"
                                                        onClick={() => setValue('icon', emoji, { shouldDirty: true })}
                                                        aria-label={`Use icon ${emoji}`}
                                                        className={`h-11 w-11 sm:h-9 sm:w-9 rounded-lg border text-lg ${icon === emoji ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:bg-gray-50'}`}
                                                    >
                                                        {emoji}
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="mt-2 max-w-xs">
                                                <FormInput name="icon" label="Or type any emoji" placeholder="e.g. 🌸" />
                                            </div>
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-gray-600 mb-1.5">Colour</p>
                                            <div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
                                                {CATEGORY_COLOR_PRESETS.map((hex) => (
                                                    <button
                                                        key={hex}
                                                        type="button"
                                                        onClick={() => setValue('color', hex, { shouldDirty: true })}
                                                        aria-label={`Use colour ${hex}`}
                                                        style={{ backgroundColor: hex }}
                                                        className={`h-10 w-10 sm:h-8 sm:w-8 rounded-full border-2 ${color === hex ? 'border-gray-900' : 'border-white ring-1 ring-gray-200'}`}
                                                    />
                                                ))}
                                                <input
                                                    type="color"
                                                    aria-label="Custom colour"
                                                    value={color || '#000000'}
                                                    onChange={(e) => setValue('color', e.target.value, { shouldDirty: true })}
                                                    className="h-10 w-12 sm:h-8 sm:w-10 cursor-pointer rounded border border-gray-200 bg-white p-0.5"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </FormSectionCard>
                            </div>
                        </Tab>

                        <Tab key="page" title={<TabTitle label="Public page" count={errorCounts.page || 0} />}>
                            <div className="space-y-4 pt-3">
                                <FormSectionCard embedded title="Page address and heading" description="What visitors see at the top of the category page.">
                                    <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                                        <div className="flex-1 min-w-0">
                                            <FormInput
                                                name="slug"
                                                label="Web address (slug)"
                                                placeholder="Filled from the name"
                                                isDisabled={!slugUnlocked}
                                                description={
                                                    isEdit && !slugUnlocked
                                                        ? `Live at aetlier.com/services/${category.slug}. Changing it moves the page and every service in it.`
                                                        : `aetlier.com/services/${formSlug || 'slug'}`
                                                }
                                            />
                                        </div>
                                        {isEdit && !slugUnlocked && (
                                            <Button variant="flat" size="sm" className="min-h-11 w-full sm:w-auto sm:min-h-9" startContent={<Lock className="w-3.5 h-3.5" />} onPress={() => setSlugUnlocked(true)}>
                                                Change URL
                                            </Button>
                                        )}
                                    </div>
                                    <div className="mt-3">
                                        <FormInput
                                            name="meta.headline"
                                            label="Page heading (H1)"
                                            placeholder={name ? `${name} in Gurugram` : 'e.g. Skin Care in Gurugram'}
                                            description={isAuto('meta.headline') ? AUTO_NOTE : undefined}
                                        />
                                    </div>
                                    <div className="mt-3">
                                        <FormTextarea
                                            name="meta.intro"
                                            label="Intro paragraph"
                                            minRows={3}
                                            placeholder="Who this category is for and what it includes."
                                            description={`${(metaIntro || '').length}/3000`}
                                        />
                                    </div>
                                </FormSectionCard>
                                <FormSectionCard embedded title="FAQs" description="Shown on the page and as FAQ rich results in Google.">
                                    <FormRepeater
                                        name="meta.faqs"
                                        label="Questions"
                                        emptyItem={{ question: '', answer: '' }}
                                        fields={FAQ_FIELDS}
                                        addLabel="Add FAQ"
                                        compact
                                        reorderable
                                    />
                                </FormSectionCard>
                            </div>
                        </Tab>

                        <Tab key="seo" title={<TabTitle label="Search" count={errorCounts.seo || 0} />}>
                            <div className="space-y-4 pt-3">
                                <FormSectionCard embedded title="Search engine listing" description="How the category appears on Google.">
                                    <div className="space-y-3">
                                        <FormInput
                                            name="meta.seo_title"
                                            label="SEO title"
                                            description={withAuto(lengthHint(seoTitle, SEO_TITLE_MAX, `${name || 'Skin Care'} in Gurugram | Aetlier Clinic`), isAuto('meta.seo_title'))}
                                        />
                                        <FormTextarea
                                            name="meta.seo_description"
                                            label="Meta description"
                                            minRows={2}
                                            description={withAuto(lengthHint(seoDescription, SEO_DESCRIPTION_MAX), isAuto('meta.seo_description'))}
                                        />
                                        <FormTagInput name="meta.keywords" label="Search keywords" placeholder="Type and press Enter" />
                                        <SeoSnippetPreview
                                            title={seoTitle || name}
                                            description={seoDescription || description}
                                            path={pagePath}
                                        />
                                    </div>
                                </FormSectionCard>
                            </div>
                        </Tab>
                    </Tabs>
                </FormCompactCard>
            </Form>
        </FormPageLayout>
    );
}
