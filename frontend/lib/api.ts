import {
  API_URL,
  clearSession,
  getRefreshToken,
  getToken,
  saveTokens,
} from "./auth";

export interface PropertyItem {
  FieldName?: string;
  FieldAmount?: string;
  IsActive?: boolean;
  [key: string]: unknown;
}

// One dynamic Trust & compliance field (2027-01-01); also the stored
// shape of the short-lived MembershipFinanceList rows.
// LegacyKey is present only on rows that came from the old fixed fields.
export interface DynamicFieldItem {
  _id?: string;
  FieldName?: string;
  FieldValue?: string;
  LegacyKey?: string;
  [key: string]: unknown;
}

export interface UserRecord {
  ItemId: string;
  _id: string;
  FirstName?: string | null;
  LastName?: string | null;
  DisplayName?: string | null;
  // Admin-assigned User ID (2027-01-01); absent on older records.
  CustomerUserId?: string | null;
  Email?: string | null;
  Phone?: string | null;
  DateOfBirth?: string | null;
  NRIC?: string | null;
  NameOfCompany?: string | null;
  CBC?: string | null;
  Finance?: number | null;
  Address?: string | null;
  Nationality?: string | null;
  Active?: boolean | null;
  Roles?: string[];
  // When the password was last set/changed (2027-01-01); absent on
  // older records. The password itself is never returned by the API.
  PasswordChangedAt?: string | null;
  CapitalGainTax?: string | null;
  Cessation?: string | null;
  StampFees?: string | null;
  AntiMoneyLaundering?: string | null;
  Abritration?: string | null;
  SecurityDeposit?: string | null;
  OffStoreFees?: string | null;
  ReleaseForm?: string | null;
  ConveyanceFee?: string | null;
  AuditingReport?: string | null;
  OrientalTravel?: string | null;
  VivaLeConciergeClub?: string | null;
  Nixdax?: string | null;
  // Stored legacy membership breakdown (2027-01-01 dynamic-fields step).
  // No longer edited directly: amounts surface as Financial summary rows
  // when the summary does not already hold them. Never deleted here.
  MembershipFinanceList?: DynamicFieldItem[];
  TrustComplianceList?: DynamicFieldItem[];
  FinancialSummaryList?: PropertyItem[];
  ServiceAnalysisList?: PropertyItem[];
  PrimaryEntityList?: PropertyItem[];
  ThirdPartyEntityList?: PropertyItem[];
  [key: string]: unknown;
}

export interface FileRecord {
  ItemId: string;
  _id: string;
  FileName: string;
  FileSize: number;
  IdsAllowedToRead: string[];
  /** Admin-set customer view limit; null/absent = unlimited (2026-12-31). */
  ViewLimit?: number | null;
  ViewCount?: number;
  ViewsRemaining?: number | null;
  LastViewedAt?: string | null;
  Owners?: { ItemId: string; DisplayName?: string; Email?: string }[];
  createdAt?: string | null;
}

// Phase 3D login audit log (admin only). Rows carry only what the existing
// userloginlogs collection holds: who + when. No success flag / IP exists
// in the data; rows are written only on successful sign-in.
export interface LoginLogRecord {
  ItemId: string;
  _id: string;
  UserId?: string | null;
  DisplayName?: string | null;
  LoginTime?: string | null;
}

export interface LoginStats {
  TotalLogins: number;
  TodayLogins: number;
  Last24HoursLogins: number;
  Last7DaysLogins: number;
  Last6MonthsLogins: number;
  UniqueUsers: number;
  DailyLast14Days: { date: string; count: number }[];
}

// Admin -> customer portal message (2026-12-30). Dismissing the popup
// sets PopupDismissedAt only; the message stays highlighted until an
// administrator deletes it (soft delete, kept in admin history).
export interface PortalMessageReply {
  _id: string;
  Message: string;
  CreatedBy?: string | null;
  CreatedByName?: string | null;
  CreatedAt?: string | null;
}

export interface PortalMessage {
  ItemId: string;
  _id: string;
  UserId: string;
  Subject: string;
  Message: string;
  CreatedBy?: string | null;
  CreatedByName?: string | null;
  CreatedAt?: string | null;
  UpdatedAt?: string | null;
  PopupDismissedAt?: string | null;
  DeletedAt?: string | null;
  DeletedBy?: string | null;
  DeletedByName?: string | null;
  Status: "awaiting-popup" | "seen" | "deleted";
  /** Customer replies in this message thread (2026-12-31). */
  Replies?: PortalMessageReply[];
  LastReplyAt?: string | null;
  /** Admin notification read-state (2026-12-31). */
  AdminSeenReplyCount?: number;
  UnreadReplyCount?: number;
  /** Present on admin reply notifications. */
  CustomerName?: string | null;
}

