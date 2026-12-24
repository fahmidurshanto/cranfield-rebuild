export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";

export interface SessionUser {
  id: string;
  DisplayName: string;
  Email: string;
  Roles: string[];
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("login_token");
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("refresh_token");
}

export function getUser(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("session_user");
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function saveSession(loginToken: string, refreshToken: string, user: SessionUser) {
  window.localStorage.setItem("login_token", loginToken);
  window.localStorage.setItem("refresh_token", refreshToken);
  window.localStorage.setItem("session_user", JSON.stringify(user));
}

// Phase 3D: after a transparent refresh the access token AND the rotated
// refresh token both change; the stored user stays as it is.
export function saveTokens(loginToken: string, refreshToken: string) {
  window.localStorage.setItem("login_token", loginToken);
  if (refreshToken) window.localStorage.setItem("refresh_token", refreshToken);
}

export function clearSession() {
  window.localStorage.removeItem("login_token");
  window.localStorage.removeItem("refresh_token");
  window.localStorage.removeItem("session_user");
}
