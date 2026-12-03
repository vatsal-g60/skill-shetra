// Apply only to platform-generated notices, never messages written by users.
export function paymentNotice(text = '') {
  return text.replace(/escrowed tokens/gi, 'order payment')
    .replace(/held (securely )?in escrow/gi, 'pending completion')
    .replace(/escrow/gi, 'payment');
}

export function transactionLabel(type = '') {
  const labels = { escrow_hold: 'Order payment reserved', escrow_release: 'Seller payment',
    escrow_refund: 'Order refund', refund: 'Order refund' };
  return labels[type] || paymentNotice(type.replaceAll('_', ' '));
}
