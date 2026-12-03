import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function AccountEnforcement({ disputeId, buyerId, sellerId }) {
  const enabled = import.meta.env.VITE_ACCOUNT_ENFORCEMENT_ENABLED === 'true';
  const [context, setContext] = useState(null);
  const [target, setTarget] = useState(sellerId);
  const [action, setAction] = useState('warning');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const requestRef = useRef(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    supabase.rpc('owner_account_enforcement_context', { p_dispute_id: disputeId }).then(({ data, error }) => {
      if (active) setContext(error || typeof data?.can_manage !== 'boolean'
        ? { can_manage: false } : { ...data, events: Array.isArray(data.events) ? data.events : [] });
    }).catch(() => { if (active) setContext({ can_manage: false }); });
    return () => { active = false; };
  }, [enabled, disputeId, attempt]);
  async function submit(event) {
    event.preventDefault();
    if (busy || context?.can_manage !== true) return;
    const fields = new FormData(event.currentTarget);
    const reason = String(fields.get('reason')).trim();
    if (reason.length < 20) { setMessage('Explain the reason in at least 20 characters.'); return; }
    if (!window.confirm(`Confirm ${action} for the selected participant? The reason will be recorded in their account history.`)) return;
    const payload = { p_dispute_id: disputeId, p_user_id: target, p_action: action,
      p_reason: reason, p_days: action === 'suspend' ? Number(fields.get('days')) : null };
    const signature = JSON.stringify(payload);
    if (requestRef.current?.signature !== signature) requestRef.current = { signature, id: crypto.randomUUID() };
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.rpc('owner_apply_account_action', { ...payload, p_request_id: requestRef.current.id });
      if (error) throw error;
      setMessage('Account action recorded.');
    } catch { setMessage('The action could not be confirmed. Check the history before retrying.'); }
    finally { setBusy(false); setAttempt(value => value + 1); }
  }
  return <section className="card" style={{ marginTop: 24 }}>
    <h2>Account conduct</h2>
    <p style={{ margin: '12px 0' }}>Losing a dispute does not automatically mean misconduct. Review the evidence before restricting an account.</p>
    {!enabled ? <p>Account warnings and restrictions are not available yet.</p> : context === null ? <p>Checking owner access…</p> : context?.can_manage !== true ? <p>Owner access could not be verified. <button className="plain-control" onClick={() => setAttempt(value => value + 1)}>Try again</button></p> : <>
      <form onSubmit={submit}><fieldset disabled={busy} style={{ border: 0, display: 'grid', gap: 12 }}>
        <label>Participant<select value={target} onChange={event => setTarget(event.target.value)}><option value={sellerId}>Seller</option><option value={buyerId}>Buyer</option></select></label>
        <label>Action<select value={action} onChange={event => setAction(event.target.value)}><option value="warning">Issue warning</option><option value="suspend">Suspend temporarily</option><option value="ban">Ban indefinitely</option><option value="restore">Restore access</option></select></label>
        {action === 'suspend' && <label>Suspension days<input name="days" type="number" min={1} max={365} defaultValue={7} required /></label>}
        <label>Reason<textarea name="reason" minLength={20} maxLength={2000} required placeholder="Explain the conduct, evidence, and expected improvement." /></label>
        <button className="btn-coral">{busy ? 'Saving…' : 'Record action'}</button>
      </fieldset></form>
      <p role="status">{message}</p>
      <h3 style={{ marginTop: 20 }}>Previous actions</h3>
      {context.events?.length ? <ul>{context.events.map(item => <li key={item.id}><strong>{item.action} · {item.user_id === sellerId ? 'Seller' : 'Buyer'}</strong><p>{item.reason}</p><p>{new Date(item.created_at).toLocaleString()}</p></li>)}</ul> : <p>No recorded actions for these participants.</p>}
    </>}
  </section>;
}
