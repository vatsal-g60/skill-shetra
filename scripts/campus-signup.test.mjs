import test from 'node:test';
import assert from 'node:assert/strict';
import { isCampusEmail, suggestUsername, validUsername, onboardingStep, readCampusOnboarding } from '../src/lib/campusSignup.js';

const pending = {
  complete: false, can_access: false, email: 'student.123@jecrcu.edu.in',
  email_verified: false, otp_verified: false, password_ready: false,
};
const client = (data, error = null) => ({ rpc: async name => {
  assert.equal(name, 'campus_onboarding_status');
  return { data, error };
} });

test('only the partnered domain passes the signup precheck', () => {
  for (const value of ['name.123@jecrcu.edu.in', ' Name.123@JECRCU.EDU.IN ']) assert.ok(isCampusEmail(value));
  for (const value of ['name@jecrc.edu.in', 'name@jecrcu.edu.in.evil.com', 'name@sub.jecrcu.edu.in', 'a@b@jecrcu.edu.in', 'a b@jecrcu.edu.in']) assert.ok(!isCampusEmail(value));
});

test('name suggestions remain valid for accents, punctuation, digits and empty names', () => {
  for (const name of ['Vatsal Garg', '123 student', 'Élodie', '🎉', '', 'x'.repeat(200)]) {
    assert.ok(validUsername(suggestUsername(name)));
  }
  for (const value of ['ab', '3student', 'Name', 'my name', 'a'.repeat(31)]) assert.ok(!validUsername(value));
});

test('interrupted onboarding resumes only at an authoritative step', () => {
  assert.equal(onboardingStep(pending), 'email');
  assert.equal(onboardingStep({ ...pending, email_verified: true }), 'email');
  const verified = { ...pending, email_verified: true, otp_verified: true };
  assert.equal(onboardingStep(verified), 'password');
  assert.equal(onboardingStep({ ...verified, password_ready: true }), 'profile');
  assert.equal(onboardingStep({ ...pending, complete: true }), 'existing');
});

test('pending and legacy accounts retain different access decisions', async () => {
  assert.equal((await readCampusOnboarding(client(pending))).can_access, false);
  const legacy = { ...pending, complete: true, can_access: true, email_verified: true, email: 'akash@jecrc.edu.in' };
  assert.equal((await readCampusOnboarding(client(legacy))).can_access, true);
});

test('missing, malformed, inconsistent and failed RPC results fail closed', async () => {
  for (const value of [null, {}, { complete: true }, { ...pending, can_access: 'true' },
    { ...pending, can_access: true }, { ...pending, complete: true, can_access: true }]) {
    await assert.rejects(readCampusOnboarding(client(value)));
  }
  await assert.rejects(readCampusOnboarding(client(pending, { message: 'unavailable' })));
  await assert.rejects(readCampusOnboarding({ rpc: async () => { throw new Error('offline'); } }));
});
