import {
  useCallback,
  useEffect,
  useState,
  useRef,
  type ComponentType,
  type FormEvent,
} from "react";
import {
  Activity,
  Bell,
  Building2,
  ChevronDown,
  CircleHelp,
  FileCheck2,
  FileText,
  Gamepad2,
  Globe2,
  Headphones,
  KeyRound,
  Layers3,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  X,
  Check,
  Copy,
  CalendarDays,
  ChartNoAxesCombined,
  Palette,
  Store,
  ShieldHalf,
  Spade,
} from "lucide-react";
import { api, apiPath, ApiError } from "@/api";
import type { AuthState, PrivateSpace, Workspace, Tab } from "@/types";
import { formFor, type FormSpec } from "@/actions";
import { AuthGate } from "@/components/platform/AuthGate";
import {
  consoleHash,
  consolePaths,
  marketPaths,
  parseConsoleRoute,
  resolveConsoleRoute,
  tabsFor,
  type ConsoleRoute,
} from "@/routes";
import { spaceLink } from "@/spaces";
import { Dashboard } from "@/components/platform/Dashboard";
import { Management } from "@/components/platform/Management";
import { OperatorAgencies } from "@/components/platform/OperatorAgencies";
import { WorkspaceSwitcher } from "@/components/platform/WorkspaceSwitcher";
import { GameDetails } from "@/components/platform/GameDetails";
import {
  Avatar,
  Fields,
  IconButton,
  Loading,
  Modal,
  SearchBox,
} from "@/components/platform/ui";
import { label } from "@/format";
import "@/platform.css";
import "@/marketplace.css";
import "@/account-scope.css";
import "@/gaming.css";
import "@/portal.css";
import "@/house.css";
import { RiGamepadFill } from "react-icons/ri";

type NavGroup = {
  title: string;
  items: {
    id: Tab;
    title: string;
    icon: ComponentType<{ size?: number }>;
  }[];
};
const adminNav: NavGroup[] = [
  {
    title: "CONSOLA",
    items: [
      { id: "dashboard", title: "Vista general", icon: LayoutDashboard },
      { id: "operators", title: "Operadoras", icon: Building2 },
      { id: "catalog", title: "Catálogo de juegos", icon: RiGamepadFill },
      { id: "entitlements", title: "Derechos de acceso", icon: KeyRound },
    ],
  },
  {
    title: "GESTIÓN DEL ECOSISTEMA",
    items: [
      { id: "contracts", title: "Contratos", icon: FileCheck2 },
      { id: "compliance", title: "Cumplimiento", icon: ShieldCheck },
      { id: "users", title: "Equipo y permisos", icon: Users },
      { id: "brands", title: "Marcas", icon: Palette },
      { id: "invoices", title: "Facturación B2B", icon: FileText },
    ],
  },
  {
    title: "OPERACIÓN",
    items: [
      { id: "reports", title: "Reportes", icon: ChartNoAxesCombined },
      { id: "support", title: "Centro de soporte", icon: Headphones },
      { id: "audit", title: "Auditoría", icon: Activity },
    ],
  },
];
const operatorNav: NavGroup[] = [
  {
    title: "MI OPERADORA",
    items: [
      { id: "dashboard", title: "Inicio", icon: LayoutDashboard },
      { id: "agencies", title: "Mis agencias", icon: Store },
      { id: "catalog", title: "Juegos concedidos", icon: RiGamepadFill },
      { id: "entitlements", title: "Derechos de acceso", icon: KeyRound },
      { id: "contracts", title: "Mis contratos", icon: FileCheck2 },
    ],
  },
  {
    title: "MI EQUIPO",
    items: [
      { id: "users", title: "Equipo", icon: Users },
      { id: "brands", title: "Marcas", icon: Palette },
      { id: "invoices", title: "Facturación", icon: FileText },
    ],
  },
  {
    title: "AYUDA Y ACTIVIDAD",
    items: [
      { id: "reports", title: "Reportes", icon: ChartNoAxesCombined },
      { id: "support", title: "Soporte", icon: Headphones },
      { id: "audit", title: "Actividad", icon: Activity },
    ],
  },
];
const agencyNav: NavGroup[] = [
  {
    title: "MI AGENCIA",
    items: [
      { id: "dashboard", title: "Inicio", icon: LayoutDashboard },
      { id: "catalog", title: "Mis juegos", icon: RiGamepadFill },
      { id: "users", title: "Equipo", icon: Users },
    ],
  },
  {
    title: "AYUDA Y ACTIVIDAD",
    items: [
      { id: "support", title: "Soporte", icon: Headphones },
      { id: "audit", title: "Actividad", icon: Activity },
    ],
  },
];
const navFor: Record<PrivateSpace, NavGroup[]> = {
  admin: adminNav,
  operator: operatorNav,
  agency: agencyNav,
};
const portalCopy = {
  admin: {
    brand: "CONSOLA ADMIN",
    crumb: "Consola administrador",
    tag: "CONSOLA DEL PROVEEDOR",
    footer: "Consola del proveedor",
  },
  operator: {
    brand: "CONSOLA DE OPERADORA",
    crumb: "Consola de operadora",
    tag: "ESPACIO DE OPERADORA",
    footer: "Consola de operadoras",
  },
  agency: {
    brand: "PORTAL DE AGENCIA",
    crumb: "Portal de agencia",
    tag: "ESPACIO DE AGENCIA",
    footer: "Portal de agencias",
  },
} as const;
const helpSteps: Record<
  PrivateSpace,
  {
    icon: ComponentType<{ size?: number }>;
    title: string;
    description: string;
    tab: Tab;
  }[]
