import type { NextFunction, Request, Response } from "express";
import { FeatureEndpointMap } from "../models/index.js";

// Phase 3C: FeatureEndpointMap enforcement — an ADDITIONAL layer over the
// existing role/ownership guards, never a replacement for them. A request
// must pass requireUserAuth/requireAuth, then this check, then the
// handler's own admin/ownership rules.
//
// How the old system did it (audit 01, jwt.strategy.ts): on every guarded
// request it counted map rows where RoleName is one of the token roles and
// APIToAccess matched a regex built from the FULL request URL (query
// string and path params included). Consequences: "?size=1" broke
// matching (403), ":fileId" rows could never match a real id, and URL
// metacharacters were interpreted as regex. This implementation keeps the
// data and the intent, fixes the matching: each route declares a
// canonical route key (e.g. "user/get"), a map row matches when its
// APIToAccess equals that key case-insensitively, ignoring a trailing
// "/:param" segment in the stored value (the seeded
// "storage/getFile/:fileId" row therefore governs "storage/getfile").
// Query strings never take part. The collection is only ever READ here —
// no row is created, changed or deleted by this code.
//
// Decision rules, in order:
//  1. If the map has rows for the route, those RoleNames are authoritative
//     (a role with no row is denied 403 even if the handler guard would
//     allow it), PLUS the small documented SUPPLEMENT_ROLES below.
//  2. If the map has no row for the route, FALLBACK_ROLES applies — a code
//     table mirroring the current handler guards, so routes the seeded
//     map never covered (auth/me, getFilesByUser,
//     deleteFile, the /user/:id aliases) keep working without anyone
//     having to insert rows into the client's collection.
//  3. A route in neither table is denied (fail closed). Every protected
//     route in this codebase is listed, so this only bites if a future
//     route forgets its table entry — loudly, in testing, not silently.
//
// Why supplements exist: the seeded 10 rows predate approved rebuild
// behaviour and contradict it in three places — user/getById and
// user/update are admin-only in the map but Phase 2 deliberately lets a
// customer read/edit their OWN record (old guard was commented out /
// customer self-update was 403), and business/sendEmail is admin-only in
// the map but Phase 3B/3C deliberately accepts customer + the anonymous
// website token for the contact form. The supplement restores exactly
// those approved roles and nothing else; it does not widen any other
// route. Storage rows say "appuser", which both seeded accounts carry
// (admin = [admin, appuser], customer = [annonymous, customer, appuser]).
//
// PRODUCTION WARNING: the client's real featureendpointmaps rows may
// differ from this local seed. Before enabling in production, confirm
// their rows (especially storage "appuser" and sendEmail) with the
// client; FEATURE_MAP_ENFORCE=false turns this layer off instantly while
// the role/ownership guards keep protecting every route.

export interface FeatureMapRow {
  APIToAccess?: string;
  RoleName?: string;
}

// Route key -> roles the current handler guards allow. Used only when the
// map has no row for the route.
export const FALLBACK_ROLES: Record<string, string[]> = {
  "auth/me": ["admin", "customer", "appuser"],
  "auth/loginlogs": ["admin"], // Phase 3D login-log view + stats
  "user/get": ["admin"],
  "user/getbyid": ["admin", "customer", "appuser"],
  "user/getbyemail": ["admin"],
  "user/createcustomer": ["admin"],
  "user/update": ["admin", "customer", "appuser"],
  "user/changepassword": ["customer", "appuser"], // own password only (2027-01-01)
  "user/delete": ["admin"],
  "storage/uploadfile": ["admin", "customer", "appuser"], // own-document upload (2026-12-27)
  "storage/getfiles": ["admin", "customer", "appuser"],
  "storage/getfilesbyuser": ["admin", "customer", "appuser"],
  "storage/getfile": ["admin", "customer", "appuser"],
  "storage/deletefile": ["admin"], // admin-only delete; customers cannot delete (2026-12-31)
  "storage/viewlimit": ["admin"], // admin sets per-document view limit (2026-12-31)
  "business/sendemail": ["admin", "customer", "appuser", "annonymous"],
  // Portal messages (2026-12-30): admin sends/deletes/reads history,
  // the customer reads and dismisses their own (ownership in handler).
  "portal-message/create": ["admin"],
  "portal-message/mine": ["admin", "customer", "appuser"],
  "portal-message/dismiss": ["admin", "customer", "appuser"],
  "portal-message/reply": ["customer", "appuser"], // customer replies to own message (2026-12-31)
  "portal-message/by-user": ["admin"],
  "portal-message/admin-notifications": ["admin"], // unread customer replies
  "portal-message/mark-replies-seen": ["admin"],
  "portal-message/delete": ["admin"],
};

