// Tab ownership, error counts and the publish checklist for the service form.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
    SERVICE_TABS,
    isReadyToPublish,
    publishChecklist,
    tabErrorCounts,
    tabForField,
} from '../features/services/components/form/serviceFormTabs.js';

test('every form field maps to exactly one tab', () => {
    const seen = SERVICE_TABS.flatMap((tab) => tab.fields);
    assert.equal(new Set(seen).size, seen.length, 'a field is listed on two tabs');
});

test('nested and array error paths resolve to their owning tab', () => {
    assert.equal(tabForField('faqs'), 'content');
    assert.equal(tabForField('faqs.0.answer'), 'content');
    assert.equal(tabForField('fees[1].amount'), 'pricing');
    assert.equal(tabForField('meta_unknown'), 'basics');
});

test('error counts are grouped per tab', () => {
    const counts = tabErrorCounts({
        name: {}, selling_price: {}, seo_title: {}, 'faqs.0.question': {},
    });
    assert.deepEqual(counts, { basics: 1, pricing: 1, seo: 1, content: 1 });
});

test('publish checklist points each missing item at the tab that fixes it', () => {
    const items = publishChecklist({ description: '', intro: 'x', seo_title: '', seo_description: 'd', is_active: true });
    const missing = items.filter((i) => !i.ok).map((i) => [i.key, i.tab]);
    assert.deepEqual(missing, [['description', 'basics'], ['seo_title', 'seo']]);
});

test('inactive service is not ready to publish', () => {
    const ready = { description: 'd', intro: 'i', seo_title: 't', seo_description: 'm', is_active: true };
    assert.equal(isReadyToPublish(ready), true);
    assert.equal(isReadyToPublish({ ...ready, is_active: false }), false);
});
