import { useEffect, useMemo, useState, type FormEvent } from 'react';
import './App.css';

type TimeSession = {
  id: string;
  date: string;
  duration: number;
  startTime: string;
  stopTime: string;
};

type SessionDraft = Omit<TimeSession, 'id' | 'duration'>;

const STORAGE_KEY = 'time-tracker-data-v2';
const WEEKLY_LIMIT = 28 * 60 * 60;

type AuthUser = { id: string; email: string };
type AuthSession = { access_token: string; refresh_token: string; expires_at: number; expires_in: number; user: AuthUser };
const AUTH_STORAGE_KEY = 'cap28-auth-session';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Retrieves the saved session from localStorage
function getAuthSession(): AuthSession | null {
  try {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    return stored ? JSON.parse(stored) as AuthSession : null;
  } catch { return null; }
}
// Sends a request to the Supabase Auth API for sign-up, sign-in, or token refresh
async function authRequest(path: string, body: Record<string, string>) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY! },
    body: JSON.stringify(body),
  });
  const result = await response.json() as AuthSession & { msg?: string; message?: string; error_description?: string };
  if (!response.ok) throw new Error(result.msg || result.message || result.error_description || 'Something went wrong. Please try again.');
  return result;
}
// Refreshes the authentication session using the refresh token
async function refreshAuthSession(session: AuthSession) {
  const fresh = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
  const updated = { ...fresh, expires_at: Math.floor(Date.now() / 1000) + fresh.expires_in } as AuthSession;
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

async function validSession(session: AuthSession) {
  if (session.expires_at > Math.floor(Date.now() / 1000) + 30) return session;
  return refreshAuthSession(session);
}

async function currentAuthSession(fallback: AuthSession) {
  return validSession(getAuthSession() || fallback);
}

function AuthGate() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const saved = getAuthSession();
    if (!saved || !SUPABASE_URL || !SUPABASE_KEY) { setReady(true); return; }
    validSession(saved).then(setSession).catch(() => localStorage.removeItem(AUTH_STORAGE_KEY)).finally(() => setReady(true));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!SUPABASE_URL || !SUPABASE_KEY) return;
    setBusy(true); setMessage('');
    try {
      const result = await authRequest(mode === 'signin' ? 'token?grant_type=password' : 'signup', { email: email.trim(), password });
      if (!result.access_token || !result.user) {
        setMessage('Check your email to confirm your account, then sign in.');
        setMode('signin');
      } else {
        const next = { ...result, expires_at: Math.floor(Date.now() / 1000) + result.expires_in } as AuthSession;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
        setSession(next);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to sign in.'); }
    finally { setBusy(false); }
  }

  function signOut() {
    if (session) void fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: 'POST', headers: { apikey: SUPABASE_KEY!, Authorization: `Bearer ${session.access_token}` } });
    localStorage.removeItem(AUTH_STORAGE_KEY); setSession(null);
  }

  if (!ready) return <div className="auth-loading" aria-label="Loading account">⌛</div>;
  if (session) return <TrackerApp user={session.user} initialSession={session} onSignOut={signOut} />;

  return (
    <main className="auth-layout">
      <section className="auth-panel">
        <a className="brand auth-brand" href="#top" aria-label="Cap28 home"><div className="logo-icon"><span className="icon-part">C</span><span className="icon-part-28">28</span></div><span className="brand-text">Cap28</span></a>
        <div className="auth-copy"><span className="eyebrow"><span className="eyebrow-line" /> YOUR WEEK, IN BALANCE</span><h1>Work hours,<br /><span>without the guesswork.</span></h1><p>Track your shifts, see what’s left, and keep your week on course.</p></div>
        <form className="auth-form" onSubmit={submit}>
          <div><span className="section-label">{mode === 'signin' ? 'WELCOME BACK' : 'GET STARTED'}</span><h2>{mode === 'signin' ? 'Sign in to Cap28' : 'Create your account'}</h2></div>
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" /></label>
          {message && <p className="auth-message" role="status">{message}</p>}
          {!SUPABASE_URL || !SUPABASE_KEY ? <p className="auth-setup-note">Connect your Supabase project by adding <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env.local</code>.</p> : null}
          <button className="button button-primary auth-submit" type="submit" disabled={busy || !SUPABASE_URL || !SUPABASE_KEY}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}<span>→</span></button>
          <p className="auth-switch">{mode === 'signin' ? 'New to Cap28?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(''); }}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
        </form>
        <p className="auth-footnote">⌑ &nbsp;Your work hours are private to your account.</p>
      </section>
      <aside className="auth-preview" aria-label="Cap28 weekly overview preview"><div className="preview-orbit orbit-one"/><div className="preview-orbit orbit-two"/><div className="preview-card"><div className="preview-top"><span className="preview-mark">C28</span><span>THIS WEEK <i /></span></div><div className="preview-caption">Hours worked</div><div className="preview-total">18<span>h</span> 24<span>m</span></div><div className="preview-track"><i /></div><div className="preview-foot"><span>9h 36m left</span><span>of 28 hours</span></div><div className="preview-shift"><span className="preview-shift-icon">◷</span><div><b>Today’s shift</b><small>09:12 — In progress</small></div><strong>02:48</strong></div></div><div className="preview-label">A little more clarity<br />for every work week.</div></aside>
    </main>
  );
}

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function weekStart(date = new Date()) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return localDate(monday);
}

