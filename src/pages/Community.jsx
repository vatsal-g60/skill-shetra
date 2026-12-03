import PageLink from "../components/PageLink";
import { useState } from "react";
import { useApp } from "../context/AppContext";

const CATEGORIES = ["All", "Academics", "General", "Technical", "Sports"];

export default function Community() {
  const { data, setData, navigate, currentUser, showToast } = useApp();
  const [cat, setCat] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", content: "", category: "Academics", anonymous: false });

  const filtered = data.questions.filter((q) => cat === "All" || q.category === cat);

  const handleLike = (qId) => {
    if (!currentUser) { navigate("login"); return; }
    setData((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== qId) return q;
        const liked = q.likedBy.includes(currentUser.id);
        return {
          ...q,
          likes: liked ? q.likes - 1 : q.likes + 1,
          likedBy: liked ? q.likedBy.filter((id) => id !== currentUser.id) : [...q.likedBy, currentUser.id],
        };
      }),
    }));
  };

  const handlePost = () => {
    if (!currentUser) { navigate("login"); return; }
    if (!form.title.trim() || !form.content.trim()) { showToast("Please fill in all fields.", "error"); return; }
    const newQ = {
      id: `q${Date.now()}`,
      authorId: currentUser.id,
      anonymous: form.anonymous,
      title: form.title,
      content: form.content,
      category: form.category,
      likes: 0,
      likedBy: [],
      solved: false,
      createdAt: new Date().toISOString().split("T")[0],
      replies: [],
    };
    setData((prev) => ({ ...prev, questions: [newQ, ...prev.questions] }));
    setForm({ title: "", content: "", category: "Academics", anonymous: false });
    setShowForm(false);
    showToast("Question posted! 🎉", "success");
  };

  const getAuthor = (q) => {
    if (q.anonymous) return "Anonymous";
    const u = data.users.find((u) => u.id === q.authorId);
    return u?.name || "Unknown";
  };

  return (
    <div className="page-container">
      <p className="session-note">Questions, replies, and points are visible in this session and clear on refresh.</p>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 32 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>Community</h1>
        <button className="btn-yellow" onClick={() => { if (!currentUser) { navigate("login"); return; } setShowForm(!showForm); }}>
          + Ask Question
        </button>
      </div>

      {/* Ask Form */}
      {showForm && (
        <div className="card-lg" style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Ask a Question</h2>
          <div style={{ marginBottom: 16 }}>
            <label htmlFor="question-Title">Title</label>
            <input id="question-Title" placeholder="What's your question?" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label htmlFor="question-Content">Content</label>
            <textarea id="question-Content" placeholder="Describe your question in detail..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} style={{ minHeight: 140 }} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label htmlFor="question-Category">Category</label>
            <select id="question-Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {["Academics", "General", "Technical", "Sports"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <label className="checkbox-row">
            <input type="checkbox" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked })} />
            Post Anonymously
          </label>
          <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
            <button className="btn-coral" onClick={handlePost}>Post Question</button>
            <button className="btn-outline" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Filter */}
      <div style={{ display: "flex", gap: 8, marginBottom: 28 }}>
        {CATEGORIES.map((c) => (
          <button key={c} className={`filter-btn${cat === c ? " active" : ""}`} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>

      {/* Questions List */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#777" }}>
            <p style={{ fontSize: 18, fontWeight: 700 }}>No questions yet in this category.</p>
            <p style={{ marginTop: 8 }}>Be the first to ask!</p>
          </div>
        )}
        {filtered.map((q) => (
          <div
            key={q.id}
            className="card"
            style={{ display: "flex", gap: 20, cursor: "pointer", transition: "box-shadow 0.15s" }}
            onClick={() => navigate("question-detail", q.id)}
            onMouseEnter={(e) => e.currentTarget.style.boxShadow = "var(--shadow-lg)"}
            onMouseLeave={(e) => e.currentTarget.style.boxShadow = "var(--shadow)"}
          >
            {/* Like */}
            <button aria-label="Like question" aria-pressed={q.likedBy.includes(currentUser.id)} className="plain-control"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 44 }}
              onClick={(e) => { e.stopPropagation(); handleLike(q.id); }}
            >
              <div style={{
                width: 42, height: 42, border: "var(--border)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 18, cursor: "pointer",
                background: q.likedBy.includes(currentUser?.id) ? "var(--yellow)" : "white",
                transition: "background 0.15s",
              }}>👍</div>
              <span style={{ fontWeight: 700, fontSize: 16 }}>{q.likes}</span>
            </button>

            {/* Content */}
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 10, alignItems: "center" }}>
                <span className="tag-yellow">{q.category}</span>
                {q.solved && <span className="tag-green">✓ Solved</span>}
              </div>
              <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, lineHeight: 1.3 }}><PageLink page="question-detail" id={q.id}>{q.title}</PageLink></h3>
              <p style={{ fontSize: 14, color: "#555", lineHeight: 1.6, marginBottom: 12 }}>
                {q.content.slice(0, 120)}{q.content.length > 120 ? "..." : ""}
              </p>
              <div style={{ display: "flex", gap: 16, fontSize: 13, color: "#888" }}>
                <span>by {getAuthor(q)}</span>
                <span>💬 {q.replies.length} {q.replies.length === 1 ? "reply" : "replies"}</span>
                <span>{q.createdAt}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
