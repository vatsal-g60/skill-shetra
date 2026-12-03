export const CAMPUS_DOMAIN = 'jecrcu.edu.in';
export const CAMPUS_UNAVAILABLE = "Skill Shetra isn’t available at your college yet. We will be coming soon to your college.";
export const signupEnabled = import.meta.env?.VITE_CAMPUS_SIGNUP_ENABLED === 'true';

export function isCampusEmail(value) {
  return /^[^@\s]+@jecrcu\.edu\.in$/i.test(value.trim());
}

// Suggestions are candidates; the database must reserve the final username atomically.
export function suggestUsername(name) {
  const cleaned = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'student';
  const base = /^[a-z]/.test(cleaned) ? cleaned : `u${cleaned}`;
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0] % 100000;
  return `${base}${suffix.toString().padStart(5, '0')}`;
}

export function validUsername(value) {
  return /^[a-z][a-z0-9_]{2,29}$/.test(value);
}

// Reject an absent/partial contract; never interpret a failed lookup as approval.
export async function readCampusOnboarding(client) {
  const { data, error } = await client.rpc('campus_onboarding_status');
  if (error || !data || !['complete', 'can_access', 'email_verified', 'otp_verified', 'password_ready']
    .every(key => typeof data[key] === 'boolean') || typeof data.email !== 'string'
    || (data.can_access && (!data.complete || !data.email_verified))) {
    throw new Error('We could not check your account setup. Please try again.');
  }
  return data;
}

export function onboardingStep(state) {
  if (state.complete) return 'existing';
  if (!state.email_verified || !state.otp_verified) return 'email';
  return state.password_ready ? 'profile' : 'password';
}
