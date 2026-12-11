import type { AuthSession, AuthUser } from "../types";
import ShiftHistory from "./ShiftHistory";
import WeeklyDashboard from "./WeeklyDashboard";
import { useTrackerData } from "../hooks/useTrackerData";

type Props = { user: AuthUser; initialSession: AuthSession; onSignOut: () => void };

export default function TrackerApp({ user, initialSession, onSignOut }: Props) {
  const tracker = useTrackerData(user, initialSession);
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Cap28 home"><span className="brand-text">Cap28</span></a>
        <button className="account-button" onClick={onSignOut}><span className="account-avatar">{user.email.slice(0, 1).toUpperCase()}</span><span>{user.email}</span><b>Sign out</b></button>
      </header>
      <section className="intro" id="top">
        <div className="eyebrow">YOUR WORK WEEK</div>
        <h1>Make every hour<br /><span>count.</span></h1>
        <p>A clear view of your part-time hours, all week long.</p>
      </section>
      <WeeklyDashboard
        currentWeek={tracker.currentWeek}
        totalThisWeek={tracker.totalThisWeek}
        remainingSeconds={tracker.remainingSeconds}
        progress={tracker.progress}
        atLimit={tracker.atLimit}
        isRunning={tracker.isRunning}
        liveSeconds={tracker.liveSeconds}
        activeStart={tracker.activeStart}
        onStart={tracker.startShift}
        onStop={tracker.stopShift}
      />
      <ShiftHistory
        sessions={tracker.sessions}
        setSessions={tracker.setSessions}
        activeStart={tracker.activeStart}
        liveSeconds={tracker.liveSeconds}
        today={tracker.today}
        cloudStatus={tracker.cloudStatus}
      />
      <footer>Made for keeping your week in balance <span>✳</span></footer>
    </main>
  );
}
