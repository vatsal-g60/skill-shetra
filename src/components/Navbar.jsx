import { useEffect, useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import { paymentNotice } from "../lib/paymentCopy";

const NOTIFICATION_ICONS = {
  new_order: "🛒",
  order_placed: "🛒",

  order_accepted: "✅",
  order_declined: "✕",
  order_cancelled: "🚫",
  order_cancelled_refunded: "↩",
  order_completed: "🏁",
  order_auto_completed: "⏱",

  order_expiry_reminder: "⏳",
  order_expired_refunded: "↩",
  order_expired: "⌛",

  new_message: "💬",
  order_message: "💬",

  delivery_submitted: "📦",
  delivery_review_reminder: "⏰",

  revision_requested: "↻",

  cancellation_requested: "⚠",
  cancellation_approved: "✅",
  cancellation_rejected: "✕",

  dispute_raised: "⚖",
  admin_dispute_case: "🧑‍⚖️",
  dispute_resolved: "✅",

  payment_received: "🪙",
  payment_auto_released: "💸",
};

const getNotificationIcon = (type) => NOTIFICATION_ICONS[type] || "🔔";

function formatWhen(value) {
  if (!value) return "";

  const date = new Date(value);
  const difference = Date.now() - date.getTime();
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (difference < minute) return "Just now";
  if (difference < hour) return `${Math.floor(difference / minute)}m ago`;
  if (difference < day) return `${Math.floor(difference / hour)}h ago`;
  if (difference < 7 * day) return `${Math.floor(difference / day)}d ago`;

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function Navbar({ page }) {
  const {
    currentUser,
    data,
    navigate,
    logout,
    showToast,
    refreshUpdates,
    markNotifRead,
    markAllNotifsRead,
  } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [refreshingUpdates, setRefreshingUpdates] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const updatesRef = useRef(null);

  const notifications = currentUser ? data.notifications || [] : [];
  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (
        updatesRef.current &&
        !updatesRef.current.contains(event.target)
      ) {
        setUpdatesOpen(false);
      }
    };

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setUpdatesOpen(false);
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const go = (target, param = null) => {
    setUpdatesOpen(false);
    setMenuOpen(false);
    navigate(target, param);
  };

  const link = (label, target) => (
    <button
      onClick={() => go(target)}
      style={{
        background: "none",
        border: "none",
        fontFamily: "'Space Grotesk', sans-serif",
        fontWeight: 600,
        fontSize: 15,
        cursor: "pointer",
        color: page === target ? "var(--coral)" : "var(--black)",
        padding: 0,
      }}
    >
      {label}
    </button>
  );

  const toggleUpdates = async () => {
    const nextOpen = !updatesOpen;
    setUpdatesOpen(nextOpen);

    if (!nextOpen) return;

    setRefreshingUpdates(true);

    try {
      await refreshUpdates();
    } catch (error) {
      console.error("Updates refresh failed:", error);
      showToast("Updates could not be refreshed.", "error");
    } finally {
      setRefreshingUpdates(false);
    }
  };

  const openNotification = async (notification) => {
    if (!notification.read) {
      const result = await markNotifRead(notification.id);

      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
    }

    setUpdatesOpen(false);

    try {
      await refreshUpdates();
    } catch (error) {
      console.error("Order refresh after notification failed:", error);
    }

    if (notification.orderId) {
      setMenuOpen(false);
      navigate("order-detail", notification.orderId);
    }
  };

  const markAllRead = async () => {
    if (unreadCount === 0) return;

    setMarkingAll(true);
    const result = await markAllNotifsRead();
    setMarkingAll(false);

    if (!result.ok) {
      showToast(result.message, "error");
    }
  };

  const handleLogout = async () => {
    setUpdatesOpen(false);
    setMenuOpen(false);
    await logout();
  };

  return (
    <nav className={menuOpen ? "site-nav menu-open" : "site-nav"} aria-label="Main navigation">
      <button className="brand-link"
        onClick={() => go("home")}
        style={{
          fontFamily: "'Bebas Neue', cursive",
          fontSize: 26,
          letterSpacing: 1,
          cursor: "pointer",
        }}
      >
        SkillShetra
      </button>

      <button className="mobile-menu btn-outline" aria-expanded={menuOpen} aria-controls="site-links account-links" onClick={() => { setMenuOpen(!menuOpen); setUpdatesOpen(false); }}>Menu</button>
      <div id="site-links">
        {link("Home", "home")}
        {link("Marketplace", "marketplace")}
        {link("Community", "community")}
        {link("Leaderboard", "leaderboard")}
      </div>

      <div id="account-links">
        {currentUser ? (
          <>
            <button onClick={() => go("wallet")} aria-label="Open my wallet"
              style={{
                padding: "8px 14px",
                border: "var(--border)",
                background: "white",
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              🪙 {currentUser.tokens || 0}
            </button>

            <div ref={updatesRef} style={{ position: "relative" }}>
              <button
                type="button"
                className="btn-outline"
                aria-expanded={updatesOpen}
                aria-label={`Updates${unreadCount ? `, ${unreadCount} unread` : ""}`}
                onClick={toggleUpdates}
                style={{
                  position: "relative",
                  background: updatesOpen ? "#fff3a6" : "white",
                  paddingRight: unreadCount ? 30 : undefined,
                }}
              >
                🔔 Updates
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: -8,
                      right: -8,
                      minWidth: 22,
                      height: 22,
                      padding: "0 5px",
                      display: "grid",
                      placeItems: "center",
                      borderRadius: 999,
                      background: "var(--coral)",
                      color: "white",
                      border: "2px solid var(--black)",
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {updatesOpen && (
                <div
                  role="dialog"
                  aria-label="Updates"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 12px)",
                    right: 0,
                    width: "min(390px, calc(100vw - 24px))",
                    maxHeight: "min(590px, calc(100vh - 90px))",
                    display: "flex",
                    flexDirection: "column",
                    background: "white",
                    border: "2px solid var(--black)",
                    boxShadow: "7px 7px 0 var(--black)",
                    zIndex: 300,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      padding: 14,
                      borderBottom: "var(--border)",
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 17 }}>Updates</strong>
                      <p style={{ fontSize: 12, color: "#777", marginTop: 2 }}>
                        {unreadCount} unread
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        onClick={toggleUpdates}
                        disabled={refreshingUpdates}
                        style={panelActionStyle}
                      >
                        {refreshingUpdates ? "Refreshing..." : "Refresh"}
                      </button>
                      <button
                        type="button"
                        onClick={markAllRead}
                        disabled={markingAll || unreadCount === 0}
                        style={panelActionStyle}
                      >
                        {markingAll ? "Saving..." : "Mark all read"}
                      </button>
                    </div>
                  </div>

                  <div style={{ overflowY: "auto" }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: 28, textAlign: "center" }}>
                        <p style={{ fontWeight: 700 }}>No updates yet</p>
                        <p style={{ color: "#777", fontSize: 13, marginTop: 5 }}>
                          Order alerts and reminders will appear here.
                        </p>
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <button
                          type="button"
                          key={notification.id}
                          onClick={() => openNotification(notification)}
                          style={{
                            width: "100%",
                            display: "grid",
                            gridTemplateColumns: "34px minmax(0, 1fr)",
                            gap: 10,
                            padding: 13,
                            textAlign: "left",
                            border: "none",
                            borderBottom: "1px solid #cbd5e1",
                            background: notification.read ? "white" : "#fffbea",
                            cursor: notification.orderId ? "pointer" : "default",
                            fontFamily: "inherit",
                          }}
                        >
                          <span
                            style={{
                              width: 32,
                              height: 32,
                              display: "grid",
                              placeItems: "center",
                              border: "1px solid #111",
                              background: notification.read ? "#f8fafc" : "#fff3a6",
                            }}
                          >
                            {getNotificationIcon(notification.type)}
                          </span>
                          <span style={{ minWidth: 0 }}>
                            <span
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: 8,
                              }}
                            >
                              <strong style={{ fontSize: 13 }}>
                                {paymentNotice(notification.title)}
                              </strong>
                              {!notification.read && (
                                <span
                                  aria-label="Unread"
                                  style={{
                                    width: 8,
                                    height: 8,
                                    flex: "0 0 auto",
                                    borderRadius: "50%",
                                    background: "var(--coral)",
                                    marginTop: 4,
                                  }}
                                />
                              )}
                            </span>
                            <span
                              style={{
                                display: "block",
                                color: "#555",
                                fontSize: 12,
                                lineHeight: 1.45,
                                marginTop: 4,
                              }}
                            >
                              {paymentNotice(notification.message)}
                            </span>
                            <span
                              style={{
                                display: "block",
                                color: "#888",
                                fontSize: 11,
                                marginTop: 6,
                              }}
                            >
                              {formatWhen(notification.createdAt)}
                              {notification.orderId ? " · Open order" : ""}
                            </span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {currentUser.role === "college_admin" && (
              <button
                className="btn-outline"
                onClick={() => go("admin-disputes")}
                style={{
                  background:
                    page === "admin-disputes" ? "#fecaca" : "white",
                }}
              >
                ⚖ Disputes
              </button>
            )}

            <button className="btn-yellow" onClick={() => go("dashboard")}>
              ⊞ Dashboard
            </button>
            <button
              className="btn-coral nav-profile"
              onClick={() => go("profile", currentUser.id)}
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <span aria-hidden="true">👤</span>
              <span className="nav-profile-name">{currentUser.name || currentUser.email?.split("@")[0]}</span>
            </button>
            <button className="btn-outline" onClick={handleLogout}>
              ⇥ Logout
            </button>
          </>
        ) : (
          <button className="btn-yellow" onClick={() => go("login")}>
            Login
          </button>
        )}
      </div>
    </nav>
  );
}

const panelActionStyle = {
  border: "1px solid #111",
  background: "white",
  padding: "5px 7px",
  fontFamily: "inherit",
  fontSize: 10,
  fontWeight: 700,
  cursor: "pointer",
};
