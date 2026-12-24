// Features that are not effective are hidden; a missing list hides nothing; forms respect limits.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildConfigSchema, buildLimitSchema, configDefaults, filterNavItemsByFeature, isFeatureOn,
} from '../lib/features.js';

const nav = [
  { label: 'Growth', children: [{ href: '/vouchers' }, { href: '/campaigns' }, { href: '/trends' }] },
  { href: '/whatsapp/campaigns' },
];
const hrefs = (items) => items.flatMap((i) => [i.href, ...hrefs(i.children || [])]).filter(Boolean);

test('pages of features that are not effective leave the menu', () => {
  const result = filterNavItemsByFeature(nav, [{ key: 'vouchers', effective: false }]);
  assert.deepEqual(hrefs(result), ['/campaigns', '/trends', '/whatsapp/campaigns']);
});

test('nothing is hidden without a feature list', () => {
  assert.deepEqual(hrefs(filterNavItemsByFeature(nav, [])), hrefs(nav));
  assert.equal(isFeatureOn(undefined, 'coins'), true);
});

const fields = [
  { name: 'rate', type: 'integer', min: 1, max: 10, default: 2 },
  { name: 'on', type: 'boolean', default: true },
];

test('config values are limited to the allowed range', () => {
  const schema = buildConfigSchema(fields);
  assert.deepEqual(schema.parse(configDefaults(fields, { rate: 5 })), { rate: 5, on: true });
  for (const rate of ['', '0', '11', '1.5', 'x']) {
    assert.equal(schema.safeParse({ rate, on: true }).success, false, rate);
  }
});

test('limits need min <= max and allow no bound', () => {
  const schema = buildLimitSchema(fields);
  assert.deepEqual(schema.parse({ rate: { min: '', max: '9' } }), { rate: { min: null, max: 9 } });
  assert.equal(schema.safeParse({ rate: { min: '5', max: '2' } }).success, false);
});
