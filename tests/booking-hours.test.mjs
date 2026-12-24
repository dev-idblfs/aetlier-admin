// Booking hours choices match the backend: half hours, 24:00 only as a closing time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOSE_TIME_OPTIONS, isValidWindow, OPEN_TIME_OPTIONS } from '../constants/bookingHours.js';

test('every option is on the hour or half hour, 24:00 only for closing', () => {
  const pattern = /^(([01]\d|2[0-3]):(00|30)|24:00)$/;
  for (const { value } of [...OPEN_TIME_OPTIONS, ...CLOSE_TIME_OPTIONS]) assert.match(value, pattern);
  assert.equal(OPEN_TIME_OPTIONS.at(-1).value, '23:30');
  assert.equal(CLOSE_TIME_OPTIONS.at(-1).value, '24:00');
});

test('closing must be after opening', () => {
  assert.ok(isValidWindow('09:00', '20:00'));
  assert.ok(isValidWindow('00:00', '24:00'));
  assert.ok(!isValidWindow('20:00', '09:00'));
  assert.ok(!isValidWindow('09:00', '09:00'));
});
