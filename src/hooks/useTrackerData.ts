import { useEffect, useMemo, useState } from "react";
import { STORAGE_KEY, WEEKLY_LIMIT } from "../constants";
import type { AuthSession, AuthUser, TimeSession } from "../types";
import { currentAuthSession, refreshAuthSession, SUPABASE_KEY, SUPABASE_URL } from "../utils/auth";
import { readSavedData } from "../utils/storage";
import { localDate, makeSession, sessionWeekStart, weekStart } from "../utils/time";

export function useTrackerData(user: AuthUser, initialSession: AuthSession) {
  const userStorageKey = STORAGE_KEY + ":" + user.id;
  const [saved] = useState(() => readSavedData(userStorageKey));
  const [sessions, setSessions] = useState<TimeSession[]>(saved.sessions);
  const [activeStart, setActiveStart] = useState<number | null>(saved.activeStart);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState("Saving to your account");
  const [now, setNow] = useState(() => Date.now());
  const [today, setToday] = useState(() => localDate());

  const isRunning = activeStart !== null;
  const currentWeek = weekStart(new Date(today + "T12:00:00"));
  const weekSessions = useMemo(
    () => sessions.filter((session) => sessionWeekStart(session.date) === currentWeek),
    [sessions, currentWeek],
  );
  const loggedSeconds = weekSessions.reduce((sum, session) => sum + session.duration, 0);
  const liveSeconds = isRunning ? Math.floor((now - activeStart!) / 1000) : 0;
  const runningWeek = activeStart === null ? null : sessionWeekStart(localDate(new Date(activeStart)));
  const liveThisWeekSeconds = runningWeek === currentWeek ? liveSeconds : 0;
  const totalThisWeek = loggedSeconds + liveThisWeekSeconds;
  const remainingSeconds = Math.max(0, WEEKLY_LIMIT - totalThisWeek);
  const progress = Math.min(100, (totalThisWeek / WEEKLY_LIMIT) * 100);
  const atLimit = totalThisWeek >= WEEKLY_LIMIT;

  useEffect(() => {
    let cancelled = false;
    async function loadCloudData() {
      try {
        let auth = await currentAuthSession(initialSession);
        const endpoint = SUPABASE_URL + "/rest/v1/time_tracker_data?select=payload&user_id=eq." + encodeURIComponent(user.id);
        const response = await fetch(endpoint, {
          headers: { apikey: SUPABASE_KEY!, Authorization: "Bearer " + auth.access_token },
        });
        if (response.status === 401) {
          auth = await refreshAuthSession(auth);
          const retry = await fetch(endpoint, { headers: { apikey: SUPABASE_KEY!, Authorization: "Bearer " + auth.access_token } });
          if (!retry.ok) throw new Error("Could not load your saved shifts.");
          const rows = await retry.json() as { payload: { sessions?: TimeSession[]; activeStart?: number | null } }[];
          if (!cancelled) {
            if (rows[0]?.payload) {
              setSessions(rows[0].payload.sessions || []);
              setActiveStart(rows[0].payload.activeStart ?? null);
            }
            setCloudReady(true);
          }
          return;
        }
        if (!response.ok) throw new Error("Could not load your saved shifts.");
        const rows = await response.json() as { payload: { sessions?: TimeSession[]; activeStart?: number | null } }[];
        if (cancelled) return;
        if (rows[0]?.payload) {
          setSessions(rows[0].payload.sessions || []);
          setActiveStart(rows[0].payload.activeStart ?? null);
        } else {
          const local = readSavedData(userStorageKey);
          const saveResponse = await fetch(SUPABASE_URL + "/rest/v1/time_tracker_data?on_conflict=user_id", {
            method: "POST",
            headers: { apikey: SUPABASE_KEY!, Authorization: "Bearer " + auth.access_token, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ user_id: user.id, payload: local }),
          });
          if (!saveResponse.ok) throw new Error("Could not initialize your saved shifts.");
          setSessions(local.sessions);
          setActiveStart(local.activeStart);
        }
        setCloudReady(true);
        setCloudStatus("Synced to your account");
      } catch {
        if (!cancelled) {
          setCloudReady(true);
          setCloudStatus("Offline · saved on this device");
        }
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
        const response = await fetch(SUPABASE_URL + "/rest/v1/time_tracker_data?on_conflict=user_id", {
          method: "POST",
          headers: { apikey: SUPABASE_KEY!, Authorization: "Bearer " + auth.access_token, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({ user_id: user.id, payload }),
        });
        if (!response.ok) throw new Error("Sync failed");
        setCloudStatus("Synced to your account");
      } catch {
        setCloudStatus("Offline · saved on this device");
      }
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [sessions, activeStart, cloudReady, initialSession, user.id, userStorageKey]);

  const runningWeekLoggedSeconds = runningWeek === null
    ? 0
    : sessions.filter((session) => sessionWeekStart(session.date) === runningWeek)
      .reduce((total, session) => total + session.duration, 0);

  useEffect(() => {
    if (activeStart === null) return;
    const secondsAvailable = Math.max(0, WEEKLY_LIMIT - runningWeekLoggedSeconds);
    const interval = window.setInterval(() => {
      const tickTime = Date.now();
      const elapsed = Math.floor((tickTime - activeStart) / 1000);
      if (elapsed >= secondsAvailable) {
        const cappedStop = activeStart + secondsAvailable * 1000;
        if (secondsAvailable > 0) setSessions((current) => [makeSession(activeStart, cappedStop), ...current]);
        setActiveStart(null);
        setNow(cappedStop);
      } else {
        setNow(tickTime);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeStart, runningWeekLoggedSeconds]);

  useEffect(() => {
    const syncToday = () => {
      const currentDate = localDate();
      setToday((value) => value === currentDate ? value : currentDate);
    };
    const handleFocus = () => {
      setNow(Date.now());
      syncToday();
    };
    const interval = window.setInterval(syncToday, 60_000);
    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  function startShift() {
    if (atLimit) return;
    const startedAt = Date.now();
    setActiveStart(startedAt);
    setNow(startedAt);
  }

  function stopShift() {
    if (activeStart === null) return;
    const stoppedAt = Date.now();
    setSessions((current) => [makeSession(activeStart, stoppedAt), ...current]);
    setActiveStart(null);
    setNow(stoppedAt);
  }

  return {
    sessions, setSessions, activeStart, cloudStatus, today, currentWeek,
    totalThisWeek, remainingSeconds, progress, atLimit, isRunning, liveSeconds,
    startShift, stopShift,
  };
}
