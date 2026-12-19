import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  blockedReasonText,
  buildCopyText,
  describeRun,
  humanize,
  scoreBand,
  summariseTrends,
} from '../lib/trends/presentation.js';

test('humanize turns slugs into sentence case', () => {
  assert.equal(humanize('laser-hair-reduction'), 'Laser hair reduction');
  assert.equal(humanize('partially_paid'), 'Partially paid');
  assert.equal(humanize(''), '');
});

test('scoreBand labels trend strength in plain words', () => {
  assert.equal(scoreBand(85).label, 'Hot');
  assert.equal(scoreBand(80).label, 'Hot');
  assert.equal(scoreBand(60).label, 'Rising');
  assert.equal(scoreBand(10).label, 'Steady');
  assert.equal(scoreBand(undefined).label, 'Steady');
});

test('describeRun explains a run without a run yet', () => {
  const status = describeRun(undefined);
  assert.equal(status.tone, 'default');
  assert.match(status.detail, /Run now/);
});

test('describeRun maps API statuses to plain titles', () => {
  assert.equal(describeRun({ status: 'running', run_date: '2026-12-19' }).title, 'Research is running');
  assert.equal(describeRun({ status: 'succeeded', run_date: '2026-12-19' }).tone, 'success');
  assert.equal(describeRun({ status: 'partial', run_date: '2026-12-19' }).tone, 'warning');

  const failed = describeRun({ status: 'failed', run_date: '2026-12-19', error: 'HTTP 500' });
  assert.equal(failed.tone, 'danger');
  assert.equal(failed.title, 'Last run failed');
  assert.equal(failed.error, 'HTTP 500');
  assert.match(failed.detail, /19 Dec 2026/);
});

test('describeRun falls back to a readable unknown status', () => {
  const status = describeRun({ status: 'waiting_for_worker', run_date: '2026-12-19' });
  assert.equal(status.title, 'Waiting for worker');
});

test('summariseTrends counts items, top score, services and languages', () => {
  assert.deepEqual(summariseTrends([]), { count: 0, top: null, services: 0, languages: 0 });
  assert.deepEqual(
    summariseTrends([
      { score: 72, service: 'laser-hair-reduction', language: 'hinglish' },
      { score: 90, service: 'microblading', language: 'en' },
      { score: 40, service: 'microblading', language: 'hinglish' },
    ]),
    { count: 3, top: 90, services: 2, languages: 2 },
  );
});

const idea = {
  hook: 'Kya laser se hair kam hote hain?',
  script: 'Doctor explains.',
  shot_list: ['Doctor at desk', 'Close-up'],
  on_screen_text: 'Consultation pehle',
  caption: 'Book on WhatsApp.',
  hashtags: ['#gurgaon', '#lasercare'],
  cta: 'WhatsApp par book karein',
  video_prompt: 'Calm clinic, soft light',
};

test('buildCopyText gives each part in paste-ready form', () => {
  assert.equal(buildCopyText(idea, 'hook'), idea.hook);
  assert.equal(buildCopyText(idea, 'shots'), '1. Doctor at desk\n2. Close-up');
  assert.equal(buildCopyText(idea, 'caption'), 'Book on WhatsApp.\n\n#gurgaon #lasercare');
  assert.equal(buildCopyText(idea, 'prompt'), 'Calm clinic, soft light');
  assert.equal(buildCopyText(idea, 'unknown'), '');
});

test('buildCopyText "all" includes every section once', () => {
  const text = buildCopyText(idea, 'all');
  for (const label of ['Hook:', 'Script:', 'Shot list:', 'On-screen text:', 'Caption:', 'Hashtags:', 'Call to action:']) {
    assert.equal(text.split(label).length - 1, 1, label);
  }
  assert.doesNotMatch(text, /Calm clinic/);
});

test('blockedReasonText lists each banned phrase once', () => {
  assert.equal(blockedReasonText({ reasons: [{ phrase: 'cure' }, { phrase: 'cure' }] }), 'Contains "cure". Reword these before approving.');
  assert.equal(blockedReasonText({ reasons: [] }), '');
});

import { OUTLOOK_INFO, describeGrowth, META_ANGLE_LABEL } from '../lib/trends/presentation.js';

test('outlook has exactly rising, steady and fading', () => {
  assert.deepEqual(Object.keys(OUTLOOK_INFO).sort(), ['fading', 'rising', 'steady']);
});

test('growth says it is not measured until a full prior week exists', () => {
  assert.match(describeGrowth({ has_full_prior_week: false }), /Not measured yet/);
  assert.equal(describeGrowth({ has_full_prior_week: true, recent_7d: 9, prior_7d: 1 }),
    '9 mentions in the last 7 days, 1 in the 7 days before.');
});

test('meta angle label never claims Meta trend data', () => {
  assert.equal(META_ANGLE_LABEL, 'Instagram and Facebook angle');
});
