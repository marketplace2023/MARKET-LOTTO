import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const source = path.resolve(process.argv[2] || "../vlt");
const root = process.cwd();
const vendor = path.join(root, "server/vendor/vlt");
if (!existsSync(path.join(source, "server/games/index.js")))
  throw new Error("No se encontró el catálogo VLT");
mkdirSync(path.join(vendor, "server"), { recursive: true });
for (const entry of ["games", "engine", "rng.js", "util.js"])
  cpSync(
    path.join(source, "server", entry),
    path.join(vendor, "server", entry),
    { recursive: true },
  );
cpSync(path.join(source, "par"), path.join(vendor, "par"), { recursive: true });
const { loadGames, publicInfo } = await import(
  pathToFileURL(path.join(vendor, "server/games/index.js")).href
);
const fallback = {
  "hipodromo-royale": "racing/grounds.png",
  "koi-dorado": "koi/scene-arcade.webp",
  "panda-zen": "panda/garden.png",
  "frutas-neon": "neon/arcade.png",
  "dragon-jade": "dragon/sanctuary.png",
  "templo-jaguar": "jaguar/temple.png",
  "oceano-perlas": "ocean/kingdom.png",
  "noche-catrinas": "catrina/plaza.png",
  "samurai-viento": "samurai/pass.png",
  "faraon-dorado": "pharaoh/temple.png",
  "fiesta-dulce": "sweet/patisserie.png",
};
mkdirSync(path.join(root, "public/catalog"), { recursive: true });
const games = [];
for (const game of loadGames().values()) {
  const d = game.def;
  const info = publicInfo(game, { minBet: 0.2, maxBet: 100 });
  let art = d.theme?.art?.replace("/assets/", "") || fallback[d.id];
  if (!art || !existsSync(path.join(source, "public/assets", art)))
    art = `expansion/${d.id}/H1.webp`;
  let image = null;
  if (existsSync(path.join(source, "public/assets", art))) {
    const name = d.id + path.extname(art);
    cpSync(
      path.join(source, "public/assets", art),
      path.join(root, "public/catalog", name),
    );
    image = `/catalog/${name}`;
  }
  games.push({
    id: d.id,
    ownership: "first_party",
    title: d.name,
    category: d.zoo
      ? "Animales"
      : d.engine === "race"
        ? "Virtuales"
        : d.engine === "roulette"
          ? "Ruleta"
          : "Slots",
    engine: d.engine,
    tag: d.tag,
    description: d.blurb,
    image,
    accent: d.theme?.accent || "#2563eb",
    background: d.theme?.bg1 || "#102c49",
    symbols: d.symbols || {},
    cover: d.cover || [],
    cols: d.cols || 5,
    rows: d.rows || 3,
    rtp: info.rtp || null,
    rtpSource: info.rtpSource || "reference",
    checksum: game.configHash,
  });
}
mkdirSync(path.join(root, "server/catalog"), { recursive: true });
writeFileSync(
  path.join(root, "server/catalog/games.json"),
  JSON.stringify(games, null, 2) + "\n",
);
console.log(
  `Importados ${games.length} juegos, metadatos y portadas. No se importaron cuentas ni datos operativos.`,
);
