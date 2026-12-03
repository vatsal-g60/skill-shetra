import { useState } from "react";
import { useApp } from "../context/AppContext";
import { signupEnabled } from "../lib/campusSignup";

export default function Login() {
  const { login } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event) => {
    event?.preventDefault();

    if (loading) return;

    if (!email.trim() || !password) {
      setError("Please fill in all fields.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result = await login(email.trim(), password);

      if (!result.ok) {
        setError(result.message || "Invalid email or password.");
      }
    } catch (loginError) {
      console.error("Login failed:", loginError);
      setError("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "calc(100vh - 64px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--cream)",
      }}
    >
      <form
        className="card-lg"
        style={{ width: "100%", maxWidth: 460 }}
        onSubmit={handleLogin}
      >
        <h1
          style={{
            fontFamily: "'Bebas Neue', cursive",
            fontSize: 40,
            marginBottom: 4,
          }}
        >
          Welcome Back!
        </h1>
        <p style={{ color: "#666", marginBottom: 28, fontSize: 15 }}>
          Login to Skill Shetra
        </p>

        <div style={{ marginBottom: 16 }}>
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name.rollno@college.edu.in"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
            }}
          />
        </div>

        <div style={{ marginBottom: 20 }}>
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
          />
        </div>

        <p style={{ marginBottom: 16 }}><a href="/forgot-password">Forgot password?</a></p>

        {error && (
          <div
            style={{
              background: "#ffe5e5",
              border: "2px solid var(--coral)",
              padding: "10px 14px",
              fontSize: 14,
              marginBottom: 16,
              fontWeight: 600,
            }}
          >
            <span role="alert">{error}</span>
          </div>
        )}

        <button
          type="submit"
          className="btn-yellow"
          disabled={loading}
          style={{
            width: "100%",
            justifyContent: "center",
            fontSize: 16,
            padding: "14px",
          }}
        >
          {loading ? "Logging in..." : "Login"}
        </button>

        <p
          style={{
            textAlign: "center",
            marginTop: 20,
            fontSize: 14,
            color: "#666",
          }}
        >
          {signupEnabled ? <>New to Skill Shetra? <a href="/signup">Join your campus</a></> : 'Sign in with your existing account. Use Forgot password if you need help.'}
        </p>
      </form>
    </div>
  );
}
