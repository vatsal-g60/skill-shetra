import PageLink from '../components/PageLink';

export default function Payments() {
  return <main className="page-container" style={{ maxWidth: 850 }}>
    <h1 className="page-title">How payments work</h1>
    <div className="card" style={{ display: 'grid', gap: 24 }}>
      <section><h2>Placing an order</h2><p>The price shown at checkout is taken from your available tokens when you confirm. It is held by the platform until the order is settled. This arrangement is called escrow.</p></section>
      <section><h2>Waiting for the seller</h2><p>The order shows the deadline for the seller to accept or decline. You can cancel for a full refund before acceptance. A decline or an unanswered request that expires also results in a full refund. Automatic processing may take a few minutes after the deadline.</p></section>
      <section><h2>Once work starts</h2><p>After acceptance, cancellation requires the other participant’s approval. If approved, the buyer receives a full refund.</p></section>
      <section><h2>Reviewing a delivery</h2><p>You have three days to accept the official delivery, request an available revision, or raise a dispute. Accepting the work pays the seller and completes the order. If you take no action before the review deadline, the seller is paid automatically.</p></section>
      <section><h2>Disputes</h2><p>Payment pauses while the case is reviewed. The outcome may be a buyer refund, seller payment, or a split between them. Your order records the decision and amounts.</p></section>
      <section><h2>Your wallet</h2><p>Available tokens can be used for new orders. Tokens committed to orders remain unavailable until paid or refunded. Transaction history records each movement.</p></section>
      <PageLink page="wallet">View my wallet</PageLink>
    </div>
  </main>;
}
