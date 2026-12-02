import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Gamepad2,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  Store,
} from "lucide-react";
import { api } from "@/api";
import { formatDate, initials } from "@/format";
import type { Game, PublicAgency, PublicOperator } from "@/types";
import { marketPaths } from "@/routes";
import { agencyColor, statusLabels } from "./agencies";

interface OperatorProfile {
  operator: PublicOperator;
  games: Game[];
  agencies: PublicAgency[];
}
interface AgencyProfile {
  operator: PublicOperator;
  agency: PublicAgency;
  games: Game[];
}

/** Loads one public profile; `key` changes start a fresh load. */
function useProfile<T>(path: string) {
  const [state, setState] = useState<{
    path: string;
    data: T | null;
    error: string;
  }>({ path: "", data: null, error: "" });
  useEffect(() => {
    let active = true;
    api<T>(path)
      .then((data) => {
        if (active) setState({ path, data, error: "" });
      })
      .catch((e) => {
        if (active) setState({ path, data: null, error: (e as Error).message });
      });
    return () => {
      active = false;
    };
  }, [path]);
  return state.path === path ? state : null;
}

function useTitle(name?: string) {
  useEffect(() => {
    document.title = name ? `${name} · Market Lotto` : "Market Lotto";
    return () => {
      document.title = "Market Lotto";
    };
  }, [name]);
}

