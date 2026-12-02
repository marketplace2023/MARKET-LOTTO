import type { AuthState, PrivateSpace, Tab } from "./types";

/* ---------- Private consoles: each app IS one space, so no portal prefix. ---------- */

export type ConsoleRoute =
  | { kind: "login" }
  | { kind: "setup" }
  | { kind: "invite"; token: string }
  | { kind: "app"; tab: Tab };

const consoleTabs: Record<PrivateSpace, Tab[]> = {
  admin: [
    "dashboard",
    "operators",
    "catalog",
    "entitlements",
    "contracts",
    "compliance",
    "users",
    "brands",
    "invoices",
    "reports",
    "support",
    "audit",
    "settings",
  ],
  operator: [
    "dashboard",
    "agencies",
    "catalog",
    "entitlements",
    "contracts",
    "users",
    "brands",
    "invoices",
    "reports",
    "support",
    "audit",
    "settings",
  ],
  agency: ["dashboard", "catalog", "users", "support", "audit"],
};
export const tabsFor = (space: PrivateSpace) => consoleTabs[space];

export const consolePaths = {
  login: "#/acceso",
  setup: "#/configuracion-inicial",
  app: (tab: Tab = "dashboard") => `#/${tab}`,
  invite: (token: string) => `#/invitacion/${token}`,
};

export function parseConsoleRoute(
  hash: string,
  space: PrivateSpace,
): ConsoleRoute {
  // Older links carried a portal prefix (#/admin/…, #/agencia/…); drop it.
  const raw = hash
    .replace(/^#/, "")
    .replace(/^\/(admin|agencia|operadora)(?=\/|$)/, "");
  if (raw === "setup" || raw === "/configuracion-inicial")
    return { kind: "setup" };
  const invite =
    raw.match(/^\/invitacion\/([A-Za-z0-9_-]+)$/) ||
    raw.match(/^invite=([A-Za-z0-9_-]+)$/);
  if (invite) return { kind: "invite", token: invite[1] };
  if (raw === "/acceso" || raw === "login") return { kind: "login" };
  const tab = raw.replace(/^\//, "");
  if ((tabsFor(space) as string[]).includes(tab))
    return { kind: "app", tab: tab as Tab };
  // The old provider "agencies" tab is the operators tab now.
  if (space === "admin" && tab === "agencies")
    return { kind: "app", tab: "operators" };
  return { kind: "app", tab: "dashboard" };
}

/** Where the visitor may actually be, given the session of this space. */
export function resolveConsoleRoute(
  route: ConsoleRoute,
  auth: AuthState | null,
): ConsoleRoute {
  if (!auth) return route;
  if (route.kind !== "app") {
    if (auth.user) return { kind: "app", tab: "dashboard" };
    if (route.kind === "setup" && !auth.setupRequired) return { kind: "login" };
    return route;
  }
  return auth.user ? route : { kind: "login" };
}

export function consoleHash(route: ConsoleRoute): string | null {
  if (route.kind === "login") return consolePaths.login;
  if (route.kind === "app") return consolePaths.app(route.tab);
  return null;
}

/* ---------- Public marketplace. ---------- */

export type MarketRoute =
  | { kind: "home" }
  | { kind: "register" }
  | { kind: "operator"; slug: string }
  | { kind: "agency"; operator: string; slug: string };

export const marketPaths = {
  home: "#/",
  register: "#/registro",
  operator: (slug: string) => `#/operadoras/${slug}`,
  agency: (operator: string, slug: string) =>
    `#/operadoras/${operator}/agencias/${slug}`,
};

export function parseMarketRoute(hash: string): MarketRoute {
  const raw = hash.replace(/^#/, "");
  if (raw === "register" || raw === "/registro") return { kind: "register" };
  const agency = raw.match(
    /^\/operadoras\/([a-z0-9-]+)\/agencias\/([a-z0-9-]+)$/,
  );
  if (agency) return { kind: "agency", operator: agency[1], slug: agency[2] };
  // Older profile links pointed at what are operators now.
  const operator =
    raw.match(/^\/operadoras\/([a-z0-9-]+)$/) ||
    raw.match(/^\/agencias\/([a-z0-9-]+)$/) ||
    raw.match(/^public-agency\/([a-z0-9-]+)$/);
  if (operator) return { kind: "operator", slug: operator[1] };
  return { kind: "home" };
}

export function marketHash(route: MarketRoute): string | null {
  if (route.kind === "operator") return marketPaths.operator(route.slug);
  if (route.kind === "agency")
    return marketPaths.agency(route.operator, route.slug);
  if (route.kind === "register") return marketPaths.register;
  return null;
}
