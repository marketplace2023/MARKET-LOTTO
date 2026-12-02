import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const source = path.resolve("data/platform.sqlite");
if (!existsSync(source))
  throw new Error(
    "No hay base local. Inicia la plataforma antes de crear una copia.",
  );
mkdirSync("backups", { recursive: true });
const target = path.resolve(
  "backups",
  `market-lotto-${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite`,
);
copyFileSync(source, target);
console.log(`Copia local creada: ${target}`);
