import { formatDate } from "@/format";
import { useState } from "react";
import {
  ShieldCheck,
  Layers3,
  Play,
  RotateCw,
  LockKeyhole,
  FileCheck2,
  Plus,
  Gamepad2,
} from "lucide-react";
import { api } from "@/api";
import type { Game, User } from "@/types";
import { Modal, Badge } from "./ui";
import { GameVideo } from "./GameVideo";

interface Round {
  grid: string[][] | null;
  number: number | null;
  animal: { name: string } | null;
  order: number[] | null;
  horses: { id: number; name: string }[] | null;
  round: number;
  checksum: string;
}
export function GameDetails({
  game,
  user,
  onClose,
  onAction,
}: {
  game: Game;
  user: User;
  onClose: () => void;
  onAction: (action: string, id?: string) => void;
}) {
  const [tab, setTab] = useState("overview"),
    [demo, setDemo] = useState(""),
    [round, setRound] = useState<Round | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function play() {
    setBusy(true);
    setError("");
    try {
      let id = demo;
      if (!id) {
        const result = await api<{ id: string }>("/demos", "POST", {
          game_id: game.id,
        });
        id = result.id;
        setDemo(id);
      }
      setRound(await api<Round>(`/demos/${id}/round`, "POST", {}));
      setTab("demo");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const symbols = Object.values(game.symbols)
      .filter((s) => s.t !== "blank")
      .slice(0, 8),
    version =
      game.versions.find((v) => v.status === "published") || game.versions[0];
  return (
    <Modal
      title={game.title}
      subtitle="VLT Originals · Ficha de contenido"
      wide
      onClose={onClose}
    >
      <div className="game-detail-art" style={{ background: game.background }}>
        {game.image && <img src={game.image} alt={`Arte de ${game.title}`} />}
        <div>
          <span className="game-category">{game.category}</span>
          <h2>{game.title}</h2>
          <p>{game.tag}</p>
        </div>
        <Badge value={game.status} />
      </div>
      <div className="detail-tabs">
        {[
          ["overview", "Información"],
          ...(game.video ? [["video", "Vídeo demo"]] : []),
          ["versions", "Versiones y derechos"],
          ...(game.canDemo ? [["demo", "Demostración"]] : []),
        ].map(([key, title]) => (
          <button
            key={key}
            className={tab === key ? "active" : ""}
            onClick={() => setTab(key)}
          >
            {title}
          </button>
        ))}
      </div>
      {tab === "video" && (
        <div className="game-detail-content">
          <GameVideo game={game} />
        </div>
      )}
      {tab === "overview" && (
        <div className="game-detail-content">
          <p className="game-description">{game.description}</p>
          <div className="game-facts">
            <div>
              <Layers3 size={18} />
              <span>
                Mecánica<strong>{game.tag}</strong>
              </span>
            </div>
            <div>
              <FileCheck2 size={18} />
              <span>
                Versión<strong>{version?.version || "—"}</strong>
              </span>
            </div>
            <div>
              <ShieldCheck size={18} />
              <span>
                Derechos
                <strong>
                  {game.ownership === "first_party"
                    ? "Creación propia"
                    : game.rights_reference
                      ? "Referencia registrada"
                      : "Pendientes de revisión"}
                </strong>
              </span>
            </div>
          </div>
          {symbols.length > 0 && (
            <>
              <h3>Identidad del juego</h3>
              <div className="symbol-list">
                {symbols.map((s) => (
                  <span key={s.n} title={s.n}>
                    <b>{s.g || "✦"}</b>
                    <small>{s.n}</small>
                  </span>
                ))}
              </div>
            </>
          )}
          <div className="info-strip">
            <LockKeyhole size={18} />
            <p>
              {game.canDemo
                ? "Demostración sin valor económico. Las sesiones duran 15 minutos y permiten hasta 50 pruebas."
                : "La demostración estará disponible tras la revisión de contenido y las autorizaciones correspondientes."}
            </p>
          </div>
          {game.canDemo && (
            <button className="button primary" onClick={play} disabled={busy}>
              <Play size={16} />
              {busy ? "Preparando…" : "Abrir demostración"}
            </button>
          )}
        </div>
      )}
      {tab === "versions" && (
        <div className="game-detail-content">
          <div className="section-heading">
            <div>
              <h3>Historial de versiones</h3>
              <p>
                {game.ownership === "first_party"
                  ? "Catálogo propio. Tú decides cuándo publicar cada versión."
                  : "Publicación con revisión independiente."}
              </p>
            </div>
            {user.permissions.includes("catalog.write") && (
              <button
                className="button secondary small"
                onClick={() => onAction("new-version", game.id)}
              >
                <Plus size={15} /> Nueva versión
              </button>
            )}
          </div>
          {game.versions.map((v) => (
            <article className="version-row" key={v.id}>
              <div>
                <strong>Versión {v.version}</strong>
                <small>
                  {formatDate(v.created_at)} ·{" "}
                  {v.author_name || "Importación de catálogo"}
                </small>
                <code title={v.checksum}>
                  SHA-256 · {v.checksum.slice(0, 24)}…
                </code>
                {v.reviewer_name && <small>Revisión: {v.reviewer_name}</small>}
              </div>
              <div>
                <Badge value={v.status}>
                  {game.ownership === "first_party" && v.status === "review"
                    ? "Pendiente de publicación"
                    : undefined}
                </Badge>
                {game.ownership === "first_party" &&
                  user.permissions.includes("catalog.write") &&
                  v.status === "review" && (
                    <button
                      className="button primary small"
                      onClick={() => onAction("publish-version", v.id)}
                    >
                      Publicar versión
                    </button>
                  )}
                {game.ownership !== "first_party" &&
                  user.permissions.includes("catalog.approve") &&
                  v.status === "review" &&
                  v.author_id !== user.id && (
                    <button
                      className="button primary small"
                      onClick={() => onAction("review-version", v.id)}
                    >
                      Revisar
                    </button>
                  )}
              </div>
            </article>
          ))}
          <div className="rights-reference">
            <ShieldCheck size={18} />
            <span>
              <strong>
                {game.ownership === "first_party"
                  ? "Contenido propio"
                  : "Referencia de derechos"}
              </strong>
              <p>
                {game.rights_reference ||
                  "No hay una referencia documental aprobada. El juego permanece en revisión."}
              </p>
            </span>
          </div>
        </div>
      )}
      {tab === "demo" && (
        <div className="demo-content">
          <span className="mini-pill">DEMO · SIN VALOR ECONÓMICO</span>
          <div className="demo-stage" style={{ background: game.background }}>
            {round?.grid ? (
              <div
                className="demo-reels"
                style={{
                  gridTemplateColumns: `repeat(${round.grid.length},1fr)`,
                }}
              >
                {round.grid.map((col, c) => (
                  <div key={c}>
                    {col.map((symbol, r) => (
                      <span
                        key={`${round.round}-${r}`}
                        className="reel-symbol"
                        title={game.symbols[symbol]?.n}
                      >
                        {game.symbols[symbol]?.g || "✦"}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            ) : round?.number !== null && round?.number !== undefined ? (
              <div className="demo-number">
                <strong>{round.number}</strong>
                <span>{round.animal?.name || "Ruleta del Eclipse"}</span>
              </div>
            ) : round?.order ? (
              <div className="demo-racing">
                {round.order.slice(0, 3).map((id, index) => (
                  <div key={id}>
                    <b>{index + 1}</b>
                    <span>{round.horses?.find((h) => h.id === id)?.name}</span>
                    <i style={{ width: `${90 - index * 20}%` }} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="demo-ready">
                <Gamepad2 size={45} />
                <p>Prueba el motor original de {game.title}.</p>
              </div>
            )}
          </div>
          <div className="demo-controls">
            <span>
              {round
                ? `Prueba ${round.round} de 50`
                : "Una experiencia de prueba controlada"}
            </span>
            <button
              className="button primary"
              disabled={busy || round?.round === 50}
              onClick={play}
            >
              <RotateCw size={17} className={busy ? "spin" : ""} />
              {busy ? "Generando…" : "Generar prueba"}
            </button>
          </div>
          <p className="demo-disclaimer">
            No hay saldos, apuestas ni premios. El resultado procede del motor
            VLT importado.
          </p>
        </div>
      )}
      {error && (
        <p className="form-error detail-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
