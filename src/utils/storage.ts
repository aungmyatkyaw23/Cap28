import { STORAGE_KEY } from "../constants";
import type { SavedTrackerData, TimeSession } from "../types";

export function readSavedData(storageKey = STORAGE_KEY): SavedTrackerData {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return { sessions: [], activeStart: null };
    const parsed = JSON.parse(saved) as { sessions?: TimeSession[]; activeStart?: number | null };
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      activeStart: typeof parsed.activeStart === "number" ? parsed.activeStart : null,
    };
  } catch {
    return { sessions: [], activeStart: null };
  }
}
