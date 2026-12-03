import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useApp } from '../context/AppContext';
import { CAMPUS_UNAVAILABLE, isCampusEmail, onboardingStep, readCampusOnboarding, signupEnabled, suggestUsername, validUsername } from '../lib/campusSignup';

export default function Signup({ authClient = null, initialEnrollment = null }) {
  const { currentUser, navigate, showToast } = useApp();
  const [client] = useState(() => authClient || createClient(
    import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY,
    { auth: { storageKey: 'skill-shetra-signup', storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }
  ));
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState(initialEnrollment?.email || '');
  const [code, setCode] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [restoring, setRestoring] = useState(signupEnabled && !currentUser);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  useEffect(() => {
    let active = true;
    if (!authClient) client.auth.startAutoRefresh();
    async function restoreSetup() {
      if (!signupEnabled || currentUser) return;
      try {
        const { data, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        if (data.session) {
          const state = await readCampusOnboarding(client);
          if (!active) return;
          setEmail(state.email);
          setEmailVerified(state.email_verified && state.otp_verified);
          setStep(onboardingStep(state));
        }
        if (active) setRestoreFailed(false);
      } catch {
        if (active) setRestoreFailed(true);
      } finally {
        if (active) setRestoring(false);
      }
    }
    restoreSetup();
    return () => { active = false; if (!authClient) client.auth.stopAutoRefresh(); };
  }, [client, authClient, currentUser, restoreAttempt]);

  async function finishSetup() {
    const result = await client.auth.signOut({ scope: 'local' });
    if (result.error) throw new Error('Your account is ready, but we could not close this setup session. Please retry.');
    if (authClient) {
      navigate('login');
      showToast('Your account is ready. Sign in with your college email and password.', 'success');
    } else setStep('done');
  }

  async function sendCode() {
    if (!isCampusEmail(email)) throw new Error(CAMPUS_UNAVAILABLE);
    if (!signupEnabled) throw new Error('Student signup is being prepared. Please check back soon.');
    // Fail closed until the reviewed backend explicitly enables this flow.
    const readiness = await client.rpc('campus_signup_status', { p_email: email.trim().toLowerCase() });
    if (readiness.error || readiness.data?.enabled !== true) {
      throw new Error('Student signup is temporarily unavailable. Please try again later.');
    }
    const result = await client.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: !authClient } });
    if (result.error) throw result.error;
    setCode('');
    setEmailVerified(false);
    setCooldown(60);
    setStep('code');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      if (step === 'email') await sendCode();
      if (step === 'code') {
        if (!emailVerified) {
          const result = await client.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
          if (result.error || !result.data.session) throw new Error('That code is invalid or has expired. Check it or request a new one.');
          setEmailVerified(true);
        }
        // Backend checks verified identity, eligibility, and existing onboarding state.
        const state = await readCampusOnboarding(client);
        setStep(onboardingStep(state));
      }
      if (step === 'password') {
        if (fields.get('password') !== fields.get('confirm')) throw new Error('The passwords must match.');
        // A previous password update may have succeeded even if its follow-up
        // lookup failed. Retry that lookup before submitting the password again.
        const before = await readCampusOnboarding(client);
        if (before.complete || before.password_ready) {
          setStep(onboardingStep(before));
          return;
        }
        const result = await client.auth.updateUser({ password: fields.get('password') });
        if (result.error) throw result.error;
        const state = await readCampusOnboarding(client);
        if (!state.password_ready) throw new Error('We could not confirm your new password. Please try again.');
        setStep('profile');
      }
      if (step === 'profile') {
        if (!name.trim() || !validUsername(username)) throw new Error('Enter your name and a username of 3–30 characters, starting with a letter. Use lowercase letters, numbers, or underscores.');
        const result = await client.rpc('complete_campus_signup', {
          p_full_name: name.trim(), p_username: username,
          p_skills: String(fields.get('skills') || '').split(',').map(value => value.trim()).filter(Boolean),
          p_interest: fields.get('interest'),
        });
        if (result.error) {
          if (result.error.code === '23505') throw new Error('That username is taken. Try another suggestion or edit it.');
          throw new Error('We could not save your profile. Please try again.');
        }
        if (result.data?.complete !== true) throw new Error('Your account setup could not be confirmed. Please retry.');
        await finishSetup();
      }
    } catch (failure) { setError(failure.message || 'Please try again.'); }
    finally { setBusy(false); }
  }

  if (currentUser) return <main className="page-container"><h1>You’re already signed in</h1><p>Your existing account is ready to use.</p><a href="/dashboard">Go to dashboard</a></main>;
  if (restoring) return <main className="page-container"><p role="status">Checking your account setup…</p></main>;
  if (restoreFailed) return <main className="page-container"><h1>Resume your account setup</h1><p role="alert">We could not check your saved session. Please retry when your connection is available.</p><button className="btn-yellow" onClick={() => { setRestoring(true); setRestoreAttempt(value => value + 1); }}>Retry</button></main>;
  return <main className="page-container" style={{ maxWidth: 600 }}>
    <h1>Join your campus</h1>
    {step === 'done' || step === 'existing' ? <><p role="status">{step === 'done' ? 'Your account is ready. Sign in with your college email and password.' : 'You already have an account. Sign in, or use Forgot password if you need help.'}</p>{step === 'existing' && <button className="btn-yellow" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await finishSetup(); } catch (failure) { setError(failure.message); } finally { setBusy(false); } }}>Continue to sign in</button>}{error && <p role="alert">{error}</p>}</> :
      <form className="card" onSubmit={submit} style={{ marginTop: 20 }}>
        <fieldset disabled={busy || !signupEnabled} style={{ border: 0, display: 'grid', gap: 16, minWidth: 0 }}>
          {!signupEnabled && <p role="status">Student signup is being prepared. Please check back soon.</p>}
          {step === 'email' && <><p>{authClient ? 'Verify your college email to finish setting up your account.' : 'Use your college email to get started.'}</p><label>College email<input type="email" autoComplete="email" required readOnly={Boolean(authClient)} value={email} onChange={event => setEmail(event.target.value)} placeholder="name.rollnumber@jecrcu.edu.in" /></label></>}
          {step === 'code' && <>{emailVerified ? <p>Email verified. Continue to account setup.</p> : <><p>Enter the code sent to {email.trim()}. Check your spam folder too.</p><label>Verification code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required value={code} onChange={event => setCode(event.target.value)} /></label>
            <button type="button" className="btn-outline" disabled={cooldown > 0} onClick={async () => { setBusy(true); setError(''); try { await sendCode(); } catch (failure) { setError(failure.message); } finally { setBusy(false); } }}>{cooldown ? `Resend in ${cooldown}s` : 'Resend code'}</button>
            {!authClient && <button type="button" className="plain-control" onClick={() => { setStep('email'); setCode(''); setEmailVerified(false); setError(''); }}>Change email</button>}</>}</>}
          {step === 'password' && <><p>Email verified. Choose your password.</p><label>Password<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label><label>Confirm password<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label></>}
          {step === 'profile' && <><label>Your name<input autoComplete="name" value={name} maxLength={120} required onChange={event => setName(event.target.value)} onBlur={() => { if (!username && name.trim()) setUsername(suggestUsername(name)); }} /></label>
            <label>Username<input autoCapitalize="none" spellCheck={false} value={username} minLength={3} maxLength={30} required onChange={event => setUsername(event.target.value.toLowerCase())} /></label>
            <button type="button" className="btn-outline" onClick={() => setUsername(suggestUsername(name))}>Suggest another username</button>
            <p>Your username is reserved when you finish setup.</p>
            <label>Skills (optional)<input name="skills" maxLength={500} placeholder="Design, tutoring, video editing" /></label>
            <label>What brings you here?<select name="interest" defaultValue="both"><option value="both">Buying and offering services</option><option value="buy">Finding services</option><option value="sell">Offering services</option></select></label><p>You can buy and sell regardless of this preference.</p></>}
          {error && <p role="alert">{error}</p>}
          <button className="btn-yellow" type="submit">{busy ? 'Please wait…' : step === 'email' ? 'Next' : step === 'code' ? emailVerified ? 'Continue setup' : 'Verify email' : step === 'password' ? 'Save password' : 'Finish setup'}</button>
        </fieldset>
      </form>}
    {authClient && <button type="button" className="btn-outline" disabled={busy} onClick={async () => {
      setBusy(true); setError('');
      try {
        const result = await client.auth.signOut({ scope: 'local' });
        if (result.error) throw result.error;
        navigate('login');
      } catch { setError('Could not sign out. Please retry.'); }
      finally { setBusy(false); }
    }}>Sign out of setup</button>}
    {!authClient && <p style={{ marginTop: 20 }}>Already registered? <a href="/login">Log in</a></p>}
  </main>;
}
