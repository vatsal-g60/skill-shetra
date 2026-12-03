import PageLink from "../components/PageLink";
import { useEffect, useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import ConfirmDialog from "../components/ConfirmDialog";
import { DELETE_MESSAGE, hasUnresolvedOrders } from "../lib/serviceLifecycle";

import { MIN_REQUIREMENTS_WORDS, MAX_REQUIREMENTS_LENGTH, countWords, validRequirements, REQUIREMENTS_MESSAGE } from "../lib/requirements";

export default function ServiceDetail({ serviceId }) {
  const { data, navigate, currentUser, showToast, placeOrder, deleteService } = useApp();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [checkoutStep, setCheckoutStep] = useState(null);
  const [requirements, setRequirements] = useState("");
  const [placing, setPlacing] = useState(false);

  const service = (data.services || []).find((item) => item.id === serviceId);

  if (!service || (service.status !== 'active' && service.sellerId !== currentUser?.id)) {
    return (
      <div className="page-container">
        <p>Service not found or no longer available.</p>
      </div>
    );
  }

  const seller = data.users.find((user) => user.id === service.sellerId);
  const isSeller = currentUser?.id === service.sellerId;
  const sellerName = seller?.full_name || seller?.name || "Verified Student";
  const cleanRequirements = requirements.trim();
  const requirementsValid = validRequirements(cleanRequirements);
  const deletionBlocked = hasUnresolvedOrders(data.orders || [], service.id);
  const deletionEnabled = import.meta.env.VITE_SERVICE_DELETION_ENABLED === 'true';
  const confirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      const result = await deleteService(service.id);
      if (!result.ok) { showToast(result.message, 'error'); return; }
      showToast('Service deleted. Your order history is still available.', 'success');
      navigate('dashboard');
    } catch {
      showToast('The deletion could not be confirmed. Refresh your dashboard before trying again.', 'error');
    } finally { setDeleting(false); setDeleteOpen(false); }
  };

  const openCheckout = () => {
    if (!currentUser) {
      navigate("login");
      return;
    }

    if (service.status !== "active") {
      showToast("This service is not accepting orders right now.", "error");
      return;
    }

    if (isSeller) {
      showToast("You cannot order your own service.", "error");
      return;
    }

    if ((currentUser.tokens ?? 0) < service.price) {
      showToast("Not enough tokens in your wallet.", "error");
      return;
    }

    setCheckoutStep("requirements");
  };

  const closeCheckout = () => {
    if (placing) return;
    setCheckoutStep(null);
  };

  const continueToConfirmation = () => {
    if (!requirementsValid) {
      showToast(
        REQUIREMENTS_MESSAGE,
        "error"
      );
      return;
    }

    setCheckoutStep("confirm");
  };

  const confirmOrder = async () => {
    if (placing) return;
    if (!requirementsValid) {
      setCheckoutStep("requirements");
      return;
    }

    setPlacing(true);
    const result = await placeOrder(service.id, cleanRequirements);
    setPlacing(false);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setCheckoutStep(null);
    setRequirements("");
    showToast(
      "Order placed. Waiting for the seller to respond.",
      "success"
    );
    navigate("order-detail", result.order.id);
  };

  return (
    <div className="page-container" style={{ maxWidth: 860 }}>
      <button
        onClick={() => navigate("marketplace")}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: 15,
          marginBottom: 24,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        ← Back
      </button>

      <div className="card-lg">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <span className="tag-yellow">{service.category}</span>
          {isSeller && (
            <span
              style={{
                border: "var(--border)",
                padding: "4px 10px",
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
              }}
            >
              {service.status}
            </span>
          )}
        </div>

        <h1
          style={{
            fontFamily: "'Bebas Neue', cursive",
            fontSize: 52,
            letterSpacing: 1,
            marginBottom: 8,
          }}
        >
          {service.title}
        </h1>

        <p style={{ fontSize: 15, color: "#666", marginBottom: 28 }}>
          by{" "}
          <PageLink page="profile" id={service.sellerId}>{sellerName}</PageLink>
        </p>

        <h3 style={{ fontWeight: 700, fontSize: 17, marginBottom: 10 }}>
          Description
        </h3>
        <p
          style={{
            fontSize: 15,
            lineHeight: 1.7,
            color: "#333",
            marginBottom: 28,
            whiteSpace: "pre-wrap",
          }}
        >
          {service.description}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 16,
            marginBottom: 28,
          }}
        >
          <InfoBox label="Delivery" value={`${service.deliveryTime} Days`} />
          <InfoBox label="Revisions" value={service.revisionsAllowed} />
          <InfoBox label="Payment" value="Protected payment" />
        </div>

        <div
          style={{
            background: "#fffde7",
            border: "2px solid var(--yellow)",
            padding: "14px 18px",
            marginBottom: 28,
            fontSize: 14,
            lineHeight: 1.55,
          }}
        >
          <PageLink page="payments">How payments and refunds work</PageLink>
        </div>

        <hr className="divider" />

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 20,
            flexWrap: "wrap",
            marginTop: 24,
          }}
        >
          <div>
            <p
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: "uppercase",
                color: "#888",
                marginBottom: 4,
              }}
            >
              Price
            </p>
            <p
              style={{
                fontFamily: "'Bebas Neue', cursive",
                fontSize: 48,
                letterSpacing: 1,
              }}
            >
              {service.price} Tokens
            </p>
            

            {currentUser && (
              <p style={{ fontSize: 13, color: "#888", marginTop: 6 }}>
                Your balance: <strong>{currentUser.tokens ?? 0} Tokens</strong>
              </p>
            )}
          </div>

          <div style={{ textAlign: "right" }}>
            <button
              className="btn-coral"
              style={{ fontSize: 16, padding: "14px 32px" }}
              onClick={openCheckout}
              disabled={isSeller || service.status !== "active"}
            >
              Place Order
            </button>
            {isSeller && (
              <p style={{ fontSize: 12, color: "#999", marginTop: 8 }}>
                This is your service
              </p>
            )}
          </div>
        </div>
      </div>

      {isSeller && <section className="card" style={{ marginTop: 24 }}>
        <h2>Manage service</h2>
        <p style={{ margin: '12px 0' }}>{deletionBlocked
          ? 'Finish or resolve all orders before deleting this service. Decline any pending requests first.'
          : 'Permanently remove this listing. Previous order history will remain available.'}</p>
        {!deletionEnabled && <p style={{ marginBottom: 12 }}>Service deletion is not available yet. You can archive the service from your dashboard.</p>}
        <button className="btn-coral" disabled={deletionBlocked || !deletionEnabled || deleting} onClick={() => setDeleteOpen(true)}>Delete service</button>
      </section>}
      {deleteOpen && <ConfirmDialog title="Delete this service?" message={DELETE_MESSAGE} confirmLabel="Delete permanently" busy={deleting} onConfirm={confirmDelete} onClose={() => setDeleteOpen(false)} />}

      <PageLink page="profile" id={service.sellerId}
        className="card"
        style={{
          marginTop: 24,
          display: "flex",
          alignItems: "center",
          gap: 20,
          cursor: seller?.id ? "pointer" : "default",
        }}
      >
        <div className="avatar-lg">{sellerName[0]?.toUpperCase()}</div>
        <div>
          <p style={{ fontWeight: 700, fontSize: 18 }}>{sellerName}</p>
          <p style={{ fontSize: 13, color: "#777" }}>
            @{seller?.username || "student"}
          </p>
          <div
            style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}
          >
            {(seller?.skills || []).map((skill) => (
              <span key={skill} className="tag-yellow" style={{ fontSize: 11 }}>
                {skill}
              </span>
            ))}
          </div>
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right" }}>
          <p style={{ fontSize: 13, color: "#888" }}>Community Points</p>
          <p style={{ fontWeight: 800, fontSize: 28 }}>{seller?.points ?? 0}</p>
        </div>
      </PageLink>

      {checkoutStep && (
        <CheckoutModal
          step={checkoutStep}
          service={service}
          requirements={requirements}
          requirementsValid={requirementsValid}
          placing={placing}
          onRequirementsChange={setRequirements}
          onContinue={continueToConfirmation}
          onBack={() => setCheckoutStep("requirements")}
          onConfirm={confirmOrder}
          onClose={closeCheckout}
        />
      )}
    </div>
  );
}

