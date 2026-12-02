import initSqlJs from "sql.js";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  copyFileSync,
} from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

export const catalog = JSON.parse(
  readFileSync(new URL("./catalog/games.json", import.meta.url), "utf8"),
);
// Demo videos recorded with tools/record-demos.mjs live next to the cover art.
// Checked on read, so a video recorded while the server runs shows up at once.
for (const game of catalog) {
  const video = `catalog/video/${game.id}.webm`;
  const file = new URL(`../public/${video}`, import.meta.url);
  Object.defineProperty(game, "video", {
    enumerable: true,
    get: () => (existsSync(file) ? `/${video}` : null),
  });
}
export const uid = () => randomUUID();
export const now = () => new Date().toISOString();
export const ownCatalogReference =
  "Catálogo propio VLT. Autoría declarada por el propietario del proyecto.";
export async function openDatabase(directory) {
  const SQL = await initSqlJs({
    locateFile: (file) =>
      fileURLToPath(
        new URL(`../node_modules/sql.js/dist/${file}`, import.meta.url),
      ),
  });
  mkdirSync(directory, { recursive: true });
  const filename = path.join(directory, "platform.sqlite");
  if (existsSync(filename)) copyFileSync(filename, `${filename}.bak`);
  const raw = new SQL.Database(
    existsSync(filename) ? readFileSync(filename) : undefined,
  );
  raw.run("PRAGMA foreign_keys=ON");
  const db = {
    all(sql, params = []) {
      const s = raw.prepare(sql);
      try {
        s.bind(params);
        const rows = [];
        while (s.step()) rows.push(s.getAsObject());
        return rows;
      } finally {
        s.free();
      }
    },
    get(sql, params = []) {
      return this.all(sql, params)[0];
    },
    run(sql, params = []) {
      raw.run(sql, params);
    },
    save() {
      writeFileSync(`${filename}.tmp`, raw.export());
      renameSync(`${filename}.tmp`, filename);
    },
    transaction(fn) {
      raw.run("BEGIN IMMEDIATE");
      try {
        const value = fn();
        raw.run("COMMIT");
        this.save();
        return value;
      } catch (error) {
        if (raw.getRowsModified() >= 0) {
          try {
            raw.run("ROLLBACK");
          } catch {}
        }
        throw error;
      }
    },
    close() {
      this.save();
      raw.close();
    },
  };
  const version = db.get("PRAGMA user_version").user_version;
  if (version > 4)
    throw new Error(
      "La base de datos requiere una versión más reciente de la plataforma.",
    );
  if (version < 1)
    raw.run(
      readFileSync(
        new URL("./migrations/001-initial.sql", import.meta.url),
        "utf8",
      ),
    );
  if (version < 2)
    raw.run(
      readFileSync(
        new URL("./migrations/002-user-scope.sql", import.meta.url),
        "utf8",
      ),
    );
  if (version < 3)
    raw.run(
      readFileSync(
        new URL("./migrations/003-catalog-ownership.sql", import.meta.url),
        "utf8",
      ),
    );
  if (version < 4)
    raw.run(
      readFileSync(
        new URL("./migrations/004-operators.sql", import.meta.url),
        "utf8",
      ),
    );

  db.transaction(() => {
    const declarationScope = "catalog:first-party:vlt";
    const ownershipDeclared = !!db.get(
      "SELECT scope FROM settings WHERE scope=?",
      [declarationScope],
    );
    const publishedOwnGames = [];
    for (const game of catalog) {
      const isNew = !db.get("SELECT id FROM games WHERE id=?", [game.id]);
      const own = game.ownership === "first_party";
      db.run(
        "INSERT OR IGNORE INTO games(id,ownership,updated_at) VALUES (?,?,?)",
        [game.id, own ? "first_party" : "external", now()],
      );
      db.run(
        "INSERT OR IGNORE INTO versions(id,game_id,version,checksum,status,created_at) VALUES (?,?,?,?,?,?)",
        [uid(), game.id, "1.0.0", game.checksum, "review", now()],
      );
      // Only the original, untouched import is published by the owner's declaration.
      // Later submissions, rejections and changes to the engine keep their own workflow.
      if (own && (!ownershipDeclared || isNew)) {
        db.run("UPDATE games SET ownership='first_party' WHERE id=?", [
          game.id,
        ]);
        const initial = db.get(
          "SELECT * FROM versions WHERE game_id=? AND version='1.0.0'",
          [game.id],
        );
        const state = db.get("SELECT * FROM games WHERE id=?", [game.id]);
        if (
          state.status === "review" &&
          !state.rights_reference &&
          initial?.status === "review" &&
          !initial.author_id &&
          !initial.reviewer_id &&
          initial.checksum === game.checksum &&
          !db.get(
            "SELECT id FROM versions WHERE game_id=? AND status='published'",
            [game.id],
          )
        ) {
          db.run("UPDATE versions SET status='published' WHERE id=?", [
            initial.id,
          ]);
          db.run(
            "UPDATE games SET status='published',rights_reference=?,updated_at=? WHERE id=?",
            [ownCatalogReference, now(), game.id],
          );
          publishedOwnGames.push({ id: game.id, checksum: game.checksum });
        }
      }
    }
    if (
      !ownershipDeclared &&
      catalog.some((game) => game.ownership === "first_party")
    )
      db.run("INSERT INTO settings(scope,value) VALUES (?,?)", [
        declarationScope,
        JSON.stringify({ reference: ownCatalogReference, declared_at: now() }),
      ]);
    if (publishedOwnGames.length)
      db.run(
        "INSERT INTO audit(id,tenant_id,actor_id,actor_name,action,resource_type,resource_id,detail,occurred_at,correlation_id) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [
          uid(),
          null,
          null,
          "Configuración del propietario",
          "catalog.first_party_published",
          "catalog",
          "vlt",
          JSON.stringify({
            basis: ownCatalogReference,
            games: publishedOwnGames,
          }),
          now(),
          uid(),
        ],
      );
    if (!db.get("SELECT id FROM operators LIMIT 1")) {
      const samples = [
        [
          "Atlas Gaming",
          "atlas-gaming",
          "Colombia",
          "CO-DEMO-001",
          "configured",
          "Mariana Torres",
        ],
        [
          "Nova Entertainment",
          "nova-entertainment",
          "México",
          "MX-DEMO-002",
          "review",
          "Diego Ramírez",
        ],
        [
          "Caribe Digital",
          "caribe-digital",
          "Venezuela",
          "VE-DEMO-003",
          "reserved",
          "Valentina Ríos",
        ],
        [
          "Andes Interactive",
          "andes-interactive",
          "Perú",
          "PE-DEMO-004",
          "requested",
          "Mateo Silva",
        ],
      ];
      samples.forEach(
        ([name, slug, jurisdiction, legal, status, contact], index) => {
          const id = uid();
          const date = new Date(
            Date.now() - (12 - index * 2) * 864e5,
          ).toISOString();
          db.run("INSERT INTO operators VALUES (?,?,?,?,?,?,?,?,?,?,?)", [
            id,
            name,
            legal,
            jurisdiction,
            slug,
            `contacto@${slug}.example`,
            status,
            contact,
            1,
            date,
            date,
          ]);
          db.run("INSERT INTO contracts VALUES (?,?,?,?,?,?,?,?,?,?)", [
            uid(),
            id,
            `DEMO-2026-00${index + 1}`,
            "2026-12-01",
            "2027-12-01",
            "draft",
            null,
            null,
            "Registro de ejemplo. Pendiente de revisión independiente.",
            date,
          ]);
        },
      );
    }
    const sampleAgencies = {
      Colombia: [
        ["Punto Atlas Centro", "Bogotá"],
        ["Punto Atlas Norte", "Medellín"],
      ],
      México: [
        ["Nova Reforma", "Ciudad de México"],
        ["Nova Guadalajara", "Guadalajara"],
      ],
      Venezuela: [
        ["Caribe Mérida", "Mérida"],
        ["Caribe Valencia", "Valencia"],
      ],
      Perú: [
        ["Andes Miraflores", "Lima"],
        ["Andes Arequipa", "Arequipa"],
      ],
    };
    for (const operator of db.all(
      "SELECT * FROM operators WHERE sample=1 AND NOT EXISTS (SELECT 1 FROM agencies a WHERE a.operator_id=operators.id)",
    ))
      for (const [name, city] of sampleAgencies[operator.jurisdiction] || []) {
        const slug = name
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        db.run(
          "INSERT INTO agencies(id,operator_id,name,slug,city,jurisdiction,status,sample,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
          [
            uid(),
            operator.id,
            name,
            slug,
            city,
            operator.jurisdiction,
            "active",
            1,
            operator.created_at,
            operator.created_at,
          ],
        );
      }
  });
  return db;
}
