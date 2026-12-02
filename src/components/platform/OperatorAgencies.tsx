import { useState, type FormEvent } from "react";
import {
  Gamepad2,
  MapPin,
  Plus,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "@/api";
import { formatDate, label } from "@/format";
import { consolePaths } from "@/routes";
import { spaceLink } from "@/spaces";
import type { Agency, PrivateSpace, Workspace } from "@/types";
import { Avatar, Badge, Empty, Fields, Modal } from "./ui";

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

type Dialog =
  | { kind: "create" }
  | { kind: "games"; agency: Agency }
  | { kind: "invite"; agency: Agency }
  | { kind: "status"; agency: Agency };

/** The operator's own network: create agencies, hand them games, invite their people. */
export function OperatorAgencies({
  data,
  onChanged,
  onToast,
  onInviteLink,
}: {
  data: Workspace;
  onChanged: () => Promise<void>;
  onToast: (message: string) => void;
  onInviteLink: (link: string) => void;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [name, setName] = useState(""),
    [slug, setSlug] = useState(""),
    [slugEdited, setSlugEdited] = useState(false),
    [selected, setSelected] = useState<string[]>([]);
  const can = (permission: string) =>
    data.user.permissions.includes(permission);
  const operator = data.operators[0];
  const members = (agency: Agency) =>
    data.users.filter((u) => u.agency_id === agency.id);
  const close = () => {
    if (busy) return;
    setDialog(null);
    setError("");
  };
  const open = (next: Dialog) => {
    setError("");
    setName("");
    setSlug("");
    setSlugEdited(false);
    if (next.kind === "games")
      setSelected(data.agencyGames[next.agency.id] || []);
    setDialog(next);
  };
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
      await onChanged();
      setDialog(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const submitCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => {
      await api("/agencies", "POST", values);
      onToast("Agencia creada. Ya puedes asignarle juegos.");
    });
  };
  const submitGames = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (dialog?.kind !== "games") return;
    const agency = dialog.agency;
    void run(async () => {
      await api(`/agencies/${agency.id}/games`, "PUT", { game_ids: selected });
      onToast(`Juegos de ${agency.name} actualizados.`);
    });
  };
  const submitInvite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (dialog?.kind !== "invite") return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const agency = dialog.agency;
    void run(async () => {
      const result = await api<{ inviteToken: string; level: PrivateSpace }>(
        "/members/invite",
        "POST",
        { ...values, agency_id: agency.id },
      );
      onInviteLink(
        spaceLink(result.level, consolePaths.invite(result.inviteToken)),
      );
    });
  };
  const toggleStatus = () => {
    if (dialog?.kind !== "status") return;
    const agency = dialog.agency;
    const status = agency.status === "active" ? "suspended" : "active";
    void run(async () => {
      await api(`/agencies/${agency.id}`, "PATCH", { status });
      onToast(
        status === "suspended"
          ? `${agency.name} quedó suspendida y sus sesiones se cerraron.`
          : `${agency.name} vuelve a estar activa.`,
      );
    });
  };
  const playable = data.games.filter((g) => g.status === "published");

  return (
    <div className="management-page">
      <div className="page-heading">
        <div>
          <h1>Mis agencias</h1>
          <p>
            Tus puntos de venta. Cada agencia ve solo los juegos que le asignas
            y solo a su propio equipo.
          </p>
        </div>
        <div className="heading-actions">
          {can("agency.write") && (
            <button
              className="button primary"
              onClick={() => open({ kind: "create" })}
            >
              <Plus size={17} /> Nueva agencia
            </button>
          )}
        </div>
      </div>
      {operator?.status !== "active" && (
        <div className="info-strip">
          <ShieldCheck size={17} />
          <p>
            Puedes preparar tus agencias desde ya. Los juegos se podrán abrir
            cuando la plataforma active tu operadora y te conceda derechos.
          </p>
        </div>
      )}
      <section className="panel data-table">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Agencia</th>
                <th>Ciudad</th>
                <th>Juegos</th>
                <th>Equipo</th>
                <th>Estado</th>
                <th>Alta</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.agencies.map((agency, i) => (
                <tr key={agency.id}>
                  <td>
                    <div className="table-identity">
                      <Avatar name={agency.name} index={i} />
                      <span>
                        <strong>
                          {agency.name}
                          {!!agency.sample && (
                            <small className="sample-tag">EJEMPLO</small>
                          )}
                        </strong>
                        <small>{agency.slug}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className="country">
                      <MapPin size={14} />
                      {agency.city}
                    </span>
                  </td>
                  <td>
                    <span className="stack">
                      <strong>
                        {data.agencyGames[agency.id]?.length || 0} de{" "}
                        {playable.length}
                      </strong>
                      <small>juegos asignados</small>
                    </span>
                  </td>
                  <td>
                    <span className="stack">
                      <strong>{members(agency).length}</strong>
                      <small>
                        {members(agency).length === 1 ? "persona" : "personas"}
                      </small>
                    </span>
                  </td>
                  <td>
                    <Badge value={agency.status} />
                  </td>
                  <td className="muted">{formatDate(agency.created_at)}</td>
                  <td>
                    <div className="row-actions">
                      {can("agency.assign") && (
                        <button
                          className="button small secondary"
                          onClick={() => open({ kind: "games", agency })}
                        >
                          <Gamepad2 size={15} /> Juegos
                        </button>
                      )}
                      {can("member.write") && agency.status === "active" && (
                        <button
                          className="button small secondary"
                          onClick={() => open({ kind: "invite", agency })}
                        >
                          <UserPlus size={15} /> Invitar
                        </button>
                      )}
                      {can("agency.write") && (
                        <button
                          className="button small secondary"
                          onClick={() => open({ kind: "status", agency })}
                        >
                          {agency.status === "active"
                            ? "Suspender"
                            : "Reactivar"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.agencies.length && (
          <Empty
            title="Tu primera agencia empieza aquí"
            text="Crea un punto de venta, asígnale juegos e invita a la persona responsable."
            action={
              can("agency.write") ? (
                <button
                  className="button primary"
                  onClick={() => open({ kind: "create" })}
                >
                  <Store size={16} /> Crear agencia
                </button>
              ) : undefined
            }
          />
        )}
      </section>

      {dialog?.kind === "create" && (
        <Modal
          title="Nueva agencia"
          subtitle="Un punto de venta de tu operadora. Podrás asignarle juegos al terminar."
          onClose={close}
        >
          <form className="modal-form" onSubmit={submitCreate}>
            <div className="form-fields">
              <label className="field">
                <span>Nombre de la agencia</span>
                <input
                  name="name"
                  required
                  maxLength={200}
                  placeholder="Ej. Agencia Centro"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Identificador</span>
                <input
                  name="slug"
                  required
                  maxLength={60}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  placeholder="agencia-centro"
                  value={slugEdited ? slug : slugify(name)}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                />
                <small>
                  Minúsculas, números y guiones. Debe ser único en tu operadora.
                </small>
              </label>
            </div>
            <Fields
              fields={[
                { name: "city", label: "Ciudad", placeholder: "Ej. Bogotá" },
                {
                  name: "jurisdiction",
                  label: "País",
                  value: operator?.jurisdiction || "",
                },
                {
                  name: "address",
                  label: "Dirección",
                  required: false,
                  placeholder: "Opcional",
                },
              ]}
            />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={close}
                disabled={busy}
              >
                Cancelar
              </button>
              <button className="button primary" disabled={busy}>
                {busy ? "Creando…" : "Crear agencia"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog?.kind === "games" && (
        <Modal
          title={`Juegos de ${dialog.agency.name}`}
          subtitle="Solo puedes asignar juegos que la plataforma te ha concedido."
          onClose={close}
          wide
        >
          <form className="modal-form" onSubmit={submitGames}>
            {playable.length ? (
              <div className="game-picker">
                {playable.map((game) => (
                  <label key={game.id} className="game-pick">
                    <input
                      type="checkbox"
                      checked={selected.includes(game.id)}
                      onChange={(e) =>
                        setSelected((current) =>
                          e.target.checked
                            ? [...current, game.id]
                            : current.filter((id) => id !== game.id),
                        )
                      }
                    />
                    {game.image && <img src={game.image} alt="" />}
                    <span>
                      <strong>{game.title}</strong>
                      <small>{game.category}</small>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <Empty
                title="Aún no tienes juegos concedidos"
                text="La plataforma te concede juegos cuando tu contrato está aprobado."
              />
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <span className="muted">
                {selected.length} de {playable.length} seleccionados
              </span>
              <button
                type="button"
                className="button secondary"
                onClick={close}
                disabled={busy}
              >
                Cancelar
              </button>
              <button
                className="button primary"
                disabled={busy || !playable.length}
              >
                {busy ? "Guardando…" : "Guardar juegos"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog?.kind === "invite" && (
        <Modal
          title={`Invita al equipo de ${dialog.agency.name}`}
          subtitle="La persona creará su contraseña en el portal de agencias. Solo verá esta agencia."
          onClose={close}
        >
          <form className="modal-form" onSubmit={submitInvite}>
            <Fields
              fields={[
                { name: "name", label: "Nombre" },
                { name: "email", label: "Correo", type: "email" },
                {
                  name: "role",
                  label: "Rol",
                  value: "agency_admin",
                  options: ["agency_admin", "agency_staff"].map((role) => ({
                    value: role,
                    label: label(role),
                  })),
                },
              ]}
            />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={close}
                disabled={busy}
              >
                Cancelar
              </button>
              <button className="button primary" disabled={busy}>
                <Users size={16} /> {busy ? "Creando…" : "Crear invitación"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog?.kind === "status" && (
        <Modal
          title={
            dialog.agency.status === "active"
              ? `Suspender ${dialog.agency.name}`
              : `Reactivar ${dialog.agency.name}`
          }
          subtitle={
            dialog.agency.status === "active"
              ? "Su equipo perderá el acceso de inmediato y la agencia dejará de verse en el marketplace."
              : "Su equipo podrá volver a entrar y la agencia volverá al marketplace."
          }
          onClose={close}
        >
          <div className="modal-form">
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={close}
                disabled={busy}
              >
                Cancelar
              </button>
              <button
                className="button primary"
                disabled={busy}
                onClick={toggleStatus}
              >
                {dialog.agency.status === "active"
                  ? "Suspender agencia"
                  : "Reactivar agencia"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
