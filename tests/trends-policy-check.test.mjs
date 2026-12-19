import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkIdeaPolicy, BANNED_PHRASES } from '../lib/trends/policyCheck.js';

test('clean reel copy passes the policy check', () => {
  const result = checkIdeaPolicy({
    hook: 'Gurgaon mein laser hair removal ke baare mein 3 sawal',
    script: 'Doctor ke saath consultation se shuru karein.',
    shot_list: ['Clinic entrance', 'Doctor talking to camera'],
    caption: 'Book your consultation on WhatsApp.',
    cta: 'WhatsApp par message karein',
  });
  assert.deepEqual(result, { status: 'ok', reasons: [] });
});

test('banned claims are blocked and name the field and phrase', () => {
  const result = checkIdeaPolicy({
    hook: 'Guaranteed smooth skin in one session!',
    caption: 'See our before and after results',
    shot_list: ['Close-up of underarm'],
  });
  assert.equal(result.status, 'block');
  assert.deepEqual(result.reasons, [
    { field: 'hook', phrase: 'guaranteed' },
    { field: 'caption', phrase: 'before and after' },
  ]);
});

test('matches on word boundaries only', () => {
  // "cure" must not match inside "secure" or "curated"
  const result = checkIdeaPolicy({ caption: 'A secure booking process and a curated team' });
  assert.equal(result.status, 'ok');
});

test('matches phrases inside array fields and ignores missing fields', () => {
  const result = checkIdeaPolicy({ shot_list: ['Show the product', 'Says 100% safe in voice-over'] });
  assert.equal(result.status, 'block');
  assert.deepEqual(result.reasons, [{ field: 'shot_list', phrase: '100% safe' }]);
  assert.equal(checkIdeaPolicy({}).status, 'ok');
});

test('every banned phrase is detected in a caption', () => {
  for (const phrase of BANNED_PHRASES) {
    assert.equal(checkIdeaPolicy({ caption: `Note: ${phrase}.` }).status, 'block', phrase);
  }
});
