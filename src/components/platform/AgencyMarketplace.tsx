import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Spade,
  LoaderCircle,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "@/api";
import { initials } from "@/format";
import type { PublicOperator } from "@/types";
import { marketPaths } from "@/routes";
import { Empty } from "./ui";
import { agencyColor, statusLabels } from "./agencies";
import { worlds } from "./worlds";

export function AgencyMarketplace({
  revision,
  gamesCount,
  onRegister,
}: {
  revision: number;
  gamesCount: number;
  onRegister: () => void;
}) {
  const [world, setWorld] = useState(0),
    [agencies, setAgencies] = useState<PublicOperator[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [query, setQuery] = useState(""),
    [country, setCountry] = useState("all"),
    [status, setStatus] = useState("all"),
    [sort, setSort] = useState("recent"),
    [samples, setSamples] = useState(true),
    [slide, setSlide] = useState({
      first: 1,
      last: 1,
      prev: false,
      next: false,
    });
  const track = useRef<HTMLUListElement>(null);
  useEffect(() => {
    let active = true;
    api<{ items: PublicOperator[] }>("/operators")
      .then((result) => {
        if (active) {
          setAgencies(result.items);
          setLoading(false);
          setError("");
        }
      })
      .catch((e) => {
        if (active) {
          setError((e as Error).message);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [revision, retry]);
  const countries = [...new Set(agencies.map((a) => a.jurisdiction))].sort(
    (a, b) => a.localeCompare(b, "es"),
  );
  const results = useMemo(
    () =>
      agencies
        .filter(
          (a) =>
            (samples || !a.sample) &&
            (country === "all" || a.jurisdiction === country) &&
            (status === "all" || a.status === status) &&
            `${a.name} ${a.slug} ${a.jurisdiction}`
              .toLocaleLowerCase()
              .includes(query.trim().toLocaleLowerCase()),
        )
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name, "es")
            : sort === "catalog"
              ? b.games_count - a.games_count ||
                a.name.localeCompare(b.name, "es")
              : b.created_at.localeCompare(a.created_at) ||
                a.name.localeCompare(b.name, "es"),
        ),
    [agencies, query, country, status, samples, sort],
  );
  const hasFilters = query || country !== "all" || status !== "all" || !samples;
  // Carousel position: which cards are in view and whether more wait on either side.
  const measure = useCallback(() => {
    const el = track.current;
    if (!el || !el.children.length) return;
    const card = el.children[0] as HTMLElement;
    const gap = parseFloat(getComputedStyle(el).columnGap || "0");
    const step = card.offsetWidth + gap;
    const first = Math.round(el.scrollLeft / step) + 1;
    const visible = Math.max(1, Math.floor((el.clientWidth + gap + 1) / step));
    setSlide({
      first,
      last: Math.min(el.children.length, first + visible - 1),
      prev: el.scrollLeft > 4,
      next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, results.length, loading]);
  function rewind() {
    track.current?.scrollTo({ left: 0 });
  }
  function move(direction: 1 | -1) {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollBy({
      left: direction * el.clientWidth * 0.9,
      behavior: reduce ? "auto" : "smooth",
    });
  }
  function reset() {
    setQuery("");
    setCountry("all");
    setStatus("all");
    setSamples(true);
    rewind();
  }
  function search(e: FormEvent) {
    e.preventDefault();
    document.getElementById("public-agencies")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <>
      <section className="lp-hero" aria-labelledby="lp-hero-title">
        <img
          key={worlds[world].image}
          className="lp-hero-art"
          src={worlds[world].image}
          style={{ objectPosition: worlds[world].position }}
          alt=""
          fetchPriority="high"
        />
        <div className="lp-hero-body">
          <h1 id="lp-hero-title">
            El juego empieza <span>con tu agencia.</span>
          </h1>
          <p>
            {gamesCount > 0
              ? `${gamesCount} juegos originales`
              : "Juegos originales"}{" "}
            de VLT Originals. Encuentra una operadora y sus agencias, o abre el
            espacio de la tuya.
          </p>
          <form className="lp-search" onSubmit={search} role="search">
            <Search size={20} aria-hidden="true" />
            <input
              aria-label="Buscar operadoras"
              placeholder="Nombre de la operadora o país"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                rewind();
              }}
            />
            {query && (
              <button
                type="button"
                className="lp-search-clear"
                aria-label="Limpiar búsqueda de operadoras"
                onClick={() => {
                  setQuery("");
                  rewind();
                }}
              >
                <X size={17} />
              </button>
            )}
            <button className="button primary" type="submit">
              Buscar operadoras
            </button>
          </form>
          <a className="lp-hero-door" href={marketPaths.register}>
            ¿Tienes una operadora? <span>Registrar operadora</span>
            <ArrowRight size={16} aria-hidden="true" />
          </a>
          <ul className="lp-trust">
            <li>
              <Spade size={20} aria-hidden="true" />
              Juegos propios de VLT Originals
            </li>
            <li>
              <Building2 size={20} aria-hidden="true" />
              Operadoras con su propia red de agencias
            </li>
            <li>
              <ShieldCheck size={20} aria-hidden="true" />
              Solo demostraciones, sin dinero real
            </li>
          </ul>
        </div>
        <p className="lp-ribbon" aria-hidden="true">
          VLT Originals
          <small>
            {gamesCount > 0
              ? `${gamesCount} juegos en la casa`
              : "Juegos de la casa"}
          </small>
        </p>
        <div className="lp-worlds">
          <p className="lp-world-now" aria-live="polite">
            <strong className="lp-world-name">{worlds[world].name}</strong>
          </p>
          <div role="group" aria-label="Imágenes de casino">
            {worlds.map((item, index) => (
              <button
                key={item.name}
                type="button"
                className="lp-world"
                aria-label={`Mostrar imagen: ${item.name}`}
                aria-pressed={world === index}
                onClick={() => setWorld(index)}
              >
                <img
                  src={item.image}
                  style={{ objectPosition: item.position }}
                  alt=""
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        </div>
      </section>
      <section id="public-agencies" className="lp-directory">
        <div className="lp-section-head">
          <h2>Operadoras de la red</h2>
          <p>
            Cada operadora gestiona sus propias agencias. Abre su ficha para ver
            qué juegos ofrece.
          </p>
        </div>
        <div
          className="lp-toolbar"
          aria-label="Filtros de operadoras"
          role="group"
        >
          <p className="lp-count">
            <strong>{loading ? "…" : results.length}</strong>{" "}
            {results.length === 1 ? "operadora" : "operadoras"}
            {query.trim() && <> para «{query.trim()}»</>}
          </p>
          <div className="lp-filters">
            <div className="select-wrap">
              <select
                aria-label="Filtrar operadoras por país"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  rewind();
                }}
              >
                <option value="all">Todos los países</option>
                {countries.map((c) => (
                  <option value={c} key={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </div>
            <div className="select-wrap">
              <select
                aria-label="Filtrar operadoras por estado"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  rewind();
                }}
              >
                <option value="all">Cualquier estado</option>
                {Object.entries(statusLabels)
                  .filter(([key]) => agencies.some((a) => a.status === key))
                  .map(([value, title]) => (
                    <option value={value} key={value}>
                      {title}
                    </option>
                  ))}
              </select>
              <ChevronDown size={15} />
            </div>
            <div className="select-wrap">
              <select
                aria-label="Ordenar operadoras"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  rewind();
                }}
              >
                <option value="recent">Más recientes</option>
                <option value="name">Nombre A–Z</option>
                <option value="catalog">Con más juegos</option>
              </select>
              <ChevronDown size={15} />
            </div>
            {agencies.some((a) => a.sample) && (
              <label className="lp-check">
                <input
                  type="checkbox"
                  checked={samples}
                  onChange={(e) => {
                    setSamples(e.target.checked);
                    rewind();
                  }}
                />
                Incluir ejemplos
              </label>
            )}
            {hasFilters && (
              <button type="button" className="lp-reset" onClick={reset}>
                Quitar filtros
              </button>
            )}
          </div>
        </div>
        {loading ? (
          <div className="market-loading" role="status">
            <LoaderCircle className="spin" size={25} /> Cargando operadoras…
          </div>
        ) : error ? (
          <div className="market-load-error" role="alert">
            <p>{error}</p>
            <button
              className="button secondary"
              onClick={() => {
                setLoading(true);
                setRetry((v) => v + 1);
              }}
            >
              Volver a intentar
            </button>
          </div>
        ) : (
          <>
            <ul
              className="lp-carousel"
              ref={track}
              onScroll={measure}
              tabIndex={results.length ? 0 : -1}
              aria-label="Operadoras de la red, desliza para ver más"
            >
              {results.map((agency) => (
                <li
                  className="lp-agency"
                  key={agency.slug}
                  style={
                    {
                      "--agency-accent": agencyColor(agency.slug),
                    } as CSSProperties
                  }
                >
                  <div className="lp-agency-top">
                    <span className="lp-agency-mark" aria-hidden="true">
                      {initials(agency.name)}
                    </span>
                    {!!agency.sample && (
                      <span className="lp-sample">Ejemplo</span>
                    )}
                  </div>
                  <div className="lp-agency-main">
                    <h3>{agency.name}</h3>
                    <p>
                      <MapPin size={14} aria-hidden="true" />
                      {agency.jurisdiction}
                      <span aria-hidden="true">·</span>
                      {statusLabels[agency.status]}
                    </p>
                  </div>
                  <p className="lp-agency-catalog">
                    <Spade size={16} aria-hidden="true" />
                    {agency.games_count > 0
                      ? `${agency.games_count} ${agency.games_count === 1 ? "juego" : "juegos"}`
                      : "Sin juegos habilitados aún"}
                    <span aria-hidden="true">·</span>
                    <Building2 size={16} aria-hidden="true" />
                    {agency.agencies_count}{" "}
                    {agency.agencies_count === 1 ? "agencia" : "agencias"}
                  </p>
                  <a
                    className="lp-agency-open"
                    href={marketPaths.operator(agency.slug)}
                  >
                    Ver operadora <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            {!results.length && (
              <Empty
                title={
                  hasFilters
                    ? "No encontramos operadoras con estos filtros"
                    : "Todavía no hay operadoras en la red"
                }
                text={
                  hasFilters
                    ? "Prueba con otro nombre, país o estado."
                    : "Registra la tuya y sé la primera en aparecer aquí."
                }
                action={
                  <button
                    className="button secondary"
                    onClick={hasFilters ? reset : onRegister}
                  >
                    {hasFilters ? "Limpiar filtros" : "Registrar operadora"}
                  </button>
                }
              />
            )}
          </>
        )}
        {!loading && !error && (slide.prev || slide.next) && (
          <div className="lp-carousel-nav">
            <p aria-live="polite">
              {slide.first === slide.last
                ? slide.first
                : `${slide.first}–${slide.last}`}{" "}
              de {results.length}
            </p>
            <div>
              <button
                type="button"
                aria-label="Operadoras anteriores"
                disabled={!slide.prev}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Siguientes operadoras"
                disabled={!slide.next}
                onClick={() => move(1)}
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        {agencies.some((a) => a.sample) && (
          <p className="lp-footnote">
            Las operadoras marcadas como «Ejemplo» son datos de demostración, no
            empresas reales.
          </p>
        )}
      </section>
    </>
  );
}
