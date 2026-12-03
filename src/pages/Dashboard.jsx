import { useState } from "react";
import { useApp } from "../context/AppContext";
import ConfirmDialog from "../components/ConfirmDialog";
import { ARCHIVE_MESSAGE } from "../lib/serviceLifecycle";

const STATUS_COLORS = {
  pending_acceptance: "#fde68a",
  active: "#facc15",
  delivered: "#3b82f6",
  revision_requested: "#f97316",
  disputed: "#ef4444",
  completed: "#22c55e",
  resolved: "#86efac",
  cancelled: "#cbd5e1",
  declined: "#fca5a5",
  expired: "#d1d5db",
  paused: "#94a3b8",
  archived: "#d1d5db",
};

const EMPTY_FORM = {
  title: "",
  description: "",
  price: "",
  category: "Academic",
  deliveryTime: 2,
  revisions: 1,
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatusBadge({ status }) {
  return (
    <span
      style={{
        background: STATUS_COLORS[status] || "#e5e7eb",
        padding: "4px 10px",
        fontSize: 11,
        fontWeight: 700,
        textTransform: "uppercase",
        border: "var(--border)",
      }}
    >
      {status === 'disputed' ? 'Under review' : status === 'pending_acceptance' ? 'Awaiting seller' : status === 'paused' ? 'Inactive' : status?.replaceAll("_", " ")}
    </span>
  );
}

function OrderList({ orders, type, data, navigate }) {
  if (orders.length === 0) {
    return (
      <p style={{ color: "#777", fontSize: 14 }}>
        {type === "incoming"
          ? "No incoming orders yet."
          : "You have not placed any orders yet."}
      </p>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {orders.map((order) => {
        const otherUser = data.users.find((candidate) =>
          type === "incoming"
            ? candidate.id === order.buyerId
            : candidate.id === order.sellerId
        );
        const service = data.services.find(
          (candidate) => candidate.id === order.serviceId
        );

        return (
          <div key={order.id} style={{ border: "var(--border)", padding: 18 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 16,
                marginBottom: 14,
              }}
            >
              <div>
                <h3>{service?.title || order.serviceTitle || "Service"}</h3>
                <p style={{ fontSize: 13, color: "#666", marginTop: 4 }}>
                  {type === "incoming" ? "Buyer" : "Seller"}: {" "}
                  {otherUser?.full_name || otherUser?.name || "User"}
                </p>
                {order.status === "pending_acceptance" &&
                  order.acceptanceDeadline && (
                    <p
                      style={{
                        fontSize: 12,
                        color: "#92400e",
                        marginTop: 6,
                        fontWeight: 700,
                      }}
                    >
                      Seller response deadline: {formatDate(order.acceptanceDeadline)}
                    </p>
                  )}
                {order.status === "expired" && (
                  <p
                    style={{
                      fontSize: 12,
                      color: "#475569",
                      marginTop: 6,
                      fontWeight: 700,
                    }}
                  >
                    Acceptance deadline passed. Buyer refund processed.
                  </p>
                )}
              </div>
              <StatusBadge status={order.status} />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 14,
              }}
            >
              <div>
                <p style={{ fontWeight: 700 }}>{order.amount} Tokens</p>
                <p style={{ fontSize: 12, color: "#777" }}>
                  {order.escrowStatus === "held"
                    ? "Payment pending completion"
                    : order.escrowStatus === "refunded"
                      ? "Tokens refunded to buyer"
                      : "Payment settled"}
                </p>
              </div>
              <button
                className="btn-outline"
                onClick={() => navigate("order-detail", order.id)}
              >
                View Order
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Dashboard() {
  const [archiveId, setArchiveId] = useState(null);
  const {
    data,
    currentUser,
    navigate,
    showToast,
    createService,
    updateServiceStatus,
  } = useApp();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [updatingServiceId, setUpdatingServiceId] = useState(null);

  if (!currentUser) return null;

  const user = currentUser;
  const myServices = (data.services || []).filter(
    (service) => service.sellerId === currentUser.id
  );

  const myOrders = (data.orders || []).filter(
    (order) => order.buyerId === currentUser.id
  );

  const incomingOrders = (data.orders || []).filter(
    (order) => order.sellerId === currentUser.id
  );

  const handleCreate = async () => {
    if (!form.title.trim() || !form.description.trim() || !form.price) {
      showToast("Fill all required fields.", "error");
      return;
    }

    if (form.title.trim().length < 5) {
      showToast("Service title must contain at least 5 characters.", "error");
      return;
    }

    if (form.description.trim().length < 20) {
      showToast("Description must contain at least 20 characters.", "error");
      return;
    }

    const revisionCount = Number(form.revisions);

    if (
      !Number.isInteger(revisionCount) ||
      revisionCount < 1 ||
      revisionCount > 5
    ) {
      showToast("Revisions must be a whole number between 1 and 5.", "error");
      return;
    }

    setCreating(true);
    const result = await createService(form);
    setCreating(false);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setForm(EMPTY_FORM);
    setShowForm(false);
    showToast("Service published successfully.", "success");
  };

  const changeStatus = async (serviceId, status) => {
    if (updatingServiceId) return;
    setUpdatingServiceId(serviceId);
    try {
      const result = await updateServiceStatus(serviceId, status);
      if (!result.ok) { showToast(result.message, 'error'); return; }
      showToast(status === "active" ? "Service activated. Students can find it in the marketplace." : "Service archived. Existing orders will continue.", "success");
    } catch {
      showToast('The service update could not be confirmed. Refresh before trying again.', 'error');
    } finally { setUpdatingServiceId(null); setArchiveId(null); }
  };

  return (
    <div className="page-container">
      {archiveId && <ConfirmDialog title="Archive this service?" message={ARCHIVE_MESSAGE} confirmLabel="Archive service" busy={updatingServiceId === archiveId} onConfirm={() => changeStatus(archiveId, "archived")} onClose={() => setArchiveId(null)} />}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 20,
          marginBottom: 30,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p style={{ color: "#666", marginTop: -12 }}>
            Manage your services and orders.
          </p>
        </div>

        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button className="btn-outline" onClick={() => navigate("wallet")}>
            Wallet · {user.tokens ?? 0} tokens
          </button>

          <button
            className="btn-yellow"
            onClick={() => setShowForm((visible) => !visible)}
          >
            {showForm ? "Close Form" : "+ Create Service"}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="card-lg" style={{ marginBottom: 32 }}>
          <h2 style={{ marginBottom: 20 }}>Create Service</h2>

          <input
            aria-label="Service title"
            placeholder="Service title"
            value={form.title}
            maxLength={100}
            onChange={(event) =>
              setForm({ ...form, title: event.target.value })
            }
          />

          <textarea
            aria-label="Describe exactly what you will deliver"
            placeholder="Describe exactly what you will deliver"
            value={form.description}
            maxLength={2000}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
            style={{ marginTop: 12, minHeight: 120 }}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 12,
              marginTop: 12,
            }}
          >
            <input
              type="number"
              min="1"
              max="100000"
              aria-label="Price in tokens"
              placeholder="Price in tokens"
              value={form.price}
              onChange={(event) =>
                setForm({ ...form, price: event.target.value })
              }
            />

            <select aria-label="Service category"
              value={form.category}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value })
              }
            >
              <option>Academic</option>
              <option>Design</option>
              <option>Tech</option>
              <option>Other</option>
            </select>

            <input
              type="number"
              min="1"
              max="60"
              aria-label="Delivery days"
              placeholder="Delivery days"
              value={form.deliveryTime}
              onChange={(event) =>
                setForm({ ...form, deliveryTime: event.target.value })
              }
            />

            <input
              type="number"
              min="1"
              max="5"
              aria-label="Revisions (1-5)"
              placeholder="Revisions (1-5)"
              value={form.revisions}
              onChange={(event) =>
                setForm({ ...form, revisions: event.target.value })
              }
            />
          </div>

          <div style={{ marginTop: 18 }}>
            <button
              className="btn-coral"
              onClick={handleCreate}
              disabled={creating}
            >
              {creating ? "Publishing..." : "Publish Service"}
            </button>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 24 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <h2>My Services</h2>
          <span style={{ fontWeight: 700 }}>{myServices.length}</span>
        </div>

        {myServices.length === 0 ? (
          <p style={{ color: "#777", fontSize: 14 }}>
            You have not published a service yet.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 16,
            }}
          >
            {myServices.map((service) => (
              <div
                key={service.id}
                style={{ border: "var(--border)", padding: 18 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    marginBottom: 12,
                  }}
                >
                  <span className="tag-yellow">{service.category}</span>
                  <StatusBadge status={service.status} />
                </div>

                <h3 style={{ lineHeight: 1.3 }}>{service.title}</h3>
                <p style={{ fontSize: 13, color: "#666", marginTop: 8 }}>
                  {service.price} Tokens · {service.deliveryTime} days · {" "}
                  {service.revisionsAllowed} revisions
                </p>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    marginTop: 16,
                  }}
                >
                  <button
                    className="btn-outline"
                    onClick={() => navigate("service-detail", service.id)}
                  >
                    View
                  </button>

                  {service.status !== "active" && (
                    <button
                      className="btn-yellow"
                      disabled={updatingServiceId === service.id}
                      onClick={() => changeStatus(service.id, "active")}
                    >
                      Activate
                    </button>
                  )}

                  {service.status !== "archived" && (
                    <button
                      className="btn-coral"
                      disabled={updatingServiceId === service.id}
                      onClick={() => setArchiveId(service.id)}
                    >
                      Archive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <h2 style={{ marginBottom: 20 }}>Incoming Orders</h2>
        <OrderList
          orders={incomingOrders}
          type="incoming"
          data={data}
          navigate={navigate}
        />
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 20 }}>Your Orders</h2>
        <OrderList
          orders={myOrders}
          type="outgoing"
          data={data}
          navigate={navigate}
        />
      </div>
    </div>
  );
}
