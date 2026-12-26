import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clearBookingDraft, readBookingDraft, saveBookingDraft } from '../features/appointments/bookingLink.js';

const store = new Map();
globalThis.window = {
  sessionStorage: {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  },
};

test('clearing the booking draft removes the patient details', () => {
  saveBookingDraft({ name: 'A Patient', phone: '+910000000000' });
  assert.equal(readBookingDraft().name, 'A Patient');
  clearBookingDraft();
  assert.equal(readBookingDraft(), null);
  assert.equal(store.size, 0);
});

test('signing out clears the booking draft', () => {
  const source = readFileSync(new URL('../services/sessionApi.js', import.meta.url), 'utf8');
  assert.match(source, /function clearRefreshToken\(\) \{[^}]*clearBookingDraft\(\);/);
});
