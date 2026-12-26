import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionState, REMOVAL_PENDING_ERROR } from '../features/calendar/connectionState.js';

const connected = { google_connected: true, status: 'ok', connected_by_name: 'An Admin' };

test('the clinic calendar names who connected it', () => {
  const state = connectionState('clinic', connected);
  assert.equal(state.connectedBy, 'An Admin');
  assert.equal(state.canConnect, false);
  assert.equal(state.showRemovalWarning, false);
  assert.equal(connectionState('me', connected).connectedBy, null);
});

test('an unrecorded owner can reconnect while still connected', () => {
  const state = connectionState('clinic', { google_connected: true, status: 'ok', owner_unrecorded: true });
  assert.equal(state.ownerUnrecorded, true);
  assert.equal(state.canConnect, true);
  assert.equal(state.connectLabel, 'Reconnect Google');
});

test('the connect screen warns that the clinic calendar follows its admin', () => {
  assert.equal(connectionState('clinic', null).showRemovalWarning, true);
  assert.equal(connectionState('me', null).showRemovalWarning, false);
});

test('only the removal error counts as a pending removal', () => {
  assert.equal(connectionState('clinic', { status: 'error', last_error: REMOVAL_PENDING_ERROR }).removalPending, true);
  assert.equal(connectionState('clinic', { status: 'error', last_error: 'Quota exceeded' }).removalPending, false);
});