// Roles added on top of map rows for the three routes where the seeded
// map contradicts approved rebuild behaviour (see header). Nothing else.
export const SUPPLEMENT_ROLES: Record<string, string[]> = {
  "user/getbyid": ["customer", "appuser"], // customer reads own record (Phase 2)
  "user/update": ["customer", "appuser"], // customer edits own profile (Phase 2)
  "business/sendemail": ["customer", "appuser", "annonymous"], // contact form (3B/3C)
  // Old Angular customer upload restored 2026-12-27: seeded map has
  // storage/uploadFile->appuser; the supplement keeps the approved
  // own-document upload even if production rows differ. Ownership
  // (own id only) is enforced in routes/storage.ts. Delete has NO
  // supplement: it is admin-only (2026-12-31), so a customer is
  // denied here and again by the handler guard.
  "storage/uploadfile": ["customer", "appuser"],
};

const norm = (value: string) => value.trim().replace(/^\/+/, "").toLowerCase();

// A stored APIToAccess governs a route key when they are equal after
// normalising case/leading slash and dropping trailing "/:param"
// segments from the stored value ("storage/getFile/:fileId" ->
// "storage/getfile"). No regex is ever built from request data.
export function rowMatchesRoute(apiToAccess: string, routeKey: string): boolean {
  const stored = norm(apiToAccess)
    .split("/")
    .filter((segment) => segment && !segment.startsWith(":"))
    .join("/");
  return stored === norm(routeKey);
}

export interface FeatureAccessDecision {
  allowed: boolean;
  allowedRoles: string[];
  source: "map" | "map+supplement" | "fallback" | "none";
}

export function decideFeatureAccess(
  routeKey: string,
  roles: string[],
  rows: FeatureMapRow[],
  tables: {
    fallback?: Record<string, string[]>;
    supplements?: Record<string, string[]>;
  } = {},
): FeatureAccessDecision {
  const fallback = tables.fallback ?? FALLBACK_ROLES;
  const supplements = tables.supplements ?? SUPPLEMENT_ROLES;
  const key = norm(routeKey);

  const mapRoles = [
    ...new Set(
      rows
        .filter((row) => row.APIToAccess && rowMatchesRoute(row.APIToAccess, key))
        .map((row) => norm(String(row.RoleName || "")))
        .filter(Boolean),
    ),
  ];

  let allowedRoles: string[];
  let source: FeatureAccessDecision["source"];
  if (mapRoles.length) {
    const extra = (supplements[key] || []).map(norm).filter((r) => !mapRoles.includes(r));
    allowedRoles = [...mapRoles, ...extra];
    source = extra.length ? "map+supplement" : "map";
  } else if (fallback[key]) {
    allowedRoles = fallback[key].map(norm);
    source = "fallback";
  } else {
    allowedRoles = [];
    source = "none";
  }

  const mine = roles.map(norm);
  return {
    allowed: allowedRoles.some((role) => mine.includes(role)),
    allowedRoles,
    source,
  };
}

// Default ON. FEATURE_MAP_ENFORCE=false|0|off|no disables this layer
// (role/ownership guards still apply). Read per request so an operator
// can flip it with a restart only — no code change, no DB change.
export function featureMapEnforced(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = String(env.FEATURE_MAP_ENFORCE ?? "").trim().toLowerCase();
  return !["false", "0", "off", "no"].includes(raw);
}

export interface FeatureMapDeps {
  loadRows?: () => Promise<FeatureMapRow[]>;
  fallback?: Record<string, string[]>;
  supplements?: Record<string, string[]>;
  enforce?: boolean | (() => boolean);
}

// Injectable for tests (in-memory map override / toggle) without touching
// the seeded collection. The runtime default reads the existing
// featureendpointmaps collection read-only, per request like the old JWT
// strategy did — the table is tiny and this keeps row edits effective
// immediately with no cache to invalidate.
export function createFeatureMapMiddleware(routeKey: string, deps: FeatureMapDeps = {}) {
  const loadRows =
    deps.loadRows ||
    (async () =>
      FeatureEndpointMap.find({}, { APIToAccess: 1, RoleName: 1, _id: 0 }).lean<
        FeatureMapRow[]
      >());

  return async (req: Request, res: Response, next: NextFunction) => {
    const enforced =
      typeof deps.enforce === "function"
        ? deps.enforce()
        : deps.enforce ?? featureMapEnforced();
    if (!enforced) return next();
    try {
      const rows = await loadRows();
      const decision = decideFeatureAccess(routeKey, req.auth?.Roles || [], rows, deps);
      if (!decision.allowed) {
        return res.status(403).json({ message: "Forbidden" });
      }
      return next();
    } catch (err) {
      // Fail closed: if the permission map cannot be read we do not guess
      // "allow". The handler guards would still run, but an unreadable
      // map usually means the DB is down and the handler would fail too.
      console.error("feature endpoint map check failed:", err instanceof Error ? err.message : err);
      return res.status(403).json({ message: "Forbidden" });
    }
  };
}

// Runtime middleware for a canonical route key, e.g. featureMap("user/get").
export function featureMap(routeKey: string) {
  return createFeatureMapMiddleware(routeKey);
}
