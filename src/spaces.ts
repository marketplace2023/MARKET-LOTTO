import type { Space } from "./types";

/** Local ports of the four apps; each deploys behind its own address. */
export const SPACE_PORTS: Record<Space, number> = {
  public: 5173,
  admin: 5174,
  operator: 5175,
  agency: 5176,
};

const configured: Record<Space, string | undefined> = {
  public: import.meta.env.VITE_URL_MARKETPLACE,
  admin: import.meta.env.VITE_URL_ADMIN,
  operator: import.meta.env.VITE_URL_OPERATOR,
  agency: import.meta.env.VITE_URL_AGENCY,
};

declare global {
  interface Window {
    /** Injected by the server into each app's HTML: where the sibling apps live. */
    __ML_SPACES__?: Partial<Record<Space, string>>;
  }
}

/** Base URL of another space's app: server-injected, then build-time, then local ports. */
export function spaceUrl(space: Space) {
  const value = window.__ML_SPACES__?.[space] || configured[space];
  if (value) return value.replace(/\/$/, "");
  return `${location.protocol}//${location.hostname}:${SPACE_PORTS[space]}`;
}

/** Absolute link into another app, e.g. spaceLink("operator", "#/acceso"). */
export const spaceLink = (space: Space, hash = "#/") =>
  `${spaceUrl(space)}/${hash}`;

export const spaceNames: Record<Space, string> = {
  public: "Marketplace",
  admin: "Consola de administración",
  operator: "Consola de operadoras",
  agency: "Portal de agencias",
};
