import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Play,
  ShieldCheck,
  Spade,
  TriangleAlert,
} from "lucide-react";
import { api } from "@/api";
import type { Game } from "@/types";
import { consolePaths, marketPaths, type MarketRoute } from "@/routes";
import { spaceLink } from "@/spaces";
import { Empty, Modal, SearchBox } from "./ui";
import { AgencyMarketplace } from "./AgencyMarketplace";
import { OperatorPage, PublicAgencyPage } from "./AgencyPage";
import { GameVideo } from "./GameVideo";
import "@/landing.css";

/** The public marketplace: operators, their agencies and the catalog. No sessions here. */
export function PublicPortal({ view }: { view: MarketRoute }) {
  const [games, setGames] = useState<Game[]>([]),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("all"),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<Game | null>(null),
    [legal, setLegal] = useState(""),
    [error, setError] = useState("");
  const profile = view.kind === "home" ? "" : JSON.stringify(view);
  const goRegister = () => {
    location.hash = marketPaths.register;
  };
  useEffect(() => {
    if (profile) {
      window.scrollTo(0, 0);
      return;
    }
    const anchor = location.hash.slice(1);
    if (!anchor.startsWith("public-")) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(anchor)?.scrollIntoView(),
    );
    return () => cancelAnimationFrame(frame);
  }, [profile]);
  useEffect(() => {
    let active = true;
    api<{ items: Game[] }>("/games")
      .then((r) => {
        if (active) setGames(r.items);
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, []);
  const categories = [...new Set(games.map((g) => g.category))].sort(
    (a, b) =>
      games.filter((g) => g.category === b).length -
        games.filter((g) => g.category === a).length ||
      a.localeCompare(b, "es"),
  );
  const matchingGames = games.filter(
    (g) =>
      (category === "all" || g.category === category) &&
      g.title.toLowerCase().includes(search.toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(matchingGames.length / 12));
  const currentPage = Math.min(page, pages);
  return (
    <main className="public-portal lp house">
      <header className="lp-header">
        <a className="lp-brand" href={marketPaths.home}>
          <span className="brand-mark" aria-hidden="true">
            <Spade fill="currentColor" aria-hidden="true" />
          </span>
          <span>
            market<span className="brand-light">lotto</span>
            <small>por VLT Originals</small>
          </span>
        </a>
        <nav aria-label="Principal">
          <a className="lp-nav-link" href="#public-agencies">
            Operadoras
          </a>
          <a className="lp-nav-link" href="#public-catalog">
            Juegos
          </a>
          <a
            className="button lp-login"
            href={spaceLink("operator", consolePaths.login)}
          >
            Acceso operadoras
          </a>
          <a className="button primary lp-register" href={marketPaths.register}>
            Registrar operadora
          </a>
        </nav>
      </header>
      <p className="house-demo-strip">
        <TriangleAlert size={15} aria-hidden="true" />
        Plataforma de demostración · Sin dinero real
      </p>
      {view.kind === "operator" ? (
        <OperatorPage slug={view.slug} onGame={setSelected} />
      ) : view.kind === "agency" ? (
        <PublicAgencyPage
          operator={view.operator}
          slug={view.slug}
          onGame={setSelected}
        />
      ) : (
        <>
          <AgencyMarketplace
            revision={0}
            gamesCount={games.length}
            onRegister={goRegister}
          />
          <section id="public-catalog" className="public-catalog lp-catalog">
            <div className="lp-section-head lp-section-head-split">
              <div>
                <h2>Catálogo de juegos</h2>
                <p>
                  Cada juego tiene arte propio, creado por VLT Originals. Las
                  demostraciones se abren desde el espacio de una agencia.
                </p>
              </div>
              <SearchBox
                value={search}
                onChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
                placeholder="Encuentra un juego…"
              />
            </div>
            <div
              className="lp-pills"
              role="group"
              aria-label="Categorías de juegos"
            >
              {[
                ["all", "Todos los juegos"],
                ...categories.map((c) => [c, c]),
              ].map(([value, title]) => (
                <button
                  key={value}
                  type="button"
                  className="lp-pill"
                  aria-pressed={category === value}
                  onClick={() => {
                    setCategory(value);
                    setPage(1);
                  }}
                >
                  {title}
                  <small>
                    {value === "all"
                      ? games.length
                      : games.filter((g) => g.category === value).length}
                  </small>
                </button>
              ))}
            </div>
            <div className="game-grid">
              {matchingGames
                .slice((currentPage - 1) * 12, currentPage * 12)
                .map((g) => (
                  <button
                    className="catalog-game"
                    key={g.id}
                    onClick={() => setSelected(g)}
                  >
                    <div
                      className="catalog-art"
                      style={{ background: g.background }}
                    >
                      {g.image && <img src={g.image} alt="" loading="lazy" />}
                      <span className="game-category">{g.category}</span>
                      {g.video && (
                        <span className="catalog-video-tag">
                          <Play size={11} fill="currentColor" aria-hidden="true" />
                          Vídeo demo
                        </span>
                      )}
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
            {matchingGames.length > 12 && (
              <div className="pagination">
                <span>
                  Página {currentPage} de {pages} · {matchingGames.length}{" "}
                  juegos
                </span>
                <div>
                  <button
                    className="button secondary small"
                    disabled={currentPage === 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Anterior
                  </button>
                  <button
                    className="button secondary small"
                    disabled={currentPage === pages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
            {!games.length && (
              <Empty
                title="Estamos preparando nuestro catálogo"
                text="Los títulos aparecerán cuando su contenido y derechos de distribución hayan sido revisados."
              />
            )}
            {games.length > 0 && !matchingGames.length && (
              <Empty
                title="No encontramos ese juego"
                text="Prueba con otro nombre."
              />
            )}
            {error && <p className="form-error">{error}</p>}
          </section>
          <section id="public-register" className="lp-door">
            <img src="/brand/casino-ruleta.png" alt="" loading="lazy" />
            <div className="lp-door-body">
              <h2>¿Tienes una operadora?</h2>
              <p>
                Regístrala, solicita acceso a los juegos y abre tus propias
                agencias. Todo funciona en demostración, sin dinero real.
              </p>
              <a className="button primary" href={marketPaths.register}>
                Registrar operadora
              </a>
            </div>
          </section>
        </>
      )}
      <footer className="public-footer lp-footer">
        <p className="lp-signature">Nuestros juegos, tu agencia</p>
        <span>
          © {new Date().getFullYear()} Market Lotto · Entorno local de
          demostración
        </span>
        <div>
          <a href={spaceLink("agency", consolePaths.login)}>
            Portal de agencias
          </a>
          <a href={spaceLink("admin", consolePaths.login)}>
            Consola del proveedor
          </a>
          <button onClick={() => setLegal("Privacidad")}>Privacidad</button>
          <button onClick={() => setLegal("Condiciones de uso")}>
            Condiciones
          </button>
        </div>
      </footer>
      {selected && (
        <Modal
          title={selected.title}
          subtitle="VLT Originals · Contenido publicado"
          wide={!!selected.video}
          onClose={() => setSelected(null)}
        >
          <div className="public-game-detail">
            {selected.video ? (
              <GameVideo game={selected} />
            ) : (
              selected.image && <img src={selected.image} alt={selected.title} />
            )}
            <p>{selected.description}</p>
            <span>
              {selected.category} · {selected.tag}
            </span>
            <div className="info-strip">
              <ShieldCheck size={18} />
              <p>
                Las demostraciones requieren acceso autorizado al espacio de una
                agencia. No tienen valor económico.
              </p>
            </div>
            <a
              className="button primary"
              href="#public-agencies"
              onClick={() => setSelected(null)}
            >
              Encontrar una operadora
            </a>
          </div>
        </Modal>
      )}
      {legal && (
        <Modal
          title={legal}
          subtitle="Información de este entorno local de desarrollo"
          onClose={() => setLegal("")}
        >
          <div className="legal-copy">
            {legal === "Privacidad" ? (
              <p>
                Las solicitudes guardan nombre de empresa, identificación legal,
                país, responsable y correo en la base de datos local del
                proveedor. El equipo autorizado puede consultarlas para evaluar
                el alta. El directorio público muestra nombre de la agencia,
                país, identificador del espacio, fecha de registro, estado y
                catálogo disponible; no muestra contactos, identificación legal
                ni documentos. No envíes datos personales reales a este entorno
                de demostración. La política del responsable, los plazos de
                conservación y el canal de ejercicio de derechos deben
                configurarse antes de una publicación productiva.
              </p>
            ) : (
              <p>
                Esta plataforma es un MVP local de gestión B2B. El acceso al
                catálogo depende de contratos y autorizaciones expresas. Las
                demostraciones no incluyen dinero real, depósitos, retiros ni
                premios canjeables. Los registros de ejemplo no constituyen
                acuerdos, licencias ni certificaciones. La disponibilidad del
                contenido en este entorno no acredita derechos para su
                distribución en otros mercados.
              </p>
            )}
          </div>
        </Modal>
      )}
    </main>
  );
}
