import PageLink from "../components/PageLink";
import { useApp } from "../context/AppContext";

const medals = ["🥇", "🥈", "🥉"];
const medalBorder = ["var(--yellow)", "#C0C0C0", "#CD7F32"];

export default function Leaderboard() {
  const { data } = useApp();

  const sorted = [...data.users].sort((a, b) => b.points - a.points).slice(0, 20);

  return (
    <div className="page-container" style={{ maxWidth: 860 }}>
      <h1 className="page-title" style={{ textAlign: "center" }}>Leaderboard</h1>
      <p style={{ textAlign: "center", color: "#777", fontSize: 15, marginBottom: 48, marginTop: -20 }}>
        Top contributors in the Skill Shetra community
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {sorted.map((user, i) => (
          <PageLink page="profile" id={user.id}
            key={user.id}
            className="card"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              cursor: "pointer",
              borderLeft: i < 3 ? `6px solid ${medalBorder[i]}` : "var(--border)",
              transition: "box-shadow 0.15s",
              background: i === 0 ? "#fffde7" : "white",
            }}
            onMouseEnter={(e) => e.currentTarget.style.boxShadow = "var(--shadow-lg)"}
            onMouseLeave={(e) => e.currentTarget.style.boxShadow = "var(--shadow)"}
          >
            {/* Rank */}
            <div style={{ minWidth: 52, textAlign: "center" }}>
              {i < 3 ? (
                <span style={{ fontSize: 28 }}>{medals[i]}</span>
              ) : (
                <span style={{ fontWeight: 800, fontSize: 20, color: "#aaa" }}>#{i + 1}</span>
              )}
            </div>

            {/* Avatar */}
            <div className="avatar">{user.name[0]}</div>

            {/* Info */}
            <div style={{ flex: 1 }}>
              <p style={{ fontWeight: 700, fontSize: 18 }}>{user.name}</p>
              <p style={{ fontSize: 13, color: "#888", marginBottom: 8 }}>@{user.username} · {user.college}</p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {user.skills.map((sk) => (
                  <span key={sk} className="tag-yellow" style={{ fontSize: 11 }}>{sk}</span>
                ))}
              </div>
            </div>

            {/* Points */}
            <div style={{
              background: "var(--green)",
              border: "var(--border)",
              padding: "12px 20px",
              textAlign: "center",
              minWidth: 90,
            }}>
              <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>Points</p>
              <p style={{ fontFamily: "'Bebas Neue', cursive", fontSize: 36, lineHeight: 1 }}>{user.points}</p>
            </div>
          </PageLink>
        ))}
      </div>

      {sorted.length === 0 && (
        <p style={{ textAlign: "center", color: "#777", padding: "60px 0" }}>No users yet.</p>
      )}
    </div>
  );
}