export interface ApiEnvelope<T> {
  IsSuccess: boolean;
  Data: T;
  TotalCount?: number;
  // Phase 3D pagination meta, added alongside the old fields.
  Page?: number;
  PageSize?: number;
  TotalPages?: number;
  Stats?: LoginStats;
  /** Exact active-customer count on GET /user/get (Phase 3D). */
  ActiveCount?: number;
  /** Exact summed FileSize on GET /storage/getFiles (Phase 3D). */
  TotalSize?: number;
}

// ---------------------------------------------------------------------------
// Phase 3D transparent token refresh.
//
// When an API call answers 401 (expired access token), the client calls
// POST /auth/refresh ONCE, stores the new access token + rotated refresh
// token, and retries the original request once. Concurrent 401s share a
// single in-flight refresh (single-flight) — important because refresh
// tokens rotate: parallel refreshes with the same token would look like
// reuse and revoke the session. If the refresh itself fails (expired /
// revoked / reused), the session is cleared and the user is sent to
// /login. Auth endpoints never trigger this (a wrong password 401 must
// stay a wrong-password error, and refresh must never refresh itself).
// ---------------------------------------------------------------------------

const NO_REFRESH_PATHS = [
  "/auth/token",
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
  "/auth/signup",
];

let refreshInFlight: Promise<boolean> | null = null;

function redirectToLogin() {
  if (typeof window === "undefined") return;
  if (window.location.pathname !== "/login") {
    // Hard navigation on purpose: this lib runs outside React, and a full
    // reload guarantees no stale authenticated state survives the logout.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }
}

export function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ RefreshToken: refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => ({}));
      if (!data?.login_token) return false;
      saveTokens(data.login_token, data.refresh_token || "");
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

// Run `attempt` with the current access token; on 401 (and only when the
// path may refresh) refresh once and retry the same attempt once.
async function withRefreshRetry(
  path: string,
  attempt: (token: string | null) => Promise<Response>,
): Promise<Response> {
  const res = await attempt(getToken());
  if (res.status !== 401) return res;
  const pathname = path.split("?")[0];
  if (NO_REFRESH_PATHS.includes(pathname) || !getRefreshToken()) return res;
  const refreshed = await refreshSession();
  if (!refreshed) {
    clearSession();
    redirectToLogin();
    return res;
  }
  const retry = await attempt(getToken());
  if (retry.status === 401) {
    // Fresh token still rejected (account gone/disabled): session is over.
    clearSession();
    redirectToLogin();
  }
  return retry;
}

export async function apiFetch<T = ApiEnvelope<unknown>>(
  path: string,
  opts: Omit<RequestInit, "body"> & { body?: unknown } = {},
): Promise<T> {
  const attempt = (token: string | null) => {
    const headers = new Headers(opts.headers || {});
    if (token) headers.set("authorization", `Bearer ${token}`);
    let body = opts.body;
    if (body && typeof body === "object" && !(body instanceof FormData)) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(body);
    } else if (typeof body === "string" && body && !headers.has("content-type")) {
      // Callers may pass a pre-stringified JSON body; without this header
      // Express leaves req.body empty and the API answers 400.
      headers.set("content-type", "application/json");
    }
    return fetch(`${API_URL}${path}`, {
      ...opts,
      headers,
      body: body as BodyInit | undefined,
    });
  };
  const res = await withRefreshRetry(path, attempt);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function downloadFile(file: FileRecord) {
  const attempt = (token: string | null) =>
    fetch(`${API_URL}/storage/getFile/${file.ItemId}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  const res = await withRefreshRetry(`/storage/getFile/${file.ItemId}`, attempt);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.message || "Download failed");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.FileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Phase 3D sign-out: revoke the session family server-side (best effort —
// local session is cleared by the caller either way), so a copied refresh
// token cannot keep the session alive after logout.
export async function logoutSession(): Promise<void> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return;
  try {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      // Survive the immediate navigation to /login that follows sign-out.
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ RefreshToken: refreshToken }),
    });
  } catch {
    // Offline sign-out still clears locally; the refresh token expires
    // on its own (50,000s) if this revoke never reached the server.
  }
}

export function formatBytes(bytes?: number | null) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