> = {
  admin: [
    {
      icon: Users,
      title: "Invita a tu equipo",
      description:
        "Crea una invitación para un revisor independiente. Cada persona crea su propia contraseña.",
      tab: "users",
    },
    {
      icon: Gamepad2,
      title: "Publica tu catálogo",
      description:
        "Tus juegos propios se publican sin revisor. El contenido de terceros requiere revisión.",
      tab: "catalog",
    },
    {
      icon: FileCheck2,
      title: "Prepara la relación B2B",
      description:
        "Revisa el contrato y la evidencia de cada operadora y concédele juegos.",
      tab: "contracts",
    },
    {
      icon: Globe2,
      title: "Activa a las operadoras",
      description:
        "Completa sus etapas de alta. Cada operadora reparte sus juegos entre sus agencias.",
      tab: "operators",
    },
  ],
  operator: [
    {
      icon: Store,
      title: "Crea tus agencias",
      description:
        "Da de alta tus puntos de venta e invita a la persona responsable de cada uno.",
      tab: "agencies",
    },
    {
      icon: Gamepad2,
      title: "Reparte tus juegos",
      description:
        "Asigna a cada agencia los juegos que la plataforma te ha concedido.",
      tab: "agencies",
    },
    {
      icon: FileCheck2,
      title: "Revisa tus contratos",
      description:
        "La plataforma habilita tu catálogo cuando tu contrato y tu documentación están aprobados.",
      tab: "contracts",
    },
    {
      icon: Headphones,
      title: "Atiende a tus agencias",
      description:
        "Sus solicitudes de soporte llegan a tu consola; las tuyas van a la plataforma.",
      tab: "support",
    },
  ],
  agency: [
    {
      icon: Gamepad2,
      title: "Conoce tus juegos",
      description:
        "Tu operadora decide qué juegos ofreces. Ábrelos en demostración, sin dinero real.",
      tab: "catalog",
    },
    {
      icon: Users,
      title: "Invita a tu equipo",
      description: "Añade a las personas de tu agencia. Solo verán tu agencia.",
      tab: "users",
    },
    {
      icon: Headphones,
      title: "Pide ayuda",
      description:
        "Escribe a tu operadora desde Soporte si necesitas un juego o tienes una incidencia.",
      tab: "support",
    },
  ],
};

