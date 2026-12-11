export type TimeSession = {
  id: string;
  date: string;
  duration: number;
  startTime: string;
  stopTime: string;
};

export type SessionDraft = Omit<TimeSession, "id" | "duration">;
export type AuthUser = { id: string; email: string };
export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  expires_in: number;
  user: AuthUser;
};
export type SavedTrackerData = { sessions: TimeSession[]; activeStart: number | null };
