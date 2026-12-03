import PageLink from "../components/PageLink";
import { useState } from "react";
import { useApp } from "../context/AppContext";

const FAQS = [
  { q: "How do tokens work?", a: "Skill Shetra's in-app currency. You use tokens to purchase services securely on the platform. See How payments work for payment and refund details."},
  { q: "How do I earn points?", a: "You earn points by helping others in the Community — 1 point for every reply you post, and 1 more point each time someone likes your reply. Points determine your leaderboard rank." },
  { q: "When is the seller paid?", a: "The seller is paid when you accept the delivery or when the review deadline passes without a revision request or dispute. See How payments work for details." },
  { q: "Can I post anonymously?", a: "Yes! Both questions and replies in the Community can be posted anonymously. Your name is hidden on anonymous posts and replies in the current session." },
  { q: "How do I change my password?", a: "Use Forgot password on the login page to request a reset link. You need access to your account email." },
  { q: "What is the Basic plan?", a: "All students start on the Basic plan, which gives full access to the Marketplace and Community features." },
];

export default function Profile({ userId }) {
  const { data, currentUser, saveProfile, navigate, showToast } = useApp();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("services");
  const [showFaq, setShowFaq] = useState(null);
  const [editForm, setEditForm] = useState(null);

  const user = data.users.find((u) => u.id === userId);
  if (!user) return <div className="page-container"><p>User not found.</p></div>;

  const isOwn = currentUser?.id === userId;
  const userServices = data.services.filter((s) => s.sellerId === userId && s.status === 'active');
  const userQuestions = data.questions.filter((q) => q.authorId === userId && !q.anonymous);
  const rank = [...data.users].sort((a, b) => b.points - a.points).findIndex((u) => u.id === userId) + 1;

  const startEdit = () => {
    setEditForm({
      name: user.name || "",
      username: user.username || "",
      skills: Array.isArray(user.skills) ? user.skills.join(", ") : "",
    });
    setEditing(true);
  };

  const saveEdit = async () => {
    const name = editForm.name.trim();
    const username = editForm.username.trim().toLowerCase();

    if (!name || !username) {
      showToast("Name and username are required.", "error");
      return;
    }

    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      showToast("Username must be 3–30 characters using letters, numbers, or underscores.", "error");
      return;
    }

    const skills = editForm.skills
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);

    setSaving(true);
    const result = await saveProfile({ fullName: name, username, skills });
    setSaving(false);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    setEditing(false);
    showToast("Profile updated successfully.", "success");
  };

  return (
    <div className="page-container">
      {/* Header Card */}
      <div className="card-lg" style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", gap: 28, alignItems: "flex-start" }}>
          {/* Avatar */}
          <div style={{ position: "relative" }}>
            <div className="avatar-lg" style={{ width: 90, height: 90, fontSize: 32 }}>
              {(user.name || "U")[0]}
            </div>
          </div>

          {/* Info */}
          <div style={{ flex: 1 }}>
            {editing ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <label htmlFor="profile-name">Full Name</label>
                  <input id="profile-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} disabled={saving} />
                </div>
                <div>
                  <label htmlFor="profile-username">Username</label>
                  <input id="profile-username" value={editForm.username} onChange={(e) => setEditForm({ ...editForm, username: e.target.value })} disabled={saving} />
                </div>
                <div>
                  <label htmlFor="profile-skills">Skills (comma-separated)</label>
                  <input id="profile-skills" value={editForm.skills} onChange={(e) => setEditForm({ ...editForm, skills: e.target.value })} placeholder="e.g. Python, Design, React" disabled={saving} />
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
                  <button className="btn-yellow" onClick={saveEdit} disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                  <button className="btn-outline" onClick={() => setEditing(false)} disabled={saving}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
                  <h1 style={{ fontFamily: "'Bebas Neue', cursive", fontSize: 44, letterSpacing: 1, lineHeight: 1 }}>{user.name}</h1>
                  <span className="tag-yellow">{user.plan}</span>
                  {rank <= 3 && <span style={{ fontSize: 24 }}>{["🥇", "🥈", "🥉"][rank - 1]}</span>}
                </div>
                <p style={{ fontSize: 15, color: "#777", marginBottom: 12 }}>@{user.username} · {user.college}</p>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                  {(user.skills || []).map((sk) => (
                    <span key={sk} className="tag-yellow" style={{ fontSize: 12 }}>{sk}</span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 28, fontSize: 14 }}>
                  <div><span style={{ fontWeight: 800, fontSize: 22 }}>{user.points}</span><br /><span style={{ color: "#888" }}>Points</span></div>
                  <div><span style={{ fontWeight: 800, fontSize: 22 }}>#{rank}</span><br /><span style={{ color: "#888" }}>Rank</span></div>
                  <div><span style={{ fontWeight: 800, fontSize: 22 }}>{userServices.length}</span><br /><span style={{ color: "#888" }}>Services</span></div>
                  <div><span style={{ fontWeight: 800, fontSize: 22 }}>{user.completedOrders}</span><br /><span style={{ color: "#888" }}>Completed</span></div>
                  {isOwn && (
                    <div>
                      <span style={{ fontWeight: 800, fontSize: 22 }}>{currentUser.tokens}</span>
                      <br />
                      <PageLink page="wallet">Available tokens</PageLink>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Actions */}
          {isOwn && !editing && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button className="btn-yellow" style={{ fontSize: 13, padding: "8px 16px" }} onClick={startEdit}>✏️ Edit Profile</button>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 0, borderBottom: "var(--border)", marginBottom: 28 }}>
        {["services", "questions", isOwn && "help-center"].filter(Boolean).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              background: activeTab === tab ? "var(--yellow)" : "transparent",
              border: "none",
              borderBottom: activeTab === tab ? "3px solid var(--black)" : "none",
              padding: "12px 24px",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
              textTransform: "capitalize",
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: 0.5,
            }}
          >
            {tab === "help-center" ? "Help Center" : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Services Tab */}
      {activeTab === "services" && (
        <div>
          {userServices.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0", color: "#888" }}>
              <p style={{ fontSize: 16, fontWeight: 600 }}>No services listed yet.</p>
              {isOwn && <button className="btn-yellow" style={{ marginTop: 16 }} onClick={() => navigate("dashboard")}>Create a Service</button>}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 20 }}>
              {userServices.map((s) => (
                <PageLink page="service-detail" id={s.id} key={s.id} className="card">
                  <span className="tag-yellow" style={{ marginBottom: 10, display: "inline-block" }}>{s.category}</span>
                  <h3 style={{ fontWeight: 700, fontSize: 17, marginBottom: 8 }}>{s.title}</h3>
                  <p style={{ fontSize: 13, color: "#666", lineHeight: 1.5, marginBottom: 12 }}>{s.description.slice(0, 80)}...</p>
                  <p style={{ fontWeight: 800, fontSize: 20 }}>{s.price} tokens</p>
                </PageLink>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Questions Tab */}
      {activeTab === "questions" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {userQuestions.length === 0 ? (
            <p style={{ textAlign: "center", padding: "40px 0", color: "#888", fontWeight: 600 }}>No public questions yet.</p>
          ) : (
            userQuestions.map((q) => (
              <PageLink page="question-detail" id={q.id} key={q.id} className="card">
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <span className="tag-yellow">{q.category}</span>
                  {q.solved && <span className="tag-green">✓ Solved</span>}
                </div>
                <h3 style={{ fontWeight: 700, fontSize: 17, marginBottom: 6 }}>{q.title}</h3>
                <div style={{ display: "flex", gap: 16, fontSize: 13, color: "#888" }}>
                  <span>👍 {q.likes}</span>
                  <span>💬 {q.replies.length} replies</span>
                  <span>{q.createdAt}</span>
                </div>
              </PageLink>
            ))
          )}
        </div>
      )}

      {/* Help Center Tab */}
      {activeTab === "help-center" && (
        <div>
          <div style={{ marginBottom: 36 }}>
            <h2 style={{ fontFamily: "'Bebas Neue', cursive", fontSize: 36, marginBottom: 8 }}>Frequently Asked Questions</h2>
            <p style={{ color: "#777", fontSize: 14 }}>Everything you need to know about Skill Shetra.</p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {FAQS.map((faq, i) => (
              <div key={i} style={{ border: "var(--border)", background: "white", boxShadow: showFaq === i ? "var(--shadow)" : "none" }}>
                <button
                  onClick={() => setShowFaq(showFaq === i ? null : i)}
                  style={{
                    width: "100%", background: showFaq === i ? "var(--yellow)" : "white",
                    border: "none", padding: "18px 20px",
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    fontWeight: 700, fontSize: 15, cursor: "pointer",
                    fontFamily: "'Space Grotesk', sans-serif", textAlign: "left",
                  }}
                >
                  {faq.q}
                  <span style={{ fontSize: 20, fontWeight: 400 }}>{showFaq === i ? "−" : "+"}</span>
                </button>
                {showFaq === i && (
                  <div style={{ padding: "16px 20px", borderTop: "var(--border)", fontSize: 15, lineHeight: 1.7, color: "#444" }}>
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Privacy Policy */}
          <div style={{ marginTop: 48 }}>
            <h2 style={{ fontFamily: "'Bebas Neue', cursive", fontSize: 36, marginBottom: 16 }}>Privacy Policy</h2>
            <div className="card" style={{ fontSize: 14, lineHeight: 1.8, color: "#444" }}>
              <p style={{ marginBottom: 12 }}><strong>Last updated:</strong> April 2026</p>
              <p style={{ marginBottom: 12 }}>Skill Shetra is a peer-to-peer student marketplace operated within registered college campuses. We are committed to protecting your privacy and ensuring a safe experience for all users.</p>
              <p style={{ marginBottom: 8 }}><strong>Data We Collect:</strong> We collect your college email address, name, username, and activity data (services created, orders placed, community participation).</p>
              <p style={{ marginBottom: 8 }}><strong>How We Use It:</strong> Your data is used solely to operate the platform — to facilitate transactions, display profiles, and calculate leaderboard rankings. We do not sell your data to third parties.</p>
              <p style={{ marginBottom: 8 }}><strong>Anonymous Posts:</strong> When you post anonymously, your name is hidden on the question or reply.</p>
              <p style={{ marginBottom: 8 }}><strong>Payments:</strong> Orders use internal tokens. Your wallet shows available tokens, tokens committed to orders, and order activity.</p>
              <p style={{ marginBottom: 8 }}><strong>Data Retention:</strong> Your data is retained for as long as your account is active on the platform. You may request deletion by contacting your college's Skill Shetra administrator.</p>
              <p style={{ marginBottom: 8 }}><strong>Contact:</strong> For any privacy concerns, contact the college administrator who issued your account</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