function CheckoutModal({
  step,
  service,
  requirements,
  requirementsValid,
  placing,
  onRequirementsChange,
  onContinue,
  onBack,
  onConfirm,
  onClose,
}) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={dialogRef} className="checkout-dialog" aria-labelledby="checkout-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === dialogRef.current) onClose(); }}>
      <div
        className="card-lg"
        style={{
          width: "100%",
          maxWidth: 620,
          maxHeight: "90vh",
          overflowY: "auto",
          background: "white",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {step === "requirements" ? (
          <>
            <p
              style={{
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                color: "#777",
                marginBottom: 6,
              }}
            >
              Step 1 of 2
            </p>
            <h2 id="checkout-title" style={{ marginBottom: 10 }}>
              Describe the work you need
            </h2>
            <p style={{ color: "#555", lineHeight: 1.6, marginBottom: 16 }}>
              Give the seller enough detail to decide whether to accept the
              order. Include output format, style, deadline context, reference
              links, and anything that must not be missed.
            </p>

            <textarea
              aria-label="Work requirements"
              autoFocus
              value={requirements}
              maxLength={MAX_REQUIREMENTS_LENGTH}
              onChange={(event) => onRequirementsChange(event.target.value)}
              placeholder="Example: Edit a 60-second reel in a clean blue theme, add subtitles, use the second logo from this Drive link, and export in 1080p..."
              style={{ minHeight: 190, resize: "vertical" }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                marginTop: 8,
                fontSize: 12,
                color: requirementsValid ? "#555" : "#b45309",
              }}
            >
              <span aria-live="polite">{countWords(requirements)} words · Minimum {MIN_REQUIREMENTS_WORDS} words</span>
              <span>
                {requirements.length}/{MAX_REQUIREMENTS_LENGTH} characters
              </span>
            </div>

            <div
              style={{
                marginTop: 16,
                padding: 13,
                border: "var(--border)",
                background: "#f8fafc",
                fontSize: 13,
                lineHeight: 1.55,
              }}
            >
              Include reference links here. You can share files in the order conversation after placing your order.
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 22,
              }}
            >
              <button className="btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button
                className="btn-yellow"
                onClick={onContinue}
                disabled={!requirementsValid}
              >
                Review Order
              </button>
            </div>
          </>
        ) : (
          <>
            <p
              style={{
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                color: "#777",
                marginBottom: 6,
              }}
            >
              Step 2 of 2
            </p>
            <h2 id="checkout-title" style={{ marginBottom: 12 }}>
              Confirm your order
            </h2>

            <div style={{ border: "var(--border)", padding: 14 }}>
              <p style={{ fontWeight: 700 }}>{service.title}</p>
              <p style={{ marginTop: 6, color: "#555" }}>
                {service.price} tokens · {service.deliveryTime} days · up to{" "}
                {service.revisionsAllowed} revisions
              </p>
            </div>

            <div style={{ marginTop: 16 }}>
              <p style={{ fontWeight: 700, marginBottom: 7 }}>
                Your requirements
              </p>
              <div
                style={{
                  border: "var(--border)",
                  padding: 14,
                  whiteSpace: "pre-wrap",
                  maxHeight: 180,
                  overflowY: "auto",
                  lineHeight: 1.55,
                }}
              >
                {requirements.trim()}
              </div>
            </div>

            <div
              style={{
                marginTop: 16,
                padding: 14,
                background: "#fffde7",
                border: "2px solid var(--yellow)",
                fontSize: 14,
                lineHeight: 1.6,
              }}
            >
              <strong>{service.price} tokens will be deducted now</strong> and
              held securely in escrow. The seller receives payment when you accept the delivery, or when the review deadline passes without a revision request or dispute. You receive a full refund if you cancel before the
              seller accepts, if the seller declines, or if the order expires.
              After acceptance, cancellation requires the other party’s approval
              or an admin decision.
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                marginTop: 22,
                flexWrap: "wrap",
              }}
            >
              <button
                className="btn-outline"
                onClick={onBack}
                disabled={placing}
              >
                ← Edit Requirements
              </button>
              <button
                className="btn-coral"
                onClick={onConfirm}
                disabled={placing}
              >
                {placing
                  ? "Placing Order..."
                  : `Confirm & Pay ${service.price} Tokens`}
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

function InfoBox({ label, value }) {
  return (
    <div style={{ border: "var(--border)", padding: 14, background: "white" }}>
      <p style={{ fontSize: 11, color: "#777", textTransform: "uppercase" }}>
        {label}
      </p>
      <p style={{ fontWeight: 700, marginTop: 6 }}>{value}</p>
    </div>
  );
}
