'use client';

import { useState } from 'react';
import { CreateNewButton } from '@/features/quick-create/QuickCreate';
import { useFormContext, useWatch, Controller } from 'react-hook-form';
import { Button, OptionLabel, SelectItem } from '@/lib/heroui';
import { CheckCircle, Circle, Lock } from '@/lib/icons';
import {
    FormInput,
    FormTextarea,
    FormSelect,
    FormSwitchRow,
    FormRow,
    FormTagInput,
} from '@/components/ui/FormFields';
import {
    FormSectionCard,
    FormFileUpload,
    FormImageGallery,
    FormRepeater,
    MedicalReviewPanel,
    SeoSnippetPreview,
    lengthHint,
} from '@/components/ui';
import { publishChecklist } from './serviceFormTabs';

const GST_RATE_OPTIONS = [
    { value: 'none', label: 'Not set' },
    ...['0', '5', '12', '18'].map((rate) => ({ value: rate, label: `${rate}%` })),
];

export const FEE_FIELDS = [
    { key: 'name', label: 'Charge name', type: 'text', required: true },
    { key: 'amount', label: 'Amount', type: 'number', min: 0 },
];

export const CONTENT_BLOCK_FIELDS = [
    { key: 'title', label: 'Title', type: 'text', required: true },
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

export const FAQ_FIELDS = [
    { key: 'question', label: 'Question', type: 'text', required: true, fullWidth: true },
    { key: 'answer', label: 'Answer', type: 'textarea', required: true, fullWidth: true },
];

export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 160;
const AUTO_NOTE = 'Auto-filled from the name. Edit to use your own wording.';

/** Field help text, prefixed with the auto-fill note while the value is still a suggestion. */
const withAuto = (text, auto) => (auto ? `${AUTO_NOTE} ${text || ''}`.trim() : text);

function Hint({ children }) {
    return <p className="text-xs text-gray-500 mt-1">{children}</p>;
}

/* ------------------------------------------------------------------ Basics */

export function BasicsTab({ categories, isUploadingCover, onCoverSelect }) {
    const { control, setValue } = useFormContext();
    return (
        <FormSectionCard embedded title="Service details" description="The essentials. Name, category, duration and the price are all that is needed to book.">
            <div className="flex flex-col sm:flex-row gap-4">
                <Controller
                    name="image_url"
                    control={control}
                    render={({ field }) => (
                        <FormFileUpload
                            compact
                            label="Cover image"
                            description="PNG, JPEG, WebP · 5MB"
                            accept="image/*"
                            value={field.value}
                            onChange={field.onChange}
                            onFileSelect={onCoverSelect}
                            disabled={isUploadingCover}
                            className="sm:w-48 shrink-0"
                        />
                    )}
                />
                <div className="flex-1 min-w-0 space-y-3">
                    <FormInput name="name" label="Service name" placeholder="e.g. Hydra Facial" isRequired />
                    <FormRow columns={2}>
                        <div className="flex flex-col gap-1">
                        <FormSelect name="category_id" label="Category" placeholder="Select a category" isRequired>
                            {(categories || []).map((cat) => (
                                <SelectItem key={cat.id} value={cat.id}>
                                    {cat.name}
                                </SelectItem>
                            ))}
                        </FormSelect>
                        <CreateNewButton type="serviceCategory" onCreated={(c) => setValue('category_id', String(c.id), { shouldDirty: true, shouldValidate: true })} />
                        </div>
                        <FormInput
                            name="duration"
                            label="Duration (minutes)"
                            type="number"
                            placeholder="30"
                            isRequired
                        />
                    </FormRow>
                </div>
            </div>
            <div className="mt-4">
                <FormTextarea
                    name="description"
                    label="Short description"
                    placeholder="e.g. A gentle facial that cleanses and hydrates in one session."
                    minRows={2}
                    description="Shown on the service card. Used for SEO when no intro is set."
                />
            </div>
            <div className="mt-3">
                <FormSwitchRow
                    name="is_active"
                    label="Active"
                    description="Available for booking in the admin and the app. Turn off to retire a service without deleting it."
                />
            </div>
        </FormSectionCard>
    );
}

/* ----------------------------------------------------------------- Pricing */

export function PricingTab() {
    const [basePrice, sellingPrice] = useWatch({ name: ['base_price', 'selling_price'] });
    const base = Number(basePrice);
    const selling = Number(sellingPrice);
    const discount =
        base > 0 && selling > 0 && base > selling ? Math.round(((base - selling) / base) * 100) : null;

    return (
        <FormSectionCard embedded title="Pricing" description="Enter the MRP (base) and what the customer pays per session (selling price).">
            <FormRow columns={2}>
                <FormInput
                    name="base_price"
                    label="Base price (MRP)"
                    type="number"
                    placeholder="e.g. 3000"
                    startContent={<span className="text-sm text-gray-500">₹</span>}
                    description="Shown struck through when higher than the selling price"
                />
                <FormInput
                    name="selling_price"
                    label="Selling price"
                    type="number"
                    placeholder="e.g. 2499"
                    isRequired
                    startContent={<span className="text-sm text-gray-500">₹</span>}
                    description={discount ? `${discount}% off the MRP` : 'Price per session'}
                />
            </FormRow>
            <div className="mt-4 pt-3 border-t border-gray-100">
                <FormRepeater
                    name="fees"
                    label="Additional charges"
                    description="Added on top of the session price (e.g. consumables)."
                    emptyItem={{ name: '', amount: 0 }}
                    fields={FEE_FIELDS}
                    addLabel="Add charge"
                    compact
                    inline
                />
            </div>
            <div className="mt-4 pt-3 border-t border-gray-100 space-y-3">
                <FormRow columns={2}>
                    <FormSelect name="gst_rate" label="GST rate" description="Leave unset if invoices should not split GST for this service.">
                        {GST_RATE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                        ))}
                    </FormSelect>
                    <FormInput name="sac_code" label="SAC code" placeholder="e.g. 999312" maxLength={16} />
                </FormRow>
                <FormSwitchRow
                    name="is_tax_inclusive"
                    label="Prices include GST"
                    description="Turn off if GST is added on top of the selling price."
                />
            </div>
        </FormSectionCard>
    );
}

