import { useEffect, useState, type SyntheticEvent } from "react";
import type { AuthSession } from "../types";
import { authRequest, AUTH_STORAGE_KEY, clearAuthSession, getAuthSession, SUPABASE_KEY, SUPABASE_URL, validSession } from "../utils/auth";
import TrackerApp from "./TrackerApp";

export default function AuthGate() {
  const [initialSession] = useState(() => SUPABASE_URL && SUPABASE_KEY ? getAuthSession() : null);
  const [session, setSession] = useState<AuthSession | null>(initialSession);
  console.log("initialSession", initialSession);
  const [ready, setReady] = useState(initialSession === null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const sessionToRestore = initialSession;
    if (!sessionToRestore) return;
    let cancelled = false;
    async function restoreSession() {
      try {
        const restored = await validSession(sessionToRestore as AuthSession);
        if (!cancelled) setSession(restored);
      } catch {
        clearAuthSession();
        if (!cancelled) setSession(null);
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    void restoreSession();
    return () => { cancelled = true; };
  }, [initialSession]);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!SUPABASE_URL || !SUPABASE_KEY) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await authRequest(mode === "signin" ? "token?grant_type=password" : "signup", { email: email.trim(), password });
      if (!result.access_token || !result.user) {
        setMessage("Check your email to confirm your account, then sign in.");
        setMode("signin");
      } else {
        const next = { ...result, expires_at: Math.floor(Date.now() / 1000) + result.expires_in } as AuthSession;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
        setSession(next);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    if (session && SUPABASE_URL && SUPABASE_KEY) {
      void fetch(SUPABASE_URL + "/auth/v1/logout", {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + session.access_token },
      });
    }
    clearAuthSession();
    setSession(null);
  }

  if (!ready) return <div className="auth-loading" aria-label="Loading account">⌛</div>;
  if (session) return <TrackerApp user={session.user} initialSession={session} onSignOut={signOut} />;

  return (
    <main className="auth-layout">
      <section className="auth-panel">
        <a className="brand auth-brand" href="#top" aria-label="Cap28 home">Cap28</a>
        <div className="auth-copy"><span className="eyebrow">YOUR WEEK, IN BALANCE</span><h1>Work hours,<br /><span>without the guesswork.</span></h1><p>Track your shifts, see what’s left, and keep your week on course.</p></div>
        <form className="auth-form" onSubmit={submit}>
          <div><span className="section-label">{mode === "signin" ? "WELCOME BACK" : "GET STARTED"}</span><h2>{mode === "signin" ? "Sign in to Cap28" : "Create your account"}</h2></div>
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" /></label>
          {message && <p className="auth-message" role="status">{message}</p>}
          {!SUPABASE_URL || !SUPABASE_KEY ? <p className="auth-setup-note">Connect your Supabase project by adding <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env.local</code>.</p> : null}
          <button className="button button-primary auth-submit" type="submit" disabled={busy || !SUPABASE_URL || !SUPABASE_KEY}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}<span>→</span></button>
          <p className="auth-switch">{mode === "signin" ? "New to Cap28?" : "Already have an account?"} <button type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); }}>{mode === "signin" ? "Create an account" : "Sign in"}</button></p>
        </form>
      </section>
      <aside className="auth-preview" aria-label="Cap28 weekly overview preview"><div className="preview-orbit orbit-one"/><div className="preview-orbit orbit-two"/><div className="preview-card"><div className="preview-top"><span className="preview-mark">C28</span><span>THIS WEEK <i /></span></div><div className="preview-caption">Hours worked</div><div className="preview-total">18<span>h</span> 24<span>m</span></div><div className="preview-track"><i /></div><div className="preview-foot"><span>9h 36m left</span><span>of 28 hours</span></div><div className="preview-shift"><span className="preview-shift-icon">◷</span><div><b>Today’s shift</b><small>09:12 — In progress</small></div><strong>02:48</strong></div></div><div className="preview-label">A little more clarity<br />for every work week.</div></aside>
    </main>
  );
}
