import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import initSqlJs from "sql.js";
import { catalog, openDatabase } from "../server/database.mjs";

test("La actualización publica el catálogo propio sin modificar revisiones previas ni permisos de agencia", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "ml-owned-migration-"));
  const SQL = await initSqlJs();
  const legacy = new SQL.Database();
  for (const name of ["001-initial.sql", "002-user-scope.sql"])
    legacy.run(
      readFileSync(
        new URL(`../server/migrations/${name}`, import.meta.url),
        "utf8",
      ),
    );
  const modified = catalog.find((game) => game.id === "koi-dorado");
  const rejected = catalog.find((game) => game.id === "dragon-jade");
  for (const game of [modified, rejected]) {
    legacy.run("INSERT INTO games(id,updated_at) VALUES (?,?)", [
      game.id,
      new Date().toISOString(),
    ]);
    legacy.run(
      "INSERT INTO versions(id,game_id,version,checksum,status,created_at) VALUES (?,?,?,?,?,?)",
      [
        game.id,
        game.id,
        "1.0.0",
        game === modified ? "0".repeat(64) : game.checksum,
        game === rejected ? "rejected" : "review",
        new Date().toISOString(),
      ],
    );
  }
  writeFileSync(path.join(directory, "platform.sqlite"), legacy.export());
  legacy.close();
  let db;
  try {
    db = await openDatabase(directory);
    assert.equal(db.get("PRAGMA user_version").user_version, 4);
    assert.equal(
      db.get("SELECT COUNT(*) AS n FROM games WHERE ownership='first_party'").n,
      43,
    );
    assert.equal(
      db.get("SELECT COUNT(*) AS n FROM games WHERE status='published'").n,
      41,
    );
    assert.equal(
      db.get("SELECT status FROM versions WHERE game_id=?", [rejected.id])
        .status,
      "rejected",
    );
    assert.equal(
      db.get("SELECT checksum FROM versions WHERE game_id=?", [modified.id])
        .checksum,
      "0".repeat(64),
    );
    assert.equal(
      db.get("SELECT COUNT(*) AS n FROM games WHERE reviewer_id IS NOT NULL").n,
      0,
    );
    assert.equal(db.get("SELECT COUNT(*) AS n FROM entitlements").n, 0);
    assert.equal(
      db.get("SELECT COUNT(*) AS n FROM operators WHERE status='active'").n,
      0,
    );
    assert.equal(
      db.get(
        "SELECT COUNT(*) AS n FROM audit WHERE action='catalog.first_party_published'",
      ).n,
      1,
    );
    const preserved = catalog.find(
      (game) => ![modified.id, rejected.id].includes(game.id),
    );
    db.transaction(() =>
      db.run("UPDATE games SET status='review' WHERE id=?", [preserved.id]),
    );
    db.close();
    db = await openDatabase(directory);
    assert.equal(
      db.get("SELECT status FROM games WHERE id=?", [preserved.id]).status,
      "review",
    );
    assert.equal(
      db.get(
        "SELECT COUNT(*) AS n FROM audit WHERE action='catalog.first_party_published'",
      ).n,
      1,
    );
  } finally {
    db?.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
