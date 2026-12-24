import { API_URL, getToken } from "./auth";

export interface PropertyItem {
  FieldName?: string;
  FieldAmount?: string;
  IsActive?: boolean;
  [key: string]: unknown;
}

export interface UserRecord {
  ItemId: string;
  _id: string;
  FirstName?: string | null;
  LastName?: string | null;
  DisplayName?: string | null;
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
  Owners?: { ItemId: string; DisplayName?: string; Email?: string }[];
  createdAt?: string | null;
}

export interface ApiEnvelope<T> {
  IsSuccess: boolean;
  Data: T;
  TotalCount?: number;
}

export async function apiFetch<T = ApiEnvelope<unknown>>(
  path: string,
  opts: Omit<RequestInit, "body"> & { body?: unknown } = {},
): Promise<T> {
  const token = getToken();
  const headers = new Headers(opts.headers || {});
  if (token) headers.set("authorization", `Bearer ${token}`);
  let body = opts.body;
  if (body && typeof body === "object" && !(body instanceof FormData)) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(body);
  }
  const res = await fetch(`${API_URL}${path}`, { ...opts, headers, body: body as BodyInit | undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function downloadFile(file: FileRecord) {
  const token = getToken();
  const res = await fetch(`${API_URL}/storage/getFile/${file.ItemId}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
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

export function formatBytes(bytes?: number | null) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";
export const labelClass = "block text-sm font-medium text-slate-700";
export const primaryBtn =
  "rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60";
export const ghostBtn =
  "rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60";