function sessionWeekStart(value: string) {
  return weekStart(new Date(`${value}T12:00:00`));
}

function secondsBetween(start: string, end: string) {
  const [startHour, startMinute] = start.split(':').map(Number);
  const [endHour, endMinute] = end.split(':').map(Number);
  let seconds = (endHour * 60 + endMinute - startHour * 60 - startMinute) * 60;
  if (seconds < 0) seconds += 24 * 60 * 60;
  return seconds;
}

function formatDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function shortDuration(totalSeconds: number) {
  const hours = Math.floor(Math.max(0, totalSeconds) / 3600);
  const minutes = Math.floor((Math.max(0, totalSeconds) % 3600) / 60);
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

function readSavedData(storageKey = STORAGE_KEY): { sessions: TimeSession[]; activeStart: number | null } {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return { sessions: [], activeStart: null };
    const parsed = JSON.parse(saved) as { sessions?: TimeSession[]; activeStart?: number | null };
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      activeStart: typeof parsed.activeStart === 'number' ? parsed.activeStart : null,
    };
  } catch {
    return { sessions: [], activeStart: null };
  }
}

function App() {
  return <AuthGate />;
}

function TrackerApp({ user, initialSession, onSignOut }: { user: AuthUser; initialSession: AuthSession; onSignOut: () => void }) {
  const userStorageKey = `${STORAGE_KEY}:${user.id}`;
  const [saved] = useState(() => readSavedData(userStorageKey));
  const [sessions, setSessions] = useState<TimeSession[]>(saved.sessions);
  const [activeStart, setActiveStart] = useState<number | null>(saved.activeStart); // start timestamps
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState('Saving to your account');
  const [now, setNow] = useState(() => Date.now()); // duration of an ongoing shift
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SessionDraft | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDraft, setNewDraft] = useState<SessionDraft>(() => ({
    date: localDate(), startTime: '09:00', stopTime: '17:00',
  }));

  const isRunning = activeStart !== null;
  const currentWeek = weekStart();
  const weekSessions = useMemo(
    () => sessions.filter((session) => session.date >= currentWeek && session.date < nextWeek(currentWeek)),
    [sessions, currentWeek],
  );
  const loggedSeconds = weekSessions.reduce((sum, session) => sum + session.duration, 0);
  const liveSeconds = isRunning ? Math.floor((now - activeStart!) / 1000) : 0;
  const totalThisWeek = loggedSeconds + liveSeconds;
  const remainingSeconds = Math.max(0, WEEKLY_LIMIT - totalThisWeek);
  const progress = Math.min(100, (totalThisWeek / WEEKLY_LIMIT) * 100);
  const atLimit = totalThisWeek >= WEEKLY_LIMIT;

  useEffect(() => {
    let cancelled = false;
    async function loadCloudData() {
      try {
        let auth = await currentAuthSession(initialSession);
        const response = await fetch(`${SUPABASE_URL}/rest/v1/time_tracker_data?select=payload&user_id=eq.${encodeURIComponent(user.id)}`, {
          headers: { apikey: SUPABASE_KEY!, Authorization: `Bearer ${auth.access_token}` },
        });
        if (response.status === 401) {
          auth = await refreshAuthSession(auth);
          const retry = await fetch(`${SUPABASE_URL}/rest/v1/time_tracker_data?select=payload&user_id=eq.${encodeURIComponent(user.id)}`, { headers: { apikey: SUPABASE_KEY!, Authorization: `Bearer ${auth.access_token}` } });
          if (!retry.ok) throw new Error('Could not load your saved shifts.');
          const rows = await retry.json() as { payload: { sessions?: TimeSession[]; activeStart?: number | null } }[];
          if (!cancelled) {
            if (rows[0]?.payload) { setSessions(rows[0].payload.sessions || []); setActiveStart(rows[0].payload.activeStart ?? null); }
            setCloudReady(true);
          }
          return;
        }
        if (!response.ok) throw new Error('Could not load your saved shifts.');
        const rows = await response.json() as { payload: { sessions?: TimeSession[]; activeStart?: number | null } }[];
        if (cancelled) return;
        if (rows[0]?.payload) {
          setSessions(rows[0].payload.sessions || []);
          setActiveStart(rows[0].payload.activeStart ?? null);
        } else {
          const local = readSavedData(userStorageKey);
          const saveResponse = await fetch(`${SUPABASE_URL}/rest/v1/time_tracker_data?on_conflict=user_id`, {
            method: 'POST', headers: { apikey: SUPABASE_KEY!, Authorization: `Bearer ${auth.access_token}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify({ user_id: user.id, payload: local }),
          });
          if (!saveResponse.ok) throw new Error('Could not initialize your saved shifts.');
          setSessions(local.sessions); setActiveStart(local.activeStart);
        }
        setCloudReady(true); setCloudStatus('Synced to your account');
      } catch {
        if (!cancelled) { setCloudReady(true); setCloudStatus('Offline · saved on this device'); }
      }
    }
    void loadCloudData();
    return () => { cancelled = true; };
  }, [initialSession, user.id, userStorageKey]);

  useEffect(() => {
    if (!cloudReady) return;
    const payload = { sessions, activeStart };
    localStorage.setItem(userStorageKey, JSON.stringify(payload));
    const timeout = window.setTimeout(async () => {
      try {
        const auth = await currentAuthSession(initialSession);
        const response = await fetch(`${SUPABASE_URL}/rest/v1/time_tracker_data?on_conflict=user_id`, {
          method: 'POST', headers: { apikey: SUPABASE_KEY!, Authorization: `Bearer ${auth.access_token}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ user_id: user.id, payload }),
        });
        if (!response.ok) throw new Error('Sync failed');
        setCloudStatus('Synced to your account');
      } catch { setCloudStatus('Offline · saved on this device'); }
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [sessions, activeStart, cloudReady, initialSession, user.id, userStorageKey]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    const handleFocus = () => setNow(Date.now());
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  useEffect(() => {
    if (activeStart === null || totalThisWeek < WEEKLY_LIMIT) return;
    const cappedStop = activeStart + Math.max(0, WEEKLY_LIMIT - loggedSeconds) * 1000;
    setSessions((current) => [makeSession(activeStart, cappedStop), ...current]);
    setActiveStart(null);
    setNow(cappedStop);
  }, [activeStart, loggedSeconds, totalThisWeek]);

  function handleStart() {
    if (atLimit) return;
    const startedAt = Date.now();
    setActiveStart(startedAt);
    setNow(startedAt);
  }

  function handleStop() {
    if (activeStart === null) return;
    const stoppedAt = Date.now();
    setSessions((current) => [makeSession(activeStart, stoppedAt), ...current]);
    setActiveStart(null);
    setNow(stoppedAt);
  }

  function beginEdit(session: TimeSession) {
    setEditingId(session.id);
    setDraft({ date: session.date, startTime: session.startTime, stopTime: session.stopTime });
  }

  function saveEdit(id: string) {
    if (!draft) return;
    setSessions((current) => current.map((session) => session.id === id
      ? { ...session, ...draft, duration: secondsBetween(draft.startTime, draft.stopTime) }
      : session));
    setEditingId(null);
    setDraft(null);
  }

  function addSession() {
    const session: TimeSession = {
      ...newDraft,
      id: crypto.randomUUID(),
      duration: secondsBetween(newDraft.startTime, newDraft.stopTime),
    };
    setSessions((current) => [session, ...current]);
    setShowAddForm(false);
  }

  function exportCsv() {
    const rows = [
      ['Week', 'Date', 'Start', 'Finish', 'Duration (hours)'],
      ...[...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        .map((session) => [formatWeek(sessionWeekStart(session.date)), session.date, session.startTime, session.stopTime, (session.duration / 3600).toFixed(2)]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'work-hours.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const sortedSessions = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));
  const sessionGroups = sortedSessions.reduce<{ week: string; sessions: TimeSession[] }[]>((groups, session) => {
    const week = sessionWeekStart(session.date);
    const group = groups[groups.length - 1];
    if (group?.week === week) group.sessions.push(session);
    else groups.push({ week, sessions: [session] });
    return groups;
  }, []);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Cap28 home">
          <div className="logo-icon">
            <span className="icon-part">C</span>
            <span className="icon-part-28">28</span>
          </div>
          <span className="brand-text">Cap28</span>
        </a>
        <button className="account-button" onClick={onSignOut}><span className="account-avatar">{user.email.slice(0, 1).toUpperCase()}</span><span>{user.email}</span><b>Sign out</b></button>
      </header>

      <section className="intro" id="top">
        <div className="eyebrow"><span className="eyebrow-line" /> YOUR WORK WEEK</div>
        <h1>Make every hour<br /><span>count.</span></h1>
        <p>A clear view of your part-time hours, all week long.</p>
      </section>

      <section className="dashboard" aria-label="Weekly hours and timer">
        <article className="card weekly-card">
          <div className="card-heading">
            <div><span className="section-label">WEEKLY TRACKER</span><h2>Your 28-hour limit</h2></div>
            <span className="week-pill">{formatWeek(currentWeek)}</span>
          </div>
          <div className="weekly-numbers">
            <div><strong>{shortDuration(totalThisWeek)}</strong><span>worked this week</span></div>
            <div className="remaining"><strong>{atLimit ? '0h' : shortDuration(remainingSeconds)}</strong><span>left this week</span></div>
          </div>
          <div className="progress-track" role="progressbar" aria-label="Weekly hours used" aria-valuenow={Math.min(100, Math.round(progress))} aria-valuemin={0} aria-valuemax={100}>
            <div className={`progress-fill ${atLimit ? 'is-full' : ''}`} style={{ width: `${progress}%` }} />
          </div>
          <div className="scale-labels"><span>0 hours</span><span>28 hours</span></div>
          <div className={`limit-note ${atLimit ? 'limit-reached' : totalThisWeek >= WEEKLY_LIMIT * 0.8 ? 'limit-close' : ''}`}>
            <span className="note-icon">{atLimit ? '!' : 'i'}</span>
            <span>{atLimit ? 'You’ve reached your weekly limit.' : totalThisWeek >= WEEKLY_LIMIT * 0.8 ? `${shortDuration(remainingSeconds)} remaining. Keep an eye on your hours.` : 'Your hours reset every Monday.'}</span>
          </div>
        </article>

        <article className={`card timer-card ${isRunning ? 'timer-active' : ''}`}>
          <div className="timer-topline"><span className="section-label">SHIFT TIMER</span><span className={`live-status ${isRunning ? 'on' : ''}`}><i />{isRunning ? 'IN PROGRESS' : 'READY WHEN YOU ARE'}</span></div>
          <div className="timer-display" aria-live="off">{formatDuration(liveSeconds)}</div>
          <div className="timer-subtitle">{isRunning ? `Started at ${formatClock(activeStart!)}` : 'Start a shift when you clock in.'}</div>
          <div className="timer-actions">
            {!isRunning ? (
              <button className="button button-primary" onClick={handleStart} disabled={atLimit}><span className="play-icon">▶</span>{atLimit ? 'Weekly limit reached' : 'Start shift'}</button>
            ) : (
              <button className="button button-stop" onClick={handleStop}><span className="stop-icon" />Finish shift</button>
            )}
          </div>
        </article>
      </section>

      <section className="history-section">
        <div className="history-heading">
          <div><span className="section-label">YOUR RECORD</span><h2>Shift history <span className="count-pill">{sessions.length}</span></h2></div>
          <div className="history-actions">
            <button className="button button-quiet" onClick={exportCsv} disabled={sessions.length === 0}>↓ <span>Export CSV</span></button>
            <button className="button button-add" onClick={() => { setNewDraft({ date: localDate(), startTime: '09:00', stopTime: '17:00' }); setShowAddForm((value) => !value); }}><span>＋</span> Add shift</button>
          </div>
        </div>

        {showAddForm && (
          <div className="entry-form add-form">
            <div className="form-title"><div><strong>Add a past shift</strong><span>Enter the date and hours you worked.</span></div><button className="icon-button" onClick={() => setShowAddForm(false)} aria-label="Close">×</button></div>
            <SessionFields value={newDraft} onChange={setNewDraft} />
            <div className="form-actions"><button className="button button-primary small" onClick={addSession}>Save shift</button><button className="button button-quiet" onClick={() => setShowAddForm(false)}>Cancel</button></div>
          </div>
        )}

        {sortedSessions.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">◷</div><strong>Your shifts will show up here</strong><span>Start the timer when you begin work, or add a shift you’ve already worked.</span></div>
        ) : (
          <div className="session-groups">
            {sessionGroups.map(({ week, sessions: weekSessions }) => (
              <section className="session-group" key={week} aria-label={`Shifts for ${formatWeek(week)}`}>
                <h3 className="session-group-title">{formatWeek(week)}</h3>
                <div className="session-list">
                  {weekSessions.map((session) => (
                    <article className="session-row" key={session.id}>
                      {editingId === session.id && draft ? (
                        <div className="entry-form edit-form">
                          <SessionFields value={draft} onChange={setDraft} />
                          <div className="form-actions"><button className="button button-primary small" onClick={() => saveEdit(session.id)}>Save changes</button><button className="button button-quiet" onClick={() => { setEditingId(null); setDraft(null); }}>Cancel</button></div>
                        </div>
                      ) : (
                        <>
                          <div className="session-main"><strong>{formatDate(session.date)}</strong><span>{session.startTime} – {session.stopTime}</span></div>
                          <div className="session-duration"><strong>{shortDuration(session.duration)}</strong><span>{formatDuration(session.duration)}</span></div>
                          <div className="session-menu"><button className="icon-button" aria-label={`Edit shift on ${session.date}`} onClick={() => beginEdit(session)}>✎</button><button className="icon-button delete-button" aria-label={`Delete shift on ${session.date}`} onClick={() => setSessions((current) => current.filter((item) => item.id !== session.id))}>✖️</button></div>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
        <p className="privacy-note"><span>⌑</span> {cloudStatus}. Export a CSV to keep a copy.</p>
      </section>
      <footer>Made for keeping your week in balance <span>✳</span></footer>
    </main>
  );
}

function nextWeek(monday: string) {
  const date = new Date(`${monday}T12:00:00`);
  date.setDate(date.getDate() + 7);
  return localDate(date);
}

function makeSession(startTimestamp: number, stopTimestamp: number): TimeSession {
  const start = new Date(startTimestamp);
  const stop = new Date(stopTimestamp);
  return {
    id: crypto.randomUUID(),
    date: localDate(start),
    duration: Math.floor((stopTimestamp - startTimestamp) / 1000),
    startTime: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
    stopTime: `${String(stop.getHours()).padStart(2, '0')}:${String(stop.getMinutes()).padStart(2, '0')}`,
  };
}

function formatWeek(monday: string) {
  const start = new Date(`${monday}T12:00:00`);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const month = new Intl.DateTimeFormat(undefined, { month: 'short' });
  if (start.getMonth() === end.getMonth()) return `${month.format(start)} ${start.getDate()} – ${end.getDate()}`;
  return `${month.format(start)} ${start.getDate()} – ${month.format(end)} ${end.getDate()}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
}

function formatClock(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(timestamp));
}

function SessionFields({ value, onChange }: { value: SessionDraft; onChange: (draft: SessionDraft) => void }) {
  return (
    <div className="field-grid">
      <label>Date<input type="date" value={value.date} onChange={(event) => onChange({ ...value, date: event.target.value })} /></label>
      <label>Start<input type="time" value={value.startTime} onChange={(event) => onChange({ ...value, startTime: event.target.value })} /></label>
      <label>Finish<input type="time" value={value.stopTime} onChange={(event) => onChange({ ...value, stopTime: event.target.value })} /></label>
    </div>
  );
}

export default App;
