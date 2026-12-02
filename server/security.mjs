import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";

export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const secretToken = () => randomBytes(32).toString("hex");
export const hashPassword = (value) => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(value, salt, 64).toString("hex")}`;
};
export function verifyPassword(value, encoded) {
  const [salt, key] = (encoded || "").split(":");
  if (!key) {
    scryptSync(value, "invalid-account", 64);
    return false;
  }
  return timingSafeEqual(scryptSync(value, salt, 64), Buffer.from(key, "hex"));
}
// Three levels: the platform (provider), operators (tenants that contract the
// catalog) and agencies (points of sale that belong to one operator).
export const roles = {
  platform_admin: [
    "operator.write",
    "catalog.write",
    "contract.write",
    "entitlement.write",
    "member.write",
    "support.write",
    "invoice.write",
    "settings.write",
    // The owner may approve on their own (single-owner setup); it is audited.
    "contract.approve",
    "evidence.write",
  ],
  reviewer: [
    "catalog.approve",
    "contract.approve",
    "evidence.write",
    "operator.suspend",
    "support.write",
  ],
  auditor: [],
  operator_admin: [
    "agency.write",
    "agency.assign",
    "member.write",
    "support.write",
    "settings.write",
    "brand.write",
  ],
  operator_viewer: [],
  operator_support: ["support.write"],
  agency_admin: ["member.write", "support.write"],
  agency_staff: [],
};
export const platformRoles = ["platform_admin", "reviewer", "auditor"];
export const operatorRoles = [
  "operator_admin",
  "operator_viewer",
  "operator_support",
];
export const agencyRoles = ["agency_admin", "agency_staff"];
const filled = (value) => typeof value === "string" && value.length > 0;
export const isGlobal = (user) =>
  platformRoles.includes(user.role) && !user.tenant_id && !user.agency_id;
export const isOperatorUser = (user) =>
  operatorRoles.includes(user.role) &&
  filled(user.tenant_id) &&
  !user.agency_id;
export const isAgencyUser = (user) =>
  agencyRoles.includes(user.role) &&
  filled(user.tenant_id) &&
  filled(user.agency_id);
export const hasValidScope = (user) =>
  isGlobal(user) || isOperatorUser(user) || isAgencyUser(user);
/** The private space an account belongs to: admin, operator or agency. */
export const levelOf = (user) =>
  isGlobal(user)
    ? "admin"
    : isOperatorUser(user)
      ? "operator"
      : isAgencyUser(user)
        ? "agency"
        : null;
export const rolesFor = (level) =>
  level === "admin"
    ? platformRoles
    : level === "operator"
      ? operatorRoles
      : agencyRoles;
export const permissions = (user) =>
  hasValidScope(user) ? roles[user.role] || [] : [];
