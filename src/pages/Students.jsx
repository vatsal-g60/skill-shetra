import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function Students() {
  const [rows, setRows] = useState(null);
  const [listError, setListError] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const result = await supabase.rpc("list_student_invitations");
      if (result.error) throw result.error;
      setRows(result.data); setListError(false);
    } catch { setListError(true); }
  }, []);
  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  async function invite(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setMessage("");
    try {
      const {error} = await supabase.functions.invoke("invite-student", {body: Object.fromEntries(fields)});
      if (error) {
        const details = await error.context?.json?.().catch(() => null);
        throw new Error(details?.message || "Invitation could not be confirmed. Check the list and try again.");
      }
      setMessage("Invitation sent."); form.reset();
    } catch (e) { setMessage(e.message); }
    finally { await refresh(); setBusy(false); }
  }
  return <main className="page-container" style={{maxWidth:760}}>
    <h1>Student invitations</h1>
    <form className="card" onSubmit={invite}>
      <label>Student name<input name="name" maxLength={120} required /></label>
      <label>University email<input name="email" type="email" required /></label>
      <button className="btn-yellow" disabled={busy}>{busy ? "Sending…" : "Invite student"}</button>
    </form>
    <p role="status">{message}</p>
    <h2>Invitations</h2><button className="btn-outline" onClick={refresh}>Refresh</button>
    {listError ? <p role="alert">Invitations could not be loaded.</p> : !rows ? <p>Loading…</p>
      : rows.length ? <ul>{rows.map(row => <li key={row.email}>{row.full_name} · {row.email} · {row.status}</li>)}</ul>
      : <p>No invitations yet.</p>}
  </main>;
}
