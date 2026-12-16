// Category form model: page-meta merge keeps unknown keys, drops blanks, builds payloads.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
    buildCategoryPayload,
    categoryFormDefaults,
    mergePageMeta,
    pageMetaValues,
} from '../features/categories/categoryFormModel.js';

test('merge keeps unknown meta keys and drops blank page fields', () => {
    const merged = mergePageMeta(
        { headline: 'Old', legacy_flag: true },
        { headline: '  ', intro: 'Hello', keywords: [' a ', ''], faqs: [{ question: 'Q?', answer: 'A' }, { question: '', answer: '' }] },
    );
    assert.deepEqual(merged, { legacy_flag: true, intro: 'Hello', keywords: ['a'], faqs: [{ question: 'Q?', answer: 'A' }] });
});

test('payload trims names, nulls blank optionals and parses sort order', () => {
    const values = { ...categoryFormDefaults(), name: '  Skin Care ', description: '', sort_order: '3', slug: '' };
    const payload = buildCategoryPayload(values, { type: 'SERVICE', withPage: false });
    assert.equal(payload.name, 'Skin Care');
    assert.equal(payload.description, null);
    assert.equal(payload.sort_order, 3);
    assert.equal(payload.slug, undefined);
    assert.equal(payload.type, 'SERVICE');
    assert.equal('meta_data' in payload, false);
});

test('editing a category merges into its existing meta_data', () => {
    const existing = { id: 1, meta_data: { image_url: 'https://cdn.test/a.png', custom: 'kept' } };
    const values = { ...categoryFormDefaults(existing), meta: { ...pageMetaValues(existing.meta_data), headline: 'Skin' } };
    const payload = buildCategoryPayload(values, { type: 'SERVICE', existing });
    assert.deepEqual(payload.meta_data, { image_url: 'https://cdn.test/a.png', custom: 'kept', headline: 'Skin' });
});
