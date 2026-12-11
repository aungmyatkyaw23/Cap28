import type { AuthSession } from "../types";

export const AUTH_STORAGE_KEY = "cap28-auth-session";
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export function getAuthSession(): AuthSession | null {
  try {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    return stored ? JSON.parse(stored) as AuthSession : null;
  } catch {
    return null;
  }
}

export async function authRequest(path: string, body: Record<string, string>) {
  const response = await fetch(SUPABASE_URL + "/auth/v1/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY! },
    body: JSON.stringify(body),
  });
  const result = await response.json() as AuthSession & { msg?: string; message?: string; error_description?: string };
  if (!response.ok) throw new Error(result.msg || result.message || result.error_description || "Something went wrong. Please try again.");
  return result;
}

export async function refreshAuthSession(session: AuthSession) {
  const fresh = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
  const updated = { ...fresh, expires_at: Math.floor(Date.now() / 1000) + fresh.expires_in } as AuthSession;
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export async function validSession(session: AuthSession) {
  if (session.expires_at > Math.floor(Date.now() / 1000) + 30) return session;
  return refreshAuthSession(session);
}

export async function currentAuthSession(fallback: AuthSession) {
  return validSession(getAuthSession() || fallback);
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}
