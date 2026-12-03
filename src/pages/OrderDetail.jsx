import { useId, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import { paymentNotice } from "../lib/paymentCopy";

const STATUS_META = {
  pending_acceptance: {
    label: "Awaiting Seller Acceptance",
    color: "#fde68a",
  },
  active: { label: "Active", color: "var(--yellow)" },
  delivered: { label: "Delivered", color: "#93c5fd" },
  revision_requested: { label: "Revision Requested", color: "#fdba74" },
  disputed: { label: "Under review", color: "#fca5a5" },
  completed: { label: "Completed", color: "#86efac" },
  resolved: { label: "Resolved by Admin", color: "#bbf7d0" },
  cancelled: { label: "Cancelled", color: "#cbd5e1" },
  declined: { label: "Declined", color: "#fca5a5" },
  expired: { label: "Expired", color: "#d1d5db" },
};

const CLOSED_STATUSES = new Set([
  "completed",
  "resolved",
  "disputed",
  "cancelled",
  "declined",
  "expired",
]);

const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;
const MAX_ATTACHMENTS_PER_UPLOAD = 3;
const ATTACHMENT_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.pdf,.txt,.zip,.docx,.pptx,.mp4";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function OrderDetail({ orderId }) {
  const {
    data,
    currentUser,
    navigate,
    showToast,
    cancelPendingOrder,
    acceptOrder,
    declineOrder,
    sendOrderMessage,
    submitOrderDelivery,
    requestOrderCancellation,
    respondToOrderCancellation,
    acceptDeliveredOrder,
    requestOrderRevision,
    raiseOrderDispute,
    uploadOrderFiles,
    openOrderFile,
    refreshOrderWorkspace,
    refreshOrders,
  } = useApp();

  const [workingAction, setWorkingAction] = useState(null);
  const [messageText, setMessageText] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [deliveryNote, setDeliveryNote] = useState("");
  const [deliveryLink, setDeliveryLink] = useState("");
  const [submittingDelivery, setSubmittingDelivery] = useState(false);
  const [showCancellationForm, setShowCancellationForm] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [submittingCancellation, setSubmittingCancellation] = useState(false);
  const [respondingCancellation, setRespondingCancellation] = useState(null);
  const [reviewMode, setReviewMode] = useState(null);
  const [reviewReason, setReviewReason] = useState("");
  const [submittingReview, setSubmittingReview] = useState(null);
  const [chatFiles, setChatFiles] = useState([]);
  const [deliveryFiles, setDeliveryFiles] = useState([]);
  const [deliveryUploadMessage, setDeliveryUploadMessage] = useState("");
  const [uploadingExtraDeliveryFiles, setUploadingExtraDeliveryFiles] =
    useState(false);
  const [openingFileId, setOpeningFileId] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const chatFileInputRef = useRef(null);
  const deliveryFileInputRef = useRef(null);
  const extraDeliveryFileInputRef = useRef(null);

  const order = (data.orders || []).find((item) => item.id === orderId);

  const messages = useMemo(
    () =>
      (data.orderMessages || [])
        .filter((message) => message.orderId === orderId)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [data.orderMessages, orderId]
  );

  const deliveries = useMemo(
    () =>
      (data.orderDeliveries || [])
        .filter((delivery) => delivery.orderId === orderId)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [data.orderDeliveries, orderId]
  );

  const cancellationRequests = useMemo(
    () =>
      (data.orderCancellationRequests || [])
        .filter((request) => request.orderId === orderId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [data.orderCancellationRequests, orderId]
  );

  const pendingCancellation = cancellationRequests.find(
    (request) => request.status === "pending"
  );

  const resolvedCancellationRequests = cancellationRequests.filter(
    (request) => request.status !== "pending"
  );

  const revisionRequests = useMemo(
    () =>
      (data.orderRevisionRequests || [])
        .filter((request) => request.orderId === orderId)
        .sort((a, b) => b.revisionNumber - a.revisionNumber),
    [data.orderRevisionRequests, orderId]
  );

  const disputes = useMemo(
    () =>
      (data.orderDisputes || [])
        .filter((dispute) => dispute.orderId === orderId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [data.orderDisputes, orderId]
  );

  const latestDispute = disputes[0] || null;

  const orderFiles = useMemo(
    () =>
      (data.orderFiles || [])
        .filter((file) => file.orderId === orderId)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [data.orderFiles, orderId]
  );

  const chatAttachments = orderFiles.filter(
    (file) => file.attachmentType === "chat"
  );
  const deliveryAttachments = orderFiles.filter(
    (file) => file.attachmentType === "delivery"
  );
  const disputeAttachments = orderFiles.filter(
    (file) => file.attachmentType === "dispute_evidence"
  );

  useEffect(() => {
    const updateCurrentTime = () => setCurrentTime(Date.now());
    updateCurrentTime();

    const clockIntervalId = window.setInterval(updateCurrentTime, 30000);
    return () => window.clearInterval(clockIntervalId);
  }, []);

  useEffect(() => {
    if (!currentUser || !orderId) return undefined;

    refreshOrderWorkspace().catch((error) => {
      console.error("Could not refresh order workspace:", error);
    });

    const intervalId = window.setInterval(() => {
      refreshOrderWorkspace().catch((error) => {
        console.error("Could not refresh order workspace:", error);
      });
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [currentUser, orderId, refreshOrderWorkspace]);

  useEffect(() => {
    if (!currentUser || !orderId) return undefined;

    refreshOrders().catch((error) => {
      console.error("Could not refresh order status:", error);
    });

    const intervalId = window.setInterval(() => {
      refreshOrders().catch((error) => {
        console.error("Could not refresh order status:", error);
      });
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [currentUser, orderId, refreshOrders]);

  if (!currentUser) return null;

  if (!order) {
    return (
      <div className="page-container">
        <div className="card">
          <h2>Order not found</h2>
          <p style={{ marginTop: 8, color: "#666" }}>
            This order may not exist, or you may not have permission to view it.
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

  const buyer = data.users.find((user) => user.id === order.buyerId);
  const seller = data.users.find((user) => user.id === order.sellerId);
  const service = data.services.find(
    (candidate) => candidate.id === order.serviceId
  );
  const isBuyer = currentUser.id === order.buyerId;
  const isSeller = currentUser.id === order.sellerId;
  const isAdminReviewer =
    currentUser.role === "college_admin" &&
    currentUser.collegeId === order.collegeId &&
    ["disputed", "resolved"].includes(order.status);

  if (!isBuyer && !isSeller && !isAdminReviewer) {
    return (
      <div className="page-container">
        <div className="card">
          <h2>Access denied</h2>
          <p>You are not a participant in this order.</p>
        </div>
      </div>
    );
  }

  const statusMeta = STATUS_META[order.status] || {
    label: order.status,
    color: "#e5e7eb",
  };
  const chatReadOnly = CLOSED_STATUSES.has(order.status) || isAdminReviewer;
  const buyerName = buyer?.full_name || buyer?.name || "Buyer";
  const sellerName = seller?.full_name || seller?.name || "Seller";
  const title = service?.title || order.serviceTitle || "Service";
  const acceptanceDeadlinePassed =
    order.status === "pending_acceptance" &&
    order.acceptanceDeadline &&
    new Date(order.acceptanceDeadline).getTime() <= currentTime;

  const runAction = async (name, action, successMessage) => {
    setWorkingAction(name);
    const result = await action(order.id);
    setWorkingAction(null);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    showToast(successMessage, "success");
  };

  const handleCancel = async () => {
    const confirmed = window.confirm(
      "Cancel this order? You will receive a full refund."
    );
    if (!confirmed) return;

    await runAction(
      "cancel",
      cancelPendingOrder,
      "Order cancelled. Your refund is complete."
    );
  };

  const handleAccept = async () => {
    const confirmed = window.confirm(
      "Accept this order after reviewing the buyer requirements? The buyer will no longer be able to cancel it directly."
    );
    if (!confirmed) return;

    await runAction(
      "accept",
      acceptOrder,
      "Order accepted. Work can now begin."
    );
  };

  const handleDecline = async () => {
    const confirmed = window.confirm(
      "Decline this order? The buyer will receive a full refund immediately."
    );
    if (!confirmed) return;

    await runAction(
      "decline",
      declineOrder,
      "Order declined. The buyer has been refunded."
    );
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    const cleanMessage = messageText.trim();

    if (!cleanMessage && chatFiles.length === 0) return;

    setSendingMessage(true);

    if (chatFiles.length > 0) {
      const uploadResult = await uploadOrderFiles(order.id, chatFiles, "chat");

      setChatFiles(chatFiles.slice(uploadResult.files?.length || 0));
      if (!uploadResult.ok) {
        setSendingMessage(false);
        showToast(uploadResult.message, "error");
        return;
      }
    }

    const messageToSend =
      cleanMessage ||
      `Shared ${chatFiles.length} private attachment${
        chatFiles.length === 1 ? "" : "s"
      }.`;
    const result = await sendOrderMessage(order.id, messageToSend);
    setSendingMessage(false);

    if (!result.ok) {
      setMessageText(messageToSend);
      showToast(result.message, "error");
      return;
    }

    setMessageText("");
    setChatFiles([]);

    if (chatFileInputRef.current) {
      chatFileInputRef.current.value = "";
    }
  };

  const uploadDeliveryFiles = async () => {
    const result = await uploadOrderFiles(order.id, deliveryFiles, "delivery");
    const uploaded = result.files || [];
    const remaining = deliveryFiles.slice(uploaded.length);
    setDeliveryFiles(remaining);
    const saved = uploaded.length ? " Uploaded: " + uploaded.map(file => file.originalName).join(", ") + "." : "";
    const retry = remaining.length ? " Still to upload: " + remaining.map(file => file.name).join(", ") + "." : "";
    setDeliveryUploadMessage("Official delivery submitted." + saved + retry + (result.ok ? "" : " " + result.message));
    return result.ok;
  };

  const handleSubmitDelivery = async (event) => {
    event.preventDefault();
    const cleanNote = deliveryNote.trim();
    const cleanLink = deliveryLink.trim();

    if (cleanNote.length < 5) {
      showToast("Enter a delivery note of at least 5 characters.", "error");
      return;
    }

    if (cleanLink && !/^https?:\/\//i.test(cleanLink)) {
      showToast("Delivery link must start with http:// or https://.", "error");
      return;
    }

    const confirmed = window.confirm(
      "Submit this as the official delivery? The buyer will then review the work."
    );
    if (!confirmed) return;

    setSubmittingDelivery(true);
    const result = await submitOrderDelivery(
      order.id,
      cleanNote,
      cleanLink
    );

    if (!result.ok) {
      setSubmittingDelivery(false);
      showToast(result.message, "error");
      return;
    }

    setDeliveryUploadMessage("Official delivery submitted.");
    if (deliveryFiles.length && !(await uploadDeliveryFiles())) {
      setSubmittingDelivery(false);
      return;
    }

    setSubmittingDelivery(false);
    setDeliveryNote("");
    setDeliveryLink("");
    setDeliveryFiles([]);

    if (deliveryFileInputRef.current) {
      deliveryFileInputRef.current.value = "";
    }

    showToast("Official delivery submitted to the buyer.", "success");
  };

  const handleExtraDeliveryFiles = async (event) => {
    event.preventDefault();

    if (deliveryFiles.length === 0) {
      showToast("Select at least one delivery file.", "error");
      return;
    }

    setUploadingExtraDeliveryFiles(true);
    const ok = await uploadDeliveryFiles();
    setUploadingExtraDeliveryFiles(false);
    if (!ok) return;

    if (extraDeliveryFileInputRef.current) {
      extraDeliveryFileInputRef.current.value = "";
    }

    showToast("Delivery attachments uploaded securely.", "success");
  };

  const handleOpenAttachment = async (file) => {
    setOpeningFileId(file.id);
    const result = await openOrderFile(file);
    setOpeningFileId(null);

    if (!result.ok) {
      showToast(result.message, "error");
    }
  };

  const handleFileSelection = (event, setter) => {
    const selectedFiles = Array.from(event.target.files || []);

    if (selectedFiles.length > MAX_ATTACHMENTS_PER_UPLOAD) {
      showToast(
        `Select a maximum of ${MAX_ATTACHMENTS_PER_UPLOAD} files at once.`,
        "error"
      );
      event.target.value = "";
      setter([]);
      return;
    }

    const oversizedFile = selectedFiles.find(
      (file) => file.size > MAX_ATTACHMENT_SIZE
    );

    if (oversizedFile) {
      showToast(`${oversizedFile.name} is larger than 20 MB.`, "error");
      event.target.value = "";
      setter([]);
      return;
    }

    setter(selectedFiles);
  };


  const handleRequestCancellation = async (event) => {
    event.preventDefault();
    const cleanReason = cancellationReason.trim();

    if (cleanReason.length < 10) {
      showToast(
        "Enter a cancellation reason of at least 10 characters.",
        "error"
      );
      return;
    }

    const confirmed = window.confirm(
      "Send this cancellation request? The order will continue unless the other party approves it."
    );
    if (!confirmed) return;

    setSubmittingCancellation(true);
    const result = await requestOrderCancellation(order.id, cleanReason);
    setSubmittingCancellation(false);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setCancellationReason("");
    setShowCancellationForm(false);
    showToast(
      "Cancellation request sent. The other party must approve it.",
      "success"
    );
  };

  const handleCancellationResponse = async (approve) => {
    if (!pendingCancellation) return;

    const confirmed = window.confirm(
      approve
        ? "Approve this cancellation? The order will close and the buyer will receive a full refund."
        : "Reject this cancellation request? The order will continue normally."
    );
    if (!confirmed) return;

    setRespondingCancellation(approve ? "approve" : "reject");
    const result = await respondToOrderCancellation(
      pendingCancellation.id,
      approve
    );
    setRespondingCancellation(null);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    showToast(
      approve
        ? "Cancellation approved. The buyer has been refunded."
        : "Cancellation request rejected. The order will continue.",
      approve ? "success" : "info"
    );
  };

  const handleAcceptDelivered = async () => {
    const confirmed = window.confirm(
      "Accept this delivery and pay the seller? This completes the order. You can still read the conversation, but cannot send new messages."
    );
    if (!confirmed) return;

    setWorkingAction("accept-delivered");
    const result = await acceptDeliveredOrder(order.id);
    setWorkingAction(null);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setReviewMode(null);
    setReviewReason("");
    showToast(
      "Order completed. The seller has been paid.",
      "success"
    );
  };

  const handleRevisionRequest = async (event) => {
    event.preventDefault();
    const cleanReason = reviewReason.trim();

    if (cleanReason.length < 10) {
      showToast("Enter a revision reason of at least 10 characters.", "error");
      return;
    }

    if ((order.revisionCount || 0) >= order.maxRevisions) {
      showToast("The revision limit for this order has been reached.", "error");
      return;
    }

    const confirmed = window.confirm(
      `Request revision ${(order.revisionCount || 0) + 1} of ${order.maxRevisions}? The seller will be asked to submit a revised official delivery.`
    );
    if (!confirmed) return;

    setSubmittingReview("revision");
    const result = await requestOrderRevision(order.id, cleanReason);
    setSubmittingReview(null);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setReviewMode(null);
    setReviewReason("");
    showToast("Revision requested from the seller.", "success");
  };

  const handleRaiseDispute = async (event) => {
    event.preventDefault();
    const cleanReason = reviewReason.trim();

    if (cleanReason.length < 20) {
      showToast(
        "Enter a detailed dispute explanation of at least 20 characters.",
        "error"
      );
      return;
    }

    const confirmed = window.confirm(
      "Request a review of this order? Work and payment will pause while the platform owner reviews the requirements, conversation, delivery, and your explanation."
    );
    if (!confirmed) return;

    setSubmittingReview("dispute");
    const result = await raiseOrderDispute(order.id, cleanReason);
    setSubmittingReview(null);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setReviewMode(null);
    setReviewReason("");
    showToast(
      "Your dispute has been submitted for review.",
      "info"
    );
  };

  return (
    <div className="page-container" style={{ maxWidth: 980 }}>
      <button
        onClick={() => navigate("dashboard")}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: 15,
          marginBottom: 24,
        }}
      >
        ← Back to Dashboard
      </button>

      <div className="card-lg" style={{ marginBottom: 24 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            alignItems: "flex-start",
            flexWrap: "wrap",
          }}
        >
          <div>
            <p
              style={{
                fontSize: 11,
                textTransform: "uppercase",
                color: "#777",
                fontWeight: 700,
                letterSpacing: 1,
              }}
            >
              Order workspace
            </p>
            <h1 style={{ fontSize: 32, marginTop: 6 }}>{title}</h1>
            <p style={{ color: "#666", marginTop: 8 }}>
              Created {formatDate(order.createdAt)}
            </p>
          </div>

          <span
            style={{
              background: statusMeta.color,
              border: "var(--border)",
              padding: "7px 12px",
              fontWeight: 700,
              textTransform: "uppercase",
              fontSize: 12,
            }}
          >
            {statusMeta.label}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 14,
            marginTop: 28,
          }}
        >
          <InfoBox label="Amount" value={`${order.amount} Tokens`} />
          <InfoBox
            label="Payment"
            value={
              order.escrowStatus === "held"
                ? "Held securely"
                : order.escrowStatus === "refunded"
                  ? "Refunded"
                  : order.escrowStatus === "split"
                    ? "Split by admin"
                    : "Released"
            }
          />
          <InfoBox label="Delivery" value={`${order.deliveryTime} Days`} />
          <InfoBox
            label="Revisions"
            value={`${order.revisionCount || 0}/${order.maxRevisions}`}
          />
        </div>
      </div>

      {isAdminReviewer && (
        <div
          className="card"
          style={{
            marginBottom: 24,
            background: "#fff7ed",
            border: "2px solid #f97316",
          }}
        >
          <h2>College administrator review</h2>
          <p style={{ marginTop: 8, color: "#7c2d12", lineHeight: 1.6 }}>
            You are viewing this order as the college administrator. The order
            chat is read-only. Use the Dispute Centre to make or review the
            payment decision.
          </p>
          <button
            type="button"
            className="btn-outline"
            style={{ marginTop: 12 }}
            onClick={() => navigate("admin-disputes")}
          >
            Back to Dispute Centre
          </button>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <PersonCard label="Buyer" name={buyerName} user={buyer} />
        <PersonCard label="Seller" name={sellerName} user={seller} />
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginBottom: 12,
          }}
        >
          <h2>Buyer requirements</h2>
          {order.requirementsSubmittedAt && (
            <span style={{ fontSize: 12, color: "#777" }}>
              {formatDate(order.requirementsSubmittedAt)}
            </span>
          )}
        </div>
        {order.serviceSnapshot && <details style={{ marginBottom: 16 }}><summary>Original service details</summary><p style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{order.serviceSnapshot.description}</p></details>}
        {order.requirementsText ? (
          <p
            style={{
              whiteSpace: "pre-wrap",
              lineHeight: 1.7,
              color: "#333",
            }}
          >
            {order.requirementsText}
          </p>
        ) : (
          <p style={{ color: "#777" }}>
            This older test order was created before requirements were enabled.
            A new order should be created for the complete workflow.
          </p>
        )}
      </div>

      {order.status === "pending_acceptance" && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 10 }}>Waiting for seller response</h2>
          <p style={{ color: "#555", lineHeight: 1.65 }}>
            The seller needs to review the requirements and accept or decline
            before <strong>{formatDate(order.acceptanceDeadline)}</strong>.
          </p>

          {isSeller && !order.requirementsReady && !acceptanceDeadlinePassed && <p>Acceptance is unavailable because this order has no confirmed requirements.</p>}
          {acceptanceDeadlinePassed && (
            <div
              style={{
                marginTop: 14,
                padding: 12,
                border: "2px solid #dc2626",
                background: "#fef2f2",
                color: "#7f1d1d",
                fontWeight: 700,
                lineHeight: 1.5,
              }}
            >
              The acceptance period has ended. The automatic expiry process will
              close this order and refund the buyer within a few minutes.
            </div>
          )}

          {isBuyer && (
            <div style={{ marginTop: 18 }}>
              <button
                className="btn-coral"
                disabled={workingAction !== null}
                onClick={handleCancel}
              >
                {workingAction === "cancel"
                  ? "Cancelling..."
                  : "Cancel Order & Refund"}
              </button>
              <p style={{ fontSize: 12, color: "#777", marginTop: 8 }}>
                This option disappears after the seller accepts the order.
              </p>
            </div>
          )}

          {isSeller && (
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 18,
              }}
            >
              <button
                className="btn-yellow"
                disabled={
                  workingAction !== null ||
                  !order.requirementsReady ||
                  acceptanceDeadlinePassed
                }
                onClick={handleAccept}
              >
                {acceptanceDeadlinePassed
                  ? "Acceptance Period Ended"
                  : workingAction === "accept"
                    ? "Accepting..."
                    : "Accept Order"}
              </button>
              <button
                className="btn-coral"
                disabled={workingAction !== null || acceptanceDeadlinePassed}
                onClick={handleDecline}
              >
                {acceptanceDeadlinePassed
                  ? "Expiry Processing"
                  : workingAction === "decline"
                    ? "Declining..."
                    : "Decline & Refund Buyer"}
              </button>
            </div>
          )}
        </div>
      )}

      {order.status === "active" && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 10 }}>Work in progress</h2>
          <p style={{ color: "#555", lineHeight: 1.65 }}>
            The seller accepted this order on {formatDate(order.acceptedAt)}.
            Use the private chat for clarification and progress updates. The
            seller must use the official delivery form below when the work is
            ready.
          </p>
        </div>
      )}

      {order.status === "revision_requested" && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 10 }}>Revision in progress</h2>
          <p style={{ color: "#555", lineHeight: 1.65 }}>
            The buyer requested revision {order.revisionCount} of{" "}
            {order.maxRevisions}. The seller can submit the revised delivery
            below.
          </p>
        </div>
      )}

      {order.status === "delivered" && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 10 }}>Delivery submitted</h2>
          <p style={{ color: "#555", lineHeight: 1.65 }}>
            The official delivery was submitted on {formatDate(order.deliveredAt)}.
            The buyer has three days to accept the work, request a revision, or
            raise a dispute. Review the delivery before the deadline shown below.
          </p>

          {order.autoReleaseAt && (
            <p
              style={{
                fontSize: 13,
                color: "#555",
                marginTop: 10,
                padding: 10,
                background: "#fffbeb",
                border: "var(--border)",
              }}
            >
              If the buyer takes no action, payment will automatically release
              to the seller after{" "}
              <strong>{formatDate(order.autoReleaseAt)}</strong>.
            </p>
          )}

          {isSeller && (
            <p
              style={{
                marginTop: 16,
                padding: 12,
                background: "#f8fafc",
                border: "var(--border)",
                color: "#555",
              }}
            >
              Waiting for the buyer to accept the work, request a revision, or
              raise a dispute. If no action is taken within three days, the
              payment will release automatically.
            </p>
          )}

          {isBuyer && (
            <>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  marginTop: 18,
                }}
              >
                <button
                  type="button"
                  className="btn-yellow"
                  disabled={workingAction !== null || submittingReview !== null}
                  onClick={handleAcceptDelivered}
                >
                  {workingAction === "accept-delivered"
                    ? "Releasing Payment..."
                    : "Accept Work"}
                </button>

                <button
                  type="button"
                  className="btn-outline"
                  disabled={
                    workingAction !== null ||
                    submittingReview !== null ||
                    (order.revisionCount || 0) >= order.maxRevisions
                  }
                  onClick={() => {
                    setReviewMode("revision");
                    setReviewReason("");
                  }}
                >
                  {(order.revisionCount || 0) >= order.maxRevisions
                    ? "Revision Limit Reached"
                    : "Request Revision"}
                </button>

                <button
                  type="button"
                  className="btn-coral"
                  disabled={workingAction !== null || submittingReview !== null}
                  onClick={() => {
                    setReviewMode("dispute");
                    setReviewReason("");
                  }}
                >
                  Raise Dispute
                </button>
              </div>

              {reviewMode === "revision" && (
                <form
                  onSubmit={handleRevisionRequest}
                  style={{
                    marginTop: 18,
                    border: "var(--border)",
                    padding: 16,
                    background: "#fffbeb",
                  }}
                >
                  <h3>Request revision</h3>
                  <p style={{ color: "#666", marginTop: 6, lineHeight: 1.55 }}>
                    Explain exactly what must be changed. This will use revision{" "}
                    {(order.revisionCount || 0) + 1} of {order.maxRevisions}.
                  </p>
                  <textarea
                    value={reviewReason}
                    minLength={10}
                    maxLength={2000}
                    onChange={(event) => setReviewReason(event.target.value)}
                    aria-label="Describe the required corrections clearly."
                    placeholder="Describe the required corrections clearly."
                    style={{ minHeight: 120, resize: "vertical", marginTop: 12 }}
                  />
                  <p style={{ fontSize: 12, color: "#777", marginTop: 6 }}>
                    {reviewReason.trim().length}/2000 characters. Minimum 10.
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      flexWrap: "wrap",
                      marginTop: 12,
                    }}
                  >
                    <button
                      type="submit"
                      className="btn-yellow"
                      disabled={submittingReview !== null}
                    >
                      {submittingReview === "revision"
                        ? "Requesting..."
                        : "Confirm Revision Request"}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={submittingReview !== null}
                      onClick={() => {
                        setReviewMode(null);
                        setReviewReason("");
                      }}
                    >
                      Go Back
                    </button>
                  </div>
                </form>
              )}

              {reviewMode === "dispute" && (
                <form
                  onSubmit={handleRaiseDispute}
                  style={{
                    marginTop: 18,
                    border: "2px solid #ef4444",
                    padding: 16,
                    background: "#fef2f2",
                  }}
                >
                  <h3>Raise a dispute</h3>
                  <p style={{ color: "#7f1d1d", marginTop: 6, lineHeight: 1.55 }}>
                    Use this only when the delivery significantly differs from
                    the agreed requirements, the seller is not cooperating, or
                    you suspect fraud. False or abusive disputes may affect your
                    account.
                  </p>
                  <textarea
                    value={reviewReason}
                    minLength={20}
                    maxLength={3000}
                    onChange={(event) => setReviewReason(event.target.value)}
                    aria-label="Explain the issue in detail. Mention the agreed requirement and how the delivery differs."
                    placeholder="Explain the issue in detail. Mention the agreed requirement and how the delivery differs."
                    style={{ minHeight: 140, resize: "vertical", marginTop: 12 }}
                  />
                  <p style={{ fontSize: 12, color: "#7f1d1d", marginTop: 6 }}>
                    {reviewReason.trim().length}/3000 characters. Minimum 20.
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      flexWrap: "wrap",
                      marginTop: 12,
                    }}
                  >
                    <button
                      type="submit"
                      className="btn-coral"
                      disabled={submittingReview !== null}
                    >
                      {submittingReview === "dispute"
                        ? "Raising Dispute..."
                        : "Confirm & Raise Dispute"}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={submittingReview !== null}
                      onClick={() => {
                        setReviewMode(null);
                        setReviewReason("");
                      }}
                    >
                      Go Back
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {["active", "revision_requested"].includes(order.status) && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 10 }}>Mutual cancellation</h2>

          {pendingCancellation ? (
            <CancellationRequestCard
              request={pendingCancellation}
              currentUserId={currentUser.id}
              users={data.users}
              responding={respondingCancellation}
              onApprove={() => handleCancellationResponse(true)}
              onReject={() => handleCancellationResponse(false)}
            />
          ) : (
            <>
              <p style={{ color: "#555", lineHeight: 1.65 }}>
                After the seller accepts an order, neither side can cancel it
                alone. You may request cancellation, but the other party must
                approve before the order closes and the buyer receives a refund.
              </p>

              {!showCancellationForm ? (
                <button
                  type="button"
                  className="btn-outline"
                  style={{ marginTop: 16 }}
                  onClick={() => setShowCancellationForm(true)}
                >
                  Request Cancellation
                </button>
              ) : (
                <form
                  onSubmit={handleRequestCancellation}
                  style={{ marginTop: 16 }}
                >
                  <textarea
                    value={cancellationReason}
                    minLength={10}
                    maxLength={1000}
                    onChange={(event) =>
                      setCancellationReason(event.target.value)
                    }
                    aria-label="Explain why you want to cancel this order."
                    placeholder="Explain why you want to cancel this order."
                    style={{ minHeight: 110, resize: "vertical" }}
                  />
                  <p style={{ fontSize: 12, color: "#777", marginTop: 6 }}>
                    {cancellationReason.trim().length}/1000 characters. Minimum
                    10 characters.
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      flexWrap: "wrap",
                      marginTop: 12,
                    }}
                  >
                    <button
                      type="submit"
                      className="btn-coral"
                      disabled={submittingCancellation}
                    >
                      {submittingCancellation
                        ? "Sending Request..."
                        : "Send Cancellation Request"}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={submittingCancellation}
                      onClick={() => {
                        setShowCancellationForm(false);
                        setCancellationReason("");
                      }}
                    >
                      Keep Order
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {isSeller &&
        ["active", "revision_requested"].includes(order.status) &&
        !pendingCancellation && (
        <form
          className="card"
          style={{ marginBottom: 24 }}
          onSubmit={handleSubmitDelivery}
        >
          <h2 style={{ marginBottom: 10 }}>
            {order.status === "revision_requested"
              ? "Submit revised delivery"
              : "Submit official delivery"}
          </h2>
          <p style={{ color: "#666", lineHeight: 1.55, marginBottom: 14 }}>
            This is different from a normal chat message. Submitting this form
            changes the order to Delivered and starts the buyer review stage.
          </p>
          <textarea
            value={deliveryNote}
            maxLength={5000}
            onChange={(event) => setDeliveryNote(event.target.value)}
            aria-label="Explain what you completed and how the buyer should access or use it."
            placeholder="Explain what you completed and how the buyer should access or use it."
            style={{ minHeight: 120, resize: "vertical" }}
          />
          <input
            type="url"
            value={deliveryLink}
            onChange={(event) => setDeliveryLink(event.target.value)}
            aria-label="Optional Drive/Dropbox/OneDrive link (https://...)"
            placeholder="Optional Drive/Dropbox/OneDrive link (https://...)"
            style={{ marginTop: 12 }}
          />
          <FilePicker
            inputRef={deliveryFileInputRef}
            files={deliveryFiles}
            onChange={(event) => handleFileSelection(event, setDeliveryFiles)}
            label="Optional delivery attachments"
          />
          <div style={{ marginTop: 14 }}>
            <button
              className="btn-yellow"
              type="submit"
              disabled={submittingDelivery}
            >
              {submittingDelivery ? "Submitting..." : "Submit Delivery"}
            </button>
          </div>
        </form>
      )}

      {deliveries.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 16 }}>Official delivery history</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {deliveries.map((delivery) => (
              <div
                key={delivery.id}
                style={{ border: "var(--border)", padding: 14 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <p style={{ fontWeight: 700 }}>
                    {delivery.revisionNumber === 0
                      ? "Initial delivery"
                      : `Revision ${delivery.revisionNumber}`}
                  </p>
                  <p style={{ fontSize: 12, color: "#777" }}>
                    {formatDate(delivery.createdAt)}
                  </p>
                </div>
                <p
                  style={{
                    marginTop: 10,
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.6,
                  }}
                >
                  {delivery.deliveryNote}
                </p>
                {delivery.externalLink && (
                  <a
                    href={delivery.externalLink}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "inline-block",
                      marginTop: 10,
                      fontWeight: 700,
                    }}
                  >
                    Open delivery link ↗
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {deliveryUploadMessage && <p className="session-note" role="status">{deliveryUploadMessage}</p>}
      {deliveryAttachments.length > 0 && (
        <AttachmentSection
          title="Official delivery attachments"
          files={deliveryAttachments}
          users={data.users}
          openingFileId={openingFileId}
          onOpen={handleOpenAttachment}
        />
      )}

      {isSeller && order.status === "delivered" && (
        <form
          className="card"
          style={{ marginBottom: 24 }}
          onSubmit={handleExtraDeliveryFiles}
        >
          <fieldset disabled={submittingDelivery || uploadingExtraDeliveryFiles} className="upload-fields">
          <h2>Upload additional delivery files</h2>
          <p style={{ color: "#666", lineHeight: 1.55, marginTop: 7 }}>
            Use this only when delivery attachments failed or an agreed file was
            accidentally omitted. The buyer can see every uploaded file.
          </p>
          <FilePicker
            inputRef={extraDeliveryFileInputRef}
            files={deliveryFiles}
            onChange={(event) => handleFileSelection(event, setDeliveryFiles)}
            label="Delivery attachments"
          />
          <button
            type="submit"
            className="btn-yellow"
            style={{ marginTop: 12 }}
            disabled={uploadingExtraDeliveryFiles || deliveryFiles.length === 0}
          >
            {uploadingExtraDeliveryFiles ? "Uploading..." : "Upload selected files"}
          </button>
          </fieldset>
        </form>
      )}

      {revisionRequests.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 14 }}>Revision request history</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {revisionRequests.map((request) => (
              <div
                key={request.id}
                style={{ border: "var(--border)", padding: 14 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <p style={{ fontWeight: 700 }}>
                    Revision {request.revisionNumber} of {order.maxRevisions}
                  </p>
                  <p style={{ fontSize: 12, color: "#777" }}>
                    {formatDate(request.createdAt)}
                  </p>
                </div>
                <p
                  style={{
                    marginTop: 8,
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.6,
                  }}
                >
                  {request.reason}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {latestDispute && (
        <div
          className="card"
          style={{
            marginBottom: 24,
            border: "2px solid #ef4444",
            background: "#fef2f2",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <h2>Dispute details</h2>
            <span
              style={{
                border: "var(--border)",
                padding: "4px 9px",
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                background: latestDispute.status === "open" ? "#fecaca" : "#e5e7eb",
              }}
            >
              {latestDispute.status.replaceAll("_", " ")}
            </span>
          </div>
          <p
            style={{
              marginTop: 12,
              whiteSpace: "pre-wrap",
              lineHeight: 1.65,
              color: "#7f1d1d",
            }}
          >
            {latestDispute.reason}
          </p>
          <p style={{ fontSize: 12, color: "#777", marginTop: 10 }}>
            Raised {formatDate(latestDispute.createdAt)}
            {latestDispute.resolvedAt
              ? ` · Resolved ${formatDate(latestDispute.resolvedAt)}`
              : ""}
          </p>

          {latestDispute.status !== "open" && (
            <div
              style={{
                marginTop: 14,
                padding: 14,
                border: "var(--border)",
                background: "white",
              }}
            >
              <p style={{ fontWeight: 800, textTransform: "capitalize" }}>
                {(latestDispute.resolutionType || "resolved").replaceAll(
                  "_",
                  " "
                )}
              </p>
              <p style={{ marginTop: 7 }}>
                Buyer received {latestDispute.buyerAwardTokens || 0} tokens.
                Seller received {latestDispute.sellerAwardTokens || 0} tokens.
              </p>
              {latestDispute.resolutionNote && (
                <p
                  style={{
                    marginTop: 9,
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.6,
                  }}
                >
                  {latestDispute.resolutionNote}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {disputeAttachments.length > 0 && (
        <AttachmentSection
          title="Dispute evidence attachments"
          files={disputeAttachments}
          users={data.users}
          openingFileId={openingFileId}
          onOpen={handleOpenAttachment}
        />
      )}

      {resolvedCancellationRequests.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginBottom: 14 }}>Cancellation request history</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {resolvedCancellationRequests.map((request) => {
              const requester = data.users.find(
                (user) => user.id === request.requestedBy
              );
              const requesterName =
                requester?.full_name || requester?.name || "A participant";

              return (
                <div
                  key={request.id}
                  style={{ border: "var(--border)", padding: 14 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <p style={{ fontWeight: 700 }}>
                      Requested by {requesterName}
                    </p>
                    <span
                      style={{
                        border: "var(--border)",
                        padding: "3px 8px",
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        background:
                          request.status === "approved" ? "#bbf7d0" : "#fecaca",
                      }}
                    >
                      {request.status}
                    </span>
                  </div>
                  <p
                    style={{
                      marginTop: 8,
                      whiteSpace: "pre-wrap",
                      lineHeight: 1.55,
                    }}
                  >
                    {request.reason}
                  </p>
                  <p style={{ fontSize: 12, color: "#777", marginTop: 8 }}>
                    Requested {formatDate(request.createdAt)}
                    {request.respondedAt
                      ? ` · Responded ${formatDate(request.respondedAt)}`
                      : ""}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 24 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <h2>Private order chat</h2>
            <p style={{ fontSize: 13, color: "#777", marginTop: 3 }}>
              Visible to the buyer and seller. College administrators can view
              it only while reviewing a dispute.
            </p>
          </div>
          <button
            type="button"
            className="btn-outline"
            onClick={() =>
              refreshOrderWorkspace().catch(() =>
                showToast("Could not refresh chat.", "error")
              )
            }
          >
            Refresh
          </button>
        </div>

        <div
          style={{
            border: "var(--border)",
            background: "#f8fafc",
            padding: 14,
            minHeight: 220,
            maxHeight: 420,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {messages.length === 0 ? (
            <p style={{ color: "#777", textAlign: "center", margin: "auto" }}>
              No messages yet. Use this space for requirements clarification and
              progress updates.
            </p>
          ) : (
            messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                currentUserId={currentUser.id}
                users={data.users}
              />
            ))
          )}
        </div>

        {chatAttachments.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <h3 style={{ marginBottom: 9 }}>Chat attachments</h3>
            <AttachmentList
              files={chatAttachments}
              users={data.users}
              openingFileId={openingFileId}
              onOpen={handleOpenAttachment}
            />
          </div>
        )}

        {chatReadOnly ? (
          <p
            style={{
              marginTop: 12,
              padding: 12,
              background: "#f1f5f9",
              border: "var(--border)",
              color: "#555",
              fontSize: 13,
            }}
          >
            {isAdminReviewer
              ? "Administrator review mode: this conversation is read-only."
              : order.status === "disputed"
                ? "The conversation is frozen while the dispute is reviewed."
                : "This order is closed. The conversation remains available as a read-only record."}
          </p>
        ) : (
          <form onSubmit={handleSendMessage} style={{ marginTop: 12 }}>
            <div style={{ display: "flex", gap: 10 }}>
              <input
                value={messageText}
                maxLength={4000}
                onChange={(event) => setMessageText(event.target.value)}
                aria-label="Write a private message..."
                placeholder="Write a private message..."
              />
              <button
                className="btn-coral"
                type="submit"
                disabled={
                  sendingMessage ||
                  (!messageText.trim() && chatFiles.length === 0)
                }
              >
                {sendingMessage ? "Sending..." : "Send"}
              </button>
            </div>
            <FilePicker
              inputRef={chatFileInputRef}
              files={chatFiles}
              onChange={(event) => handleFileSelection(event, setChatFiles)}
              label="Attach private files"
            />
          </form>
        )}

        <p style={{ fontSize: 12, color: "#777", marginTop: 8 }}>
          Up to 3 files can be uploaded at once. Each file must be 20 MB or
          smaller. Executable file types are blocked.
        </p>
      </div>

      {order.status === "completed" && (
        <OutcomeCard
          title={
            order.completionMethod === "auto_release"
              ? "Order automatically completed"
              : "Order completed"
          }
          text={
            order.completionMethod === "auto_release"
              ? `The three-day buyer review period ended on ${formatDate(
                  order.completedAt
                )} without a revision request or dispute. The seller was paid automatically and the chat is now read-only.`
              : `The buyer accepted the work on ${formatDate(
                  order.completedAt
                )}. The seller was paid and the chat is now read-only.`
          }
        />
      )}

      {order.status === "resolved" && (
        <OutcomeCard
          title="Dispute resolved"
          text={
            latestDispute
              ? `The platform owner resolved this dispute. Buyer received ${latestDispute.buyerAwardTokens || 0} tokens and seller received ${latestDispute.sellerAwardTokens || 0} tokens.`
              : "The platform owner resolved this dispute and settled the payment."
          }
        />
      )}

      {order.status === "disputed" && (
        <OutcomeCard
          title="Dispute under review"
          text="This order is awaiting review. The platform owner will review the evidence before deciding the outcome."
        />
      )}

      {order.status === "cancelled" && (
        <OutcomeCard
          title="Order cancelled"
          text={`The order was cancelled on ${formatDate(
            order.cancelledAt
          )}. The buyer received a full refund.`}
        />
      )}

      {order.status === "declined" && (
        <OutcomeCard
          title="Order declined by seller"
          text={`The seller declined this order on ${formatDate(
            order.declinedAt
          )}. The buyer received a full refund.`}
        />
      )}

      {order.status === "expired" && (
        <OutcomeCard
          title="Order expired and refunded"
          text={`The seller did not respond before the acceptance deadline. The buyer received a full refund${
            order.expiredAt ? ` on ${formatDate(order.expiredAt)}` : ""
          }.`}
        />
      )}
    </div>
  );
}

function CancellationRequestCard({
  request,
  currentUserId,
  users,
  responding,
  onApprove,
  onReject,
}) {
  const requester = users.find((user) => user.id === request.requestedBy);
  const requesterName =
    requester?.full_name || requester?.name || "A participant";
  const requestedByMe = request.requestedBy === currentUserId;

  return (
    <div
      style={{
        border: "var(--border)",
        background: "#fff7ed",
        padding: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <p style={{ fontWeight: 700 }}>
          {requestedByMe
            ? "You requested cancellation"
            : `${requesterName} requested cancellation`}
        </p>
        <span style={{ fontSize: 12, color: "#777" }}>
          {formatDate(request.createdAt)}
        </span>
      </div>

      <p
        style={{
          marginTop: 10,
          whiteSpace: "pre-wrap",
          lineHeight: 1.6,
        }}
      >
        {request.reason}
      </p>

      {requestedByMe ? (
        <p
          style={{
            marginTop: 12,
            padding: 10,
            background: "white",
            border: "var(--border)",
            color: "#555",
            fontSize: 13,
          }}
        >
          Waiting for the other party. The order continues until
          they approve this request.
        </p>
      ) : (
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 14,
          }}
        >
          <button
            type="button"
            className="btn-yellow"
            disabled={responding !== null}
            onClick={onApprove}
          >
            {responding === "approve"
              ? "Approving..."
              : "Approve & Refund Buyer"}
          </button>
          <button
            type="button"
            className="btn-coral"
            disabled={responding !== null}
            onClick={onReject}
          >
            {responding === "reject" ? "Rejecting..." : "Reject Request"}
          </button>
        </div>
      )}
    </div>
  );
}

function FilePicker({ inputRef, files, onChange, label }) {
  const id = useId();
  return (
    <div
      style={{
        marginTop: 12,
        border: "var(--border)",
        padding: 12,
        background: "#f8fafc",
      }}
    >
      <label htmlFor={id} style={{ display: "block", fontWeight: 700, fontSize: 13 }}>
        {label}
      </label>
      <input
        id={id}
        ref={inputRef}
        type="file"
        multiple
        accept={ATTACHMENT_ACCEPT}
        onChange={onChange}
        style={{ marginTop: 8 }}
      />
      <p style={{ fontSize: 11, color: "#777", marginTop: 6 }}>
        Maximum 3 files per upload, 20 MB each. JPG, PNG, WEBP, PDF, TXT, ZIP,
        DOCX, PPTX and MP4.
      </p>
      {files.length > 0 && (
        <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
          {files.map((file) => (
            <span
              key={`${file.name}-${file.lastModified}`}
              style={{
                border: "1px solid #94a3b8",
                background: "white",
                padding: "4px 7px",
                fontSize: 11,
              }}
            >
              {file.name} · {formatFileSize(file.size)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function AttachmentSection({ title, files, users, openingFileId, onOpen }) {
  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <h2 style={{ marginBottom: 14 }}>{title}</h2>
      <AttachmentList
        files={files}
        users={users}
        openingFileId={openingFileId}
        onOpen={onOpen}
      />
    </div>
  );
}

function AttachmentList({ files, users, openingFileId, onOpen }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      {files.map((file) => {
        const uploader = users.find((user) => user.id === file.uploadedBy);
        const uploaderName =
          uploader?.full_name || uploader?.name || "Order participant";

        return (
          <div
            key={file.id}
            style={{
              border: "var(--border)",
              background: "white",
              padding: 11,
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  fontWeight: 700,
                  overflowWrap: "anywhere",
                }}
              >
                {file.originalName}
              </p>
              <p style={{ fontSize: 11, color: "#777", marginTop: 4 }}>
                {formatFileSize(file.sizeBytes)} · Uploaded by {uploaderName} ·{" "}
                {formatDate(file.createdAt)}
              </p>
            </div>
            <button
              type="button"
              className="btn-outline"
              disabled={openingFileId === file.id}
              onClick={() => onOpen(file)}
            >
              {openingFileId === file.id ? "Opening..." : "Open Securely"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function formatFileSize(sizeBytes) {
  const size = Number(sizeBytes || 0);

  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function ChatMessage({ message, currentUserId, users }) {
  if (message.messageType === "system") {
    return (
      <div
        style={{
          alignSelf: "center",
          maxWidth: "90%",
          padding: "7px 10px",
          background: "#e2e8f0",
          border: "1px solid #94a3b8",
          fontSize: 12,
          textAlign: "center",
        }}
      >
        {paymentNotice(message.message)}
        <span style={{ display: "block", color: "#64748b", marginTop: 3 }}>
          {formatDate(message.createdAt)}
        </span>
      </div>
    );
  }

  const mine = message.senderId === currentUserId;
  const sender = users.find((user) => user.id === message.senderId);
  const senderName = sender?.full_name || sender?.name || "Student";

  return (
    <div
      style={{
        alignSelf: mine ? "flex-end" : "flex-start",
        maxWidth: "78%",
        background: mine ? "#fff3a6" : "white",
        border: "var(--border)",
        padding: "10px 12px",
      }}
    >
      <p style={{ fontSize: 11, fontWeight: 700, color: "#666" }}>
        {mine ? "You" : senderName}
      </p>
      <p style={{ marginTop: 4, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
        {message.message}
      </p>
      <p style={{ fontSize: 10, color: "#777", marginTop: 5 }}>
        {formatDate(message.createdAt)}
      </p>
    </div>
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

function PersonCard({ label, name, user }) {
  return (
    <div className="card" style={{ display: "flex", gap: 14, alignItems: "center" }}>
      <div className="avatar">{name[0]?.toUpperCase()}</div>
      <div>
        <p
          style={{
            fontSize: 11,
            color: "#777",
            textTransform: "uppercase",
            fontWeight: 700,
          }}
        >
          {label}
        </p>
        <p style={{ fontWeight: 700, marginTop: 3 }}>{name}</p>
        <p style={{ fontSize: 13, color: "#777" }}>
          @{user?.username || "student"}
        </p>
      </div>
    </div>
  );
}

function OutcomeCard({ title, text }) {
  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <h2 style={{ marginBottom: 10 }}>{title}</h2>
      <p style={{ color: "#555", lineHeight: 1.65 }}>{text}</p>
    </div>
  );
}
