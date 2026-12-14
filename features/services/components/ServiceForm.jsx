'use client';

import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import { useMemo, useState } from 'react';
import { Save } from '@/lib/icons';
import { Button, OptionLabel, SelectItem } from '@/lib/heroui';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';

import {
    useGetCategoriesQuery,
    useUploadServiceImageMutation,
    useGetDoctorsQuery,
    useAddServiceMedicalReviewMutation,
} from '@/redux/services/api';
import { serviceSchema } from '@/lib/validation';
import { Form } from '@/components/ui/Form';
import {
    FormInput,
    FormTextarea,
    FormSelect,
    FormSwitchRow,
    FormRow,
    FormDivider,
    FormTagInput,
} from '@/components/ui/FormFields';
import {
    FormPageLayout,
    FormSectionCard,
    FormActions,
    FormCompactCard,
    FormFileUpload,
    FormRepeater,
    RelatedLinks,
    Alert,
    SeoSnippetPreview,
    lengthHint,
    MedicalReviewPanel,
} from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { doctorOptions as toDoctorOptions } from '@/utils/pickerOptions';

const FEE_FIELDS = [
    { key: 'name', label: 'Charge name', type: 'text', required: true },
    { key: 'amount', label: 'Amount', type: 'number', min: 0 },
];

const CONTENT_BLOCK_FIELDS = [
    {
        key: 'title',
        label: 'Title',
        type: 'text',
        required: true,
    },
    {
        key: 'type',
        label: 'Type',
        type: 'select',
        options: [
            { value: 'text', label: 'Text' },
            { value: 'list', label: 'List' },
        ],
    },
    {
        key: 'body',
        label: 'Content',
        type: 'textarea',
        fullWidth: true,
        showWhen: (item) => item.type === 'text',
    },
    {
        key: 'items',
        label: 'List items',
        type: 'tags',
        fullWidth: true,
        showWhen: (item) => item.type === 'list',
    },
];

const FAQ_FIELDS = [
    { key: 'question', label: 'Question', type: 'text', required: true, fullWidth: true },
    { key: 'answer', label: 'Answer', type: 'textarea', required: true, fullWidth: true },
];

const SEO_TITLE_MAX = 60;
const SEO_DESCRIPTION_MAX = 160;

