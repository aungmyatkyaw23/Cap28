import { formatClock, formatDuration, formatWeek, shortDuration } from "../utils/time";

type Props = {
  currentWeek: string;
  totalThisWeek: number;
  remainingSeconds: number;
  progress: number;
  atLimit: boolean;
  isRunning: boolean;
  liveSeconds: number;
  activeStart: number | null;
  onStart: () => void;
  onStop: () => void;
};

export default function WeeklyDashboard({
  currentWeek, totalThisWeek, remainingSeconds, progress, atLimit,
  isRunning, liveSeconds, activeStart, onStart, onStop,
}: Props) {
  return (
    <section className="dashboard" aria-label="Weekly hours and timer">
      <article className="card weekly-card">
        <div className="card-heading">
          <div><span className="section-label">WEEKLY TRACKER</span><h2>Your 28-hour limit</h2></div>
          <span className="week-pill">{formatWeek(currentWeek)}</span>
        </div>
        <div className="weekly-numbers">
          <div><strong>{shortDuration(totalThisWeek)}</strong><span>worked this week</span></div>
          <div className="remaining"><strong>{atLimit ? "0h" : shortDuration(remainingSeconds)}</strong><span>left this week</span></div>
        </div>
        <div className="progress-track" role="progressbar" aria-label="Weekly hours used" aria-valuenow={Math.min(100, Math.round(progress))} aria-valuemin={0} aria-valuemax={100}>
          <div className={"progress-fill " + (atLimit ? "is-full" : "")} style={{ width: progress + "%" }} />
        </div>
        <div className="scale-labels"><span>0 hours</span><span>28 hours</span></div>
        <div className={"limit-note " + (atLimit ? "limit-reached" : totalThisWeek >= 28 * 60 * 60 * 0.8 ? "limit-close" : "")}>
          <span className="note-icon">{atLimit ? "!" : "i"}</span>
          <span>{atLimit ? "You’ve reached your weekly limit." : totalThisWeek >= 28 * 60 * 60 * 0.8 ? shortDuration(remainingSeconds) + " remaining. Keep an eye on your hours." : "Your hours reset every Monday."}</span>
        </div>
      </article>

      <article className={"card timer-card " + (isRunning ? "timer-active" : "")}>
        <div className="timer-topline"><span className="section-label">SHIFT TIMER</span><span className={"live-status " + (isRunning ? "on" : "")}><i />{isRunning ? "IN PROGRESS" : "READY WHEN YOU ARE"}</span></div>
        <div className="timer-display" aria-live="off">{formatDuration(liveSeconds)}</div>
        <div className="timer-subtitle">{isRunning && activeStart !== null ? "Started at " + formatClock(activeStart) : "Start a shift when you clock in."}</div>
        <div className="timer-actions">
          {!isRunning
            ? <button className="button button-primary" onClick={onStart} disabled={atLimit}><span className="play-icon">▶</span>{atLimit ? "Weekly limit reached" : "Start shift"}</button>
            : <button className="button button-stop" onClick={onStop}><span className="stop-icon" />Finish shift</button>}
        </div>
      </article>
    </section>
  );
}
