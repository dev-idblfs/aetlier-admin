/**
 * Pure helpers for the category form: form defaults, the public-page metadata
 * kept in `meta_data` (SERVICE categories), and the API payload.
 */

export const CATEGORY_ICON_PRESETS = ['🦷', '💆', '✨', '🧴', '💉', '🩺', '🧬', '🌿', '💇', '🏥'];
export const CATEGORY_COLOR_PRESETS = [
    '#0ea5e9', '#22c55e', '#f59e0b', '#ef4444',
    '#8b5cf6', '#ec4899', '#14b8a6', '#64748b',
];

/** Keys kept in meta_data that the form owns (anything else in meta_data is preserved). */
export const PAGE_META_KEYS = ['image_url', 'headline', 'intro', 'seo_title', 'seo_description', 'keywords', 'faqs'];

const text = (v) => (typeof v === 'string' ? v.trim() : '');

/** Form values for the public-page fields stored in a SERVICE category's meta_data. */
export function pageMetaValues(meta = {}) {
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

/** Merge edited page fields over existing meta_data: unknown keys kept, blanks removed. */
export function mergePageMeta(existing = {}, values = {}) {
    const merged = { ...existing };
    PAGE_META_KEYS.forEach((key) => delete merged[key]);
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

export function categoryFormDefaults(category = null) {
    return {
        name: category?.name || '',
        description: category?.description || '',
        parent_id: category?.parent_id || '',
        icon: category?.icon || '',
        color: category?.color || CATEGORY_COLOR_PRESETS[0],
        is_active: category?.is_active ?? true,
        sort_order: category?.sort_order != null ? String(category.sort_order) : '',
        slug: category?.slug || '',
        meta: pageMetaValues(category?.meta_data || {}),
    };
}

/**
 * API payload from form values. `existing` is the category being edited (its
 * meta_data is merged, not replaced). Blank optional text becomes null/undefined.
 */
export function buildCategoryPayload(values, { type, existing = null, withPage = true } = {}) {
    const payload = {
        name: text(values.name),
        description: text(values.description) || null,
        parent_id: values.parent_id || null,
        icon: text(values.icon) || null,
        color: text(values.color) || null,
        is_active: values.is_active,
        slug: text(values.slug) || undefined,
        sort_order: values.sort_order === '' || values.sort_order == null ? undefined : Number(values.sort_order),
        type,
    };
    if (withPage) {
        payload.meta_data = mergePageMeta(existing?.meta_data || {}, values.meta);
    }
    return payload;
}
