// MFA step-up: one shared prompt, resend after verify, no resend after cancel.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMfaStepUp,
  describeMfaError,
  isMfaVerificationRequired,
  sendWithMfaStepUp,
} from '../lib/mfaStepUp.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));

/** A fake API that refuses every token not ending in "+mfa". */
function setup() {
  const state = { token: 'a', prompts: 0, sends: 0 };
  const stepUp = createMfaStepUp(() => state.token);
  stepUp.subscribe(() => {
    if (stepUp.isOpen()) state.prompts += 1;
  });
  const send = async () => {
    state.sends += 1;
    return state.token.endsWith('+mfa') ? 'ok' : 'refused';
  };
  const call = (sender = send) => sendWithMfaStepUp(stepUp, sender, (result) => result === 'refused');
  const verify = () => {
    state.token += '+mfa';
    stepUp.settle(true);
  };
  return { state, stepUp, send, call, verify };
}

test('only the guard refusal counts', () => {
  assert.ok(isMfaVerificationRequired(403, { detail: 'mfa_verification_required' }));
  assert.ok(!isMfaVerificationRequired(403, { detail: 'mfa_required' }));
  assert.ok(!isMfaVerificationRequired(401, { detail: 'mfa_verification_required' }));
});

test('concurrent refusals share one prompt and are all resent', async () => {
  const { state, call, verify } = setup();
  const calls = [call(), call(), call()];
  await tick();
  assert.equal(state.prompts, 1);
  verify();
  assert.deepEqual(await Promise.all(calls), ['ok', 'ok', 'ok']);
  assert.equal(state.sends, 6);
});

test('cancel fails every waiting request; a later one asks again', async () => {
  const { state, stepUp, call, verify } = setup();
  const calls = [call(), call()];
  await tick();
  stepUp.settle(false);
  assert.deepEqual(await Promise.all(calls), ['refused', 'refused']);
  const again = call();
  await tick();
  assert.equal(state.prompts, 2);
  verify();
  assert.equal(await again, 'ok');
});

test('a request still in flight at cancel time does not reopen the prompt', async () => {
  const { state, stepUp, call } = setup();
  let release;
  const slow = call(() => new Promise((resolve) => { release = resolve; }));
  const fast = call();
  await tick();
  stepUp.settle(false);
  release('refused');
  assert.equal(await slow, 'refused');
  assert.equal(await fast, 'refused');
  assert.equal(state.prompts, 1);
});

test('a refusal that arrives after verification is resent without a prompt', async () => {
  const { state, send, call } = setup();
  let first = true;
  const result = await call(async () => {
    if (!first) return send();
    first = false;
    state.token = 'a+mfa';
    return 'refused';
  });
  assert.equal(result, 'ok');
  assert.equal(state.prompts, 0);
});

test('a token refresh drops the mark, so it prompts again', async () => {
  const { state, call, verify } = setup();
  let pending = call();
  await tick();
  verify();
  await pending;
  state.token = 'b';
  pending = call();
  await tick();
  assert.equal(state.prompts, 2);
  verify();
  assert.equal(await pending, 'ok');
});

test('a token refreshed during the send still ends in a prompt', async () => {
  const { state, send, call, verify } = setup();
  let first = true;
  const pending = call(async () => {
    if (first) {
      first = false;
      state.token = 'b';
    }
    return send();
  });
  await tick();
  assert.equal(state.prompts, 1);
  verify();
  assert.equal(await pending, 'ok');
});

test('without a mounted prompt the refusal is returned, not left hanging', async () => {
  const stepUp = createMfaStepUp(() => 'a');
  assert.equal(await sendWithMfaStepUp(stepUp, async () => 'refused', (r) => r === 'refused'), 'refused');
});

test('wrong code, rate limit and missing enrolment have their own messages', () => {
  assert.match(describeMfaError(401, 'Invalid MFA code'), /not correct/);
  assert.match(describeMfaError(401, 'Could not validate credentials'), /session has expired/);
  assert.match(describeMfaError(429, 'Too many requests. Please try again later.'), /Wait a minute/);
  assert.match(describeMfaError(400, 'MFA is not enabled'), /not turned on/);
});
