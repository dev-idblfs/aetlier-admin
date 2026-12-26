// Brand pages the server menu does not list are added to Settings once.
import assert from 'node:assert/strict';
import test from 'node:test';
import { addSettingsNavItems, BRAND_NAV_ITEMS } from '../constants/brandNav.js';

const settings = (children) => ({ label: 'Settings', children });

test('items join the Settings section', () => {
  const result = addSettingsNavItems([settings([{ href: '/settings' }])], BRAND_NAV_ITEMS);
  assert.deepEqual(result[0].children.map((c) => c.href), ['/settings', '/settings/features', '/settings/calendar', '/settings/integrations', '/settings/api-keys']);
});

test('items the server already sends are not repeated', () => {
  const items = [settings([{ href: '/settings/features' }, { href: '/settings/calendar' }, { href: '/settings/integrations' }, { href: '/settings/api-keys' }])];
  assert.equal(addSettingsNavItems(items, BRAND_NAV_ITEMS), items);
});

test('without a Settings section they go at the end', () => {
  const result = addSettingsNavItems([{ label: 'Dashboard', href: '/' }], BRAND_NAV_ITEMS);
  assert.equal(result.length, 5);
});
