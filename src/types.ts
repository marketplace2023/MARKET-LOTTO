/** The four apps: the public marketplace and three private spaces. */
export type Space = "public" | "admin" | "operator" | "agency";
export type PrivateSpace = Exclude<Space, "public">;
export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  tenant_id: string | null;
  agency_id?: string | null;
  status: string;
  created_at: string;
  permissions: string[];
  global: boolean;
  level?: PrivateSpace | null;
}
export interface AuthState {
  space?: PrivateSpace;
  setupRequired?: boolean;
  user: User | null;
}
/** A company that contracts the platform's catalog and runs its own agencies. */
export interface Operator {
  id: string;
  name: string;
  legal_id: string;
  jurisdiction: string;
  slug: string;
  email: string;
  status: string;
  contact: string;
  sample: number;
  created_at: string;
  updated_at: string;
}
/** A point of sale that belongs to one operator. */
export interface Agency {
  id: string;
  operator_id: string;
  name: string;
  slug: string;
  city: string;
  jurisdiction: string;
  address: string;
  status: "active" | "suspended";
  sample: number;
  created_at: string;
  updated_at: string;
}
export interface PublicOperator {
  name: string;
  slug: string;
  jurisdiction: string;
  status: string;
  sample: number;
  created_at: string;
  games_count: number;
  agencies_count: number;
}
export interface PublicAgency {
  name: string;
  slug: string;
  city: string;
  jurisdiction: string;
  address: string;
  sample: number;
  created_at: string;
  games_count: number;
}
export interface Version {
  id: string;
  game_id: string;
  version: string;
  checksum: string;
  status: string;
  author_id: string | null;
  author_name: string | null;
  reviewer_name: string | null;
  created_at: string;
}
export interface Game {
  id: string;
  ownership: "first_party" | "external";
  title: string;
  category: string;
  engine: string;
  tag: string;
  description: string;
  image: string | null;
  /** Recorded gameplay demo (no audio), when one exists. */
  video?: string | null;
  accent: string;
  background: string;
  symbols: Record<string, { g: string; n: string; t: string }>;
  cover: string[];
  cols: number;
  rows: number;
  rtp: number | null;
  rtpSource: string;
  checksum: string;
  status: string;
  rights_reference: string | null;
  updated_at: string;
  versions: Version[];
  canDemo: boolean;
}
export interface Contract {
  id: string;
  tenant_id: string;
  reference: string;
  starts_at: string;
  ends_at: string;
  status: string;
  notes: string;
  created_at: string;
}
export interface Entitlement {
  id: string;
  tenant_id: string;
  game_id: string;
  contract_id: string;
  valid_from: string;
  valid_to: string;
  status: string;
}
export interface Audit {
  id: string;
  tenant_id: string | null;
  actor_name: string;
  action: string;
  resource_type: string;
  resource_id: string;
  detail: string;
  occurred_at: string;
  correlation_id: string;
}
export interface Message {
  id: string;
  body: string;
  author_name: string;
  created_at: string;
}
export interface Ticket {
  id: string;
  tenant_id: string;
  agency_id?: string | null;
  subject: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  messages: Message[];
}
export interface Evidence {
  id: string;
  tenant_id: string | null;
  title: string;
  reference: string;
  jurisdiction: string;
  expires_at: string;
  status: string;
}
export interface Invoice {
  id: string;
  tenant_id: string;
  contract_id: string;
  number: string;
  currency: string;
  total_cents: number;
  status: string;
  due_at: string;
}
export interface Brand {
  id: string;
  tenant_id: string;
  name: string;
  color: string;
}
export interface Workspace {
  space: PrivateSpace;
  user: User;
  tenant: string | null;
  availableWorkspaces: { id: string; name: string }[];
  operators: Operator[];
  agencies: Agency[];
  agencyGames: Record<string, string[]>;
  games: Game[];
  contracts: Contract[];
  entitlements: Entitlement[];
  users: User[];
  tickets: Ticket[];
  evidence: Evidence[];
  invoices: Invoice[];
  brands: Brand[];
  audit: Audit[];
  dailyActivity: { day: string; count: number }[];
  settings: { company?: string; locale?: string; timezone?: string };
  catalogCount: number;
  mode: string;
}
export type Tab =
  | "dashboard"
  | "operators"
  | "agencies"
  | "catalog"
  | "contracts"
  | "entitlements"
  | "users"
  | "compliance"
  | "invoices"
  | "reports"
  | "support"
  | "audit"
  | "settings"
  | "brands";
