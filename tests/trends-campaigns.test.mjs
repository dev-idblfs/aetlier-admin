import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignStatus, isDateRangeValid, makeCampaign } from '../lib/trends/campaigns.js';

const c = { enabled: true, start_date: '2026-11-08', end_date: '2026-11-12', lead_days: 14 };

test('status follows the lead window and end date', () => {
  assert.equal(campaignStatus(c, '2026-10-24'), 'upcoming');
  assert.equal(campaignStatus(c, '2026-10-25'), 'active');
  assert.equal(campaignStatus(c, '2026-11-12'), 'active');
  assert.equal(campaignStatus(c, '2026-11-13'), 'ended');
  assert.equal(campaignStatus({ ...c, enabled: false }, '2026-11-09'), 'off');
});

test('new campaign has a valid date range', () => {
  assert.ok(isDateRangeValid(makeCampaign('Diwali')));
  assert.ok(!isDateRangeValid({ start_date: '2026-11-10', end_date: '2026-11-01' }));
});
