'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { Save } from '@/lib/icons';
import { Button, Tab, Tabs } from '@/lib/heroui';

import {
    useGetCategoriesQuery,
    useUploadCatalogImageMutation,
    useGetDoctorsQuery,
    useAddServiceMedicalReviewMutation,
    useSuggestServicePageMutation,
} from '@/redux/services/api';
import { serviceSchema } from '@/lib/validation';
import { Form } from '@/components/ui/Form';
import { FormPageLayout, FormCompactCard, RelatedLinks, FormActions, FormDivider } from '@/components/ui';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import { doctorOptions as toDoctorOptions } from '@/utils/pickerOptions';
import { SERVICE_TABS, isReadyToPublish, publishChecklist, tabErrorCounts } from './form/serviceFormTabs';
import { useCatalogAutofill } from '@/hooks/useCatalogAutofill';
import {
    BasicsTab,
    ContentTab,
    DoctorsTab,
    PricingTab,
    SeoTab,
    VisibilityTab,
} from './form/ServiceFormSections';

// Create: slug + page copy. Edit: the slug is part of the live URL, so only copy fills.
const SERVICE_FILLABLE_ON_CREATE = ['slug', 'headline', 'seo_title', 'seo_description', 'keywords'];
const SERVICE_FILLABLE_ON_EDIT = ['headline', 'seo_title', 'seo_description', 'keywords'];

const blankToNull = (value) => {
    const trimmed = typeof value === 'string' ? value.trim() : value;
    return trimmed === '' || trimmed === undefined ? null : trimmed;
};
const cleanList = (items) => (items || []).map((v) => String(v).trim()).filter(Boolean);

function TabTitle({ label, errorCount }) {
    return (
        <span className="flex items-center gap-1.5">
            {label}
            {errorCount > 0 && (
                <span
                    aria-label={`${errorCount} problem${errorCount === 1 ? '' : 's'}`}
                    className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-500 px-1 text-[10px] font-semibold text-white"
                >
                    {errorCount}
                </span>
            )}
        </span>
    );
}

