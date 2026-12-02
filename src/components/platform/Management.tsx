import { formatDate, label } from "@/format";
import { assignableContracts, contractIncludesToday } from "@/actions";
import { consolePaths } from "@/routes";
import { useState } from "react";
import {
  Plus,
  Download,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Globe2,
  ShieldCheck,
  ExternalLink,
  FileText,
  Users,
  CheckCircle2,
  LockKeyhole,
  MessageSquare,
  Filter,
} from "lucide-react";
import { Badge, Avatar, Empty, SearchBox } from "./ui";
import type { Workspace, Tab, Game } from "@/types";

const headings: Partial<Record<Tab, [string, string]>> = {
  operators: [
    "Operadoras",
    "Las empresas que ofrecen tus juegos y gestionan sus propias agencias.",
  ],
  catalog: [
    "Catálogo de juegos",
    "Contenido original. Nuevas posibilidades para cada operadora.",
  ],
  contracts: [
    "Contratos",
    "El marco de cada relación, con vigencias y revisiones claras.",
  ],
  entitlements: [
    "Derechos de acceso",
    "Cada operadora recibe únicamente el contenido autorizado.",
  ],
  users: [
    "Equipo y permisos",
    "Las personas correctas. El acceso que necesitan.",
  ],
  compliance: [
    "Cumplimiento",
    "Evidencias y autorizaciones para una operación responsable.",
  ],
  invoices: [
    "Facturación B2B",
    "La documentación de tus servicios, siempre organizada.",
  ],
  reports: ["Reportes", "Conoce la composición y el estado de tu ecosistema."],
  support: [
    "Centro de soporte",
    "Conversaciones que mantienen tu operación conectada.",
  ],
  audit: [
    "Registro de auditoría",
    "Cada acción deja una huella. Consulta su trazabilidad.",
  ],
  settings: ["Configuración", "Un espacio que se adapta a tu organización."],
  brands: ["Marcas", "La identidad de tu operadora en un solo lugar."],
};
export function Management({
  tab,
  data,
  search,
  setSearch,
  onAction,
  onGame,
  onExport,
}: {
  tab: Tab;
  data: Workspace;
  search: string;
  setSearch: (value: string) => void;
  onAction: (action: string, id?: string) => void;
  onGame: (game: Game) => void;
  onExport: () => void;
}) {
  const [category, setCategory] = useState("Todos"),
    [status, setStatus] = useState("all"),
    [grid, setGrid] = useState(true),
    [page, setPage] = useState(1),
    [ticketId, setTicketId] = useState("");
  const can = (p: string) => data.user.permissions.includes(p),
    global = data.user.global && !data.tenant;
  const mayGrant = global && can("entitlement.write");
  const grantsNeedContract =
    tab === "entitlements" && mayGrant && !assignableContracts(data).length;
  const canActivate =
    global &&
    can("operator.write") &&
    can("contract.approve") &&
    can("evidence.write");
  const agencyName = (id: string | null) =>
    data.operators.find((a) => a.id === id)?.name ||
    (data.space === "admin" ? "Proveedor global" : "Plataforma");
  const gameName = (id: string) =>
    data.games.find((g) => g.id === id)?.title || id;
  const match = (...v: unknown[]) =>
    v.join(" ").toLocaleLowerCase().includes(search.toLocaleLowerCase());
  const actions: Partial<
    Record<Tab, { permission: string; action: string; label: string }>
  > = {
    operators: {
      permission: "operator.write",
      action: "invite-agency",
      label: "Invitar operadora",
    },
    contracts: {
      permission: "contract.write",
      action: "new-contract",
      label: "Nuevo contrato",
    },
    entitlements: {
      permission: "entitlement.write",
      action: "new-entitlement",
      label: "Conceder acceso",
    },
    users: {
      permission: "member.write",
      action: "invite",
      label: "Invitar miembro",
    },
    compliance: {
      permission: "evidence.write",
      action: "new-evidence",
      label: "Registrar evidencia",
    },
    invoices: {
      permission: "invoice.write",
      action: "new-invoice",
      label: "Nueva factura",
    },
    support: {
      permission: "support.write",
      action: "new-ticket",
      label: "Nuevo ticket",
    },
    brands: {
      permission: "brand.write",
      action: "new-brand",
      label: "Nueva marca",
    },
  };
  const action = actions[tab],
    heading = headings[tab] || ["Tu espacio", ""];
  const games = data.games.filter(
    (g) =>
      match(g.title, g.id, g.tag) &&
      (category === "Todos" || g.category === category) &&
      (status === "all" || g.status === status),
  );
  const agencies = data.operators.filter(
    (a) =>
      match(a.name, a.slug, a.jurisdiction, a.contact) &&
      (status === "all" || a.status === status),
  );
  const pageCount = Math.max(
    1,
    Math.ceil((tab === "catalog" ? games.length : agencies.length) / 12),
  );
  const currentPage = Math.min(page, pageCount);
  const selectedTicket =
    data.tickets.find((t) => t.id === ticketId) ||
    data.tickets.find((t) => match(t.subject));
  return (
    <div className="management-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {data.space === "agency"
              ? "ESPACIO DE AGENCIA"
              : data.space === "operator"
                ? "ESPACIO DE OPERADORA"
                : data.tenant
                  ? "INSPECCIÓN DE OPERADORA"
                  : "CONSOLA DEL PROVEEDOR"}
          </span>
          <h1>
            {heading[0]}
            <span className="blue-dot">.</span>
          </h1>
          <p>{heading[1]}</p>
        </div>
        <div className="heading-actions">
          {tab === "reports" && (
            <button className="button secondary" onClick={onExport}>
              <Download size={16} /> Exportar CSV
            </button>
          )}
          {action &&
            !grantsNeedContract &&
            can(action.permission) &&
            (![
              "operators",
              "contracts",
              "entitlements",
              "invoices",
              "compliance",
            ].includes(tab) ||
              global) && (
              <button
                className="button primary"
                onClick={() => onAction(action.action)}
              >
                <Plus size={17} />
                {action.label}
              </button>
            )}
        </div>
      </div>
      {tab === "catalog" && (
        <>
          <div className="catalog-intro">
            <div>
              <span className="eyebrow">DISEÑADOS PARA CONECTAR</span>
              <h2>Originales por naturaleza.</h2>
              <p>
                {data.games.length} títulos. Una identidad propia en cada
                experiencia.
              </p>
              <span>
                <ShieldCheck size={15} /> VLT Originals · Importados del
                catálogo local
              </span>
            </div>
            <div className="catalog-collage">
              <img src="/catalog/koi-dorado.webp" alt="Koi Dorado" />
              <img src="/catalog/dragon-jade.png" alt="Dragón de Jade" />
              <img src="/catalog/noche-catrinas.png" alt="Noche de Catrinas" />
            </div>
          </div>
          <div className="catalog-tabs">
            {["Todos", "Slots", "Ruleta", "Animales", "Virtuales"].map((c) => (
              <button
                className={category === c ? "active" : ""}
                onClick={() => {
                  setCategory(c);
                  setPage(1);
                }}
                key={c}
              >
                {c}
                <span>
                  {c === "Todos"
                    ? data.games.length
                    : data.games.filter((g) => g.category === c).length}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {[
        "catalog",
        "operators",
        "contracts",
        "entitlements",
        "users",
        "compliance",
        "invoices",
        "audit",
        "support",
        "brands",
      ].includes(tab) && (
        <div className="table-toolbar">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder={`Buscar ${tab === "catalog" ? "juegos" : tab === "operators" ? "operadora, país o responsable" : "registros"}…`}
          />
          <div className="toolbar-right">
            {["catalog", "operators"].includes(tab) && (
              <label className="filter-select">
                <Filter size={15} />
                <select
                  aria-label="Filtrar por estado"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">Todos los estados</option>
                  {(tab === "catalog"
                    ? ["review", "published"]
                    : [
                        "requested",
                        "review",
                        "approved",
                        "reserved",
                        "configured",
                        "active",
                        "suspended",
                        "closed",
                      ]
                  ).map((s) => (
                    <option key={s} value={s}>
                      {label(s)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {tab === "catalog" && (
              <div className="view-toggle">
                <button
                  aria-label="Vista de tarjetas"
                  className={grid ? "active" : ""}
                  onClick={() => setGrid(true)}
                >
                  <LayoutGrid size={17} />
                </button>
                <button
                  aria-label="Vista de lista"
                  className={!grid ? "active" : ""}
                  onClick={() => setGrid(false)}
                >
                  <List size={17} />
                </button>
              </div>
            )}
            <span className="records-count">
              {tab === "catalog"
                ? games.length
                : tab === "operators"
                  ? agencies.length
                  : "Registros"}{" "}
              {["catalog", "operators"].includes(tab) ? "resultados" : ""}
            </span>
          </div>
        </div>
      )}
      {tab === "catalog" && (
        <>
          {!games.length ? (
            <Empty
              title="No encontramos juegos"
              text={
                data.tenant
                  ? "Todavía no tienes contenido concedido o no coincide con tus filtros."
                  : "Prueba con otro nombre, categoría o estado."
              }
            />
          ) : grid ? (
            <div className="game-grid">
              {games
                .slice((currentPage - 1) * 12, currentPage * 12)
                .map((g) => (
                  <button
                    key={g.id}
                    className="catalog-game"
                    onClick={() => onGame(g)}
                  >
                    <div
                      className="catalog-art"
                      style={{ background: g.background }}
                    >
                      {g.image ? (
                        <img src={g.image} alt="" loading="lazy" />
                      ) : (
                        <span className="game-fallback">
                          {g.cover[0] || Object.values(g.symbols)[0]?.g || "✦"}
                        </span>
                      )}
                      <span className="game-category">{g.category}</span>
                      <span className="game-open">
                        <ExternalLink size={18} />
                      </span>
                    </div>
                    <div className="catalog-game-body">
                      <div>
                        <h3>{g.title}</h3>
                        <Badge value={g.status} />
                      </div>
                      <p>{g.tag}</p>
                      <footer>
                        <span>VLT Originals</span>
                        <span>
                          {g.versions.find((v) => v.status === "published")
                            ?.version || "1.0.0"}{" "}
                          <span className="muted">· versión</span>
                        </span>
                      </footer>
                    </div>
                  </button>
                ))}
            </div>
          ) : (
            <Table
              columns={["Juego", "Categoría", "Mecánica", "Estado", "Versión"]}
              rows={games
                .slice((currentPage - 1) * 12, currentPage * 12)
                .map((g) => (
                  <tr key={g.id}>
                    <td>
                      <button
                        className="table-identity"
                        onClick={() => onGame(g)}
                      >
                        {g.image ? (
                          <img className="table-thumb" src={g.image} alt="" />
                        ) : (
                          <Avatar name={g.title} />
                        )}
                        <span>
                          <strong>{g.title}</strong>
                          <small>{g.id}</small>
                        </span>
                      </button>
                    </td>
                    <td>{g.category}</td>
                    <td>{g.tag}</td>
                    <td>
                      <Badge value={g.status} />
                    </td>
                    <td>{g.versions[0]?.version}</td>
                  </tr>
                ))}
            />
          )}
          <Pagination page={currentPage} count={pageCount} onChange={setPage} />
          <div className="info-strip">
            <ShieldCheck size={17} />
            <p>
              El contenido en revisión requiere validar los derechos de
              distribución antes de su publicación y demostración.
            </p>
          </div>
        </>
      )}
      {tab === "operators" && (
        <>
          <Table
            columns={[
              "Operadora",
              "Responsable",
              "País",
              "Estado del espacio",
              "Alta",
              "",
            ]}
            rows={agencies
              .slice((currentPage - 1) * 12, currentPage * 12)
              .map((a, i) => (
                <tr key={a.id}>
                  <td>
                    <div className="table-identity">
                      <Avatar name={a.name} index={i} />
                      <span>
                        <strong>
                          {a.name}
                          {!!a.sample && (
                            <small className="sample-tag">EJEMPLO</small>
                          )}
                        </strong>
                        <small>{a.slug}.marketlotto</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className="stack">
                      <strong>{a.contact}</strong>
                      <small>{a.email}</small>
                    </span>
                  </td>
                  <td>
                    <span className="country">
                      <Globe2 size={14} />
                      {a.jurisdiction}
                    </span>
                  </td>
                  <td>
                    <Badge value={a.status} />
                  </td>
                  <td className="muted">{formatDate(a.created_at)}</td>
                  <td>
                    {global &&
                      (can("operator.write") || can("operator.suspend")) &&
                      a.status !== "closed" && (
                        <button
                          className="button small secondary"
                          onClick={() => onAction("operator-status", a.id)}
                        >
                          Gestionar
                        </button>
                      )}
                  </td>
                </tr>
              ))}
          />
          <Pagination page={currentPage} count={pageCount} onChange={setPage} />
          <div className="agency-process">
            <h3>El alta de una operadora, paso a paso</h3>
            <div>
              {[
                "Solicitud",
                "Evaluación",
                "Aprobación",
                "Reserva",
                "Configuración",
                "Demo activa",
              ].map((s, i) => (
                <span key={s}>
                  <b>{i + 1}</b>
                  {s}
                </span>
              ))}
            </div>
            <p>
              La activación requiere contrato vigente y evidencia de
              cumplimiento aprobada.
            </p>
          </div>
        </>
      )}
      {tab === "contracts" && (
        <Table
          columns={["Contrato", "Operadora", "Vigencia", "Estado", "Revisión"]}
          rows={data.contracts
            .filter((c) => match(c.reference, agencyName(c.tenant_id)))
            .map((c) => {
              const operator = data.operators.find((a) => a.id === c.tenant_id);
              const activationAvailable =
                canActivate &&
                operator &&
                !["active", "closed"].includes(operator.status) &&
                ["draft", "approved"].includes(c.status) &&
                contractIncludesToday(c);
              return (
                <tr key={c.id}>
                  <td>
                    <span className="table-identity">
                      <span className="document-icon">
                        <FileText size={18} />
                      </span>
                      <span>
                        <strong>{c.reference}</strong>
                        <small title={c.notes}>
                          {c.notes.slice(0, 50) ||
                            "Acuerdo de distribución B2B"}
                        </small>
                      </span>
                    </span>
                  </td>
                  <td>{agencyName(c.tenant_id)}</td>
                  <td>
                    <span className="stack">
                      <strong>{formatDate(c.starts_at)}</strong>
                      <small>hasta {formatDate(c.ends_at)}</small>
                    </span>
                  </td>
                  <td>
                    <Badge value={c.status} />
                  </td>
                  <td>
                    {activationAvailable ? (
                      <button
                        className="button secondary small"
                        onClick={() => onAction("approve-and-activate", c.id)}
                      >
                        {c.status === "draft"
                          ? "Aprobar y activar"
                          : "Activar operadora"}
                      </button>
                    ) : global &&
                      can("contract.approve") &&
                      c.status === "draft" ? (
                      <button
                        className="button secondary small"
                        onClick={() => onAction("review-contract", c.id)}
                      >
                        Revisar contrato
                      </button>
                    ) : (
                      <span className="muted">
                        {c.status === "draft"
                          ? "Revisor independiente"
                          : "Revisión registrada"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
        />
      )}
      {tab === "entitlements" && (
        <>
          {mayGrant && (
            <div className="info-strip">
              <FileText size={18} aria-hidden="true" />
              <p>
                {grantsNeedContract
                  ? "Necesitas un contrato aprobado y vigente para asignar juegos."
                  : "Si el contrato de una operadora está en borrador, puedes aprobarlo desde Contratos."}{" "}
                <a className="text-button" href={consolePaths.app("contracts")}>
                  Ir a Contratos
                </a>
              </p>
            </div>
          )}
          <Table
            columns={[
              "Juego",
              "Operadora",
              "Contrato",
              "Vigencia",
              "Estado",
              "",
            ]}
            rows={data.entitlements
              .filter((e) =>
                match(gameName(e.game_id), agencyName(e.tenant_id)),
              )
              .map((e) => (
                <tr key={e.id}>
                  <td>
                    <strong>{gameName(e.game_id)}</strong>
                  </td>
                  <td>{agencyName(e.tenant_id)}</td>
                  <td>
                    {
                      data.contracts.find((c) => c.id === e.contract_id)
                        ?.reference
                    }
                  </td>
                  <td>{formatDate(e.valid_to)}</td>
                  <td>
                    <Badge
                      value={
                        e.status === "active" &&
                        e.valid_to < new Date().toISOString().slice(0, 10)
                          ? "closed"
                          : e.status
                      }
                    >
                      {e.status === "active" &&
                      e.valid_to < new Date().toISOString().slice(0, 10)
                        ? "Vencido"
                        : undefined}
                    </Badge>
                  </td>
                  <td>
                    {can("entitlement.write") && e.status === "active" && (
                      <button
                        className="text-button danger"
                        onClick={() => onAction("revoke-entitlement", e.id)}
                      >
                        Revocar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          />
          <div className="info-strip">
            <LockKeyhole size={18} />
            <p>
              Los derechos vencidos, revocados o asociados a contratos no
              vigentes no habilitan acceso al juego.
            </p>
          </div>
        </>
      )}
      {tab === "users" && (
        <>
          <Table
            columns={["Miembro", "Espacio", "Rol", "Estado", ""]}
            rows={data.users
              .filter((u) => match(u.name, u.email, label(u.role)))
              .map((u, i) => (
                <tr key={u.id}>
                  <td>
                    <div className="table-identity">
                      <Avatar name={u.name} index={i} />
                      <span>
                        <strong>
                          {u.name}
                          {u.id === data.user.id && (
                            <small className="sample-tag">TÚ</small>
                          )}
                        </strong>
                        <small>{u.email}</small>
                      </span>
                    </div>
                  </td>
                  <td>{agencyName(u.tenant_id)}</td>
                  <td>{label(u.role)}</td>
                  <td>
                    <Badge value={u.status} />
                  </td>
                  <td>
                    {can("member.write") &&
                      u.id !== data.user.id &&
                      u.status !== "suspended" && (
                        <button
                          className="text-button danger"
                          onClick={() => onAction("suspend-member", u.id)}
                        >
                          Suspender
                        </button>
                      )}
                  </td>
                </tr>
              ))}
          />
          <div className="info-strip">
            <Users size={18} />
            <p>
              Las invitaciones duran 48 horas. Cada miembro configura su
              contraseña al aceptar.
            </p>
          </div>
        </>
      )}
      {tab === "compliance" && (
        <>
          <div className="compliance-banner">
            <ShieldCheck size={33} />
            <div>
              <h3>La confianza también se construye.</h3>
              <p>
                Registra referencias de documentos verificados, su alcance y
                fecha de vencimiento. La plataforma no acredita licencias por sí
                misma.
              </p>
            </div>
          </div>
          <Table
            columns={[
              "Evidencia",
              "Alcance",
              "Jurisdicción",
              "Vencimiento",
              "Estado",
            ]}
            rows={data.evidence
              .filter((e) => match(e.title, e.reference, e.jurisdiction))
              .map((e) => (
                <tr key={e.id}>
                  <td>
                    <span className="stack">
                      <strong>{e.title}</strong>
                      <small>{e.reference}</small>
                    </span>
                  </td>
                  <td>{agencyName(e.tenant_id)}</td>
                  <td>{e.jurisdiction}</td>
                  <td>{formatDate(e.expires_at)}</td>
                  <td>
                    <Badge
                      value={
                        e.expires_at < new Date().toISOString().slice(0, 10)
                          ? "closed"
                          : e.status
                      }
                    />
                  </td>
                </tr>
              ))}
          />
        </>
      )}
      {tab === "invoices" && (
        <>
          <div className="billing-summary">
            <div>
              <span>Pendiente de pago</span>
              <strong>
                {new Intl.NumberFormat("es", {
                  style: "currency",
                  currency: "USD",
                }).format(
                  data.invoices
                    .filter(
                      (i) => i.status === "pending" && i.currency === "USD",
                    )
                    .reduce((a, i) => a + i.total_cents / 100, 0),
                )}
                <small>USD · servicios B2B</small>
              </strong>
            </div>
            <div>
              <span>Facturas emitidas</span>
              <strong>
                {data.invoices.length}
                <small>Documentación de servicios</small>
              </strong>
            </div>
            <div>
              <span>Facturas pagadas</span>
              <strong>
                {data.invoices.filter((i) => i.status === "paid").length}
                <small>Conciliación documental</small>
              </strong>
            </div>
          </div>
          <Table
            columns={[
              "Factura",
              "Operadora",
              "Importe",
              "Vencimiento",
              "Estado",
              "",
            ]}
            rows={data.invoices
              .filter((i) => match(i.number, agencyName(i.tenant_id)))
              .map((i) => (
                <tr key={i.id}>
                  <td>
                    <strong>{i.number}</strong>
                  </td>
                  <td>{agencyName(i.tenant_id)}</td>
                  <td>
                    {new Intl.NumberFormat("es", {
                      style: "currency",
                      currency: i.currency,
                    }).format(i.total_cents / 100)}
                  </td>
                  <td>{formatDate(i.due_at)}</td>
                  <td>
                    <Badge value={i.status} />
                  </td>
                  <td>
                    {can("invoice.write") && i.status === "pending" && (
                      <button
                        className="text-button"
                        onClick={() => onAction("pay-invoice", i.id)}
                      >
                        Registrar pago
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          />
        </>
      )}
      {tab === "reports" && (
        <div className="reports-grid">
          <section className="panel">
            <div className="panel-title">
              <h2>Composición del catálogo</h2>
              <GamepadChart />
            </div>
            <div className="category-chart">
              {["Slots", "Ruleta", "Animales", "Virtuales"].map((c, i) => {
                const n = data.games.filter((g) => g.category === c).length;
                return (
                  <div className={`category-bar cat-${i}`} key={c}>
                    <span>{c}</span>
                    <div>
                      <span
                        style={{
                          width: `${Math.max(2, (n / Math.max(1, data.games.length)) * 100)}%`,
                        }}
                      />
                    </div>
                    <strong>{n}</strong>
                  </div>
                );
              })}
            </div>
            <div className="panel-footer">
              {data.games.length} juegos en este alcance
            </div>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>Estado de las agencias</h2>
              <BuildingChart />
            </div>
            <div className="state-breakdown">
              {[
                "requested",
                "review",
                "approved",
                "reserved",
                "configured",
                "active",
                "suspended",
                "closed",
              ].map((s) => (
                <div key={s}>
                  <Badge value={s} />
                  <strong>
                    {data.operators.filter((a) => a.status === s).length}
                  </strong>
                </div>
              ))}
            </div>
          </section>
          <section className="panel report-export">
            <Download size={29} />
            <h2>Tu información, lista para analizar</h2>
            <p>
              Descarga el inventario de agencias y su cobertura contractual. La
              exportación respeta el espacio autorizado y se registra en la
              auditoría.
            </p>
            <button className="button primary" onClick={onExport}>
              <Download size={17} /> Descargar reporte CSV
            </button>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>Resumen de cobertura</h2>
              <ShieldCheck size={19} />
            </div>
            <div className="coverage-list">
              <div>
                <span>Contratos aprobados</span>
                <strong>
                  {data.contracts.filter((c) => c.status === "approved").length}
                </strong>
              </div>
              <div>
                <span>Derechos activos y vigentes</span>
                <strong>
                  {
                    data.entitlements.filter(
                      (e) =>
                        e.status === "active" &&
                        e.valid_from <= new Date().toISOString().slice(0, 10) &&
                        e.valid_to >= new Date().toISOString().slice(0, 10) &&
                        data.contracts.some(
                          (c) =>
                            c.id === e.contract_id &&
                            c.status === "approved" &&
                            c.starts_at <=
                              new Date().toISOString().slice(0, 10) &&
                            c.ends_at >= new Date().toISOString().slice(0, 10),
                        ),
                    ).length
                  }
                </strong>
              </div>
              <div>
                <span>Usuarios activos</span>
                <strong>
                  {data.users.filter((u) => u.status === "active").length} /{" "}
                  {data.users.length}
                </strong>
              </div>
              <div>
                <span>Eventos de auditoría visibles</span>
                <strong>{data.audit.length}</strong>
              </div>
            </div>
          </section>
        </div>
      )}
      {tab === "support" && (
        <div className="support-layout">
          <section className="panel ticket-list">
            {data.tickets
              .filter((t) => match(t.subject, agencyName(t.tenant_id)))
              .map((t) => (
                <button
                  className={selectedTicket?.id === t.id ? "active" : ""}
                  onClick={() => setTicketId(t.id)}
                  key={t.id}
                >
                  <div>
                    <Badge value={t.priority} />
                    <small>#{t.id.slice(0, 6)}</small>
                  </div>
                  <h3>{t.subject}</h3>
                  <p>{agencyName(t.tenant_id)}</p>
                  <footer>
                    <Badge value={t.status} />
                    <small>{formatDate(t.updated_at)}</small>
                  </footer>
                </button>
              ))}
            {!data.tickets.filter((t) => match(t.subject)).length && (
              <Empty
                title="Tu bandeja está al día"
                text="Crea un ticket cuando necesites ayuda."
              />
            )}
          </section>
          <section className="panel ticket-conversation">
            {selectedTicket ? (
              <>
                <div className="panel-title">
                  <div>
                    <span className="eyebrow">
                      #{selectedTicket.id.slice(0, 8)}
                    </span>
                    <h2>{selectedTicket.subject}</h2>
                    <p>{agencyName(selectedTicket.tenant_id)}</p>
                  </div>
                  <Badge value={selectedTicket.status} />
                </div>
                <div className="messages">
                  {selectedTicket.messages.map((m) => (
                    <article key={m.id}>
                      <Avatar name={m.author_name || "Equipo"} />
                      <div>
                        <strong>{m.author_name}</strong>
                        <small>{formatDate(m.created_at)}</small>
                        <p>{m.body}</p>
                      </div>
                    </article>
                  ))}
                </div>
                {can("support.write") && (
                  <button
                    className="button primary"
                    onClick={() => onAction("reply-ticket", selectedTicket.id)}
                  >
                    <MessageSquare size={17} /> Responder o actualizar
                  </button>
                )}
              </>
            ) : (
              <Empty
                title="Una conversación a la vez"
                text="Selecciona un ticket para consultar su historial."
              />
            )}
          </section>
        </div>
      )}
      {tab === "audit" && (
        <>
          <Table
            columns={["Evento", "Responsable", "Alcance", "Detalle", "Fecha"]}
            rows={data.audit
              .filter((e) =>
                match(e.action, e.actor_name, e.detail, e.resource_id),
              )
              .map((e) => (
                <tr key={e.id}>
                  <td>
                    <span className="stack">
                      <strong className="mono event-name">{e.action}</strong>
                      <small title={e.correlation_id}>
                        {e.resource_type} · {e.resource_id.slice(0, 13)}
                      </small>
                    </span>
                  </td>
                  <td>{e.actor_name}</td>
                  <td>{agencyName(e.tenant_id)}</td>
                  <td className="audit-detail" title={e.detail}>
                    {e.detail || "Acción registrada"}
                  </td>
                  <td>
                    <span className="stack">
                      <strong>{formatDate(e.occurred_at)}</strong>
                      <small>
                        {new Date(e.occurred_at).toLocaleTimeString("es")}
                      </small>
                    </span>
                  </td>
                </tr>
              ))}
          />
          <div className="info-strip">
            <ShieldCheck size={17} />
            <p>
              Registro de solo lectura. Se muestran los últimos 150 eventos
              autorizados; no se permite editarlos desde la plataforma.
            </p>
          </div>
        </>
      )}
      {tab === "brands" && (
        <div className="brand-grid">
          {data.brands
            .filter((b) => match(b.name))
            .map((b) => (
              <article className="panel brand-card" key={b.id}>
                <span className="brand-logo" style={{ background: b.color }}>
                  {b.name[0]}
                </span>
                <h3>{b.name}</h3>
                <p>{agencyName(b.tenant_id)}</p>
                <Badge value="active" />
              </article>
            ))}
          {!data.brands.length && (
            <Empty
              title="Tu identidad empieza aquí"
              text="Crea una marca para organizar el contenido de tu agencia."
            />
          )}
        </div>
      )}
      {tab === "settings" && (
        <div className="settings-grid">
          <section className="panel settings-card">
            <span className="settings-icon">
              <SlidersHorizontal size={24} />
            </span>
            <h2>Identidad y preferencias</h2>
            <p>
              Personaliza el nombre, el idioma y la zona horaria de este
              espacio.
            </p>
            <dl>
              <div>
                <dt>Nombre</dt>
                <dd>{data.settings.company || "Market Lotto"}</dd>
              </div>
              <div>
                <dt>Idioma de los registros</dt>
                <dd>{data.settings.locale === "en" ? "Inglés" : "Español"}</dd>
              </div>
              <div>
                <dt>Zona horaria preferida</dt>
                <dd>{data.settings.timezone || "America/Caracas"}</dd>
              </div>
            </dl>
            {can("settings.write") && (
              <button
                className="button secondary"
                onClick={() => onAction("settings")}
              >
                Editar preferencias
              </button>
            )}
          </section>
          <section className="panel settings-card">
            <span className="settings-icon">
              <ShieldCheck size={24} />
            </span>
            <h2>Seguridad de tu cuenta</h2>
            <p>
              Accede a tu cuenta con correo y contraseña. Puedes cerrar tus
              sesiones cuando lo necesites.
            </p>
            <dl>
              <div>
                <dt>Correo</dt>
                <dd>{data.user.email}</dd>
              </div>
              <div>
                <dt>Rol</dt>
                <dd>{label(data.user.role)}</dd>
              </div>
              <div>
                <dt>Método de acceso</dt>
                <dd className="security-ok">
                  <CheckCircle2 size={16} /> Correo y contraseña
                </dd>
              </div>
            </dl>
            <button
              className="button secondary"
              onClick={() => onAction("revoke-sessions")}
            >
              Cerrar todas mis sesiones
            </button>
          </section>
          <section className="panel settings-card settings-wide">
            <span className="mini-pill">ENTORNO LOCAL</span>
            <h2>Preparado para construir contigo.</h2>
            <p>
              Este entorno utiliza datos de ejemplo identificados y un catálogo
              importado de VLT. La facturación corresponde a servicios B2B. Las
              demostraciones no usan dinero, depósitos, retiros ni premios
              canjeables.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
function Table({
  columns,
  rows,
}: {
  columns: string[];
  rows: React.ReactNode[];
}) {
  return (
    <section className="panel data-table">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={i}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
      {!rows.length && <Empty />}
    </section>
  );
}
function Pagination({
  page,
  count,
  onChange,
}: {
  page: number;
  count: number;
  onChange: (page: number) => void;
}) {
  return (
    <div className="pagination">
      <span>
        Página {page} de {count}
      </span>
      <div>
        <button
          className="button secondary small"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Anterior
        </button>
        <button
          className="button secondary small"
          disabled={page >= count}
          onClick={() => onChange(page + 1)}
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
function GamepadChart() {
  return <LayoutGrid size={18} />;
}
function BuildingChart() {
  return <Globe2 size={18} />;
}
