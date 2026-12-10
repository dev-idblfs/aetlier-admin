'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Button, Input, Textarea } from '@/lib/heroui';
import { Plus, Trash2 } from '@/lib/icons';
import { Alert, SectionCard, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { useGetCategoriesQuery, useGetDoctorsQuery } from '@/redux/services/api';
import {
    useAddDxMedicalReviewMutation,
    useCreateDxCatalogItemMutation,
    useGetDxCatalogItemsQuery,
    useGetDxSpecimenTypesQuery,
    useGetDxTagsQuery,
    useSetDxCatalogItemPublishedMutation,
    useUpdateDxCatalogItemMutation,
    useUploadDxCatalogImageMutation,
} from '@/redux/services/marketplaceApi';
import SimpleSelect from '../components/SimpleSelect';
import { CATALOG_ITEM_TYPES, CONTENT_BLOCK_KINDS, GENDER_ELIGIBILITY } from '../constants';
import { apiError, formatInstant, humanize, toOptions } from '../format';

const BLOCK_TITLES = {
    overview: 'What is this test?',
    why: 'Why is it done?',
    who: 'Who should take it?',
    results: 'Understanding your results',
    risks: 'Risks and limitations',
    preparation: 'How to prepare',
};
const EMPTY = {
    item_type: 'test', name: '', slug: '', category_id: '', specimen_type_id: '', short_description: '',
    fasting_hours: '', preparation: '', gender_eligibility: 'any', min_age: '', max_age: '',
    seo_title: '', seo_description: '', popularity_rank: '', aliases: '', tag_ids: [],
    parameters: [], component_ids: [], components: [], faqs: [], content_blocks: [],
};

const numOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const strOrNull = (v) => (typeof v === 'string' && v.trim() === '' ? null : v);

/** API item → editor state. */
const fromItem = (item) => ({
    ...EMPTY,
    item_type: item.item_type,
    name: item.name,
    slug: item.slug,
    category_id: item.category_id || '',
    specimen_type_id: item.specimen_type_id || '',
    short_description: item.short_description || '',
    fasting_hours: item.fasting_hours ?? '',
    preparation: item.preparation || '',
    gender_eligibility: item.gender_eligibility || 'any',
    min_age: item.min_age ?? '',
    max_age: item.max_age ?? '',
    seo_title: item.seo_title || '',
    seo_description: item.seo_description || '',
    popularity_rank: item.popularity_rank ?? '',
    aliases: (item.also_known_as || []).join(', '),
    tag_ids: (item.tags || []).map((t) => t.id),
    parameters: (item.parameters || []).map(({ name, unit, group_name }) => ({
        name, unit: unit || '', group_name: group_name || '', loinc_code: '',
    })),
    component_ids: item.component_ids || [],
    components: (item.included_tests || []).map((t) => ({ id: t.id, name: t.name })),
    faqs: (item.faqs || []).map(({ question, answer }) => ({ question, answer })),
    content_blocks: item.content_blocks || [],
});

/** Editor state → API payload (create or PATCH). */
const toPayload = (form, creating) => {
    const body = {
        name: form.name.trim(),
        slug: strOrNull(form.slug),
        category_id: form.category_id || null,
        specimen_type_id: form.specimen_type_id || null,
        short_description: strOrNull(form.short_description),
        fasting_hours: numOrNull(form.fasting_hours),
        preparation: strOrNull(form.preparation),
        gender_eligibility: form.gender_eligibility,
        min_age: numOrNull(form.min_age),
        max_age: numOrNull(form.max_age),
        seo_title: strOrNull(form.seo_title),
        seo_description: strOrNull(form.seo_description),
        popularity_rank: numOrNull(form.popularity_rank),
        aliases: form.aliases.split(',').map((a) => a.trim()).filter(Boolean),
        tag_ids: form.tag_ids,
        faqs: form.faqs.filter((f) => f.question.trim() && f.answer.trim()),
        content_blocks: form.content_blocks.filter((b) => b.title.trim() && b.body.trim()),
    };
    if (form.item_type === 'test') {
        body.parameters = form.parameters
            .filter((p) => p.name.trim())
            .map((p) => ({ name: p.name.trim(), unit: strOrNull(p.unit), group_name: strOrNull(p.group_name), loinc_code: strOrNull(p.loinc_code) }));
    } else {
        body.component_ids = form.component_ids;
    }
    if (creating) body.item_type = form.item_type;
    if (creating && !body.slug) delete body.slug;
    return body;
};

function RowList({ rows, onChange, render, makeEmpty, addLabel, disabled }) {
    return (
        <div className="space-y-3">
            {rows.map((row, index) => (
                <div key={index} className="flex gap-2 items-start">
                    <div className="flex-1 min-w-0">
                        {render(row, (patch) => onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r))))}
                    </div>
                    {!disabled && (
                        <Button isIconOnly size="sm" variant="light" color="danger" aria-label="Remove row"
                            onPress={() => onChange(rows.filter((_, i) => i !== index))}>
                            <Trash2 className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            ))}
            {!disabled && (
                <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />} onPress={() => onChange([...rows, makeEmpty()])}>
                    {addLabel}
                </Button>
            )}
        </div>
    );
}

