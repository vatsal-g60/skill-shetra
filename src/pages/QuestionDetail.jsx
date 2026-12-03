import { useState } from "react";
import { useApp } from "../context/AppContext";

export default function QuestionDetail({ questionId }) {
  const { data, setData, navigate, currentUser, showToast } = useApp();
  const [reply, setReply] = useState("");
  const [anonymous, setAnonymous] = useState(false);

  const question = data.questions.find((q) => q.id === questionId);
  if (!question) return <div className="page-container"><p>Question not found.</p></div>;

  const author = question.anonymous ? null : data.users.find((u) => u.id === question.authorId);

  const handleReply = () => {
    if (!currentUser) { navigate("login"); return; }
    if (!reply.trim()) { showToast("Reply cannot be empty.", "error"); return; }

    const newReply = {
      id: `r${Date.now()}`,
      authorId: currentUser.id,
      anonymous,
      content: reply,
      likes: 0,
      likedBy: [],
      createdAt: new Date().toISOString().split("T")[0],
    };

    setData((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === questionId ? { ...q, replies: [...q.replies, newReply] } : q
      ),
    }));

    setReply("");
    setAnonymous(false);
    showToast("Reply posted! +1 point earned 🏆", "success");
  };

  const handleLikeReply = (rId) => {
    if (!currentUser) { navigate("login"); return; }
    setData((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== questionId) return q;
        return {
          ...q,
          replies: q.replies.map((r) => {
            if (r.id !== rId) return r;
            const liked = r.likedBy.includes(currentUser.id);
            return {
              ...r,
              likes: liked ? r.likes - 1 : r.likes + 1,
              likedBy: liked ? r.likedBy.filter((id) => id !== currentUser.id) : [...r.likedBy, currentUser.id],
            };
          }),
        };
      }),
    }));
  };

  const markSolved = () => {
    setData((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === questionId ? { ...q, solved: true } : q
      ),
    }));
    showToast("Question marked as solved! ✅", "success");
  };

  const getReplyAuthor = (r) => {
    if (r.anonymous) return "Anonymous";
    return data.users.find((u) => u.id === r.authorId)?.name || "Unknown";
  };

  return (
    <div className="page-container" style={{ maxWidth: 860 }}>
      <button onClick={() => navigate("community")} style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700, fontSize: 15, marginBottom: 24, display: "flex", alignItems: "center", gap: 6 }}>
        ← Back
      </button>

      {/* Question */}
      <div className="card-lg" style={{ marginBottom: 32 }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 16, alignItems: "center" }}>
          <span className="tag-yellow">{question.category}</span>
          {question.solved && <span className="tag-green">✓ Solved</span>}
        </div>
        <h1 style={{ fontFamily: "'Bebas Neue', cursive", fontSize: 44, letterSpacing: 1, marginBottom: 16, lineHeight: 1.1 }}>{question.title}</h1>
        <p style={{ fontSize: 16, lineHeight: 1.7, color: "#333", marginBottom: 24 }}>{question.content}</p>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "var(--border)", paddingTop: 16 }}>
          <span style={{ fontSize: 14, color: "#777" }}>
            Posted by <strong>{question.anonymous ? "Anonymous" : author?.name}</strong> · {question.createdAt}
          </span>
          {currentUser?.id === question.authorId && !question.solved && (
            <button className="btn-outline" style={{ fontSize: 13, padding: "8px 16px" }} onClick={markSolved}>
              ✓ Mark as Solved
            </button>
          )}
        </div>
      </div>

      {/* Replies */}
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>{question.replies.length} {question.replies.length === 1 ? "Reply" : "Replies"}</h2>

      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 32 }}>
        {question.replies.map((r) => (
          <div key={r.id} className="card" style={{ display: "flex", gap: 16 }}>
            <button aria-label="Like reply" aria-pressed={r.likedBy.includes(currentUser.id)} className="plain-control"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 44 }}
              onClick={() => handleLikeReply(r.id)}
            >
              <div style={{
                width: 42, height: 42, border: "var(--border)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 18, cursor: "pointer",
                background: r.likedBy.includes(currentUser?.id) ? "var(--yellow)" : "white",
              }}>👍</div>
              <span style={{ fontWeight: 700, fontSize: 16 }}>{r.likes}</span>
            </button>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 15, lineHeight: 1.7, color: "#222", marginBottom: 12 }}>{r.content}</p>
              <p style={{ fontSize: 13, color: "#888" }}>by <strong>{getReplyAuthor(r)}</strong> · {r.createdAt}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Reply Form */}
      <div className="card-lg">
        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Your Reply</h3>
        <textarea
          aria-label="Write your reply here..."
          placeholder="Write your reply here..."
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          style={{ minHeight: 140, marginBottom: 16 }}
        />
        <label className="checkbox-row">
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
          Reply Anonymously
        </label>
        <p style={{ fontSize: 12, color: "#888", margin: "8px 0 20px", fontStyle: "italic" }}>
          💡 You earn +1 point for every reply, and +1 more when someone likes it.
        </p>
        <button className="btn-coral" onClick={handleReply}>Post Reply</button>
      </div>
    </div>
  );
}
