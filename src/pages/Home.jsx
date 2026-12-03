import { useApp } from "../context/AppContext";

const features = [
  { icon: "👥", bg: "var(--yellow)", title: "Marketplace", desc: "Offer services, set your price, and earn from your skills." },
  { icon: "💬", bg: "var(--coral)", title: "Community Help", desc: "Ask questions, share knowledge, and help each other grow." },
  { icon: "🏆", bg: "var(--green)", title: "Gamification", desc: "Earn points, climb the leaderboard, and showcase your expertise." },
  { icon: "🔒", bg: "var(--yellow)", title: "Protected payments", desc: "Payment held safely until work is completed. Fair for everyone." },
];

export default function Home() {
  const { navigate, currentUser } = useApp();

  return (
    <div style={{ background: "var(--cream)" }}>
      {/* Hero */}
      <section className="home-hero" style={{
        maxWidth: 1200,
        margin: "0 auto",
        padding: "80px 40px",
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 60,
        alignItems: "center",
        minHeight: "calc(100vh - 64px - 60px)",
      }}>
        <div>
          <h1 style={{
            fontFamily: "'Bebas Neue', cursive",
            fontSize: 80,
            lineHeight: 1,
            letterSpacing: 2,
            marginBottom: 24,
          }}>
            Turn Your Skills Into{" "}
            <span style={{ color: "var(--coral)" }}>Opportunities</span>
          </h1>
          <p style={{ fontSize: 17, color: "#444", lineHeight: 1.6, marginBottom: 36, maxWidth: 480 }}>
            Join the peer-to-peer marketplace built for college students.
            Offer your skills, earn tokens, and help classmates at your college.
          </p>
          <div style={{ display: "flex", gap: 16 }}>
            <button className="btn-yellow" style={{ fontSize: 15 }} onClick={() => navigate(currentUser ? "dashboard" : "login")}>
              {currentUser ? "Open dashboard" : "Sign in with your college account"} →
            </button>
            <button className="btn-outline" style={{ fontSize: 15 }} onClick={() => navigate("marketplace")}>
              Explore Marketplace
            </button>
          </div>
        </div>
        <div style={{ position: "relative" }}>
          <div style={{ border: "var(--border)", boxShadow: "var(--shadow-lg)", overflow: "hidden", background: "#ddd" }}>
            <img
              src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=700&q=80"
              alt="Students on campus"
              style={{ width: "100%", height: 420, objectFit: "cover", display: "block" }}
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section style={{ background: "var(--light-green)", borderTop: "var(--border)", borderBottom: "var(--border)", padding: "72px 40px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <h2 style={{ fontFamily: "'Bebas Neue', cursive", fontSize: 52, letterSpacing: 2, textAlign: "center", marginBottom: 48 }}>
            Why Choose Skill Shetra?
          </h2>
          <div className="feature-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 24 }}>
            {features.map((f) => (
              <div key={f.title} className="card" style={{ padding: "28px 24px" }}>
                <div style={{
                  width: 52, height: 52,
                  background: f.bg,
                  border: "var(--border)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 22,
                  marginBottom: 20,
                }}>
                  {f.icon}
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 10 }}>{f.title}</h3>
                <p style={{ fontSize: 14, color: "#555", lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
}