export default function ServiceForm({
    initialData,
    serviceId,
    onSubmit,
    isLoading,
    title,
    breadcrumbs = [],
    submitLabel = 'Save',
    cancelHref = '/services',
}) {
    const authUser = useSelector((s) => s.auth.user);
    const canAssignDoctors = hasPermission(authUser, PERMISSIONS.DOCTOR_UPDATE);
    const { data: categories } = useGetCategoriesQuery({ type: 'SERVICE' });
    // Only doctors who can take bookings can be given a service (deleted ones never appear).
    const { data: doctorsData } = useGetDoctorsQuery(
        { is_active: true },
        // Also needed on edit to pick the doctor who medically reviewed the page.
        { skip: !canAssignDoctors && !serviceId }
    );
    const [uploadCatalogImage, { isLoading: isUploadingCover }] = useUploadCatalogImageMutation();
    const [suggestServicePage] = useSuggestServicePageMutation();
    const [addMedicalReview, { isLoading: isRecordingReview }] = useAddServiceMedicalReviewMutation();
    const [activeTab, setActiveTab] = useState('basics');

    const doctorOptions = useMemo(() => toDoctorOptions(doctorsData), [doctorsData]);

    const defaultValues = {
        name: initialData?.name || '',
        description: initialData?.description || '',
        category_id: initialData?.category_id || '',
        duration: initialData?.duration?.toString() || '',
        base_price: initialData?.base_price != null ? String(initialData.base_price) : '',
        selling_price:
            initialData?.selling_price != null
                ? String(initialData.selling_price)
                : initialData?.price != null
                  ? String(initialData.price)
                  : '',
        fees: initialData?.fees || [],
        content_blocks: initialData?.content_blocks || [],
        image_url: initialData?.image_url || '',
        is_active: initialData?.is_active ?? true,
        doctor_ids: [],
        slug: initialData?.slug || '',
        headline: initialData?.headline || '',
        intro: initialData?.intro || '',
        seo_title: initialData?.seo_title || '',
        seo_description: initialData?.seo_description || '',
        keywords: initialData?.keywords || [],
        highlights: initialData?.highlights || [],
        gallery: initialData?.gallery || [],
        session_count: initialData?.session_count != null ? String(initialData.session_count) : '',
        sort_order: initialData?.sort_order != null ? String(initialData.sort_order) : '',
        faqs: (initialData?.faqs || []).map(({ question, answer }) => ({ question, answer })),
        is_published: initialData?.is_published ?? false,
        is_bookable_online: initialData?.is_bookable_online ?? true,
        prepay_required: initialData?.prepay_required ?? false,
        // The API sends the rate as a decimal string such as "18.00".
        gst_rate: initialData?.gst_rate != null ? String(Number(initialData.gst_rate)) : 'none',
        sac_code: initialData?.sac_code || '',
        is_tax_inclusive: initialData?.is_tax_inclusive ?? false,
    };

    const methods = useForm({
        resolver: zodResolver(serviceSchema),
        defaultValues,
    });
    useUnsavedChangesGuard(methods.formState.isDirty);

    const {
        formState: { isSubmitting, errors, submitCount },
        watch,
        setValue,
    } = methods;

    const [nameValue, slugValue, descriptionValue, categoryId] = watch([
        'name', 'slug', 'description', 'category_id',
    ]);
    const allValues = watch();
    const selectedDoctorIds = allValues.doctor_ids || [];
    const selectedCategory = (categories || []).find(
        (c) => String(c.id) === String(categoryId || initialData?.category_id)
    );
    const categoryName = selectedCategory?.name || initialData?.category?.name || '';

    const { isAuto } = useCatalogAutofill({
        methods,
        inputs: {
            name: nameValue,
            description: descriptionValue,
            intro: allValues.intro,
            category_name: categoryName,
            exclude_id: serviceId,
        },
        fillable: serviceId ? SERVICE_FILLABLE_ON_EDIT : SERVICE_FILLABLE_ON_CREATE,
        suggest: suggestServicePage,
    });

    const errorCounts = tabErrorCounts(errors);
    const checklist = publishChecklist(allValues);
    const missingForPublish = checklist.filter((item) => !item.ok).length;
    const isPublished = Boolean(allValues.is_published);

    // After a failed save, open the first tab that has a problem.
    useEffect(() => {
        if (!submitCount) return;
        const firstBad = SERVICE_TABS.find((tab) => tabErrorCounts(errors)[tab.key]);
        if (firstBad) setActiveTab(firstBad.key);
        // Only on submit attempts; `errors` is read at that moment.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [submitCount]);

    const handleSelectAllDoctors = () => {
        setValue(
            'doctor_ids',
            doctorOptions.map((d) => String(d.id)),
            { shouldDirty: true }
        );
    };

    const handleClearDoctors = () => {
        setValue('doctor_ids', [], { shouldDirty: true });
    };

    // Images upload as soon as they are picked; the form only stores the returned URL.
    const uploadImage = useCallback(
        async (file, folder) => {
            const { url } = await uploadCatalogImage({ file, folder }).unwrap();
            return url;
        },
        [uploadCatalogImage]
    );

    const handleCoverFileSelect = async (file) => {
        if (!file) {
            setValue('image_url', '', { shouldDirty: true });
            return;
        }
        try {
            const url = await uploadImage(file, 'service-images');
            setValue('image_url', url, { shouldDirty: true });
        } catch (error) {
            toast.error(error?.data?.detail || 'Failed to upload image');
        }
    };

    const uploadGalleryImage = useCallback((file) => uploadImage(file, 'service-gallery'), [uploadImage]);

    const handleSubmit = async (data) => {
        const sellingPrice = data.selling_price
            ? Number(data.selling_price)
            : null;

        const formattedData = {
            ...data,
            duration: data.duration ? Number(data.duration) : null,
            base_price: data.base_price ? Number(data.base_price) : undefined,
            selling_price: sellingPrice,
            price: sellingPrice,
            fees: (data.fees || []).map((fee) => ({
                name: fee.name,
                amount: Number(fee.amount) || 0,
            })),
            content_blocks: (data.content_blocks || []).map((block, index) => ({
                title: block.title,
                type: block.type,
                body: block.type === 'text' ? block.body || '' : undefined,
                items: block.type === 'list' ? block.items || [] : [],
                sort_order: block.sort_order ?? index,
            })),
            slug: blankToNull(data.slug) ?? undefined,
            headline: blankToNull(data.headline),
            intro: blankToNull(data.intro),
            seo_title: blankToNull(data.seo_title),
            seo_description: blankToNull(data.seo_description),
            keywords: cleanList(data.keywords),
            highlights: cleanList(data.highlights),
            gallery: cleanList(data.gallery),
            gst_rate: data.gst_rate === 'none' ? null : Number(data.gst_rate),
            sac_code: blankToNull(data.sac_code),
            session_count: data.session_count === '' || data.session_count == null ? null : Number(data.session_count),
            sort_order: data.sort_order === '' || data.sort_order == null ? undefined : Number(data.sort_order),
            faqs: (data.faqs || [])
                .map((faq) => ({ question: faq.question.trim(), answer: faq.answer.trim() }))
                .filter((faq) => faq.question && faq.answer),
        };

        if (canAssignDoctors && Array.isArray(data.doctor_ids) && data.doctor_ids.length > 0) {
            formattedData.doctor_ids = data.doctor_ids.map(String);
        } else {
            delete formattedData.doctor_ids;
        }

        await onSubmit(formattedData, methods);
    };

    const handleRecordReview = async (review) => {
        try {
            await addMedicalReview({ id: serviceId, ...review }).unwrap();
            toast.success('Medical review recorded');
        } catch (error) {
            toast.error(error?.data?.detail || 'Could not record review');
            throw error;
        }
    };

    const reviewerOptions = doctorOptions.map((d) => ({ value: d.id, label: d.label }));
    const pagePath = `services/${selectedCategory?.slug || 'category'}/${slugValue || initialData?.slug || 'slug'}`;
    const canViewCategories = hasPermission(authUser, PERMISSIONS.CATEGORY_READ_ANY);
    const canViewAppointments = canReadAppointments(authUser);
    const relatedItems = [
        ...(canViewCategories
            ? [{
                  label: serviceId ? categoryName || 'Category' : 'Manage categories',
                  href: '/services/categories',
                  meta: serviceId ? 'Category' : 'Categories',
              }]
            : []),
        ...(serviceId && canViewAppointments
            ? [{ label: 'Appointments for this service', href: `/appointments?service_id=${serviceId}`, meta: 'List' }]
            : []),
        ...(serviceId ? [{ label: 'All services', href: '/services', meta: 'List' }] : []),
    ];

    const visibleTabs = SERVICE_TABS.filter((tab) => tab.key !== 'doctors' || canAssignDoctors || serviceId);

    const tabContent = {
        basics: (
            <BasicsTab
                categories={categories}
                isUploadingCover={isUploadingCover}
                onCoverSelect={handleCoverFileSelect}
            />
        ),
        pricing: <PricingTab />,
        content: <ContentTab isAuto={isAuto} uploadGalleryImage={uploadGalleryImage} />,
        seo: (
            <SeoTab
                isEdit={Boolean(serviceId)}
                pagePath={pagePath}
                nameValue={nameValue}
                descriptionValue={descriptionValue}
                isAuto={isAuto}
            />
        ),
        visibility: <VisibilityTab onJump={setActiveTab} />,
        doctors: (
            <DoctorsTab
                canAssignDoctors={canAssignDoctors}
                serviceId={serviceId}
                doctorOptions={doctorOptions}
                reviewerOptions={reviewerOptions}
                initialMedicalReview={initialData?.medical_review}
                onRecordReview={handleRecordReview}
                isRecordingReview={isRecordingReview}
                selectedDoctorIds={selectedDoctorIds}
                onSelectAll={handleSelectAllDoctors}
                onClear={handleClearDoctors}
            />
        ),
    };

    const readyText = isReadyToPublish(allValues)
        ? 'Ready to publish'
        : `${missingForPublish} item${missingForPublish === 1 ? '' : 's'} to publish`;
    const errorCount = Object.keys(errors).length;

    return (
        <FormPageLayout title={title} breadcrumbs={breadcrumbs} cancelHref={cancelHref}>
            <Form methods={methods} onSubmit={handleSubmit}>
                <FormCompactCard
                    footer={(
                        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p
                                className={`text-xs ${isPublished && missingForPublish ? 'text-warning-700' : 'text-gray-500'}`}
                                role="status"
                            >
                                {isPublished && missingForPublish ? `Published but incomplete · ${readyText}` : readyText}
                                {errorCount > 0 && ` · ${errorCount} field${errorCount === 1 ? '' : 's'} need attention`}
                            </p>
                            <FormActions inline>
                                <Button
                                    color="primary"
                                    type="submit"
                                    isLoading={isLoading || isSubmitting}
                                    startContent={!isLoading && !isSubmitting && <Save className="w-4 h-4" />}
                                    className="w-full sm:w-auto"
                                >
                                    {submitLabel}
                                </Button>
                            </FormActions>
                        </div>
                    )}
                >
                    <RelatedLinks title="Related" items={relatedItems} />
                    <FormDivider />

                    <Tabs
                        aria-label="Service sections"
                        selectedKey={activeTab}
                        onSelectionChange={(key) => setActiveTab(String(key))}
                        variant="underlined"
                        fullWidth
                        classNames={{
                            tabList: 'max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                            tab: 'shrink-0 whitespace-nowrap min-h-11 px-3',
                        }}
                    >
                        {visibleTabs.map((tab) => (
                            <Tab
                                key={tab.key}
                                title={<TabTitle label={tab.label} errorCount={errorCounts[tab.key] || 0} />}
                            >
                                <div className="pt-3">{tabContent[tab.key]}</div>
                            </Tab>
                        ))}
                    </Tabs>
                </FormCompactCard>
            </Form>
        </FormPageLayout>
    );
}
