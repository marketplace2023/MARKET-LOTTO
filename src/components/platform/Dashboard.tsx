import { formatDate } from "@/format";
import {
  Building2,
  Gamepad2,
  FileCheck2,
  Headphones,
  Plus,
  ShieldCheck,
  Check,
  Clock3,
  Globe2,
  Activity,
  BookOpen,
  FileClock,
} from "lucide-react";
import { GameShowcase } from "./GameShowcase";
import { RiGamepadFill } from "react-icons/ri";
import { NumberTicker } from "@/components/ui/number-ticker";
import { useReducedMotion } from "motion/react";
import { BlurFade } from "@/components/ui/blur-fade";
import { Avatar, Badge, Empty } from "./ui";
import type { Workspace, Tab, Game } from "@/types";

export function Dashboard({
  data,
  navigate,
  onAgency,
  onGame,
}: {
  data: Workspace;
  navigate: (tab: Tab) => void;
  onAgency: () => void;
  onGame: (game: Game) => void;
}) {
  const reduceMotion = useReducedMotion();
  const space = data.space,
    tenant = !!data.tenant,
    // Only the platform overview shows provider-wide widgets.
    agencyPortal = space !== "admin",
    active = data.operators.filter((a) => a.status === "active").length,
    activeAgencies = data.agencies.filter((a) => a.status === "active").length,
    published = data.games.filter((g) => g.status === "published").length,
    playable = data.games.filter((g) => g.canDemo).length,
    contracts = data.contracts.filter(
      (c) =>
        c.status === "approved" &&
        c.starts_at <= new Date().toISOString().slice(0, 10) &&
        c.ends_at >= new Date().toISOString().slice(0, 10),
    ).length,
    tickets = data.tickets.filter((t) => t.status !== "resolved").length;
  const ticketsCard = {
    label: "Tickets abiertos",
    value: tickets,
    note: tickets ? "Tu equipo está dando seguimiento" : "Todo bajo control",
    icon: Headphones,
    tab: "support",
    tone: "orange",
  };
  const contractsCard = {
    label: "Contratos vigentes",
    value: contracts,
    note: `${data.contracts.filter((c) => c.status === "draft").length} pendientes de aprobación`,
    icon: FileCheck2,
    tab: "contracts",
    tone: "violet",
  };
  const metrics =
    space === "agency"
      ? [
          {
            label: "Juegos de tu agencia",
            value: data.games.length,
            note: `${playable} disponibles para demo`,
            icon: Gamepad2,
            tab: "catalog",
            tone: "blue",
          },
          {
            label: "Equipo",
            value: data.users.length,
            note: "Personas con acceso a tu agencia",
            icon: ShieldCheck,
            tab: "users",
            tone: "teal",
          },
          ticketsCard,
        ]
      : space === "operator"
        ? [
            {
              label: "Tus agencias",
              value: data.agencies.length,
              note: `${activeAgencies} activas`,
              icon: Building2,
              tab: "agencies",
              tone: "blue",
            },
            {
              label: "Juegos concedidos",
              value: data.games.length,
              note: `${playable} disponibles para demo`,
              icon: Gamepad2,
              tab: "catalog",
              tone: "teal",
            },
            contractsCard,
            ticketsCard,
          ]
        : [
            {
              label: tenant ? "Agencias de la operadora" : "Operadoras",
              value: tenant ? data.agencies.length : data.operators.length,
              note: tenant
                ? `${activeAgencies} activas`
                : `${active} operadoras activas`,
              icon: Building2,
              tab: "operators",
              tone: "blue",
            },
            {
              label: tenant ? "Juegos concedidos" : "Catálogo de juegos",
              value: data.games.length,
              note: tenant
                ? `${playable} disponibles para demo`
                : `${published} publicados · ${data.games.length - published} en revisión`,
              icon: Gamepad2,
              tab: "catalog",
              tone: "teal",
            },
            contractsCard,
            ticketsCard,
          ];
  const daily = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const key = d.toISOString().slice(0, 10);
    return {
      day: d
        .toLocaleDateString("es", { weekday: "short", timeZone: "UTC" })
        .replace(".", ""),
      count: data.dailyActivity.find((entry) => entry.day === key)?.count || 0,
    };
  });
  const max = Math.max(4, ...daily.map((x) => x.count));
  const checks =
    space === "agency"
      ? [
          {
            title: "Agencia activa",
            detail: `${data.agencies[0]?.name || "Tu agencia"} · ${data.operators[0]?.name || ""}`,
            done: data.agencies[0]?.status === "active",
            tab: "dashboard",
          },
          {
            title: "Juegos asignados",
            detail: `${data.games.length} juegos asignados por tu operadora`,
            done: data.games.length > 0,
            tab: "catalog",
          },
          {
            title: "Equipo invitado",
            detail: `${data.users.length} ${data.users.length === 1 ? "persona" : "personas"} en tu agencia`,
            done: data.users.length > 1,
            tab: "users",
          },
        ]
      : space === "operator"
        ? [
            {
              title: "Contrato aprobado",
              detail: contracts
                ? `${contracts} contrato vigente`
                : "La plataforma revisa tu documentación",
              done: contracts > 0,
              tab: "contracts",
            },
            {
              title: "Juegos concedidos",
              detail: `${data.games.length} juegos de la plataforma`,
              done: data.games.length > 0,
              tab: "catalog",
            },
            {
              title: "Agencias creadas",
              detail: `${data.agencies.length} ${data.agencies.length === 1 ? "agencia" : "agencias"} en tu red`,
              done: data.agencies.length > 0,
              tab: "agencies",
            },
          ]
        : [
            {
              title: "Catálogo conectado",
              detail: `${data.catalogCount} juegos originales de VLT`,
              done: !!data.catalogCount,
              tab: "catalog",
            },
            {
              title: "Derechos de distribución",
              detail: `${published} juegos publicados en el catálogo`,
              done: published > 0,
              tab: "compliance",
            },
            {
              title: "Operadoras listas para operar",
              detail: `${active} operadoras activas`,
              done: active > 0,
              tab: "operators",
            },
          ];
  const featured = data.games
    .filter((g) => g.image)
    .sort(
      (a, b) =>
        ["dragon-jade", "koi-dorado", "templo-jaguar", "fortunazoo"].indexOf(
          b.id,
        ) -
        ["dragon-jade", "koi-dorado", "templo-jaguar", "fortunazoo"].indexOf(
          a.id,
        ),
    )
    .slice(0, 4);
  return (
    <BlurFade
      className="gaming-dashboard"
      duration={reduceMotion ? 0 : 0.3}
      offset={reduceMotion ? 0 : 4}
      blur={reduceMotion ? "0px" : "6px"}
    >
      <div className="page-heading">
        <div>
          <span className="eyebrow">MARKET LOTTO · GAME HUB</span>
          <h1>
            Tu próximo universo empieza aquí<span className="blue-dot">.</span>
          </h1>
          <p>
            Hola, {data.user.name.split(" ")[0]}. Explora tus juegos y gestiona{" "}
            {space === "agency"
              ? "tu agencia"
              : space === "operator"
                ? "tu red de agencias"
                : "tu red de operadoras"}
            .
          </p>
        </div>
        {space === "admin" &&
          data.user.permissions.includes("operator.write") &&
          !tenant && (
            <button className="button primary" onClick={onAgency}>
              <Plus size={17} /> Invitar operadora
            </button>
          )}
        {space === "operator" &&
          data.user.permissions.includes("agency.write") && (
            <button
              className="button primary"
              onClick={() => navigate("agencies")}
            >
              <Plus size={17} /> Nueva agencia
            </button>
          )}
      </div>
      <div className="dashboard-columns dashboard-lobby">
        <GameShowcase compact onExplore={() => navigate("catalog")} />
        <section className="panel readiness">
          <div className="panel-title">
            <h2>Tu siguiente paso</h2>
            <BookOpen size={17} />
          </div>
          <p className="panel-description">
            Construye una operación preparada para crecer.
          </p>
          <div className="readiness-items">
            {checks.map((c) => (
              <button key={c.title} onClick={() => navigate(c.tab as Tab)}>
                <span className={`check-circle ${c.done ? "done" : ""}`}>
                  {c.done ? <Check size={13} /> : <Clock3 size={13} />}
                </span>
                <span>
                  <strong>{c.title}</strong>
                  <small>{c.detail}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="readiness-foot">
            <ShieldCheck size={15} /> Primero la autorización, luego el acceso.
          </div>
        </section>
      </div>
      <section className="metrics-grid">
        {metrics.map((m) => (
          <button
            className="metric-card"
            key={m.label}
            onClick={() => navigate(m.tab as Tab)}
          >
            <div className="metric-top">
              <span>{m.label}</span>
              <span className={`metric-icon ${m.tone}`}>
                <m.icon size={19} />
              </span>
            </div>
            <strong>
              <NumberTicker value={m.value} startValue={m.value} />
            </strong>
            <span className="metric-note">{m.note}</span>
          </button>
        ))}
      </section>
      <section className="catalog-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">TU COLECCIÓN</span>
            <h2>Juegos con otro mundo dentro</h2>
            <p>El arte, las historias y los títulos de tu catálogo.</p>
          </div>
          <button
            className="button secondary"
            onClick={() => navigate("catalog")}
          >
            Ver catálogo completo
          </button>
        </div>
        <div className="featured-games">
          {featured.map((g) => (
            <button
              className="featured-game"
              key={g.id}
              onClick={() => onGame(g)}
            >
              <img src={g.image!} alt="" loading="lazy" />
              <span className="game-card-action">
                <RiGamepadFill size={24} />
                <span>Ver juego</span>
              </span>
              <div className="featured-overlay" />
              <span className="game-category">{g.category}</span>
              <div className="featured-game-title">
                <strong>{g.title}</strong>
                <span>
                  VLT Originals <span>·</span> {g.tag.split("·")[0]}
                </span>
              </div>
            </button>
          ))}
        </div>
        {!featured.length && (
          <Empty
            title="Tu catálogo está en camino"
            text="Los títulos aparecerán cuando el proveedor conceda los derechos correspondientes."
          />
        )}
      </section>
      <div className="dashboard-columns main-columns">
        <section className="panel agency-panel">
          <div className="panel-title">
            <div>
              <h2>
                {space === "admin" && !tenant
                  ? "Operadoras del ecosistema"
                  : space === "agency"
                    ? "Tu agencia"
                    : "Agencias de la red"}
              </h2>
              <p>Espacios independientes. Cada uno ve solo lo suyo.</p>
            </div>
            {space !== "agency" && (
              <button
                className="text-button"
                onClick={() =>
                  navigate(space === "admin" ? "operators" : "agencies")
                }
              >
                Ver todas
              </button>
            )}
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>
                    {space === "admin" && !tenant ? "Operadora" : "Agencia"}
                  </th>
                  <th>{space === "admin" && !tenant ? "País" : "Ciudad"}</th>
                  <th>Estado</th>
                  <th>Registro</th>
                </tr>
              </thead>
              <tbody>
                {(space === "admin" && !tenant
                  ? data.operators.map((o) => ({
                      id: o.id,
                      name: o.name,
                      detail: `${o.slug}.marketlotto`,
                      place: o.jurisdiction,
                      status: o.status,
                      created_at: o.created_at,
                    }))
                  : data.agencies.map((a) => ({
                      id: a.id,
                      name: a.name,
                      detail: `${data.agencyGames[a.id]?.length || 0} juegos asignados`,
                      place: a.city,
                      status: a.status,
                      created_at: a.created_at,
                    }))
                )
                  .slice(0, 4)
                  .map((row, i) => (
                    <tr key={row.id}>
                      <td>
                        <button
                          className="table-identity"
                          onClick={() =>
                            navigate(
                              space === "admin"
                                ? "operators"
                                : space === "operator"
                                  ? "agencies"
                                  : "catalog",
                            )
                          }
                        >
                          <Avatar name={row.name} index={i} />
                          <span>
                            <strong>{row.name}</strong>
                            <small>{row.detail}</small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <span className="country">
                          <Globe2 size={14} />
                          {row.place}
                        </span>
                      </td>
                      <td>
                        <Badge value={row.status} />
                      </td>
                      <td className="muted">{formatDate(row.created_at)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {!(space === "admin" && !tenant ? data.operators : data.agencies)
            .length && (
            <Empty
              title={
                space === "operator"
                  ? "Tu primera agencia empieza aquí"
                  : "Todavía no hay registros"
              }
            />
          )}
          <div className="panel-footer">
            <span>
              {space === "admin" && !tenant
                ? `${data.operators.length} operadoras registradas`
                : `${data.agencies.length} ${data.agencies.length === 1 ? "agencia" : "agencias"}`}
            </span>
            <span>
              <ShieldCheck size={13} /> Datos separados por espacio
            </span>
          </div>
        </section>
        <section className="panel activity-chart">
          <div className="panel-title">
            <h2>
              {space === "agency"
                ? "Actividad de tu agencia"
                : space === "operator"
                  ? "Actividad de tu operadora"
                  : "Actividad administrativa"}
            </h2>
            <span className="mini-pill">7 días</span>
          </div>
          <div className="chart-number">
            <strong>{daily.reduce((n, x) => n + x.count, 0)}</strong>
            <span>eventos registrados</span>
          </div>
          <div
            className="bar-chart"
            role="img"
            aria-label={`Actividad de los últimos siete días: ${daily.map((d) => `${d.day} ${d.count}`).join(", ")}`}
          >
            <div className="chart-grid">
              <span>{max}</span>
              <span>{Math.round(max / 2)}</span>
              <span>0</span>
            </div>
            <div className="chart-bars">
              {daily.map((d, i) => (
                <div className="bar-column" key={i}>
                  <div className="bar-space">
                    <div
                      className={i === 6 ? "bar today" : "bar"}
                      style={{
                        height: `${Math.max(2, (d.count / max) * 100)}%`,
                      }}
                      title={`${d.count} eventos`}
                    />
                  </div>
                  <span>{d.day}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="chart-caption">
            <span className="chart-legend" /> Actividad real del espacio
          </div>
        </section>
      </div>
      <div className="dashboard-columns main-columns">
        <section className="panel recent-activity">
          <div className="panel-title">
            <h2>Últimos movimientos</h2>
            <button className="text-button" onClick={() => navigate("audit")}>
              {agencyPortal ? "Ver actividad" : "Ver auditoría"}
            </button>
          </div>
          {data.audit.slice(0, 4).map((e) => (
            <div className="activity-row" key={e.id}>
              <span className="activity-icon">
                <Activity size={16} />
              </span>
              <span>
                <strong>{e.action.replaceAll(".", " · ")}</strong>
                <small>
                  {e.actor_name} ·{" "}
                  {new Date(e.occurred_at).toLocaleTimeString("es", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </small>
              </span>
              <Badge value={e.resource_type}>{e.resource_type}</Badge>
            </div>
          ))}
          {!data.audit.length && (
            <Empty title="Todo empieza con tu primer movimiento" />
          )}
        </section>
        <section className="panel reminders">
          <div className="panel-title">
            <h2>Por revisar</h2>
            <FileClock size={18} />
          </div>
          {agencyPortal ? (
            <>
              <button onClick={() => navigate("contracts")}>
                <span className="reminder-icon violet">
                  <FileCheck2 size={20} />
                </span>
                <span>
                  <strong>Contratos pendientes</strong>
                  <small>El proveedor revisa tu documentación</small>
                </span>
                <b>
                  {data.contracts.filter((c) => c.status === "draft").length}
                </b>
              </button>
              <button onClick={() => navigate("support")}>
                <span className="reminder-icon orange">
                  <Headphones size={20} />
                </span>
                <span>
                  <strong>Solicitudes de soporte</strong>
                  <small>Abiertas con el proveedor</small>
                </span>
                <b>{tickets}</b>
              </button>
            </>
          ) : (
            <>
              <button onClick={() => navigate("catalog")}>
                <span className="reminder-icon violet">
                  <Gamepad2 size={20} />
                </span>
                <span>
                  <strong>Publicación de contenido</strong>
                  <small>
                    {data.games.filter((g) => g.status === "review").length}{" "}
                    juegos esperan revisión
                  </small>
                </span>
                <b>{data.games.filter((g) => g.status === "review").length}</b>
              </button>
              <button onClick={() => navigate("contracts")}>
                <span className="reminder-icon orange">
                  <FileCheck2 size={20} />
                </span>
                <span>
                  <strong>Contratos en borrador</strong>
                  <small>Completa la revisión independiente</small>
                </span>
                <b>
                  {data.contracts.filter((c) => c.status === "draft").length}
                </b>
              </button>
            </>
          )}
          <div className="reminder-note">
            {agencyPortal
              ? "Cada acción de tu equipo queda registrada."
              : "Las aprobaciones se registran en la auditoría."}
          </div>
        </section>
      </div>
    </BlurFade>
  );
}
