// Website status labels and the status filter used by the admin service list.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WEBSITE_STATUS,
  describeWebsiteStatus,
  matchesWebsiteStatus,
} from '../constants/websiteStatus.js';

test('every backend status has a label and a hint', () => {
  for (const status of Object.values(WEBSITE_STATUS)) {
    const info = describeWebsiteStatus({ website_status: status, publish_blockers: ['Intro paragraph'] });
    assert.notEqual(info.label, 'Unknown', status);
    assert.ok(info.hint !== undefined, status);
  }
});

test('needs_copy names the missing publish fields', () => {
  const info = describeWebsiteStatus({
    website_status: WEBSITE_STATUS.NEEDS_COPY,
    publish_blockers: ['Intro paragraph', 'SEO title'],
  });
  assert.match(info.hint, /Intro paragraph, SEO title/);
});

test('an unknown status is shown as unknown, not as live', () => {
  assert.equal(describeWebsiteStatus({ website_status: 'surprise' }).label, 'Unknown');
});

test('status filter keeps all rows when blank, otherwise only the chosen status', () => {
  const rows = [{ website_status: 'live' }, { website_status: 'ready' }];
  assert.equal(rows.filter((r) => matchesWebsiteStatus(r, '')).length, 2);
  assert.deepEqual(rows.filter((r) => matchesWebsiteStatus(r, 'ready')), [{ website_status: 'ready' }]);
});
