import { useState } from "react";
import { Spade } from "lucide-react";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { Button } from "@/components/ui/button";
import { worlds } from "./worlds";

/** Editorial artwork only; catalogue access and demos keep their server permissions. */
export function GameShowcase({
  onExplore,
  compact = false,
}: {
  onExplore: () => void;
  compact?: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const world = worlds[selected];
  return (
    <div className={`gaming-showcase-frame ${compact ? "compact" : ""}`}>
      <div className="gaming-showcase">
        <img
          key={world.image}
          className="showcase-art"
          src={world.image}
          style={{ objectPosition: world.position }}
          alt=""
          fetchPriority="high"
        />
        <div className="showcase-shade" />
        <div className="showcase-topline">
          <span>
            <Spade /> VLT ORIGINALS
          </span>
        </div>
        <div className="showcase-caption" aria-live="polite">
          <h2>{world.name}</h2>
          <ShimmerButton
            background="#d4f57a"
            shimmerColor="#ffffff"
            borderRadius="10px"
            className="gaming-cta"
            onClick={onExplore}
          >
            <Spade size={19} /> Explorar catálogo
          </ShimmerButton>
        </div>
        <div
          className="showcase-worlds"
          role="group"
          aria-label="Imágenes de casino"
        >
          {worlds.map((item, index) => (
            <Button
              key={item.name}
              variant="ghost"
              className={`world-preview ${selected === index ? "selected" : ""}`}
              aria-label={`Mostrar imagen: ${item.name}`}
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              <img
                src={item.image}
                style={{ objectPosition: item.position }}
                alt=""
                loading="lazy"
              />
              <span>{item.name}</span>
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
