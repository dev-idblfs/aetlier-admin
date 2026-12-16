// The admin export catalogues must list exactly the CSV headers the API reads.
// Keep in sync with SERVICE_HEADERS / CATEGORY_HEADERS in
// aetlier-backend/app/services/catalog_csv_service.py.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SERVICE_EXPORT_COLUMNS, CATEGORY_EXPORT_COLUMNS } from '../constants/catalogExportColumns.js';

const SERVICE_HEADERS = [
    'id', 'name', 'slug', 'category_slug', 'description', 'duration_minutes', 'base_price', 'selling_price',
    'is_active', 'is_published', 'is_bookable_online', 'prepay_required', 'session_count', 'sort_order',
    'headline', 'intro', 'seo_title', 'seo_description', 'keywords', 'highlights', 'image_url', 'gallery',
];
const CATEGORY_HEADERS = [
    'id', 'name', 'slug', 'parent_slug', 'description', 'icon', 'color', 'is_active', 'sort_order',
    'image_url', 'headline', 'intro', 'seo_title', 'seo_description', 'keywords',
];
const faqKeys = Array.from({ length: 10 }, (_, i) => [`faq_${i + 1}_question`, `faq_${i + 1}_answer`]).flat();

test('service export columns match the API headers, in order', () => {
    assert.deepEqual(SERVICE_EXPORT_COLUMNS.map((c) => c.key), [...SERVICE_HEADERS, ...faqKeys]);
});

test('category export columns match the API headers, in order', () => {
    assert.deepEqual(CATEGORY_EXPORT_COLUMNS.map((c) => c.key), [...CATEGORY_HEADERS, ...faqKeys]);
});

test('every column has a label and keys are unique', () => {
    for (const list of [SERVICE_EXPORT_COLUMNS, CATEGORY_EXPORT_COLUMNS]) {
        const keys = list.map((c) => c.key);
        assert.equal(new Set(keys).size, keys.length);
        list.forEach((c) => assert.ok(c.label));
    }
});