const blankToNull = (value) => {
    const trimmed = typeof value === 'string' ? value.trim() : value;
    return trimmed === '' || trimmed === undefined ? null : trimmed;
};
const cleanList = (items) => (items || []).map((v) => String(v).trim()).filter(Boolean);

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
    const [uploadServiceImage] = useUploadServiceImageMutation();
    const [addMedicalReview, { isLoading: isRecordingReview }] = useAddServiceMedicalReviewMutation();
    const [pendingImageFile, setPendingImageFile] = useState(null);

    const doctorOptions = useMemo(() => toDoctorOptions(doctorsData), [doctorsData]);

    const defaultValues = {
        name: initialData?.name || '',
        description: initialData?.description || '',
        category_id: initialData?.category_id || '',
        duration: initialData?.duration?.toString() || '',
        base_price:
            initialData?.base_price != null
                ? String(initialData.base_price)
                : '',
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
    };

    const methods = useForm({
        resolver: zodResolver(serviceSchema),
        defaultValues,
    });
    useUnsavedChangesGuard(methods.formState.isDirty);

    const {
        control,
        formState: { isSubmitting },
        setValue,
        watch,
    } = methods;

    const selectedDoctorIds = watch('doctor_ids') || [];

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

    const handleImageFileSelect = async (file) => {
        setPendingImageFile(file);

        if (!file) {
            methods.setValue('image_url', '');
            return;
        }

        if (serviceId) {
            try {
                const formData = new FormData();
                formData.append('file', file);
                const result = await uploadServiceImage({
                    id: serviceId,
                    formData,
                }).unwrap();
                methods.setValue('image_url', result.image_url || '');
                setPendingImageFile(null);
                toast.success('Image uploaded');
            } catch (error) {
                toast.error(error?.data?.detail || 'Failed to upload image');
            }
        }
    };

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

        await onSubmit(formattedData, methods, { pendingImageFile });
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

    const [nameValue, slugValue, seoTitle, seoDescription, descriptionValue, isPublished] = watch([
        'name', 'slug', 'seo_title', 'seo_description', 'description', 'is_published',
    ]);
    const reviewerOptions = doctorOptions.map((d) => ({ value: d.id, label: d.label }));

    const categoryId = watch('category_id') || initialData?.category_id;
    const selectedCategory = (categories || []).find((c) => String(c.id) === String(categoryId));
    const pagePath = `services/${selectedCategory?.slug || 'category'}/${slugValue || initialData?.slug || 'slug'}`;
    const categoryName =
        selectedCategory?.name ||
        initialData?.category?.name ||
        'Category';
    const relatedItems = serviceId
        ? [
              {
                  label: categoryName,
                  href: '/services/categories',
                  meta: 'Category',
              },
              {
                  label: 'All services',
                  href: '/services',
                  meta: 'List',
              },
          ]
        : [
              {
                  label: 'Manage categories',
                  href: '/services/categories',
                  meta: 'Categories',
              },
          ];

    return (
        <FormPageLayout
            title={title}
            breadcrumbs={breadcrumbs}
            cancelHref={cancelHref}
        >
            <Form methods={methods} onSubmit={handleSubmit}>
                <FormCompactCard
                    footer={(
                        <FormActions inline>
                            <Button
                                color="primary"
                                type="submit"
                                isLoading={isLoading || isSubmitting}
                                startContent={
                                    !isLoading && !isSubmitting && (
                                        <Save className="w-4 h-4" />
                                    )
                                }
                                className="w-full sm:w-auto"
                            >
                                {submitLabel}
                            </Button>
                        </FormActions>
                    )}
                >
                    <RelatedLinks title="Related" items={relatedItems} />

                    <FormDivider />

                    <FormSectionCard embedded title="Service Details">
                        <div className="flex flex-col sm:flex-row gap-3">
                            <Controller
                                name="image_url"
                                control={control}
                                render={({ field }) => (
                                    <FormFileUpload
                                        compact
                                        label="Image"
                                        description="PNG, JPEG, WebP · 5MB"
                                        accept="image/*"
                                        value={field.value}
                                        onChange={field.onChange}
                                        onFileSelect={handleImageFileSelect}
                                        className="sm:w-48 shrink-0"
                                    />
                                )}
                            />

                            <div className="flex-1 min-w-0 space-y-3">
                                <FormRow columns={2}>
                                    <FormInput
                                        name="name"
                                        label="Service Name"
                                        placeholder="Enter service name"
                                        isRequired
                                        className="sm:col-span-1"
                                    />
                                    <FormSelect
                                        name="category_id"
                                        label="Category"
                                        placeholder="Select category"
                                        isRequired
                                    >
                                        {(categories || []).map((cat) => (
                                            <SelectItem key={cat.id} value={cat.id}>
                                                {cat.name}
                                            </SelectItem>
                                        ))}
                                    </FormSelect>
                                </FormRow>

                                <FormRow columns={3}>
                                    <FormInput
                                        name="duration"
                                        label="Duration (min)"
                                        type="number"
                                        placeholder="30"
                                        isRequired
                                    />
                                    <FormInput
                                        name="base_price"
                                        label="Base price"
                                        type="number"
                                        placeholder="MRP"
                                    />
                                    <FormInput
                                        name="selling_price"
                                        label="Selling price"
                                        type="number"
                                        placeholder="Price"
                                        isRequired
                                    />
                                </FormRow>
                            </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-gray-100">
                            <FormRepeater
                                name="fees"
                                label="Additional charges"
                                emptyItem={{ name: '', amount: 0 }}
                                fields={FEE_FIELDS}
                                addLabel="Add charge"
                                compact
                                inline
                            />
                        </div>
                    </FormSectionCard>

                    <FormDivider />

                    <FormSectionCard embedded title="Description">
                        <FormTextarea
                            name="description"
                            label="Description"
                            placeholder="Brief overview for customers"
                            minRows={2}
                        />

                        <div className="mt-3 pt-3 border-t border-gray-100">
                            <FormRepeater
                                name="content_blocks"
                                label="Content sections"
                                description="Pre-care, post-care, steps, FAQs"
                                emptyItem={{
                                    title: '',
                                    type: 'text',
                                    body: '',
                                    items: [],
                                    sort_order: 0,
                                }}
                                fields={CONTENT_BLOCK_FIELDS}
                                addLabel="Add section"
                                compact
                                reorderable
                            />
                        </div>
                    </FormSectionCard>

                    <FormDivider />

                    <FormSectionCard embedded title="Public page">
                        <FormRow columns={2}>
                            <FormInput
                                name="slug"
                                label="URL slug"
                                placeholder={serviceId ? '' : 'Generated from the name'}
                                description={`aetlier.com/${pagePath} · changing it breaks existing links`}
                            />
                            <FormInput
                                name="headline"
                                label="Page heading (H1)"
                                placeholder={nameValue ? `${nameValue} in Gurugram` : 'e.g. Hydra Facial in Gurugram'}
                            />
                        </FormRow>
                        <div className="mt-3">
                            <FormTextarea
                                name="intro"
                                label="Intro paragraph"
                                placeholder="Two or three sentences under the heading: who it is for and what to expect."
                                minRows={3}
                            />
                        </div>
                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <FormTagInput name="highlights" label="Key benefits (bullets)" placeholder="e.g. No downtime — press Enter" />
                            <FormRow columns={2}>
                                <FormInput
                                    name="session_count"
                                    label="Typical sessions"
                                    type="number"
                                    placeholder="e.g. 6"
                                />
                                <FormInput
                                    name="sort_order"
                                    label="Sort order"
                                    type="number"
                                    placeholder="0"
                                    description="Lower shows first"
                                />
                            </FormRow>
                        </div>
                        <div className="mt-3">
                            <FormTagInput name="gallery" label="Extra image URLs" placeholder="https://… — press Enter" />
                        </div>
                    </FormSectionCard>

                    <FormDivider />

                    <FormSectionCard embedded title="FAQs" description="Shown on the page and as FAQ rich results in Google.">
                        <FormRepeater
                            name="faqs"
                            label="Questions"
                            emptyItem={{ question: '', answer: '' }}
                            fields={FAQ_FIELDS}
                            addLabel="Add FAQ"
                            compact
                            reorderable
                        />
                    </FormSectionCard>

                    <FormDivider />

                    <FormSectionCard embedded title="Search engine listing">
                        <div className="space-y-3">
                            <FormInput
                                name="seo_title"
                                label="SEO title"
                                description={lengthHint(seoTitle, SEO_TITLE_MAX, 'Hydra Facial in Gurugram | Aetlier Clinic')}
                            />
                            <FormTextarea
                                name="seo_description"
                                label="Meta description"
                                minRows={2}
                                description={lengthHint(seoDescription, SEO_DESCRIPTION_MAX)}
                            />
                            <FormTagInput name="keywords" label="Target keywords" placeholder="e.g. hydra facial gurgaon — press Enter" />
                            <SeoSnippetPreview
                                title={seoTitle || nameValue}
                                description={seoDescription || descriptionValue}
                                path={pagePath}
                            />
                        </div>
                    </FormSectionCard>

                    <FormDivider />

                    <FormSectionCard embedded title="Visibility & online sales">
                        {!isPublished && initialData?.publish_blockers?.length > 0 && (
                            <Alert
                                variant="warning"
                                compact
                                className="mb-3"
                                message={`Before publishing, add: ${initialData.publish_blockers.join(', ')}.`}
                            />
                        )}
                        <div className="space-y-2">
                            <FormSwitchRow
                                name="is_active"
                                label="Active"
                                description="Available for booking (admin and app)"
                            />
                            <FormSwitchRow
                                name="is_published"
                                label="Published on website"
                                description="Shows the page on aetlier.com and in search results"
                            />
                            <FormSwitchRow
                                name="is_bookable_online"
                                label="Bookable online"
                                description="Customers can pick a slot and buy on the website"
                            />
                            <FormSwitchRow
                                name="prepay_required"
                                label="Prepayment required"
                                description="Hide “pay at clinic”; the slot is confirmed only after online payment"
                            />
                        </div>
                    </FormSectionCard>

                    {serviceId && (
                        <>
                            <FormDivider />
                            <FormSectionCard
                                embedded
                                title="Medical review"
                                description="A doctor signs off the page content; shown as “Medically reviewed by” (E-E-A-T)."
                            >
                                <MedicalReviewPanel
                                    review={initialData?.medical_review}
                                    doctorOptions={reviewerOptions}
                                    onRecord={handleRecordReview}
                                    isLoading={isRecordingReview}
                                />
                            </FormSectionCard>
                        </>
                    )}

                    {canAssignDoctors && (
                        <>
                            <FormDivider />
                            <FormSectionCard
                                embedded
                                title="Assign to doctors"
                                description={
                                    serviceId
                                        ? 'Add this service to selected doctors (merge). To remove, edit the doctor’s services list. Online Consultation is online-only; other services default to in-clinic.'
                                        : 'Optionally attach this service to one or more doctors on create. Online Consultation is online-only; other services default to in-clinic. Set each doctor’s consultation fee on their profile.'
                                }
                            >
                                <div className="flex flex-wrap gap-2 mb-3">
                                    <Button
                                        size="sm"
                                        variant="flat"
                                        onPress={handleSelectAllDoctors}
                                        isDisabled={doctorOptions.length === 0}
                                    >
                                        Select all
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="light"
                                        onPress={handleClearDoctors}
                                        isDisabled={selectedDoctorIds.length === 0}
                                    >
                                        Clear
                                    </Button>
                                    <span className="text-xs text-gray-500 self-center">
                                        {selectedDoctorIds.length} selected
                                    </span>
                                </div>
                                <FormSelect
                                    name="doctor_ids"
                                    label="Doctors"
                                    placeholder="Select doctors"
                                    selectionMode="multiple"
                                    description="Requires doctor.update.any"
                                >
                                    {doctorOptions.map((doc) => (
                                        <SelectItem key={doc.id} value={doc.id} textValue={doc.label}>
                                            <OptionLabel item={doc} withImage />
                                        </SelectItem>
                                    ))}
                                </FormSelect>
                            </FormSectionCard>
                        </>
                    )}
                </FormCompactCard>
            </Form>
        </FormPageLayout>
    );
}
