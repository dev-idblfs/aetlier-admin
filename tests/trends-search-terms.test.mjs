import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupTerms, makeTerm, isDuplicate, GROUP_KEYS } from '../lib/trends/searchTerms.js';

test('groups are Skin, Hair, Gynae and Location in order', () => {
  assert.deepEqual(GROUP_KEYS, ['skin', 'hair', 'gynae', 'location']);
});

test('groupTerms keeps order and leaves an empty gynae group empty', () => {
  const grouped = groupTerms([
    { id: '1', group: 'hair', term: 'keravive Gurgaon' },
    { id: '2', group: 'skin', term: 'chemical peel Gurgaon' },
    { id: '3', group: 'skin', term: 'mesotherapy Gurgaon' },
    { id: '4', group: 'unknown', term: 'ignored' },
  ]);
  assert.deepEqual(grouped.skin.map((t) => t.id), ['2', '3']);
  assert.deepEqual(grouped.gynae, []);
  assert.equal(grouped.unknown, undefined);
});

test('makeTerm trims text and starts enabled', () => {
  const term = makeTerm('location', '  Sector 67  ');
  assert.equal(term.term, 'Sector 67');
  assert.equal(term.group, 'location');
  assert.equal(term.enabled, true);
  assert.notEqual(makeTerm('skin', 'a').id, makeTerm('skin', 'a').id);
});

test('duplicates are detected within a group, ignoring case', () => {
  const terms = [{ group: 'skin', term: 'Chemical Peel Gurgaon' }];
  assert.equal(isDuplicate(terms, 'skin', 'chemical peel gurgaon '), true);
  assert.equal(isDuplicate(terms, 'hair', 'chemical peel gurgaon'), false);
});
