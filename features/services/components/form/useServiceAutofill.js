'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Auto-fill for the service form.
 *
 * While the admin types the name / description / intro, suggested page copy is
 * fetched (debounced) and written into the fields that are still empty or still
 * hold the last suggestion. As soon as the admin edits an auto-filled field it
 * is treated as their own and never overwritten. Clearing it also keeps it
 * empty. Nothing is published or saved by this hook.
 */

const DEBOUNCE_MS = 400;

// Create: slug + page copy. Edit: the slug is part of the live URL, so only copy fields fill.
const FILLABLE_ON_CREATE = ['slug', 'headline', 'seo_title', 'seo_description', 'keywords'];
const FILLABLE_ON_EDIT = ['headline', 'seo_title', 'seo_description', 'keywords'];

export const isBlank = (value) =>
    value == null || value === '' || (Array.isArray(value) && value.length === 0);

const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function useServiceAutofill({ methods, serviceId, suggest, categoryName }) {
    const { watch, getValues, setValue } = methods;
    const [name, description, intro] = watch(['name', 'description', 'intro']);
    const writtenRef = useRef({}); // field -> last suggestion this hook wrote
    const [autoFields, setAutoFields] = useState({}); // field -> true while still auto
    const requestRef = useRef(0);
    // Keep the latest trigger in a ref so an unstable identity cannot re-run the effect.
    const suggestRef = useRef(suggest);
    useEffect(() => {
        suggestRef.current = suggest;
    }, [suggest]);

    useEffect(() => {
        const trimmed = String(name || '').trim();
        if (!trimmed) return undefined;

        const timer = setTimeout(async () => {
            const requestId = ++requestRef.current;
            let suggestion;
            try {
                suggestion = await suggestRef.current({
                    name: trimmed,
                    description: description || undefined,
                    intro: intro || undefined,
                    category_name: categoryName || undefined,
                    exclude_id: serviceId || undefined,
                }).unwrap();
            } catch {
                return; // suggestions are a convenience; the form works without them
            }
            if (requestId !== requestRef.current) return; // a newer keystroke superseded this

            const fields = serviceId ? FILLABLE_ON_EDIT : FILLABLE_ON_CREATE;
            const applied = {};
            fields.forEach((field) => {
                const next = suggestion?.[field];
                if (isBlank(next)) return;
                const current = getValues(field);
                const written = writtenRef.current[field];
                const untouched =
                    written === undefined ? isBlank(current) : sameValue(current, written);
                if (!untouched || sameValue(current, next)) return;
                setValue(field, next, { shouldDirty: true });
                writtenRef.current[field] = next;
                applied[field] = true;
            });
            if (Object.keys(applied).length) {
                setAutoFields((prev) => ({ ...prev, ...applied }));
            }
        }, DEBOUNCE_MS);

        return () => clearTimeout(timer);
    }, [name, description, intro, categoryName, serviceId, getValues, setValue]);

    /** True while the field still holds the value auto-fill wrote (not yet edited by the admin). */
    const isAuto = (field) =>
        Boolean(autoFields[field]) &&
        writtenRef.current[field] !== undefined &&
        sameValue(getValues(field), writtenRef.current[field]);

    return { isAuto };
}
