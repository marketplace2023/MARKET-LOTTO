import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import initSqlJs from "sql.js";
import { createApp } from "../server/app.mjs";
import { openDatabase } from "../server/database.mjs";
import { secretToken } from "../server/security.mjs";

test("Plataforma → operadoras → agencias, cada una en su espacio", async (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "ml-levels-"));
  const { server, db } = await createApp({ dataDir: directory });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  // Mirrors the browser: one cookie jar per person, cookies keyed by name.
  function person() {
    const jar = new Map();
    return async (space, route, method = "GET", body) => {
      const res = await fetch(`${origin}/api/${space}/v1${route}`, {
        method,
        headers: {
          Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
          ...(method === "GET"
            ? {}
            : { "Content-Type": "application/json", "X-App-Request": "1" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const set = res.headers.get("set-cookie");
      if (set) {
        const [name, value] = set.split(";")[0].split("=");
        if (value) jar.set(name, value);
        else jar.delete(name);
      }
      return {
        status: res.status,
        data: res.headers.get("content-type")?.includes("json")
          ? await res.json()
          : await res.text(),
      };
    };
  }
  const password = secretToken();
  const admin = person(),
    reviewer = person(),
    owner = person(),
    manager = person(),
    visitor = person();
  const start = new Date(Date.now() - 864e5).toISOString().slice(0, 10),
    end = new Date(Date.now() + 366 * 864e5).toISOString().slice(0, 10);
  let operatorId, agencyId, contractId, inviteToken;

  await t.test(
    "La plataforma aprueba una operadora y le concede juegos",
    async () => {
      assert.equal(
        (
          await admin("admin", "/auth/setup", "POST", {
            name: "Plataforma",
            email: "admin@levels.example",
            password,
          })
        ).status,
        200,
      );
      const registered = await owner(
        "operator",
        "/auth/register-operator",
        "POST",
        {
          name: "Operadora Andina",
          slug: "operadora-andina",
          jurisdiction: "Colombia",
          owner_name: "Dueña Andina",
          email: "owner@levels.example",
          password,
          password_confirm: password,
        },
      );
      assert.equal(registered.status, 201, JSON.stringify(registered.data));
      assert.equal(registered.data.user.level, "operator");
      operatorId = registered.data.operator.id;
      const invited = await admin("admin", "/members/invite", "POST", {
        name: "Revisora",
        email: "reviewer@levels.example",
        role: "reviewer",
      });
      assert.equal(invited.data.level, "admin");
      assert.equal(
        (
          await reviewer("admin", "/auth/accept-invite", "POST", {
            token: invited.data.inviteToken,
            name: "Revisora",
            password,
          })
        ).status,
        200,
      );
      const contract = await admin("admin", "/contracts", "POST", {
        tenant_id: operatorId,
        reference: "LEVELS-001",
        starts_at: start,
        ends_at: end,
      });
      contractId = contract.data.id;
      await reviewer("admin", `/contracts/${contractId}/review`, "POST", {
        status: "approved",
        reason: "QA",
      });
      await reviewer("admin", "/evidence", "POST", {
        tenant_id: operatorId,
        title: "Licencia",
        reference: "LIC-LEVELS",
        jurisdiction: "Colombia",
        expires_at: end,
        status: "approved",
      });
      for (const status of [
        "review",
        "approved",
        "reserved",
        "configured",
        "active",
      ])
        assert.equal(
          (
            await admin("admin", `/operators/${operatorId}/status`, "PATCH", {
              status,
              reason: "QA",
            })
          ).status,
          200,
          status,
        );
      for (const game of ["dragon-jade", "templo-jaguar"])
        assert.equal(
          (
            await admin("admin", "/entitlements", "POST", {
              tenant_id: operatorId,
              contract_id: contractId,
              game_id: game,
              valid_from: start,
              valid_to: end,
            })
          ).status,
          201,
        );
    },
  );

  await t.test(
    "La operadora crea su agencia y solo asigna juegos concedidos",
    async () => {
      const created = await owner("operator", "/agencies", "POST", {
        name: "Agencia Centro",
        slug: "centro",
        city: "Bogotá",
        jurisdiction: "Colombia",
      });
      assert.equal(created.status, 201, JSON.stringify(created.data));
      agencyId = created.data.id;
      assert.equal(
        (
          await owner("operator", "/agencies", "POST", {
            name: "Otra",
            slug: "centro",
            city: "Cali",
            jurisdiction: "Colombia",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await owner("operator", `/agencies/${agencyId}/games`, "PUT", {
            game_ids: ["dragon-jade", "koi-dorado"],
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await owner("operator", `/agencies/${agencyId}/games`, "PUT", {
            game_ids: ["dragon-jade", "templo-jaguar"],
          })
        ).status,
        200,
      );
      const mine = (await owner("operator", "/workspace")).data;
      assert.equal(mine.agencies.length, 1);
      assert.deepEqual(mine.agencyGames[agencyId].sort(), [
        "dragon-jade",
        "templo-jaguar",
      ]);
      // A sample operator's agencies are invisible to this operator.
      const foreign = db.get(
        "SELECT a.id FROM agencies a JOIN operators o ON o.id=a.operator_id WHERE o.slug='atlas-gaming' LIMIT 1",
      ).id;
      assert.equal(
        (
          await owner("operator", `/agencies/${foreign}`, "PATCH", {
            name: "X",
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await owner("operator", "/members/invite", "POST", {
            name: "Intrusa",
            email: "intrusa@levels.example",
            role: "agency_admin",
            agency_id: foreign,
          })
        ).status,
        403,
      );
      const invite = await owner("operator", "/members/invite", "POST", {
        name: "Jefa Centro",
        email: "manager@levels.example",
        role: "agency_admin",
        agency_id: agencyId,
      });
      assert.equal(invite.status, 201);
      assert.equal(invite.data.level, "agency");
      inviteToken = invite.data.inviteToken;
    },
  );

  await t.test(
    "La agencia entra solo por su portal y ve solo lo suyo",
    async () => {
      const wrong = await visitor("operator", "/auth/accept-invite", "POST", {
        token: inviteToken,
        name: "Jefa",
        password,
      });
      assert.equal(wrong.status, 403);
      assert.match(wrong.data.error, /portal de agencias/);
      const accepted = await manager("agency", "/auth/accept-invite", "POST", {
        token: inviteToken,
        name: "Jefa Centro",
        password,
      });
      assert.equal(accepted.status, 200);
      assert.equal(accepted.data.user.level, "agency");
      const ws = (await manager("agency", "/workspace")).data;
      assert.equal(ws.agencies.length, 1);
      assert.equal(ws.agencies[0].id, agencyId);
      assert.deepEqual(ws.games.map((g) => g.id).sort(), [
        "dragon-jade",
        "templo-jaguar",
      ]);
      for (const key of [
        "contracts",
        "entitlements",
        "invoices",
        "evidence",
        "brands",
      ])
        assert.deepEqual(ws[key], [], key);
      assert.ok(!JSON.stringify(ws).includes("owner@levels.example"));
      assert.equal(
        (await manager("agency", "/demos", "POST", { game_id: "dragon-jade" }))
          .status,
        201,
      );
      assert.equal(
        (await manager("agency", "/demos", "POST", { game_id: "koi-dorado" }))
          .status,
        403,
      );
      for (const [route, method] of [
        ["/agencies", "POST"],
        ["/contracts", "POST"],
        ["/settings", "PATCH"],
        ["/brands", "POST"],
        ["/reports/export", "GET"],
      ])
        assert.equal(
          (
            await manager(
              "agency",
              route,
              method,
              method === "GET" ? undefined : {},
            )
          ).status,
          404,
          route,
        );
      assert.equal((await manager("operator", "/workspace")).status, 401);
      assert.equal((await manager("admin", "/workspace")).status, 401);
      const ticket = await manager("agency", "/tickets", "POST", {
        subject: "Necesito un juego",
        priority: "normal",
        message: "¿Pueden habilitar Koi Dorado?",
      });
      assert.equal(ticket.status, 201);
      const operatorView = (await owner("operator", "/workspace")).data;
      assert.ok(operatorView.tickets.some((t) => t.id === ticket.data.id));
      const platformTickets = (await admin("admin", "/workspace")).data.tickets;
      assert.ok(platformTickets.some((t) => t.id === ticket.data.id));
      assert.equal(
        (
          await admin("admin", `/tickets/${ticket.data.id}`, "PATCH", {
            message: "x",
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await owner("operator", `/tickets/${ticket.data.id}`, "PATCH", {
            message: "Lo revisamos",
            status: "progress",
          })
        ).status,
        200,
      );
    },
  );

  await t.test("El marketplace muestra operadoras y sus agencias", async () => {
    const list = await visitor("public", "/operators");
    const mine = list.data.items.find((o) => o.slug === "operadora-andina");
    assert.equal(mine.games_count, 2);
    assert.equal(mine.agencies_count, 1);
    const detail = (await visitor("public", "/operators/operadora-andina"))
      .data;
    assert.equal(detail.agencies.length, 1);
    assert.equal(detail.agencies[0].slug, "centro");
    assert.equal(detail.games.length, 2);
    assert.ok(!JSON.stringify(detail).includes("owner@levels.example"));
    const agency = (
      await visitor("public", "/operators/operadora-andina/agencies/centro")
    ).data;
    assert.equal(agency.games.length, 2);
    assert.equal(
      (await visitor("public", "/operators/operadora-andina/agencies/nada"))
        .status,
      404,
    );
    assert.equal((await visitor("public", "/workspace")).status, 404);
  });

  await t.test("Revocar o suspender corta en cascada", async () => {
    const grant = (
      await admin("admin", `/workspace?tenant=${operatorId}`)
    ).data.entitlements.find((e) => e.game_id === "dragon-jade");
    assert.equal(
      (await admin("admin", `/entitlements/${grant.id}/revoke`, "POST", {}))
        .status,
      200,
    );
    assert.equal(
      (await manager("agency", "/demos", "POST", { game_id: "dragon-jade" }))
        .status,
      403,
    );
    assert.equal(
      (await visitor("public", "/operators/operadora-andina/agencies/centro"))
        .data.games.length,
      1,
    );
    assert.equal(
      (
        await owner("operator", `/agencies/${agencyId}`, "PATCH", {
          status: "suspended",
        })
      ).status,
      200,
    );
    assert.equal((await manager("agency", "/me")).status, 401);
    assert.equal(
      (await visitor("public", "/operators/operadora-andina/agencies/centro"))
        .status,
      404,
    );
  });
});

test("Una base anterior migra sus agencias a operadoras sin perder datos", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "ml-legacy-"));
  const SQL = await initSqlJs();
  const legacy = new SQL.Database();
  for (const name of [
    "001-initial.sql",
    "002-user-scope.sql",
    "003-catalog-ownership.sql",
  ])
    legacy.run(
      readFileSync(
        new URL(`../server/migrations/${name}`, import.meta.url),
        "utf8",
      ),
    );
  const stamp = new Date().toISOString();
  legacy.run(
    "INSERT INTO agencies VALUES ('ag1','Legado SA','L-1','Chile','legado','l@x.example','active','Ana',0,?,?)",
    [stamp, stamp],
  );
  legacy.run(
    "INSERT INTO users(id,name,email,role,tenant_id,created_at) VALUES ('u1','Ana','ana@x.example','agency_admin','ag1',?)",
    [stamp],
  );
  legacy.run(
    "INSERT INTO contracts VALUES ('c1','ag1','LEG-1','2026-01-01','2027-01-01','approved',NULL,NULL,'',?)",
    [stamp],
  );
  legacy.run(
    "INSERT INTO sessions(token,user_id,expires_at) VALUES ('t','u1','2999-01-01')",
  );
  writeFileSync(path.join(directory, "platform.sqlite"), legacy.export());
  legacy.close();
  const db = await openDatabase(directory);
  try {
    assert.equal(db.get("PRAGMA user_version").user_version, 4);
    assert.equal(
      db.get("SELECT name FROM operators WHERE id='ag1'").name,
      "Legado SA",
    );
    assert.equal(
      db.get("SELECT role FROM users WHERE id='u1'").role,
      "operator_admin",
    );
    assert.equal(
      db.get("SELECT tenant_id FROM contracts WHERE id='c1'").tenant_id,
      "ag1",
    );
    assert.equal(db.get("SELECT COUNT(*) AS n FROM sessions").n, 0);
    assert.equal(
      db.get("SELECT COUNT(*) AS n FROM agencies WHERE operator_id='ag1'").n,
      0,
    );
    assert.throws(
      () =>
        db.transaction(() =>
          db.run(
            "INSERT INTO users(id,name,email,role,tenant_id,agency_id,created_at) VALUES ('u2','X','x@x.example','agency_admin','ag1',NULL,?)",
            [stamp],
          ),
        ),
      /Invalid user role or tenant scope/,
    );
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