function GameGrid({
  games,
  onGame,
}: {
  games: Game[];
  onGame: (game: Game) => void;
}) {
  return (
    <div className="game-grid">
      {games.map((g) => (
        <button className="catalog-game" key={g.id} onClick={() => onGame(g)}>
          <div className="catalog-art" style={{ background: g.background }}>
            {g.image && <img src={g.image} alt="" loading="lazy" />}
            <span className="game-category">{g.category}</span>
            <span className="lp-game-open" aria-hidden="true">
              Ver ficha <ArrowUpRight size={16} />
            </span>
          </div>
          <div className="catalog-game-body">
            <h3>{g.title}</h3>
            <p>{g.tag}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

function Loading({ back }: { back: ReactNode }) {
  return (
    <section className="ag-page">
      {back}
      <div className="market-loading" role="status">
        <LoaderCircle className="spin" size={25} /> Cargando…
      </div>
    </section>
  );
}

function Missing({
  back,
  title,
  error,
}: {
  back: ReactNode;
  title: string;
  error: string;
}) {
  return (
    <section className="ag-page ag-missing">
      {back}
      <h1>{title}</h1>
      <p>
        {error ||
          "Puede que el enlace esté mal escrito o que ya no forme parte de la red."}
      </p>
      <a className="button primary" href="#public-agencies">
        Ver todas las operadoras
      </a>
    </section>
  );
}

const disclaimer = (
  <p className="ag-disclaimer">
    <ShieldCheck size={16} aria-hidden="true" />
    El estado mostrado corresponde al registro en la plataforma. No constituye
    una certificación ni una autorización de operación.
  </p>
);

/** Public profile of an operator: its games and the agencies that offer them. */
export function OperatorPage({
  slug,
  onGame,
}: {
  slug: string;
  onGame: (game: Game) => void;
}) {
  const profile = useProfile<OperatorProfile>(`/operators/${slug}`);
  useTitle(profile?.data?.operator.name);
  const back = (
    <a className="ag-back" href="#public-agencies">
      <ArrowLeft size={16} aria-hidden="true" /> Operadoras de la red
    </a>
  );
  if (!profile) return <Loading back={back} />;
  if (!profile.data)
    return (
      <Missing
        back={back}
        title="No encontramos esta operadora"
        error={profile.error}
      />
    );
  const { operator, games, agencies } = profile.data;
  const accent = {
    "--agency-accent": agencyColor(operator.slug),
  } as CSSProperties;
  return (
    <>
      <section className="ag-hero" style={accent} aria-labelledby="ag-name">
        <div className="ag-hero-inner">
          {back}
          <div className="ag-identity">
            <span className="ag-mark" aria-hidden="true">
              {initials(operator.name)}
            </span>
            <div>
              <h1 id="ag-name">{operator.name}</h1>
              <p className="ag-meta">
                <span>
                  <MapPin size={16} aria-hidden="true" />
                  {operator.jurisdiction}
                </span>
                <span className="ag-status">
                  {statusLabels[operator.status] || operator.status}
                </span>
                {!!operator.sample && (
                  <span className="lp-sample">Ejemplo</span>
                )}
              </p>
            </div>
          </div>
          <dl className="ag-facts">
            <div>
              <dt>Operadora</dt>
              <dd>marketlotto / {operator.slug}</dd>
            </div>
            <div>
              <dt>Agencias</dt>
              <dd className="ag-count">{agencies.length}</dd>
            </div>
            <div>
              <dt>Juegos disponibles</dt>
              <dd className="ag-count">{games.length}</dd>
            </div>
          </dl>
        </div>
      </section>
      {!!operator.sample && (
        <p className="ag-sample-note">
          Esta es una operadora de ejemplo: sus datos son de demostración y no
          corresponden a una empresa real.
        </p>
      )}
      <section className="ag-others" aria-labelledby="ag-agencies-title">
        <div className="lp-section-head">
          <h2 id="ag-agencies-title">Sus agencias</h2>
          <p>Los puntos de venta donde puedes encontrar sus juegos.</p>
        </div>
        {agencies.length ? (
          <ul className="lp-agencies">
            {agencies.map((agency) => (
              <li
                className="lp-agency"
                key={agency.slug}
                style={
                  {
                    "--agency-accent": agencyColor(agency.slug),
                  } as CSSProperties
                }
              >
                <span className="lp-agency-mark" aria-hidden="true">
                  {initials(agency.name)}
                </span>
                <div className="lp-agency-main">
                  <h3>{agency.name}</h3>
                  <p>
                    <MapPin size={14} aria-hidden="true" />
                    {agency.city}
                    <span aria-hidden="true">·</span>
                    {agency.jurisdiction}
                    {!!agency.sample && (
                      <span className="lp-sample">Ejemplo</span>
                    )}
                  </p>
                </div>
                <p className="lp-agency-catalog">
                  <Gamepad2 size={16} aria-hidden="true" />
                  {agency.games_count > 0
                    ? `${agency.games_count} ${agency.games_count === 1 ? "juego" : "juegos"}`
                    : "Sin juegos asignados aún"}
                </p>
                <a
                  className="lp-agency-open"
                  href={marketPaths.agency(operator.slug, agency.slug)}
                >
                  Ver agencia <ArrowRight size={15} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <div className="ag-empty">
            <Store size={28} aria-hidden="true" />
            <div>
              <h3>Todavía no tiene agencias publicadas</h3>
              <p>
                Cuando la operadora abra sus puntos de venta, aparecerán aquí.
              </p>
            </div>
          </div>
        )}
      </section>
      <section className="ag-games" aria-labelledby="ag-games-title">
        <div className="lp-section-head">
          <h2 id="ag-games-title">Juegos de esta operadora</h2>
          <p>
            Los juegos aparecen cuando la operadora tiene su contrato aprobado y
            sus derechos de acceso vigentes.
          </p>
        </div>
        {games.length ? (
          <GameGrid games={games} onGame={onGame} />
        ) : (
          <div className="ag-empty">
            <Gamepad2 size={28} aria-hidden="true" />
            <div>
              <h3>Todavía no tiene juegos habilitados</h3>
              <p>
                Mientras tanto, puedes conocer los juegos de VLT Originals que
                llegarán a la red.
              </p>
            </div>
            <a className="button secondary" href="#public-catalog">
              Ver el catálogo completo
            </a>
          </div>
        )}
        {disclaimer}
      </section>
    </>
  );
}

/** Public profile of one agency: where it is, its operator and its games. */
export function PublicAgencyPage({
  operator,
  slug,
  onGame,
}: {
  operator: string;
  slug: string;
  onGame: (game: Game) => void;
}) {
  const profile = useProfile<AgencyProfile>(
    `/operators/${operator}/agencies/${slug}`,
  );
  useTitle(profile?.data?.agency.name);
  const back = (
    <a className="ag-back" href={marketPaths.operator(operator)}>
      <ArrowLeft size={16} aria-hidden="true" />{" "}
      {profile?.data?.operator.name || "Volver a la operadora"}
    </a>
  );
  if (!profile) return <Loading back={back} />;
  if (!profile.data)
    return (
      <Missing
        back={back}
        title="No encontramos esta agencia"
        error={profile.error}
      />
    );
  const { agency, games } = profile.data;
  const accent = {
    "--agency-accent": agencyColor(agency.slug),
  } as CSSProperties;
  return (
    <>
      <section className="ag-hero" style={accent} aria-labelledby="ag-name">
        <div className="ag-hero-inner">
          {back}
          <div className="ag-identity">
            <span className="ag-mark" aria-hidden="true">
              {initials(agency.name)}
            </span>
            <div>
              <h1 id="ag-name">{agency.name}</h1>
              <p className="ag-meta">
                <span>
                  <MapPin size={16} aria-hidden="true" />
                  {agency.city} · {agency.jurisdiction}
                </span>
                <span className="ag-status">
                  <Building2 size={14} aria-hidden="true" />{" "}
                  {profile.data.operator.name}
                </span>
                {!!agency.sample && <span className="lp-sample">Ejemplo</span>}
              </p>
            </div>
          </div>
          <dl className="ag-facts">
            <div>
              <dt>Dirección</dt>
              <dd>{agency.address || "Consulta a la operadora"}</dd>
            </div>
            <div>
              <dt>En Market Lotto desde</dt>
              <dd>{formatDate(agency.created_at)}</dd>
            </div>
            <div>
              <dt>Juegos disponibles</dt>
              <dd className="ag-count">{games.length}</dd>
            </div>
          </dl>
        </div>
      </section>
      {!!agency.sample && (
        <p className="ag-sample-note">
          Esta es una agencia de ejemplo: sus datos son de demostración y no
          corresponden a un local real.
        </p>
      )}
      <section className="ag-games" aria-labelledby="ag-games-title">
        <div className="lp-section-head">
          <h2 id="ag-games-title">Juegos en esta agencia</h2>
          <p>Los juegos que su operadora le ha asignado.</p>
        </div>
        {games.length ? (
          <GameGrid games={games} onGame={onGame} />
        ) : (
          <div className="ag-empty">
            <Gamepad2 size={28} aria-hidden="true" />
            <div>
              <h3>Todavía no tiene juegos asignados</h3>
              <p>Su operadora decide qué juegos ofrece cada agencia.</p>
            </div>
            <a className="button secondary" href="#public-catalog">
              Ver el catálogo completo
            </a>
          </div>
        )}
        {disclaimer}
      </section>
    </>
  );
}
