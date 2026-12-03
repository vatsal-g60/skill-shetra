import { useMemo, useState } from "react";
import { useApp } from "../context/AppContext";
import AccountEnforcement from "../components/AccountEnforcement";

const RESOLUTION_LABELS = {
  refund_buyer: "Full refund to buyer",
  pay_seller: "Full payment to seller",
  split: "Split settlement",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getName(user, fallback) {
  return user?.full_name || user?.name || fallback;
}

export default function AdminDisputes() {
  const {
    currentUser,
    data,
    navigate,
    showToast,
    resolveOrderDispute,
    openOrderFile,
    refreshOrders,
    refreshOrderWorkspace,
  } = useApp();

  const [selectedDisputeId, setSelectedDisputeId] = useState(null);
  const [resolution, setResolution] = useState("refund_buyer");
  const [resolutionNote, setResolutionNote] = useState("");
  const [buyerTokens, setBuyerTokens] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openingFileId, setOpeningFileId] = useState(null);

  const disputes = useMemo(
    () =>
      [...(data.orderDisputes || [])].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      ),
    [data.orderDisputes]
  );

  const openDisputes = disputes.filter((item) => item.status === "open");
  const resolvedDisputes = disputes.filter((item) => item.status !== "open");

  const effectiveSelectedDisputeId = disputes.some(
    (item) => item.id === selectedDisputeId
  )
    ? selectedDisputeId
    : openDisputes[0]?.id || resolvedDisputes[0]?.id || null;

  const selectedDispute = disputes.find(
    (item) => item.id === effectiveSelectedDisputeId
  );
  const order = (data.orders || []).find(
    (item) => item.id === selectedDispute?.orderId
  );
  const buyer = data.users.find((item) => item.id === order?.buyerId);
  const seller = data.users.find((item) => item.id === order?.sellerId);

  const messages = useMemo(
    () =>
      (data.orderMessages || [])
        .filter((item) => item.orderId === order?.id)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [data.orderMessages, order?.id]
  );

  const deliveries = useMemo(
    () =>
      (data.orderDeliveries || [])
        .filter((item) => item.orderId === order?.id)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [data.orderDeliveries, order?.id]
  );

  const revisions = useMemo(
    () =>
      (data.orderRevisionRequests || [])
        .filter((item) => item.orderId === order?.id)
        .sort((a, b) => a.revisionNumber - b.revisionNumber),
    [data.orderRevisionRequests, order?.id]
  );

  const cancellationRequests = useMemo(
    () =>
      (data.orderCancellationRequests || [])
        .filter((item) => item.orderId === order?.id)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [data.orderCancellationRequests, order?.id]
  );

  const files = useMemo(
    () =>
      (data.orderFiles || [])
        .filter((item) => item.orderId === order?.id)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [data.orderFiles, order?.id]
  );

  const handleSelectDispute = (dispute) => {
    const disputeOrder = data.orders.find(
      (item) => item.id === dispute.orderId
    );

    setSelectedDisputeId(dispute.id);
    setResolution("refund_buyer");
    setResolutionNote("");
    setBuyerTokens(
      disputeOrder ? Math.max(1, Math.floor(disputeOrder.amount / 2)) : 1
    );
  };

  if (!currentUser) return null;

  if (currentUser.role !== "college_admin") {
    return (
      <div className="page-container">
        <div className="card">
          <h1>Access denied</h1>
          <p style={{ marginTop: 10, color: "#666" }}>
            This page is available only to the college administrator.
          </p>
          <button
            className="btn-outline"
            style={{ marginTop: 16 }}
            onClick={() => navigate("dashboard")}
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const handleRefresh = async () => {
    setRefreshing(true);

    try {
      await Promise.all([refreshOrders(), refreshOrderWorkspace()]);
      showToast("Dispute data refreshed.", "success");
    } catch (error) {
      console.error("Admin dispute refresh failed:", error);
      showToast("Could not refresh dispute data.", "error");
    } finally {
      setRefreshing(false);
    }
  };

  const handleOpenFile = async (file) => {
    setOpeningFileId(file.id);
    const result = await openOrderFile(file);
    setOpeningFileId(null);

    if (!result.ok) {
      showToast(result.message, "error");
    }
  };

  const handleResolve = async (event) => {
    event.preventDefault();

    if (!selectedDispute || !order) return;

    const cleanNote = resolutionNote.trim();

    if (cleanNote.length < 20) {
      showToast("Enter a resolution note of at least 20 characters.", "error");
      return;
    }

    if (
      resolution === "split" &&
      (!Number.isInteger(Number(buyerTokens)) ||
        Number(buyerTokens) < 1 ||
        Number(buyerTokens) >= order.amount)
    ) {
      showToast(
        `Buyer share must be between 1 and ${order.amount - 1} tokens.`,
        "error"
      );
      return;
    }

    const buyerAward =
      resolution === "refund_buyer"
        ? order.amount
        : resolution === "split"
          ? Number(buyerTokens)
          : 0;
    const sellerAward = order.amount - buyerAward;

    const confirmed = window.confirm(
      `Finalise this dispute? Buyer will receive ${buyerAward} tokens and seller will receive ${sellerAward} tokens. This cannot be undone from the website.`
    );

    if (!confirmed) return;

    setSubmitting(true);
    const result = await resolveOrderDispute({
      disputeId: selectedDispute.id,
      resolution,
      resolutionNote: cleanNote,
      buyerTokens: resolution === "split" ? Number(buyerTokens) : null,
    });
    setSubmitting(false);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setResolutionNote("");
    showToast(
      `Dispute resolved. Buyer received ${buyerAward} tokens and seller received ${sellerAward} tokens.`,
      "success"
    );
  };

  return (
    <div className="page-container" style={{ maxWidth: 1200 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 16,
          flexWrap: "wrap",
          marginBottom: 28,
        }}
      >
        <div>
          <p
            style={{
              fontSize: 12,
              fontWeight: 700,
              textTransform: "uppercase",
              color: "#777",
              letterSpacing: 1,
            }}
          >
            College administration
          </p>
          <h1 className="page-title" style={{ marginBottom: 4 }}>
            Dispute Centre
          </h1>
          <p style={{ color: "#666" }}>
            Review the order and evidence before deciding how to settle the payment.
          </p>
        </div>

        <button
          type="button"
          className="btn-outline"
          disabled={refreshing}
          onClick={handleRefresh}
        >
          {refreshing ? "Refreshing..." : "Refresh Data"}
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 14,
          marginBottom: 24,
        }}
      >
        <StatBox label="Open disputes" value={openDisputes.length} />
        <StatBox label="Resolved records" value={resolvedDisputes.length} />
        <StatBox label="Administrator" value={getName(currentUser, "Admin")} />
      </div>

      {disputes.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 48 }}>
          <h2>No disputes found</h2>
          <p style={{ color: "#666", marginTop: 8 }}>
            New disputes from your college will appear here automatically.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "var(--dispute-columns, minmax(270px, 0.8fr) minmax(0, 2fr))",
            gap: 20,
            alignItems: "start",
          }}
        >
          <div className="card" style={{ position: "sticky", top: 84 }}>
            <h2 style={{ marginBottom: 14 }}>Cases</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {disputes.map((dispute) => {
                const disputeOrder = data.orders.find(
                  (item) => item.id === dispute.orderId
                );
                const selected = dispute.id === effectiveSelectedDisputeId;

                return (
                  <button
                    type="button"
                    key={dispute.id}
                    onClick={() => handleSelectDispute(dispute)}
                    style={{
                      textAlign: "left",
                      padding: 13,
                      border: selected ? "3px solid var(--black)" : "var(--border)",
                      background: selected ? "#fff7ed" : "white",
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        alignItems: "center",
                      }}
                    >
                      <strong>{disputeOrder?.serviceTitle || "Order dispute"}</strong>
                      <StatusBadge status={dispute.status} />
                    </div>
                    <p style={{ fontSize: 12, color: "#777", marginTop: 7 }}>
                      {disputeOrder?.amount || 0} tokens · {formatDate(dispute.createdAt)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedDispute && order ? (
            <div style={{ minWidth: 0 }}>
              <div className="card-lg" style={{ marginBottom: 18 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 14,
                    flexWrap: "wrap",
                    alignItems: "flex-start",
                  }}
                >
                  <div>
                    <p style={{ fontSize: 12, color: "#777", fontWeight: 700 }}>
                      ORDER DISPUTE
                    </p>
                    <h2 style={{ marginTop: 5 }}>{order.serviceTitle}</h2>
                    <p style={{ color: "#666", marginTop: 6 }}>
                      Raised {formatDate(selectedDispute.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={selectedDispute.status} />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                    gap: 12,
                    marginTop: 22,
                  }}
                >
                  <StatBox label="Order payment" value={`${order.amount} tokens`} />
                  <StatBox label="Buyer" value={getName(buyer, "Buyer")} />
                  <StatBox label="Seller" value={getName(seller, "Seller")} />
                  <StatBox
                    label="Revisions used"
                    value={`${order.revisionCount || 0}/${order.maxRevisions}`}
                  />
                </div>

                <button
                  type="button"
                  className="btn-outline"
                  style={{ marginTop: 18 }}
                  onClick={() => navigate("order-detail", order.id)}
                >
                  Open Full Order View
                </button>
              </div>

              <EvidenceCard title="Buyer requirements">
                <p style={evidenceTextStyle}>
                  {order.requirementsText || "No requirements were recorded."}
                </p>
              </EvidenceCard>

              <EvidenceCard title="Dispute explanation" danger>
                <p style={{ ...evidenceTextStyle, color: "#7f1d1d" }}>
                  {selectedDispute.reason}
                </p>
              </EvidenceCard>

              {deliveries.length > 0 && (
                <EvidenceCard title="Official deliveries">
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {deliveries.map((delivery) => (
                      <div key={delivery.id} style={recordStyle}>
                        <strong>
                          {delivery.revisionNumber === 0
                            ? "Initial delivery"
                            : `Revision ${delivery.revisionNumber}`}
                        </strong>
                        <p style={{ ...evidenceTextStyle, marginTop: 7 }}>
                          {delivery.deliveryNote}
                        </p>
                        {delivery.externalLink && (
                          <a
                            href={delivery.externalLink}
                            target="_blank"
                            rel="noreferrer"
                            style={{ display: "inline-block", marginTop: 7, fontWeight: 700 }}
                          >
                            Open delivery link ↗
                          </a>
                        )}
                        <p style={recordDateStyle}>{formatDate(delivery.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                </EvidenceCard>
              )}

              {files.length > 0 && (
                <EvidenceCard title="Private file evidence">
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {files.map((file) => {
                      const uploader = data.users.find(
                        (item) => item.id === file.uploadedBy
                      );

                      return (
                        <div key={file.id} style={recordStyle}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: 12,
                              alignItems: "center",
                              flexWrap: "wrap",
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <strong style={{ overflowWrap: "anywhere" }}>
                                {file.originalName}
                              </strong>
                              <p style={recordDateStyle}>
                                {formatFileSize(file.sizeBytes)} · {formatAttachmentType(
                                  file.attachmentType
                                )} · Uploaded by {getName(uploader, "Participant")} ·{" "}
                                {formatDate(file.createdAt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="btn-outline"
                              disabled={openingFileId === file.id}
                              onClick={() => handleOpenFile(file)}
                            >
                              {openingFileId === file.id
                                ? "Opening..."
                                : "Open Securely"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </EvidenceCard>
              )}

              {revisions.length > 0 && (
                <EvidenceCard title="Revision history">
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {revisions.map((item) => (
                      <div key={item.id} style={recordStyle}>
                        <strong>Revision {item.revisionNumber}</strong>
                        <p style={{ ...evidenceTextStyle, marginTop: 7 }}>{item.reason}</p>
                        <p style={recordDateStyle}>{formatDate(item.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                </EvidenceCard>
              )}

              {cancellationRequests.length > 0 && (
                <EvidenceCard title="Cancellation request history">
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {cancellationRequests.map((item) => (
                      <div key={item.id} style={recordStyle}>
                        <strong style={{ textTransform: "capitalize" }}>
                          {item.status} request
                        </strong>
                        <p style={{ ...evidenceTextStyle, marginTop: 7 }}>{item.reason}</p>
                        <p style={recordDateStyle}>{formatDate(item.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                </EvidenceCard>
              )}

              <EvidenceCard title="Private chat transcript">
                {messages.length === 0 ? (
                  <p style={{ color: "#777" }}>No chat messages were recorded.</p>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 9,
                      maxHeight: 420,
                      overflowY: "auto",
                    }}
                  >
                    {messages.map((message) => {
                      const sender = data.users.find(
                        (item) => item.id === message.senderId
                      );

                      return (
                        <div
                          key={message.id}
                          style={{
                            ...recordStyle,
                            background:
                              message.messageType === "system" ? "#f1f5f9" : "white",
                          }}
                        >
                          <strong>
                            {message.messageType === "system"
                              ? "System"
                              : getName(sender, "Participant")}
                          </strong>
                          <p style={{ ...evidenceTextStyle, marginTop: 5 }}>
                            {message.message}
                          </p>
                          <p style={recordDateStyle}>{formatDate(message.createdAt)}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </EvidenceCard>

              {selectedDispute.status === "open" ? (
                <form
                  className="card"
                  style={{ marginBottom: 24, border: "2px solid #111" }}
                  onSubmit={handleResolve}
                >
                  <h2>Resolve this dispute</h2>
                  <p style={{ color: "#666", lineHeight: 1.6, marginTop: 7 }}>
                    Review all evidence before confirming. The decision will settle the payment and close the dispute.
                  </p>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                      gap: 10,
                      marginTop: 16,
                    }}
                  >
                    {Object.entries(RESOLUTION_LABELS).map(([value, label]) => (
                      <label
                        key={value}
                        style={{
                          border:
                            resolution === value ? "3px solid var(--black)" : "var(--border)",
                          padding: 13,
                          cursor: value === "split" && order.amount < 2 ? "not-allowed" : "pointer",
                          background: resolution === value ? "#fff3a6" : "white",
                          opacity: value === "split" && order.amount < 2 ? 0.45 : 1,
                        }}
                      >
                        <input
                          type="radio"
                          name="resolution"
                          value={value}
                          disabled={value === "split" && order.amount < 2}
                          checked={resolution === value}
                          onChange={(event) => setResolution(event.target.value)}
                          style={{ width: "auto", marginRight: 8 }}
                        />
                        <strong>{label}</strong>
                      </label>
                    ))}
                  </div>

                  {resolution === "split" && (
                    <div style={{ marginTop: 16 }}>
                      <label style={{ fontWeight: 700 }}>
                        Tokens returned to buyer
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, order.amount - 1)}
                        value={buyerTokens}
                        onChange={(event) => setBuyerTokens(Number(event.target.value))}
                        style={{ marginTop: 7 }}
                      />
                      <p style={{ color: "#666", marginTop: 7 }}>
                        Buyer: <strong>{Number(buyerTokens) || 0}</strong> tokens · Seller:{" "}
                        <strong>{Math.max(0, order.amount - (Number(buyerTokens) || 0))}</strong>{" "}
                        tokens
                      </p>
                    </div>
                  )}

                  <textarea
                    value={resolutionNote}
                    minLength={20}
                    maxLength={3000}
                    onChange={(event) => setResolutionNote(event.target.value)}
                    placeholder="Explain the evidence considered and why this settlement is fair."
                    style={{ minHeight: 140, resize: "vertical", marginTop: 16 }}
                  />
                  <p style={{ fontSize: 12, color: "#777", marginTop: 6 }}>
                    {resolutionNote.trim().length}/3000 characters. Minimum 20.
                  </p>

                  <button
                    type="submit"
                    className="btn-coral"
                    disabled={submitting}
                    style={{ marginTop: 14 }}
                  >
                    {submitting ? "Resolving Dispute..." : "Confirm Final Resolution"}
                  </button>
                </form>
              ) : (
                <div className="card" style={{ marginBottom: 24, background: "#ecfdf5" }}>
                  <h2>Resolution recorded</h2>
                  <AccountEnforcement key={selectedDispute.id} disputeId={selectedDispute.id} buyerId={order.buyerId} sellerId={order.sellerId} />
                  <p style={{ marginTop: 8, lineHeight: 1.6 }}>
                    <strong>{RESOLUTION_LABELS[selectedDispute.resolutionType] || "Resolved"}</strong>
                  </p>
                  <p style={{ marginTop: 7 }}>
                    Buyer received {selectedDispute.buyerAwardTokens} tokens. Seller
                    received {selectedDispute.sellerAwardTokens} tokens.
                  </p>
                  <p style={{ ...evidenceTextStyle, marginTop: 10 }}>
                    {selectedDispute.resolutionNote}
                  </p>
                  <p style={recordDateStyle}>
                    Resolved {formatDate(selectedDispute.resolvedAt)}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="card">
              <h2>Order record unavailable</h2>
              <p style={{ marginTop: 8, color: "#666" }}>
                Refresh the page to load this order. If it remains unavailable, contact platform support.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const evidenceTextStyle = {
  whiteSpace: "pre-wrap",
  lineHeight: 1.65,
  color: "#333",
};

const recordStyle = {
  border: "var(--border)",
  padding: 12,
};

const recordDateStyle = {
  fontSize: 11,
  color: "#777",
  marginTop: 7,
};

function formatFileSize(sizeBytes) {
  const size = Number(sizeBytes || 0);

  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatAttachmentType(value) {
  return (value || "attachment").replaceAll("_", " ");
}

function EvidenceCard({ title, danger = false, children }) {
  return (
    <div
      className="card"
      style={{
        marginBottom: 18,
        border: danger ? "2px solid #ef4444" : undefined,
        background: danger ? "#fef2f2" : undefined,
      }}
    >
      <h2 style={{ marginBottom: 12 }}>{title}</h2>
      {children}
    </div>
  );
}

function StatBox({ label, value }) {
  return (
    <div style={{ border: "var(--border)", background: "white", padding: 14 }}>
      <p style={{ fontSize: 11, textTransform: "uppercase", color: "#777" }}>
        {label}
      </p>
      <p style={{ fontSize: 18, fontWeight: 800, marginTop: 5 }}>{value}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const open = status === "open";

  return (
    <span
      style={{
        border: "var(--border)",
        background: open ? "#fecaca" : "#bbf7d0",
        padding: "4px 8px",
        fontSize: 10,
        fontWeight: 800,
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
