/**
 * Pure helpers for the service form: which tab owns which field, how many
 * validation errors each tab has, and the "ready to publish" checklist.
 * Mirrors `publish_blockers` in aetlier-backend (clinic_catalog_service.py).
 */

export const SERVICE_TABS = [
    {
        key: 'basics',
        label: 'Basics',
        fields: ['image_url', 'name', 'category_id', 'duration', 'description', 'is_active'],
    },
    {
        key: 'pricing',
        label: 'Pricing',
        fields: ['base_price', 'selling_price', 'price', 'fees', 'gst_rate', 'sac_code', 'is_tax_inclusive'],
    },
    {
        key: 'content',
        label: 'Page content',
        fields: ['headline', 'intro', 'highlights', 'gallery', 'session_count', 'content_blocks', 'faqs'],
    },
    {
        key: 'seo',
        label: 'SEO',
        fields: ['slug', 'seo_title', 'seo_description', 'keywords'],
    },
    {
        key: 'visibility',
        label: 'Visibility',
        fields: ['is_published', 'is_bookable_online', 'prepay_required', 'sort_order'],
    },
    {
        key: 'doctors',
        label: 'Doctors',
        fields: ['doctor_ids'],
    },
];

const TAB_BY_FIELD = Object.fromEntries(
    SERVICE_TABS.flatMap((tab) => tab.fields.map((field) => [field, tab.key]))
);

/** Tab key that owns a form field (unknown fields fall back to Basics). */
export function tabForField(field) {
    const root = String(field).split(/[.[]/)[0];
    return TAB_BY_FIELD[root] || 'basics';
}

/** Number of validation errors per tab, from react-hook-form's `formState.errors`. */
export function tabErrorCounts(errors = {}) {
    const counts = {};
    Object.keys(errors).forEach((field) => {
        const tab = tabForField(field);
        counts[tab] = (counts[tab] || 0) + 1;
    });
    return counts;
}

/**
 * Publishing checklist. Each item says what is missing and which tab fixes it,
 * so the admin can jump straight to it.
 */
export function publishChecklist(values = {}) {
    const filled = (v) => String(v ?? '').trim().length > 0;
    return [
        { key: 'description', label: 'Short description', tab: 'basics', ok: filled(values.description) },
        { key: 'intro', label: 'Intro paragraph', tab: 'content', ok: filled(values.intro) },
        { key: 'seo_title', label: 'SEO title', tab: 'seo', ok: filled(values.seo_title) },
        { key: 'seo_description', label: 'Meta description', tab: 'seo', ok: filled(values.seo_description) },
        { key: 'active', label: 'Service is active', tab: 'basics', ok: values.is_active !== false },
    ];
}

export const isReadyToPublish = (values) => publishChecklist(values).every((item) => item.ok);
