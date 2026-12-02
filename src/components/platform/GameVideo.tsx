import type { Game } from "@/types";

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Recorded gameplay of a catalog game (play money, no audio). Plays muted and
 * looped when it opens, unless the viewer asked for reduced motion; the cover
 * art is the poster until the first frame arrives.
 */
export function GameVideo({
  game,
  className = "",
}: {
  game: Pick<Game, "title" | "image" | "video">;
  className?: string;
}) {
  if (!game.video) return null;
  const autoPlay = !reducedMotion();
  return (
    <figure className={`game-video ${className}`.trim()}>
      <video
        src={game.video}
        poster={game.image || undefined}
        aria-label={`Vídeo demo de ${game.title}`}
        controls
        muted
        loop
        playsInline
        autoPlay={autoPlay}
        preload={autoPlay ? "auto" : "metadata"}
      />
      <figcaption>
        Partida demo grabada en el gabinete del juego · créditos sin valor
      </figcaption>
    </figure>
  );
}