/* ----------------------------------------------------------- Page content */

export function ContentTab({ isAuto, uploadGalleryImage }) {
    const [intro] = useWatch({ name: ['intro'] });
    const introLength = (intro || '').length;
    return (
        <FormSectionCard
            embedded
            title="Page content"
            description="What the public service page shows. Everything here is optional, but a published page needs an intro."
        >
            <FormInput
                name="headline"
                label="Page heading (H1)"
                placeholder="e.g. Hydra Facial in Gurugram"
                description={withAuto('Shown as the main heading of the page.', isAuto('headline'))}
            />
            <div className="mt-3">
                <FormTextarea
                    name="intro"
                    label="Intro paragraph"
                    placeholder="Two or three sentences: who it is for and what to expect."
                    minRows={3}
                    description={`${introLength}/3000 · required to publish`}
                />
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormTagInput name="highlights" label="Key benefits" placeholder="e.g. No downtime — press Enter" />
                <FormInput
                    name="session_count"
                    label="Typical number of sessions"
                    type="number"
                    placeholder="e.g. 6"
                    description="Shown as a course hint, e.g. “usually 6 sessions”"
                />
            </div>
            <div className="mt-4">
                <Controller
                    name="gallery"
                    render={({ field }) => (
                        <FormImageGallery
                            label="Photos"
                            description="The first photo is the cover on the public page."
                            value={field.value}
                            onChange={field.onChange}
                            onUpload={uploadGalleryImage}
                        />
                    )}
                />
            </div>
            <div className="mt-4 pt-3 border-t border-gray-100">
                <FormRepeater
                    name="content_blocks"
                    label="Sections"
                    description="Pre-care, post-care, steps. Each becomes a titled block on the page."
                    emptyItem={{ title: '', type: 'text', body: '', items: [], sort_order: 0 }}
                    fields={CONTENT_BLOCK_FIELDS}
                    addLabel="Add section"
                    compact
                    reorderable
                />
            </div>
            <div className="mt-4 pt-3 border-t border-gray-100">
                <FormRepeater
                    name="faqs"
                    label="FAQs"
                    description="Shown on the page and as FAQ rich results in Google."
                    emptyItem={{ question: '', answer: '' }}
                    fields={FAQ_FIELDS}
                    addLabel="Add FAQ"
                    compact
                    reorderable
                />
            </div>
        </FormSectionCard>
    );
}

/* ------------------------------------------------------------------- SEO */

export function SeoTab({ isEdit, pagePath, nameValue, descriptionValue, isAuto }) {
    const [slugValue, seoTitle, seoDescription, headline] = useWatch({
        name: ['slug', 'seo_title', 'seo_description', 'headline'],
    });
    const [slugUnlocked, setSlugUnlocked] = useState(!isEdit);

    return (
        <FormSectionCard
            embedded
            title="Search & link"
            description="How the page appears on Google and where it lives on the website."
        >
            <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                    <div className="flex-1 min-w-0">
                        <FormInput
                            name="slug"
                            label="Web address (slug)"
                            placeholder={isEdit ? '' : 'Filled from the name'}
                            isDisabled={!slugUnlocked}
                            description={
                                isEdit && !slugUnlocked
                                    ? `Live at aetlier.com/${pagePath}. Changing it breaks existing links.`
                                    : `aetlier.com/${pagePath} · ${slugValue ? 'lowercase, hyphens only' : 'auto-generated'}`
                            }
                        />
                    </div>
                    {isEdit && !slugUnlocked && (
                        <Button
                            variant="flat"
                            size="sm"
                            className="min-h-11 w-full sm:w-auto sm:min-h-9"
                            startContent={<Lock className="w-3.5 h-3.5" />}
                            onPress={() => setSlugUnlocked(true)}
                        >
                            Change URL
                        </Button>
                    )}
                </div>

                <FormInput
                    name="seo_title"
                    label="SEO title"
                    description={withAuto(lengthHint(seoTitle, SEO_TITLE_MAX, `${headline || nameValue || 'Hydra Facial'} | Aetlier Clinic`), isAuto('seo_title'))}
                />
                <FormTextarea
                    name="seo_description"
                    label="Meta description"
                    minRows={2}
                    description={withAuto(lengthHint(seoDescription, SEO_DESCRIPTION_MAX), isAuto('seo_description'))}
                />
                <FormTagInput name="keywords" label="Search keywords" placeholder="e.g. hydra facial gurugram — press Enter" />
                {isAuto('keywords') && <Hint>{AUTO_NOTE}</Hint>}
                <SeoSnippetPreview
                    title={seoTitle || nameValue}
                    description={seoDescription || descriptionValue}
                    path={pagePath}
                />
            </div>
        </FormSectionCard>
    );
}

