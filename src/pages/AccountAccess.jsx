import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export default function AccountAccess({ page }) {
  const request = page === "forgot";
  const [hash] = useState(() => new URLSearchParams(location.hash.slice(1)).get("token_hash"));
  const [client] = useState(() => request ? null : createClient(
    import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY,
    { auth: { storageKey: "skill-shetra-password-link", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  ));
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (hash) history.replaceState(null, "", location.pathname);
  }, [hash]);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setError("");
    if (!request && fields.get("password") !== fields.get("confirm")) {
      setError("The two passwords must match."); return;
    }
    setBusy(true);
    try {
      if (request) {
        const result = await supabase.auth.resetPasswordForEmail(fields.get("email").trim(), {
          redirectTo: location.origin + "/reset-password",
        });
        if (result.error) throw result.error;
      } else {
        if (!verified) {
          const result = await client.auth.verifyOtp({ token_hash: hash, type: page === "activate" ? "invite" : "recovery" });
          if (result.error || !result.data.session) { setInvalid(true); return; }
          setVerified(true);
        }
        const result = await client.auth.updateUser({ password: fields.get("password") });
        if (result.error) throw result.error;
        await client.auth.signOut({ scope: "local" });
      }
      setDone(true);
    } catch (e) { setError(e.message || "Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="page-container" style={{maxWidth:540}}>
    <h1>{request ? "Forgot password" : page === "activate" ? "Activate your campus account" : "Reset your password"}</h1>
    {done ? <p role="status">{request ? "If your account exists, check your college inbox for the reset link." : "Your password is saved. You can sign in with your college email."}</p>
      : !request && (!hash || invalid) ? <p role="alert">This link is incomplete, expired, or already used. <a href="/forgot-password">Request a new password link</a>.</p>
      : <form onSubmit={submit} className="card">
        {request ? <label>College email<input type="email" name="email" autoComplete="email" required /></label>
          : <><label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
            <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label></>}
        {error && <p role="alert">{error}</p>}
        <button className="btn-yellow" disabled={busy}>{busy ? "Please wait…" : request ? "Send reset link" : "Save password"}</button>
      </form>}
    <a href="/login">Return to sign in</a>
  </main>;
}
