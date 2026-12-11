export function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

export function weekStart(date = new Date()) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return localDate(monday);
}

export function sessionWeekStart(value: string) {
  return weekStart(new Date(value + "T12:00:00"));
}

export function nextWeek(monday: string) {
  const date = new Date(monday + "T12:00:00");
  date.setDate(date.getDate() + 7);
  return localDate(date);
}

export function secondsBetween(start: string, end: string) {
  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);
  let seconds = (endHour * 60 + endMinute - startHour * 60 - startMinute) * 60;
  if (seconds < 0) seconds += 24 * 60 * 60;
  return seconds;
}

export function formatDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

export function shortDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, totalSeconds);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  if (hours === 0) return minutes + "m";
  if (minutes === 0) return hours + "h";
  return hours + "h " + minutes + "m";
}

export function makeSession(startTimestamp: number, stopTimestamp: number) {
  const start = new Date(startTimestamp);
  const stop = new Date(stopTimestamp);
  return {
    id: crypto.randomUUID(),
    date: localDate(start),
    duration: Math.floor((stopTimestamp - startTimestamp) / 1000),
    startTime: String(start.getHours()).padStart(2, "0") + ":" + String(start.getMinutes()).padStart(2, "0"),
    stopTime: String(stop.getHours()).padStart(2, "0") + ":" + String(stop.getMinutes()).padStart(2, "0"),
  };
}

export function formatWeek(monday: string) {
  const start = new Date(monday + "T12:00:00");
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const month = new Intl.DateTimeFormat(undefined, { month: "short" });
  if (start.getMonth() === end.getMonth()) return month.format(start) + " " + start.getDate() + " – " + end.getDate();
  return month.format(start) + " " + start.getDate() + " – " + month.format(end) + " " + end.getDate();
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date(value + "T12:00:00"));
}

export function formatCompactDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date(value + "T12:00:00"));
}

export function formatClock(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
}
