'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Auto-fill for catalog page forms (services and categories).
 *
 * While the admin types the inputs (e.g. name, description), suggested page copy
 * is fetched after a short pause and written into the `fillable` fields that are
 * still empty or still hold the last suggestion. Once the admin edits a field it
 * is theirs and is never overwritten; clearing it keeps it empty. Nothing is
 * saved or published by this hook.
 *
 * Field paths may be nested (`meta.headline`). A suggestion key is the path with
 * a leading `meta.` removed, so `meta.headline` reads `headline` from the response.
 */

const DEBOUNCE_MS = 400;

export const isBlank = (value) =>
    value == null || value === '' || (Array.isArray(value) && value.length === 0);

const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const suggestionKey = (path) => path.replace(/^meta\./, '');

/**
 * @param {object} args
 * @param {object} args.methods        react-hook-form methods (getValues / setValue)
 * @param {object} args.inputs         plain values the suggestion is based on (re-run when they change)
 * @param {string} args.inputs.name    required; nothing is suggested while blank
 * @param {string[]} args.fillable     field paths the hook may write
 * @param {(body: object) => {unwrap: () => Promise<object>}} args.suggest  RTK trigger
 */
export function useCatalogAutofill({ methods, inputs, fillable, suggest }) {
    const { getValues, setValue } = methods;
    const writtenRef = useRef({}); // path -> last value this hook wrote
    const [autoPaths, setAutoPaths] = useState({}); // path -> true (for UI hints)
    const requestRef = useRef(0);
    const suggestRef = useRef(suggest);
    useEffect(() => {
        suggestRef.current = suggest;
    }, [suggest]);

    // Stable key so the effect only re-runs when an input's text actually changes.
    const inputKey = JSON.stringify(inputs ?? null);

    useEffect(() => {
        const current = JSON.parse(inputKey);
        if (!current || !String(current.name || '').trim()) return undefined;

        const timer = setTimeout(async () => {
            const requestId = ++requestRef.current;
            let suggestion;
            try {
                suggestion = await suggestRef.current(current).unwrap();
            } catch {
                return; // a convenience only; the form works without it
            }
            if (requestId !== requestRef.current) return; // a newer keystroke superseded this

            const applied = {};
            fillable.forEach((path) => {
                const next = suggestion?.[suggestionKey(path)];
                if (isBlank(next)) return;
                const now = getValues(path);
                const written = writtenRef.current[path];
                const untouched = written === undefined ? isBlank(now) : sameValue(now, written);
                if (!untouched || sameValue(now, next)) return;
                setValue(path, next, { shouldDirty: true });
                writtenRef.current[path] = next;
                applied[path] = true;
            });
            if (Object.keys(applied).length) {
                setAutoPaths((prev) => ({ ...prev, ...applied }));
            }
        }, DEBOUNCE_MS);

        return () => clearTimeout(timer);
    }, [inputKey, fillable, getValues, setValue]);

    /** True while the field still holds the value auto-fill wrote (not yet edited by the admin). */
    const isAuto = (path) =>
        Boolean(autoPaths[path]) &&
        writtenRef.current[path] !== undefined &&
        sameValue(getValues(path), writtenRef.current[path]);

    return { isAuto };
}
