import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { WEEKS_PER_PAGE } from "../constants";
import type { SessionDraft, TimeSession } from "../types";
import SessionFields from "./SessionFields";
import { formatCompactDate, formatDate, formatDuration, formatWeek, localDate, nextWeek, secondsBetween, sessionWeekStart, shortDuration } from "../utils/time";

type Props = {
  sessions: TimeSession[];
  setSessions: Dispatch<SetStateAction<TimeSession[]>>;
  activeStart: number | null;
  liveSeconds: number;
  today: string;
  cloudStatus: string;
};

export default function ShiftHistory({ sessions, setSessions, activeStart, liveSeconds, today, cloudStatus }: Props) {
  const [historyPage, setHistoryPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SessionDraft | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDraft, setNewDraft] = useState<SessionDraft>(() => ({ date: localDate(), startTime: "09:00", stopTime: "17:00" }));
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportToast, setExportToast] = useState("");

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime)),
    [sessions],
  );
  const sessionGroups = useMemo(() => sortedSessions.reduce<{ week: string; sessions: TimeSession[] }[]>((groups, session) => {
    const week = sessionWeekStart(session.date);
    const group = groups[groups.length - 1];
    if (group?.week === week) group.sessions.push(session);
    else groups.push({ week, sessions: [session] });
    return groups;
  }, []), [sortedSessions]);

  const pageCount = Math.ceil(sessionGroups.length / WEEKS_PER_PAGE);
  const currentPage = Math.min(historyPage, Math.max(1, pageCount));
  const visibleGroups = sessionGroups.slice((currentPage - 1) * WEEKS_PER_PAGE, currentPage * WEEKS_PER_PAGE);

  useEffect(() => {
    if (!exportToast) return;
    const timeout = window.setTimeout(() => setExportToast(""), 2400);
    return () => window.clearTimeout(timeout);
  }, [exportToast]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest(".export-menu")) setExportMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [exportMenuOpen]);

  function beginEdit(session: TimeSession) {
    setEditingId(session.id);
    setDraft({ date: session.date, startTime: session.startTime, stopTime: session.stopTime });
  }

  function saveEdit(id: string) {
    if (!draft) return;
    setSessions((current) => current.map((session) => session.id === id
      ? { ...session, ...draft, duration: secondsBetween(draft.startTime, draft.stopTime) }
      : session));
    setHistoryPage(1);
    setEditingId(null);
    setDraft(null);
  }

  function addSession() {
    const session: TimeSession = { ...newDraft, id: crypto.randomUUID(), duration: secondsBetween(newDraft.startTime, newDraft.stopTime) };
    setSessions((current) => [session, ...current]);
    setHistoryPage(1);
    setShowAddForm(false);
  }

  function deleteSession(id: string) {
    const remainingSessions = sessions.filter((session) => session.id !== id);
    const weeksOnCurrentPage = visibleGroups.map((group) => group.week);
    const pageBecameEmpty = weeksOnCurrentPage.length > 0
      && weeksOnCurrentPage.every((week) => !remainingSessions.some((session) => sessionWeekStart(session.date) === week));
    setHistoryPage(pageBecameEmpty && currentPage > 1 ? currentPage - 1 : 1);
    setSessions(remainingSessions);
  }

  function makeCsv() {
    const rows = [
      ["Week", "Date", "Start", "Finish", "Duration (hours)"],
      ...[...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        .map((session) => [formatWeek(sessionWeekStart(session.date)), session.date, session.startTime, session.stopTime, (session.duration / 3600).toFixed(2)]),
    ];
    return "\uFEFF" + rows.map((row) => row.map((value) => "\"" + String(value).replaceAll("\"", "\"\"") + "\"").join(",")).join("\n");
  }

  function makeSummary() {
    const groups = sessionGroups.map(({ week, sessions: weekSessions }) => {
      const weeklyTotal = weekSessions.reduce((total, session) => total + session.duration, 0);
      const shifts = [...weekSessions]
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        .map((session) => "  " + formatDate(session.date) + " · " + session.startTime + "–" + session.stopTime + " · " + shortDuration(session.duration));
      return formatWeek(week) + " · " + shortDuration(weeklyTotal) + " total\n" + shifts.join("\n");
    });
    return ["Cap28 · Shift summary", "", ...groups].join("\n\n");
  }

  async function copySummary(summary: string) {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(summary);
      else throw new Error("Clipboard API unavailable");
      setExportToast("Copied to clipboard");
    } catch {
      const field = document.createElement("textarea");
      field.value = summary;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      try {
        setExportToast(document.execCommand("copy") ? "Copied to clipboard" : "Could not copy summary");
      } catch {
        setExportToast("Could not copy summary");
      } finally {
        field.remove();
      }
    }
  }

  async function shareSummary() {
    setExportMenuOpen(false);
    const summary = makeSummary();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Cap28 shift summary", text: summary });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copySummary(summary);
  }

  function downloadCsvFile(csv: string) {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "work-hours.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function downloadCsv() {
    setExportMenuOpen(false);
    const csv = makeCsv();
    if (typeof File !== "undefined") {
      const file = new File([csv], "work-hours.csv", { type: "text/csv;charset=utf-8" });
      if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ title: "Cap28 shift history", files: [file] });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
    }
    downloadCsvFile(csv);
  }

  return (
    <section className="history-section">
      <div className="history-heading">
        <div><span className="section-label">YOUR RECORD</span><h2>Shift history <span className="count-pill">{sessions.length}</span></h2></div>
        <div className="history-actions">
          <div className="export-menu">
            <button className="button button-quiet export-trigger" onClick={() => setExportMenuOpen((open) => !open)} disabled={sessions.length === 0} aria-haspopup="menu" aria-expanded={exportMenuOpen}>
              <span className="export-icon" aria-hidden="true"></span><span>Export</span><span className="export-chevron" aria-hidden="true">▼</span>
            </button>
            {exportMenuOpen && <div className="export-menu-panel" role="menu">
              <button role="menuitem" onClick={() => void shareSummary()}><span className="export-option-icon">◫</span><span><strong>Share / Copy summary</strong><small>Grouped by week with totals</small></span></button>
              <button role="menuitem" onClick={() => void downloadCsv()}><span className="export-option-icon">↓</span><span><strong>Download CSV</strong><small>For spreadsheets</small></span></button>
            </div>}
          </div>
          <button className="button button-add" onClick={() => { setNewDraft({ date: localDate(), startTime: "09:00", stopTime: "17:00" }); setShowAddForm((value) => !value); }}><span className="add-plus">＋</span><span className="add-label-full">Add shift</span><span className="add-label-compact">Add</span></button>
        </div>
      </div>

      {showAddForm && <div className="entry-form add-form">
        <div className="form-title"><div><strong>Add a past shift</strong><span>Enter the date and hours you worked.</span></div><button className="icon-button" onClick={() => setShowAddForm(false)} aria-label="Close">×</button></div>
        <SessionFields value={newDraft} onChange={setNewDraft} />
        <div className="form-actions"><button className="button button-primary small" onClick={addSession}>Save shift</button><button className="button button-quiet" onClick={() => setShowAddForm(false)}>Cancel</button></div>
      </div>}

      {sortedSessions.length === 0
        ? <div className="empty-state"><div className="empty-icon">◷</div><strong>Your shifts will show up here</strong><span>Start the timer when you begin work, or add a shift you’ve already worked.</span></div>
        : <div className="session-groups">
          {visibleGroups.map(({ week, sessions: weekSessions }) => {
            const liveWeek = activeStart === null ? null : sessionWeekStart(localDate(new Date(activeStart)));
            const weeklyTotal = weekSessions.reduce((total, session) => total + session.duration, 0)
              + (liveWeek === week ? liveSeconds : 0);
            const weekIsActive = today >= week && today < nextWeek(week);
            return <section className="session-group" key={week} aria-label={"Shifts for " + formatWeek(week)}>
              <h3 className="session-group-title">
                <span className="session-week-label">{formatWeek(week)}</span>
                <span className="session-week-meta"><span className="session-week-total">{shortDuration(weeklyTotal)}</span>
                <span className="week-progress-badge">
                  {weekIsActive ? "In progress" : "Total hours"}
                </span>
                </span>
              </h3>
              <div className="session-list">
                {weekSessions.map((session) => <article className="session-row" key={session.id}>
                  {editingId === session.id && draft ? <div className="entry-form edit-form">
                    <SessionFields value={draft} onChange={setDraft} />
                    <div className="form-actions"><button className="button button-primary small" onClick={() => saveEdit(session.id)}>Save changes</button><button className="button button-quiet" onClick={() => { setEditingId(null); setDraft(null); }}>Cancel</button></div>
                  </div> : <>
                    <div className="session-main"><strong className="session-date-full">{formatDate(session.date)}</strong><strong className="session-date-compact">{formatCompactDate(session.date)}</strong><span>{session.startTime} – {session.stopTime}</span></div>
                    <div className="session-duration"><strong>{shortDuration(session.duration)}</strong><span>{formatDuration(session.duration)}</span></div>
                    <div className="session-menu"><button className="icon-button" aria-label={"Edit shift on " + session.date} onClick={() => beginEdit(session)}>✎</button><button className="icon-button delete-button" aria-label={"Delete shift on " + session.date} onClick={() => deleteSession(session.id)}>✖️</button></div>
                  </>}
                </article>)}
              </div>
            </section>;
          })}
        </div>}

      {sessionGroups.length > WEEKS_PER_PAGE && <nav className="history-pagination" aria-label="Shift history pages">
        <button className="pagination-button" onClick={() => setHistoryPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}>Previous</button>
        <span className="pagination-status">{visibleGroups.length === 1
          ? "Showing week " + ((currentPage - 1) * WEEKS_PER_PAGE + 1) + " of " + sessionGroups.length
          : "Showing " + ((currentPage - 1) * WEEKS_PER_PAGE + 1) + "–" + Math.min(currentPage * WEEKS_PER_PAGE, sessionGroups.length) + " of " + sessionGroups.length + " weeks"}</span>
        <button className="pagination-button pagination-next" onClick={() => setHistoryPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage === pageCount}>Next</button>
      </nav>}
      <p className="privacy-note"><span>⌑</span> {cloudStatus}. Export a CSV to keep a copy.</p>
      {exportToast && <div className="export-toast" role="status" aria-live="polite">{exportToast}</div>}
    </section>
  );
}
