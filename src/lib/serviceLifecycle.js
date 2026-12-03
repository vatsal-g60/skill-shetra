const settledStatuses = new Set(['completed', 'resolved', 'cancelled', 'declined', 'expired']);

export function hasUnresolvedOrders(orders, serviceId) {
  return orders.some(order => order.serviceId === serviceId &&
    (!settledStatuses.has(order.status) || order.escrowStatus === 'held'));
}

export const ARCHIVE_MESSAGE = 'Archive this service? It will no longer appear in the marketplace. Existing orders and disputes will continue until settled. You can activate it again from My Services.';
export const DELETE_MESSAGE = 'Permanently delete this service? This cannot be undone. Previous order history will remain available.';