/* ------------------------------------------------------------ Visibility */

export function VisibilityTab({ onJump }) {
    const values = useWatch();
    const checklist = publishChecklist(values);
    const readyToPublish = checklist.every((item) => item.ok);
    const isPublished = Boolean(values.is_published);

    return (
        <div className="space-y-4">
            <FormSectionCard embedded title="Visibility" description="Control where this service appears.">
                <div className="space-y-2">
                    <FormSwitchRow
                        name="is_published"
                        label="Published on website"
                        description={
                            readyToPublish
                                ? 'Shows the page on aetlier.com and in search results.'
                                : 'Finish the checklist below before publishing.'
                        }
                    />
                    <FormSwitchRow
                        name="is_bookable_online"
                        label="Bookable online"
                        description="Customers can pick a slot and pay on the website."
                    />
                    <FormSwitchRow
                        name="prepay_required"
                        label="Prepayment required"
                        description="Hide “pay at clinic”; the slot is confirmed only after online payment."
                    />
                </div>
            </FormSectionCard>

            <FormSectionCard
                embedded
                title="Ready to publish"
                description={isPublished && !readyToPublish ? 'This page is published but incomplete. Fix the items below.' : 'Items the public page needs before it can go live.'}
            >
                <ul className="space-y-1.5">
                    {checklist.map((item) => (
                        <li key={item.key}>
                            <button
                                type="button"
                                onClick={() => onJump?.(item.tab)}
                                className="w-full min-h-11 flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-gray-50"
                            >
                                <span className="flex min-w-0 items-center gap-2 text-gray-800">
                                    {item.ok ? (
                                        <CheckCircle className="w-4 h-4 shrink-0 text-success-600" />
                                    ) : (
                                        <Circle className="w-4 h-4 shrink-0 text-gray-300" />
                                    )}
                                    {item.label}
                                </span>
                                {!item.ok && <span className="text-xs text-primary-600">Fix →</span>}
                            </button>
                        </li>
                    ))}
                </ul>
            </FormSectionCard>

            <FormSectionCard embedded title="Advanced">
                <FormInput
                    name="sort_order"
                    label="Display order"
                    type="number"
                    placeholder="0"
                    description="Lower numbers appear first in the service list."
                />
            </FormSectionCard>
        </div>
    );
}

/* --------------------------------------------------------- Doctors & review */

export function DoctorsTab({
    canAssignDoctors,
    serviceId,
    doctorOptions,
    reviewerOptions,
    initialMedicalReview,
    onRecordReview,
    isRecordingReview,
    selectedDoctorIds,
    onSelectAll,
    onClear,
}) {
    return (
        <div className="space-y-4">
            {serviceId && (
                <FormSectionCard
                    embedded
                    title="Medical review"
                    description="A doctor signs off the page content; shown as “Medically reviewed by” (E-E-A-T)."
                >
                    <MedicalReviewPanel
                        review={initialMedicalReview}
                        doctorOptions={reviewerOptions}
                        onRecord={onRecordReview}
                        isLoading={isRecordingReview}
                    />
                </FormSectionCard>
            )}

            {canAssignDoctors && (
                <FormSectionCard
                    embedded
                    title="Assign to doctors"
                    description={
                        serviceId
                            ? 'Add this service to selected doctors (merge). To remove, edit the doctor’s services list.'
                            : 'Optionally attach this service to doctors when it is created. Set each doctor’s fee on their profile.'
                    }
                >
                    <div className="flex flex-wrap gap-2 mb-3">
                        <Button size="sm" variant="flat" className="min-h-11 sm:min-h-9" onPress={onSelectAll} isDisabled={doctorOptions.length === 0}>
                            Select all
                        </Button>
                        <Button size="sm" variant="light" className="min-h-11 sm:min-h-9" onPress={onClear} isDisabled={selectedDoctorIds.length === 0}>
                            Clear
                        </Button>
                        <span className="text-xs text-gray-500 self-center">{selectedDoctorIds.length} selected</span>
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
            )}
        </div>
    );
}