/** One private space (admin, operator or agency) running as its own app. */
export function ConsoleApp({ space }: { space: PrivateSpace }) {
  const workspaceRequest = useRef(0);
  const [route, setRoute] = useState<ConsoleRoute>(() =>
    parseConsoleRoute(location.hash, space),
  );
  const [auth, setAuth] = useState<AuthState | null>(null),
    [data, setData] = useState<Workspace | null>(null),
    [tenant, setTenant] = useState(""),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [menu, setMenu] = useState(false),
    [search, setSearch] = useState(""),
    [gameId, setGameId] = useState(""),
    [form, setForm] = useState<FormSpec | null>(null),
    [formError, setFormError] = useState(""),
    [busy, setBusy] = useState(false),
    [inviteLink, setInviteLink] = useState(""),
    [command, setCommand] = useState(false),
    [commandQuery, setCommandQuery] = useState(""),
    [notifications, setNotifications] = useState(false),
    [help, setHelp] = useState(false),
    [copied, setCopied] = useState(false);
  const [registrationInvite, setRegistrationInvite] = useState(false);
  const refreshAuth = useCallback(async () => {
    try {
      const state = await api<AuthState>("/auth/status");
      ++workspaceRequest.current;
      setTenant("");
      setData(null);
      setSearch("");
      setCommandQuery("");
      setRegistrationInvite(false);
      setAuth(state);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  const load = useCallback(async () => {
    const request = ++workspaceRequest.current;
    const expectedUser = auth?.user;
    try {
      setError("");
      const result = await api<Workspace>(
        `/workspace${tenant ? `?tenant=${encodeURIComponent(tenant)}` : ""}`,
      );
      if (request !== workspaceRequest.current) return;
      if (result.user.id !== expectedUser?.id) {
        setData(null);
        await refreshAuth();
        return;
      }
      setData(result);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await refreshAuth();
      else setError((e as Error).message);
    }
  }, [tenant, refreshAuth, auth?.user]);
  useEffect(() => {
    let active = true;
    api<AuthState>("/auth/status")
      .then((state) => {
        if (active) setAuth(state);
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const request = ++workspaceRequest.current;
    if (auth?.user)
      api<Workspace>(
        `/workspace${tenant ? `?tenant=${encodeURIComponent(tenant)}` : ""}`,
      )
        .then((result) => {
          if (active && request === workspaceRequest.current) {
            if (result.user.id !== auth.user?.id) {
              setData(null);
              void refreshAuth();
              return;
            }
            setData(result);
            setError("");
          }
        })
        .catch((e) => {
          if (active) {
            if (e instanceof ApiError && e.status === 401) void refreshAuth();
            else setError((e as Error).message);
          }
        });
    return () => {
      active = false;
    };
  }, [auth, tenant, refreshAuth]);
  useEffect(() => {
    const sync = () => {
      setRoute(parseConsoleRoute(location.hash, space));
      setSearch("");
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [space]);
  const go = useCallback(
    (hash: string, replace = false) => {
      if (replace) window.history.replaceState(null, "", hash);
      else window.history.pushState(null, "", hash);
      setRoute(parseConsoleRoute(hash, space));
      window.scrollTo(0, 0);
    },
    [space],
  );
  // Signed-out visitors land on this space's sign-in; stale URLs are corrected.
  const view = resolveConsoleRoute(route, auth);
  const canonical = consoleHash(view);
  useEffect(() => {
    if (canonical && location.hash !== canonical)
      window.history.replaceState(null, "", canonical);
  }, [canonical, route]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setCommand((v) => !v);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  const portal = space;
  const tab: Tab = view.kind === "app" ? view.tab : "dashboard";
  const navigate = (next: Tab) => {
    setSearch("");
    setMenu(false);
    setNotifications(false);
    go(consolePaths.app(next));
  };
  const closeForm = useCallback(() => {
    if (!busy) {
      setForm(null);
      setFormError("");
    }
  }, [busy]);
  const closeGame = useCallback(() => setGameId(""), []);
  const showMarketplace = () => {
    setMenu(false);
    window.location.assign(spaceLink("public"));
  };
  const switchWorkspace = (next: string) => {
    if (!auth?.user?.global) return;
    ++workspaceRequest.current;
    setData(null);
    setTenant(next);
    setGameId("");
    setForm(null);
    setInviteLink("");
    setCommand(false);
    setNotifications(false);
    navigate("dashboard");
  };
  async function logout() {
    try {
      await api("/auth/logout", "POST", {});
      ++workspaceRequest.current;
      setTenant("");
      setData(null);
      setForm(null);
      setGameId("");
      setInviteLink("");
      setCommand(false);
      setNotifications(false);
      setMenu(false);
      await refreshAuth();
      go(consolePaths.login, true);
      return true;
    } catch (e) {
      setToast((e as Error).message);
      return false;
    }
  }
  async function exportReport() {
    try {
      const response = await fetch(
        apiPath(
          `/reports/export${data?.tenant && space === "admin" ? `?tenant=${data.tenant}` : ""}`,
        ),
      );
      if (!response.ok) throw new Error("No se pudo generar el reporte.");
      const blob = await response.blob(),
        url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = "market-lotto-reporte.csv";
      a.click();
      URL.revokeObjectURL(url);
      setToast("Reporte exportado. La acción quedó registrada.");
      await load();
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  function action(name: string, id?: string) {
    if (!data) return;
    if (name === "invite-agency") {
      setCopied(false);
      setRegistrationInvite(true);
      return;
    }
    setFormError("");
    const spec = formFor(data, name, id);
    if (spec) setForm(spec);
  }
  async function submitForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setFormError("");
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget));
      const result = await api<{
        inviteToken?: string;
        level?: PrivateSpace;
      }>(form.route, form.method || "POST", { ...values, ...form.fixed });
      if (result.inviteToken) {
        setCopied(false);
        // The invitation opens in the space the new account belongs to.
        setInviteLink(
          spaceLink(
            result.level || space,
            consolePaths.invite(result.inviteToken),
          ),
        );
      }
      if (form.route === "/auth/revoke-sessions") {
        setData(null);
        await refreshAuth();
      } else await load();
      setForm(null);
      setToast("Cambio guardado y registrado en auditoría.");
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!auth)
    return error ? (
      <div className="connection-error">
        <Layers3 size={40} />
        <h1>Conectemos tu espacio.</h1>
        <p>{error}</p>
        <p>
          Inicia la API y el portal con <code>npm run dev</code>.
        </p>
        <button className="button primary" onClick={refreshAuth}>
          Volver a intentar
        </button>
      </div>
    ) : (
      <Loading />
    );
  if (!auth.user)
    return view.kind === "setup" && auth.setupRequired ? (
      <AuthGate
        auth={auth}
        portal={space}
        mode="setup"
        onChange={refreshAuth}
      />
    ) : view.kind === "invite" ? (
      <AuthGate
        auth={auth}
        portal={space}
        mode="invite"
        inviteToken={view.token}
        onChange={refreshAuth}
      />
    ) : (
      <AuthGate auth={auth} portal={space} onChange={refreshAuth} />
    );
  if (view.kind !== "app") return <Loading />;
  if (
    !data ||
    data.user.id !== auth.user.id ||
    data.tenant !== (space === "admin" ? tenant || null : auth.user.tenant_id)
  )
    return error ? (
      <div className="connection-error">
        <p>{error}</p>
        <button className="button primary" onClick={load}>
          Reintentar
        </button>
      </div>
    ) : (
      <Loading />
    );
  const nav = navFor[space];
  const text = portalCopy[portal];
  const authorizedTab: Tab = tabsFor(portal).includes(tab) ? tab : "dashboard";
  const game = data.games.find((g) => g.id === gameId),
    activeTitle =
      nav.flatMap((n) => n.items).find((i) => i.id === authorizedTab)?.title ||
      "Configuración";
  const pending =
    data.games.filter((g) => g.status === "review").length +
    data.contracts.filter((c) => c.status === "draft").length;
  return (
    <div className={`app-shell portal-${portal}`}>
      {menu && (
        <button
          className="mobile-scrim"
          aria-label="Cerrar navegación"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <a className="brand" href={spaceLink("public")}>
          <span className="brand-mark">
            {portal === "admin" ? <ShieldHalf /> : <Spade />}
          </span>
          <span>
            market<span className="brand-light">lotto</span>
            <small>{text.brand}</small>
          </span>
        </a>
        <WorkspaceSwitcher
          value={data.tenant || ""}
          name={
            space === "agency"
              ? data.agencies[0]?.name || "Mi agencia"
              : data.tenant
                ? data.operators.find((a) => a.id === data.tenant)?.name ||
                  "Mi operadora"
                : data.settings.company || "Panel administrador"
          }
          kind={
            space === "agency"
              ? `Agencia de ${data.operators[0]?.name || "tu operadora"}`
              : space === "operator"
                ? "Operadora"
                : undefined
          }
          canSwitch={data.user.global}
          workspaces={data.availableWorkspaces || []}
          onChange={switchWorkspace}
        />
        <nav>
          {nav.map((group) => (
            <div className="nav-group" key={group.title}>
              <span className="nav-group-title">{group.title}</span>
              {group.items
                .filter((item) => item.id !== "brands" || !!data.tenant)
                .map((item) => (
                  <button
                    key={item.id}
                    className={`nav-item ${authorizedTab === item.id ? "active" : ""}`}
                    onClick={() => navigate(item.id)}
                  >
                    <item.icon size={18} />
                    <span>{item.title}</span>
                    {item.id === "catalog" && (
                      <small>{data.games.length}</small>
                    )}
                    {item.id === "support" &&
                      data.tickets.some((t) => t.status !== "resolved") && (
                        <small>
                          {
                            data.tickets.filter((t) => t.status !== "resolved")
                              .length
                          }
                        </small>
                      )}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={showMarketplace}>
            <Store size={18} />
            <span>Ir al marketplace</span>
          </button>
          <div className="sidebar-help">
            <span>
              <span className="help-orbit">
                <CircleHelp size={19} />
              </span>
              <strong>Hagamos que suceda.</strong>
            </span>
            <p>
              Tu siguiente paso empieza
              <br />
              con una buena conversación.
            </p>
            <button onClick={() => navigate("support")}>
              Ir al centro de soporte <Headphones size={14} />
            </button>
          </div>
          {space !== "agency" && (
            <button
              className={`nav-item ${tab === "settings" ? "active" : ""}`}
              onClick={() => navigate("settings")}
            >
              <Settings2 size={18} />
              <span>Configuración</span>
            </button>
          )}
          <div className="sidebar-profile">
            <Avatar name={data.user.name} />
            <span>
              <strong>{data.user.name}</strong>
              <small>{label(data.user.role)}</small>
            </span>
            <IconButton label="Cerrar sesión" onClick={() => void logout()}>
              <LogOut size={16} />
            </IconButton>
          </div>
        </div>
      </aside>
      <div className="main-layout">
        <header className="topbar">
          <div className="topbar-breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Abrir navegación"
              onClick={() => setMenu(true)}
            >
              <Menu size={21} />
            </button>
            <span className="breadcrumb-home">
              {portal === "admin" ? (
                <ShieldHalf size={17} />
              ) : portal === "operator" ? (
                <Building2 size={17} />
              ) : (
                <Store size={17} />
              )}{" "}
              {text.crumb}
            </span>
            <span>/</span>
            <strong>{activeTitle}</strong>
          </div>
          <div className="topbar-actions">
            <button className="command-search" onClick={() => setCommand(true)}>
              <Search size={16} />
              <span>Buscar en tu espacio…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <span className="topbar-divider" />
            <IconButton
              label="Guía de primeros pasos"
              onClick={() => setHelp(true)}
            >
              <CircleHelp size={19} />
            </IconButton>
            <div className="notifications-wrap">
              <IconButton
                label={`Pendientes: ${pending}`}
                onClick={() => setNotifications(!notifications)}
              >
                <Bell size={19} />
                {pending > 0 && <span className="notification-dot" />}
              </IconButton>
              {notifications && (
                <div className="notification-popover">
                  <h3>Tu atención hace la diferencia</h3>
                  <button onClick={() => navigate("catalog")}>
                    <Gamepad2 size={20} />
                    <span>
                      <strong>
                        {data.games.filter((g) => g.status === "review").length}{" "}
                        juegos en revisión
                      </strong>
                      <small>Revisa versiones y derechos</small>
                    </span>
                  </button>
                  <button onClick={() => navigate("contracts")}>
                    <FileCheck2 size={20} />
                    <span>
                      <strong>
                        {
                          data.contracts.filter((c) => c.status === "draft")
                            .length
                        }{" "}
                        contratos pendientes
                      </strong>
                      <small>Completa la revisión independiente</small>
                    </span>
                  </button>
                </div>
              )}
            </div>
            <span className="topbar-divider" />
            <details className="account-menu">
              <summary aria-label="Opciones de cuenta">
                <Avatar name={data.user.name} />
                <span>
                  <strong>{data.user.name}</strong>
                  <small>{label(data.user.role)}</small>
                </span>
                <ChevronDown size={14} />
              </summary>
              <div className="account-menu-content">
                <strong>{data.user.name}</strong>
                <span>{data.user.email}</span>
                <small>{label(data.user.role)}</small>
                <button onClick={() => void logout()}>
                  <Users size={16} />
                  Cambiar de cuenta
                </button>
                <button onClick={() => void logout()}>
                  <LogOut size={16} />
                  Cerrar sesión
                </button>
              </div>
            </details>
          </div>
        </header>
        <main className="workspace-main">
          {data.user.global && data.tenant && (
            <div className="scope-inspection">
              <div>
                <strong>
                  Vista administrativa de{" "}
                  {data.operators.find((a) => a.id === data.tenant)?.name}
                </strong>
                <p>
                  Sigues conectado como {data.user.name} ·{" "}
                  {label(data.user.role)}. No estás usando la cuenta de la
                  operadora.
                </p>
              </div>
              <button
                className="button secondary"
                onClick={() => switchWorkspace("")}
              >
                <LayoutDashboard size={16} />
                Volver al panel administrador
              </button>
            </div>
          )}
          {space === "operator" && data.operators[0]?.status !== "active" && (
            <div className="agency-onboarding-note">
              <Building2 size={20} />
              <div>
                <strong>Tu operadora está registrada.</strong>
                <p>
                  Ya puedes preparar tu equipo, tus marcas y tus agencias. Los
                  juegos se habilitarán cuando la plataforma apruebe tu contrato
                  y tus derechos de acceso.
                </p>
              </div>
            </div>
          )}
          {space === "agency" && data.agencies[0] && (
            <div className="agency-onboarding-note">
              <Store size={20} />
              <div>
                <strong>
                  {data.agencies[0].name} · {data.operators[0]?.name}
                </strong>
                <p>
                  Tu operadora decide qué juegos ofrece esta agencia. Si
                  necesitas uno nuevo, pídeselo desde Soporte.
                </p>
              </div>
            </div>
          )}
          <div className="workspace-context">
            <div>
              <span className="workspace-tag">
                <span />{" "}
                {data.tenant && portal === "admin"
                  ? "INSPECCIÓN DE OPERADORA"
                  : text.tag}
              </span>
              <span className="environment-label">
                Local · datos de ejemplo identificados
              </span>
            </div>
            <span className="date-label">
              <CalendarDays size={15} />
              {new Intl.DateTimeFormat("es", {
                day: "numeric",
                month: "long",
                year: "numeric",
              }).format(new Date())}
            </span>
          </div>
          {error && (
            <div className="form-error" role="alert">
              {error}
              <button onClick={load}>Reintentar</button>
            </div>
          )}
          {authorizedTab === "agencies" && space === "operator" ? (
            <OperatorAgencies
              data={data}
              onChanged={load}
              onToast={setToast}
              onInviteLink={(link) => {
                setCopied(false);
                setInviteLink(link);
              }}
            />
          ) : authorizedTab === "dashboard" ? (
            <Dashboard
              data={data}
              navigate={navigate}
              onAgency={() => action("invite-agency")}
              onGame={(g) => setGameId(g.id)}
            />
          ) : (
            <Management
              key={`${authorizedTab}-${data.tenant}`}
              tab={authorizedTab}
              data={data}
              search={search}
              setSearch={setSearch}
              onAction={action}
              onGame={(g) => setGameId(g.id)}
              onExport={() => void exportReport()}
            />
          )}
          <footer className="workspace-footer">
            <span>
              © {new Date().getFullYear()} Market Lotto <span>·</span>{" "}
              {text.footer}
            </span>
            <span>
              <span className="status-light" /> API conectada <span>·</span>{" "}
              Solo demostraciones
            </span>
          </footer>
        </main>
      </div>
      {registrationInvite && (
        <Modal
          title="Invita a una operadora"
          subtitle="Comparte este enlace del marketplace. La operadora creará su propia cuenta y su espacio, sin recibir permisos del proveedor."
          onClose={() => setRegistrationInvite(false)}
        >
          <div className="invite-result">
            <code>{spaceLink("public", marketPaths.register)}</code>
            <button
              className="button primary"
              onClick={() =>
                void navigator.clipboard
                  .writeText(spaceLink("public", marketPaths.register))
                  .then(() => setCopied(true))
                  .catch(() => setToast("Copia el enlace manualmente."))
              }
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
              {copied ? "Enlace copiado" : "Copiar enlace de registro"}
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
          <button aria-label="Cerrar notificación" onClick={() => setToast("")}>
            <X size={15} />
          </button>
        </div>
      )}
      {game && (
        <GameDetails
          game={game}
          user={data.user}
          onClose={closeGame}
          onAction={action}
        />
      )}
      {form && (
        <Modal title={form.title} subtitle={form.subtitle} onClose={closeForm}>
          <form className="modal-form" onSubmit={submitForm}>
            <Fields fields={form.fields} />
            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={closeForm}
                disabled={busy}
              >
                Cancelar
              </button>
              <button className="button primary" disabled={busy}>
                {busy ? "Guardando…" : form.submit || "Guardar cambios"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {inviteLink && (
        <Modal
          title="Tu invitación está lista"
          subtitle="Comparte este enlace con la persona invitada. Solo puede utilizarse una vez y vence en 48 horas."
          onClose={() => setInviteLink("")}
        >
          <div className="invite-result">
            <code>{inviteLink}</code>
            <button
              className="button primary"
              onClick={() => {
                void navigator.clipboard
                  .writeText(inviteLink)
                  .then(() => setCopied(true))
                  .catch(() =>
                    setToast("Selecciona el enlace y cópialo manualmente."),
                  );
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
              {copied ? "Enlace copiado" : "Copiar invitación"}
            </button>
          </div>
        </Modal>
      )}
      {command && (
        <Modal
          title="Encuentra tu siguiente paso"
          subtitle="Busca juegos, operadoras y agencias en tu espacio."
          onClose={() => setCommand(false)}
        >
          <div className="command-panel">
            <SearchBox
              value={commandQuery}
              onChange={setCommandQuery}
              placeholder="Nombre de juego, operadora o agencia…"
            />
            {data.games
              .filter((g) =>
                g.title.toLowerCase().includes(commandQuery.toLowerCase()),
              )
              .slice(0, 5)
              .map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    setCommand(false);
                    setGameId(g.id);
                  }}
                >
                  <Gamepad2 size={18} />
                  <span>
                    {g.title}
                    <small>{g.category} · VLT Originals</small>
                  </span>
                </button>
              ))}
            {(space === "admin" ? data.operators : data.agencies)
              .filter((a) =>
                a.name.toLowerCase().includes(commandQuery.toLowerCase()),
              )
              .slice(0, 3)
              .map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setCommand(false);
                    navigate(space === "admin" ? "operators" : "agencies");
                    setSearch(a.name);
                  }}
                >
                  <Building2 size={18} />
                  <span>
                    {a.name}
                    <small>{a.jurisdiction}</small>
                  </span>
                </button>
              ))}
          </div>
        </Modal>
      )}
      {help && (
        <Modal
          title="Tu ecosistema empieza aquí"
          subtitle="Un recorrido breve para conectar contenido y agencias."
          onClose={() => setHelp(false)}
        >
          <div className="help-steps">
            {helpSteps[space].map((s) => (
              <button
                key={s.title}
                onClick={() => {
                  setHelp(false);
                  navigate(s.tab as Tab);
                }}
              >
                <span>
                  <s.icon size={22} />
                </span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.description}</p>
                </div>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
