export default function Toast({ msg, type }) {
  const bg = type === "success" ? "var(--green)" : type === "error" ? "var(--coral)" : "var(--yellow)";
  return (
    <div style={{
      position: "fixed",
      bottom: 32,
      right: 32,
      background: bg,
      border: "var(--border)",
      boxShadow: "var(--shadow-lg)",
      padding: "14px 24px",
      fontWeight: 700,
      fontSize: 15,
      zIndex: 9999,
      maxWidth: 360,
      animation: "slideIn 0.3s ease",
    }}>
      <style>{`@keyframes slideIn { from { transform: translateY(20px); opacity:0; } to { transform: translateY(0); opacity:1; }}`}</style>
      {msg}
    </div>
  );
}
