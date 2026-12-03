import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { Button, TextField } from "../shared/ui";

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErr("");
    if (password.length < 8) {
      setErr("Password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password);
      nav(from && from.startsWith("/app") ? from : "/app/locations");
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page">
      <h1 className="page__title">Create account</h1>
      <form className="card auth stack" onSubmit={submit} noValidate>
        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {err && <p className="error" role="alert">{err}</p>}
        <Button type="submit" disabled={submitting || password.length < 8}>
          {submitting ? "Creating account…" : "Create account"}
        </Button>
        <p>Have an account? <Link to="/login">Log in</Link></p>
      </form>
    </section>
  );
}
