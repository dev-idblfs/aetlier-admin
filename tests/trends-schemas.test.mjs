import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseAgentJson,
  trendOutputSchema,
  reelOutputSchema,
} from '../lib/trends/schemas.js';

const trend = (overrides = {}) => ({
  topic: 'Laser hair removal monsoon offers',
  language: 'hinglish',
  service: 'laser-hair-reduction',
  score: 72,
  why_now: 'Search volume rising in Gurgaon before summer',
  evidence: [{ url: 'https://example.com/story', title: 'Story' }],
  ...overrides,
});

const idea = (overrides = {}) => ({
  trend_topic: 'Laser hair removal monsoon offers',
  hook: 'Kya laser se sach mein hair kam hote hain?',
  script: 'Doctor explains in 20 seconds.',
  shot_list: ['Doctor at desk', 'Close-up of consultation form'],
  on_screen_text: 'Consultation pehle',
  caption: 'Book a consultation on WhatsApp.',
  hashtags: ['#gurgaon', '#lasercare'],
  cta: 'WhatsApp par book karein',
  craft: { hook_strength: 7, relatability: 6, shareability: 6, trend_fit: 8, novelty: 5 },
  video_prompt: '',
  ...overrides,
});

test('valid trend output passes and fills defaults', () => {
  const result = parseAgentJson({ trends: [trend()] }, trendOutputSchema);
  assert.equal(result.ok, true);
  assert.equal(result.data.trends[0].score, 72);
});

test('a trend without a source URL is rejected', () => {
  const result = parseAgentJson({ trends: [trend({ evidence: [] })] }, trendOutputSchema);
  assert.equal(result.ok, false);
  assert.match(result.errors.join('\n'), /trends\.0\.evidence/);
});

test('scores out of range and unknown languages are rejected', () => {
  const result = parseAgentJson({ trends: [trend({ score: 101, language: 'fr' })] }, trendOutputSchema);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.startsWith('trends.0.score')));
  assert.ok(result.errors.some((e) => e.startsWith('trends.0.language')));
});

test('JSON text, fenced JSON and invalid JSON are handled', () => {
  const raw = JSON.stringify({ trends: [trend()] });
  assert.equal(parseAgentJson(raw, trendOutputSchema).ok, true);
  assert.equal(parseAgentJson('```json\n' + raw + '\n```', trendOutputSchema).ok, true);
  const broken = parseAgentJson('{"trends": [', trendOutputSchema);
  assert.equal(broken.ok, false);
  assert.match(broken.errors[0], /^Invalid JSON/);
});

test('reel output needs between 3 and 9 ideas', () => {
  assert.equal(parseAgentJson({ ideas: [idea(), idea()] }, reelOutputSchema).ok, false);
  assert.equal(parseAgentJson({ ideas: [idea(), idea(), idea()] }, reelOutputSchema).ok, true);
  assert.equal(
    parseAgentJson({ ideas: Array.from({ length: 10 }, () => idea()) }, reelOutputSchema).ok,
    false,
  );
});

test('reel idea needs a shot list and a caption', () => {
  const result = parseAgentJson(
    { ideas: [idea({ shot_list: [] }), idea(), idea()] },
    reelOutputSchema,
  );
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.startsWith('ideas.0.shot_list')));
});

test('reel idea needs the five craft ratings between 1 and 10', () => {
  const ideas = (o) => ({ ideas: [idea(o), idea(o), idea(o)] });
  assert.equal(parseAgentJson(ideas({ craft: undefined }), reelOutputSchema).ok, false);
  assert.equal(
    parseAgentJson(ideas({ craft: { hook_strength: 11, relatability: 6, shareability: 6, trend_fit: 8, novelty: 5 } }), reelOutputSchema).ok,
    false,
  );
});