export default function CatalogItemEditor({ item, canManage }) {
    const router = useRouter();
    const creating = !item;
    // Re-seed the form whenever a fresh item arrives from the API (adjust-state-on-prop-change pattern).
    const [form, setForm] = useState(() => (item ? fromItem(item) : EMPTY));
    const [seededFrom, setSeededFrom] = useState(item);
    if (item !== seededFrom) {
        setSeededFrom(item);
        setForm(item ? fromItem(item) : EMPTY);
    }
    const set = (key) => (value) => setForm((p) => ({ ...p, [key]: value }));
    const disabled = !canManage;

    const { data: categories = [] } = useGetCategoriesQuery({ type: 'LAB_TEST' });
    const { data: specimenTypes = [] } = useGetDxSpecimenTypesQuery();
    const { data: tags = [] } = useGetDxTagsQuery();
    const { data: doctors = [] } = useGetDoctorsQuery({ is_active: true }, { skip: creating });

    const [componentSearch, setComponentSearch] = useState('');
    const debouncedComponentSearch = useDebounce(componentSearch, 300);
    const { data: componentResults } = useGetDxCatalogItemsQuery(
        { q: debouncedComponentSearch, type: 'test', limit: 20 },
        { skip: form.item_type !== 'package' || !debouncedComponentSearch },
    );

    const [createItem, { isLoading: creatingItem }] = useCreateDxCatalogItemMutation();
    const [updateItem, { isLoading: updating }] = useUpdateDxCatalogItemMutation();
    const [setPublished, { isLoading: publishing }] = useSetDxCatalogItemPublishedMutation();
    const [addReview, { isLoading: reviewing }] = useAddDxMedicalReviewMutation();
    const [uploadImage, { isLoading: uploadingImage }] = useUploadDxCatalogImageMutation();

    const [reviewer, setReviewer] = useState('');
    const [reviewDue, setReviewDue] = useState('');

    const categoryList = Array.isArray(categories) ? categories : categories?.items || [];
    const doctorList = Array.isArray(doctors) ? doctors : doctors?.items || [];
    const tagsByType = useMemo(() => tags.reduce((acc, t) => {
        (acc[t.tag_type] = acc[t.tag_type] || []).push(t);
        return acc;
    }, {}), [tags]);

    const handleSave = async () => {
        try {
            if (creating) {
                const created = await createItem(toPayload(form, true)).unwrap();
                toast.success('Draft created — add content, then request medical review');
                router.replace(`/lab-catalog/${created.id}`);
            } else {
                await updateItem({ id: item.id, ...toPayload(form, false) }).unwrap();
                toast.success('Saved');
            }
        } catch (err) {
            toast.error(apiError(err, 'Could not save'));
        }
    };

    const handlePublish = async (published) => {
        try {
            await setPublished({ id: item.id, published }).unwrap();
            toast.success(published ? 'Published — the website refreshes within a minute' : 'Unpublished');
        } catch (err) {
            toast.error(apiError(err, 'Publish refused'));
        }
    };

    const handleReview = async () => {
        try {
            await addReview({ id: item.id, reviewer_user_id: reviewer, next_review_due_on: reviewDue || null }).unwrap();
            toast.success('Medical review recorded');
            setReviewer('');
        } catch (err) {
            toast.error(apiError(err, 'Could not record review'));
        }
    };

    const seoTitleLength = form.seo_title.length;
    const seoDescriptionLength = form.seo_description.length;

    return (
        <div className="space-y-6">
            {!creating && (
                <SectionCard
                    title="Publishing"
                    headerAction={<StatusBadge status={item.is_published ? 'published' : 'unpublished'} />}
                    description={item.is_published
                        ? `Live since ${formatInstant(item.published_at)}. Public page: /${item.item_type === 'package' ? 'health-packages' : 'lab-tests'}/${item.slug}`
                        : 'Drafts are invisible to customers and search engines.'}
                >
                    {item.publish_blockers?.length > 0 && (
                        <Alert variant="warning" title="Fix these before publishing">
                            <ul className="list-disc pl-5 text-sm space-y-1">
                                {item.publish_blockers.map((b) => <li key={b}>{b}</li>)}
                            </ul>
                        </Alert>
                    )}
                    {canManage && (
                        <div className="flex gap-2 mt-3">
                            {item.is_published ? (
                                <Button variant="flat" color="danger" isLoading={publishing} onPress={() => handlePublish(false)}>Unpublish</Button>
                            ) : (
                                <Button color="primary" isLoading={publishing} isDisabled={item.publish_blockers?.length > 0}
                                    onPress={() => handlePublish(true)}>
                                    Publish
                                </Button>
                            )}
                        </div>
                    )}
                </SectionCard>
            )}

            <SectionCard title="Basics">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {creating ? (
                        <SimpleSelect label="Type" value={form.item_type} options={toOptions(CATALOG_ITEM_TYPES)}
                            onChange={(v) => set('item_type')(v || 'test')} />
                    ) : (
                        <Input label="Type" value={humanize(form.item_type)} isDisabled />
                    )}
                    <Input label="Name" isRequired value={form.name} onValueChange={set('name')} isDisabled={disabled}
                        description="Customer-facing, e.g. “HbA1c (Glycated Haemoglobin)”" />
                    <Input label="URL slug" value={form.slug} onValueChange={set('slug')} isDisabled={disabled}
                        description="Leave empty to generate. Changing it later breaks indexed URLs." />
                    <Input label="Also known as" value={form.aliases} onValueChange={set('aliases')} isDisabled={disabled}
                        description="Comma separated — powers search and structured data" />
                    <SimpleSelect label="Category" value={form.category_id}
                        options={categoryList.map((c) => ({ value: c.id, label: c.name }))}
                        onChange={set('category_id')} isDisabled={disabled} placeholder="Lab test categories" />
                    <SimpleSelect label="Sample type" value={form.specimen_type_id}
                        options={specimenTypes.map((s) => ({ value: s.id, label: s.name }))}
                        onChange={set('specimen_type_id')} isDisabled={disabled} />
                    <Input label="Fasting (hours)" type="number" min="0" value={String(form.fasting_hours)}
                        onValueChange={set('fasting_hours')} isDisabled={disabled} description="Empty or 0 = no fasting" />
                    <SimpleSelect label="Who can take it" value={form.gender_eligibility} options={toOptions(GENDER_ELIGIBILITY)}
                        onChange={(v) => set('gender_eligibility')(v || 'any')} isDisabled={disabled} />
                    <Input label="Minimum age" type="number" min="0" value={String(form.min_age)} onValueChange={set('min_age')} isDisabled={disabled} />
                    <Input label="Maximum age" type="number" min="0" value={String(form.max_age)} onValueChange={set('max_age')} isDisabled={disabled} />
                    <Input label="Popularity rank" type="number" min="0" value={String(form.popularity_rank)}
                        onValueChange={set('popularity_rank')} isDisabled={disabled} description="Lower shows first in listings" />
                </div>
                <Textarea label="Short description" className="mt-4" minRows={2} value={form.short_description}
                    onValueChange={set('short_description')} isDisabled={disabled} description="One or two sentences for cards and listings" />
                <Textarea label="Preparation instructions" className="mt-4" minRows={2} value={form.preparation}
                    onValueChange={set('preparation')} isDisabled={disabled} />
                {!creating && canManage && (
                    <label className="mt-4 text-sm text-gray-600 flex items-center gap-2">
                        Image
                        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingImage}
                            onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                    await uploadImage({ id: item.id, file }).unwrap();
                                    toast.success('Image updated');
                                } catch (err) {
                                    toast.error(apiError(err, 'Upload failed'));
                                }
                            }} />
                    </label>
                )}
            </SectionCard>

            {form.item_type === 'test' ? (
                <SectionCard title="Parameters" description="What the report measures. Required before publishing.">
                    <RowList
                        rows={form.parameters}
                        onChange={set('parameters')}
                        disabled={disabled}
                        addLabel="Add parameter"
                        makeEmpty={() => ({ name: '', unit: '', group_name: '', loinc_code: '' })}
                        render={(row, patch) => (
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                <Input aria-label="Parameter name" placeholder="Name" value={row.name} onValueChange={(v) => patch({ name: v })} isDisabled={disabled} />
                                <Input aria-label="Unit" placeholder="Unit (e.g. %)" value={row.unit} onValueChange={(v) => patch({ unit: v })} isDisabled={disabled} />
                                <Input aria-label="Group" placeholder="Group (e.g. Lipids)" value={row.group_name} onValueChange={(v) => patch({ group_name: v })} isDisabled={disabled} />
                                <Input aria-label="LOINC" placeholder="LOINC (optional)" value={row.loinc_code} onValueChange={(v) => patch({ loinc_code: v })} isDisabled={disabled} />
                            </div>
                        )}
                    />
                </SectionCard>
            ) : (
                <SectionCard title="Included tests" description="Packages are built from master tests; the parameter count is computed.">
                    <ul className="space-y-1 mb-3">
                        {form.components.map((c) => (
                            <li key={c.id} className="flex items-center justify-between text-sm">
                                <span>{c.name}</span>
                                {!disabled && (
                                    <Button isIconOnly size="sm" variant="light" color="danger" aria-label={`Remove ${c.name}`}
                                        onPress={() => setForm((p) => ({
                                            ...p,
                                            component_ids: p.component_ids.filter((id) => id !== c.id),
                                            components: p.components.filter((x) => x.id !== c.id),
                                        }))}>
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                )}
                            </li>
                        ))}
                        {!form.components.length && <li className="text-sm text-gray-500">No tests yet.</li>}
                    </ul>
                    {!disabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Input placeholder="Search tests to add…" aria-label="Search tests" value={componentSearch} onValueChange={setComponentSearch} />
                            <SimpleSelect
                                aria-label="Add test"
                                placeholder="Pick a test"
                                value=""
                                options={(componentResults?.items || [])
                                    .filter((t) => !form.component_ids.includes(t.id))
                                    .map((t) => ({ value: t.id, label: t.name }))}
                                onChange={(id) => {
                                    const picked = componentResults?.items?.find((t) => t.id === id);
                                    if (!picked) return;
                                    setForm((p) => ({
                                        ...p,
                                        component_ids: [...p.component_ids, picked.id],
                                        components: [...p.components, { id: picked.id, name: picked.name }],
                                    }));
                                }}
                            />
                        </div>
                    )}
                </SectionCard>
            )}

            <SectionCard title="Page content" description="Plain-language sections for the public page. No cure or diagnosis claims.">
                <RowList
                    rows={form.content_blocks}
                    onChange={set('content_blocks')}
                    disabled={disabled}
                    addLabel="Add section"
                    makeEmpty={() => ({ kind: 'overview', title: BLOCK_TITLES.overview, body: '' })}
                    render={(row, patch) => (
                        <div className="space-y-2 rounded-lg border border-gray-100 p-3">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <SimpleSelect aria-label="Section kind" value={row.kind} options={toOptions(CONTENT_BLOCK_KINDS)} isDisabled={disabled}
                                    onChange={(v) => patch({ kind: v || 'custom', title: row.title || BLOCK_TITLES[v] || '' })} />
                                <Input aria-label="Section title" className="sm:col-span-2" value={row.title}
                                    onValueChange={(v) => patch({ title: v })} isDisabled={disabled} />
                            </div>
                            <Textarea aria-label="Section body" minRows={3} value={row.body} onValueChange={(v) => patch({ body: v })}
                                isDisabled={disabled} placeholder="Markdown allowed: paragraphs, lists, **bold**" />
                        </div>
                    )}
                />
            </SectionCard>

            <SectionCard title="Conditions, organs & lifestyle" description="Drives discovery pages like /lab-tests/conditions/diabetes.">
                {Object.keys(tagsByType).length === 0 && <p className="text-sm text-gray-500">No tags defined yet (Lab catalog → Tags).</p>}
                {Object.entries(tagsByType).map(([type, list]) => (
                    <div key={type} className="mb-3">
                        <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">{humanize(type)}</p>
                        <div className="flex flex-wrap gap-3 text-sm">
                            {list.map((t) => (
                                <label key={t.id} className="flex items-center gap-1">
                                    <input
                                        type="checkbox"
                                        disabled={disabled}
                                        checked={form.tag_ids.includes(t.id)}
                                        onChange={(e) => set('tag_ids')(
                                            e.target.checked ? [...form.tag_ids, t.id] : form.tag_ids.filter((id) => id !== t.id),
                                        )}
                                    />
                                    {t.name}
                                </label>
                            ))}
                        </div>
                    </div>
                ))}
            </SectionCard>

            <SectionCard title="FAQs" description="Shown on the page and emitted as FAQPage structured data.">
                <RowList
                    rows={form.faqs}
                    onChange={set('faqs')}
                    disabled={disabled}
                    addLabel="Add FAQ"
                    makeEmpty={() => ({ question: '', answer: '' })}
                    render={(row, patch) => (
                        <div className="space-y-2">
                            <Input aria-label="Question" placeholder="Question" value={row.question} onValueChange={(v) => patch({ question: v })} isDisabled={disabled} />
                            <Textarea aria-label="Answer" placeholder="Answer" minRows={2} value={row.answer} onValueChange={(v) => patch({ answer: v })} isDisabled={disabled} />
                        </div>
                    )}
                />
            </SectionCard>

            <SectionCard title="Search engine listing">
                <div className="space-y-4">
                    <Input label="SEO title" value={form.seo_title} onValueChange={set('seo_title')} isDisabled={disabled} maxLength={70}
                        description={`${seoTitleLength}/70 · e.g. “HbA1c Test: Price, Normal Range & Preparation”`} />
                    <Textarea label="Meta description" minRows={2} value={form.seo_description} onValueChange={set('seo_description')}
                        isDisabled={disabled} maxLength={170} description={`${seoDescriptionLength}/170`} />
                    <div className="rounded-lg border border-gray-100 p-3">
                        <p className="text-[#1a0dab] text-base truncate">{form.seo_title || form.name || 'Page title'}</p>
                        <p className="text-xs text-[#006621]">
                            aetlier.com › {form.item_type === 'package' ? 'health-packages' : 'lab-tests'} › {form.slug || 'slug'}
                        </p>
                        <p className="text-sm text-gray-600 line-clamp-2">{form.seo_description || form.short_description || 'Meta description'}</p>
                    </div>
                </div>
            </SectionCard>

            {!creating && (
                <SectionCard title="Medical review" description="A doctor must review the content before it can be published (E-E-A-T, YMYL).">
                    {item.medical_review ? (
                        <p className="text-sm text-gray-700 mb-3">
                            Reviewed by <strong>{item.medical_review.reviewer_name || 'a doctor'}</strong> on {formatInstant(item.medical_review.reviewed_at)}
                            {item.medical_review.next_review_due_on ? ` · next review due ${item.medical_review.next_review_due_on}` : ''}
                        </p>
                    ) : (
                        <p className="text-sm text-gray-500 mb-3">Not reviewed yet.</p>
                    )}
                    {canManage && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                            <SimpleSelect label="Reviewing doctor" value={reviewer} onChange={setReviewer}
                                options={doctorList.map((d) => ({ value: d.user_id || d.id, label: [d.honorific, d.first_name, d.last_name].filter(Boolean).join(' ') || d.email }))} />
                            <Input label="Next review due" type="date" value={reviewDue} onValueChange={setReviewDue} />
                            <Button variant="flat" color="primary" isDisabled={!reviewer} isLoading={reviewing} onPress={handleReview}>
                                Record review
                            </Button>
                        </div>
                    )}
                    <p className="text-xs text-gray-500 mt-2">Record the review after the doctor has signed off on the saved content.</p>
                </SectionCard>
            )}

            {canManage && (
                <div className="flex justify-end gap-2 sticky bottom-0 bg-white/80 backdrop-blur py-3">
                    <Button variant="flat" onPress={() => router.push('/lab-catalog')}>Back</Button>
                    <Button color="primary" onPress={handleSave} isLoading={creatingItem || updating} isDisabled={!form.name.trim()}>
                        {creating ? 'Create draft' : 'Save changes'}
                    </Button>
                </div>
            )}
        </div>
    );
}
