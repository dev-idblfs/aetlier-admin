import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viralityBand, SCORE_PART_LABELS } from '../lib/trends/presentation.js';
import { checkIdeaPolicy, ideaPolicy } from '../lib/trends/policyCheck.js';
import { instagramProblem } from '../components/trends/instagramProblem.js';

test('viralityBand labels the 1-10 estimate', () => {
  assert.equal(viralityBand(8.2).label, 'High');
  assert.equal(viralityBand(7.5).label, 'High');
  assert.equal(viralityBand(6).label, 'Medium');
  assert.equal(viralityBand(3).label, 'Low');
  assert.equal(viralityBand(null).label, 'Not rated');
});

test('score part labels cover every backend part', () => {
  for (const key of ['engagement', 'breadth', 'diversity', 'recency', 'service_match', 'local', 'commercial', 'growth']) {
    assert.ok(SCORE_PART_LABELS[key], key);
  }
});

test('prices in reel copy are blocked, like the backend', () => {
  for (const text of ['Only ₹999 today', 'Rs. 1500 per session', 'INR 2000', 'Flat 20% off']) {
    assert.equal(checkIdeaPolicy({ caption: text }).status, 'block', text);
  }
  assert.equal(checkIdeaPolicy({ caption: 'Message us on WhatsApp' }).status, 'ok');
});

test('admin claims rules extend the keyword list', () => {
  assert.equal(checkIdeaPolicy({ caption: 'Totally painless' }, ['painless']).status, 'block');
});

test('ideaPolicy keeps a block that only the server knows about', () => {
  const idea = { caption: 'Totally painless', policy_status: 'block', policy_reasons: [{ field: 'caption', phrase: 'painless' }] };
  assert.equal(ideaPolicy(idea).status, 'block');
  assert.equal(ideaPolicy({ caption: 'fine', policy_status: 'ok' }).status, 'ok');
});

test('instagramProblem explains what blocks hashtag search', () => {
  const ok = { token_set: true, token_readable: true, business_id_set: true, token_type_ok: true };
  assert.equal(instagramProblem(ok), '');
  assert.match(instagramProblem({ ...ok, token_type_ok: false }), /EAA/);
  assert.match(instagramProblem({ ...ok, business_id_set: false }), /business account/);
  assert.equal(instagramProblem(null), '');
});
