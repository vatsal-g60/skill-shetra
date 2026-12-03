import { useEffect, useRef } from 'react';

export default function ConfirmDialog({ title, message, confirmLabel, busy, onConfirm, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="checkout-dialog" aria-labelledby="confirmation-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="card-lg">
      <h2 id="confirmation-title">{title}</h2>
      <p style={{ margin: '16px 0', lineHeight: 1.6 }}>{message}</p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <button autoFocus className="btn-outline" disabled={busy} onClick={onClose}>Keep service</button>
        <button className="btn-coral" disabled={busy} onClick={onConfirm}>{busy ? 'Please wait…' : confirmLabel}</button>
      </div>
    </div>
  </dialog>;
}
