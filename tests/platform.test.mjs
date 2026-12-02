import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../server/app.mjs";
import { secretToken } from "../server/security.mjs";
import { openDatabase } from "../server/database.mjs";

test("Aceptación del ecosistema B2B con dos operadoras aisladas", async (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "market-lotto-test-"));
  const { server, db } = await createApp({ dataDir: directory });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const host = `http://127.0.0.1:${server.address().port}`;
  // Each client lives in one space; public routes and operator registration
  // always go to their own space, like the real apps do.
  const target = (space, route) => {
    if (route.startsWith("/public/"))
      return `${host}/api/public/v1${route.slice(7).replace(/^\/agencies/, "/operators")}`;
    if (route.startsWith("/auth/register-agency"))
      return `${host}/api/operator/v1/auth/register-operator`;
    if (space === "admin")
      route = route.replace(/^\/agencies(?=\/|$)/, "/operators");
    return `${host}/api/${space}/v1${route}`;
  };
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  function client(space = "admin") {
    let cookie = "";
    return async (route, method = "GET", body) => {
      const res = await fetch(target(space, route), {
        method,
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(method === "GET"
            ? {}
            : { "Content-Type": "application/json", "X-App-Request": "1" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.headers.get("set-cookie"))
        cookie = res.headers.get("set-cookie").split(";")[0];
      const data = res.headers.get("content-type")?.includes("json")
        ? await res.json()
        : await res.text();
      return { status: res.status, data };
    };
  }
  const admin = client(),
    reviewer = client(),
    agencyA = client("operator"),
    agencyB = client("operator");
  const password = secretToken();
  let agencies, game, contract, grant, ticketB;
  async function invite(client, name, mail, role, tenant = null) {
    const r = await admin("/members/invite", "POST", {
      name,
      email: mail,
      role,
      tenant_id: tenant,
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    const accepted = await client("/auth/accept-invite", "POST", {
      name,
      password,
      token: r.data.inviteToken,
    });
    assert.equal(accepted.status, 200);
    assert.equal((await client("/workspace")).status, 200);
    return r.data;
  }
  await t.test(
    "Sin sesión ni cabecera CSRF no hay acceso privado",
    async () => {
      assert.equal((await admin("/workspace")).status, 401);
      assert.equal(
        (
          await fetch(`${host}/api/admin/v1/auth/setup`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
          })
        ).status,
        403,
      );
      assert.equal((await admin("/public/games")).data.items.length, 43);
      const directory = await admin("/public/agencies");
      assert.equal(directory.status, 200);
      assert.equal(directory.data.items.length, 4);
      for (const agency of directory.data.items) {
        assert.deepEqual(
          Object.keys(agency).sort(),
          [
            "name",
            "slug",
            "jurisdiction",
            "status",
            "sample",
            "created_at",
            "games_count",
            "agencies_count",
          ].sort(),
        );
        assert.equal(agency.games_count, 0);
        assert.equal(agency.agencies_count, 2);
      }
      const profile = await admin("/public/agencies/atlas-gaming");
      assert.equal(profile.status, 200);
      assert.equal(profile.data.operator.name, "Atlas Gaming");
      assert.deepEqual(profile.data.games, []);
      assert.equal(profile.data.agencies.length, 2);
      assert.equal((await admin("/public/agencies/no-existe")).status, 404);
    },
  );
  await t.test("El registro anterior no crea espacios sin cuenta", async () => {
    assert.equal((await admin("/public/applications", "POST", {})).status, 404);
    assert.equal(
      (await admin("/auth/register-agency", "POST", {})).status,
      409,
    );
    assert.equal((await admin("/workspace")).status, 401);
  });
  await t.test("Cuenta inicial y acceso directo con contraseña", async () => {
    assert.equal(
      (
        await admin("/auth/setup", "POST", {
          name: "Proveedor de prueba",
          email: "admin@test.example",
          password: "corta",
        })
      ).status,
      400,
    );
    const setup = await admin("/auth/setup", "POST", {
      name: "Proveedor de prueba",
      email: "admin@test.example",
      password,
    });
    assert.equal(setup.status, 200);
    assert.equal((await admin("/workspace")).status, 200);
    assert.equal(
      (
        await admin("/auth/setup", "POST", {
          name: "Otro",
          email: "otro@test.example",
          password,
        })
      ).status,
      409,
    );
    const workspace = await admin("/workspace");
    assert.equal(workspace.status, 200, JSON.stringify(workspace.data));
    assert.equal(workspace.data.games.length, 43);
    agencies = workspace.data.operators;
    game = workspace.data.games.find((g) => g.id === "koi-dorado");
    assert.ok(
      workspace.data.games.every(
        (g) =>
          g.status === "published" &&
          g.canDemo &&
          g.ownership === "first_party" &&
          g.versions.every((v) => !v.reviewer_id),
      ),
    );
  });
  await t.test(
    "El propietario publica sus versiones sin revisor y rechaza un motor distinto",
    async () => {
      const ownGame = (await admin("/workspace")).data.games.find(
        (g) => g.id === "dragon-jade",
      );
      const created = await admin(`/games/${ownGame.id}/versions`, "POST", {
        version: "1.0.1",
        checksum: ownGame.checksum,
      });
      assert.equal(created.status, 201);
      assert.equal(
        (await admin(`/versions/${created.data.id}/publish`, "POST", {}))
          .status,
        200,
      );
      const state = db.get("SELECT * FROM versions WHERE id=?", [
        created.data.id,
      ]);
      assert.equal(state.status, "published");
      assert.equal(state.reviewer_id, null);
      assert.equal(state.author_id, (await admin("/me")).data.user.id);
      assert.equal(
        db.get(
          "SELECT COUNT(*) AS n FROM versions WHERE game_id=? AND status='published'",
          [ownGame.id],
        ).n,
        1,
      );
      assert.equal(
        (await admin(`/versions/${created.data.id}/publish`, "POST", {}))
          .status,
        409,
      );
      const changed = await admin(`/games/${ownGame.id}/versions`, "POST", {
        version: "1.0.2",
        checksum: "0".repeat(64),
      });
      assert.equal(
        (await admin(`/versions/${changed.data.id}/publish`, "POST", {}))
          .status,
        409,
      );
      assert.equal(
        db.get("SELECT status FROM versions WHERE id=?", [created.data.id])
          .status,
        "published",
      );
    },
  );
  await t.test(
    "El propietario registra su cuenta y espacio con permisos de agencia",
    async () => {
      const owner = client("operator");
      const r = await owner("/auth/register-agency", "POST", {
        name: "Agencia propia QA",
        slug: "agencia-propia-qa",
        jurisdiction: "Test",
        owner_name: "Propietario QA",
        email: "public@test.example",
        password,
        password_confirm: password,
      });
      assert.equal(r.status, 201, JSON.stringify(r.data));
      assert.equal(r.data.user.role, "operator_admin");
      assert.equal(r.data.user.global, false);
      const own = (await owner("/workspace")).data;
      assert.equal(own.operators.length, 1);
      assert.equal(own.operators[0].id, r.data.operator.id);
      assert.equal(own.agencies.length, 0);
      assert.deepEqual(own.availableWorkspaces, []);
      assert.equal(own.users.length, 1);
      const listed = (await owner("/public/agencies")).data.items.find(
        (a) => a.slug === "agencia-propia-qa",
      );
      assert.ok(listed);
      assert.ok(!JSON.stringify(listed).includes("public@test.example"));
    },
  );
  await t.test(
    "Las sesiones anteriores y cuentas con segundo factor entran con contraseña",
    async () => {
      const identity = (await admin("/me")).data.user;
      assert.equal(
        db.get("SELECT mfa FROM sessions WHERE user_id=?", [identity.id]).mfa,
        0,
      );
      assert.equal((await admin("/workspace")).status, 200);
      db.transaction(() =>
        db.run("UPDATE users SET mfa_enabled=1,mfa_secret=? WHERE id=?", [
          "legacy-disabled",
          identity.id,
        ]),
      );
      const existing = client();
      assert.equal(
        (
          await existing("/auth/login", "POST", {
            email: "admin@test.example",
            password: "incorrect-password",
          })
        ).status,
        401,
      );
      const signedIn = await existing("/auth/login", "POST", {
        email: "admin@test.example",
        password,
      });
      assert.equal(signedIn.status, 200);
      assert.equal(signedIn.data.requiresMfa, undefined);
      assert.equal((await existing("/workspace")).status, 200);
      assert.equal((await existing("/auth/mfa/setup", "POST", {})).status, 404);
      assert.equal(
        (await existing("/auth/mfa/verify", "POST", { code: "000000" })).status,
        404,
      );
    },
  );
  await t.test(
    "Invitación de revisor, un solo uso y separación de capacidades",
    async () => {
      db.transaction(() => {
        db.run(
          "UPDATE games SET ownership='external',status='review',rights_reference=NULL,reviewer_id=NULL WHERE id=?",
          [game.id],
        );
        db.run(
          "UPDATE versions SET status='review',reviewer_id=NULL WHERE game_id=?",
          [game.id],
        );
      });
      assert.equal(
        (await admin(`/versions/${game.versions[0].id}/publish`, "POST", {}))
          .status,
        403,
      );
      const invited = await invite(
        reviewer,
        "Revisor",
        "reviewer@test.example",
        "reviewer",
      );
      assert.equal(
        (
          await reviewer("/auth/accept-invite", "POST", {
            name: "Revisor",
            password,
            token: invited.inviteToken,
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await admin(`/versions/${game.versions[0].id}/review`, "POST", {
            status: "published",
            reference: "TEST-ONLY-RIGHTS",
          })
        ).status,
        403,
      );
      assert.equal((await reviewer("/agencies", "POST", {})).status, 403);
    },
  );
  await t.test(
    "Publicar exige revisor distinto y referencia de derechos",
    async () => {
      assert.equal(
        (
          await reviewer(`/versions/${game.versions[0].id}/review`, "POST", {
            status: "published",
            reference: "",
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await reviewer(`/versions/${game.versions[0].id}/review`, "POST", {
            status: "published",
            reference: "TEST-ONLY-RIGHTS — no production rights",
          })
        ).status,
        200,
      );
      assert.equal((await admin("/public/games")).data.items.length, 43);
      const authorVersion = await admin(`/games/${game.id}/versions`, "POST", {
        version: "1.0.1",
        checksum: game.checksum,
      });
      assert.equal(authorVersion.status, 201);
      const reviewerId = (await reviewer("/me")).data.user.id;
      db.transaction(() =>
        db.run("UPDATE versions SET author_id=? WHERE id=?", [
          reviewerId,
          authorVersion.data.id,
        ]),
      );
      assert.equal(
        (
          await reviewer(`/versions/${authorVersion.data.id}/review`, "POST", {
            status: "published",
            reference: "TEST",
          })
        ).status,
        403,
      );
    },
  );
  await t.test(
    "Alta, identificadores únicos y reserva idempotente",
    async () => {
      const details = {
        name: "Agencia QA",
        slug: "agencia-qa",
        legal_id: "QA-001",
        jurisdiction: "Test",
        contact: "Tester",
        email: "qa@test.example",
      };
      const created = await admin("/agencies", "POST", details);
      assert.equal(created.status, 201);
      assert.equal((await admin("/agencies", "POST", details)).status, 409);
      for (const status of ["review", "approved", "reserved"])
        assert.equal(
          (
            await admin(`/agencies/${created.data.id}/status`, "PATCH", {
              status,
              reason: "Revisión QA",
            })
          ).status,
          200,
        );
      assert.equal(
        (
          await admin(`/agencies/${created.data.id}/status`, "PATCH", {
            status: "reserved",
            reason: "Reintento",
          })
        ).status,
        200,
      );
      assert.equal(
        db.get("SELECT count(*) AS n FROM operators WHERE slug=?", [
          "agencia-qa",
        ]).n,
        1,
      );
      assert.equal(
        (
          await admin(`/agencies/${created.data.id}/status`, "PATCH", {
            status: "active",
            reason: "Salto inválido",
          })
        ).status,
        409,
      );
    },
  );
  const a = () => agencies.find((a) => a.slug === "atlas-gaming"),
    b = () => agencies.find((a) => a.slug === "nova-entertainment");
  const start = new Date(Date.now() - 864e5).toISOString().slice(0, 10),
    end = new Date(Date.now() + 366 * 864e5).toISOString().slice(0, 10);
  await t.test(
    "Sin contrato ni evidencia aprobados no se activa la agencia",
    async () => {
      assert.equal(
        (
          await admin(`/agencies/${a().id}/status`, "PATCH", {
            status: "active",
            reason: "QA",
          })
        ).status,
        409,
      );
      const c = await admin("/contracts", "POST", {
        tenant_id: a().id,
        reference: "QA-APPROVAL",
        starts_at: start,
        ends_at: end,
        notes: "Contrato de prueba",
      });
      assert.equal(c.status, 201, JSON.stringify(c.data));
      contract = c.data.id;
      const activate = `/operators/${a().id}/activate`;
      assert.equal(
        (await reviewer(activate, "POST", { contract_id: contract })).status,
        403,
      );
      assert.equal(
        (
          await admin(`/operators/${b().id}/activate`, "POST", {
            contract_id: contract,
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await admin(activate, "POST", {
            contract_id: contract,
            reason: "Evidencia ausente",
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await admin(activate, "POST", {
            contract_id: contract,
            reason: "Evidencia vencida",
            evidence_reference: "EVIDENCIA-QA",
            evidence_expires_at: start,
          })
        ).status,
        400,
      );
      assert.equal(
        db.get("SELECT status FROM contracts WHERE id=?", [contract]).status,
        "draft",
      );
      assert.equal(
        db.get("SELECT status FROM operators WHERE id=?", [a().id]).status,
        "configured",
      );
      assert.equal(
        db.get("SELECT id FROM evidence WHERE tenant_id=?", [a().id]),
        undefined,
      );
      assert.equal(
        (
          await admin("/entitlements", "POST", {
            tenant_id: a().id,
            game_id: game.id,
            contract_id: contract,
            valid_from: start,
            valid_to: end,
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await reviewer(`/contracts/${contract}/review`, "POST", {
            status: "approved",
            reason: "TEST-ONLY-REVIEW",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await admin(`/agencies/${a().id}/status`, "PATCH", {
            status: "active",
            reason: "QA",
          })
        ).status,
        409,
      );
      const evidence = await reviewer("/evidence", "POST", {
        tenant_id: a().id,
        title: "Evidencia QA",
        reference: "TEST-ONLY-EVIDENCE",
        jurisdiction: "Test",
        expires_at: end,
        status: "approved",
      });
      assert.equal(evidence.status, 201, JSON.stringify(evidence.data));
      assert.equal(
        (
          await admin(`/agencies/${a().id}/status`, "PATCH", {
            status: "active",
            reason: "QA completa",
          })
        ).status,
        200,
      );
      const r = await admin("/entitlements", "POST", {
        tenant_id: a().id,
        game_id: game.id,
        contract_id: contract,
        valid_from: start,
        valid_to: end,
      });
      assert.equal(r.status, 201, JSON.stringify(r.data));
      grant = r.data.id;
      const publicProfile = (await admin("/public/agencies/atlas-gaming")).data;
      assert.equal(publicProfile.operator.games_count, 1);
      assert.equal(publicProfile.games.length, 1);
      assert.equal(publicProfile.games[0].id, game.id);
      assert.ok(
        !JSON.stringify(publicProfile).includes(
          "contacto@atlas-gaming.example",
        ),
      );
      assert.ok(!JSON.stringify(publicProfile).includes("QA-APPROVAL"));
      assert.equal(
        (
          await admin("/entitlements", "POST", {
            tenant_id: b().id,
            game_id: game.id,
            contract_id: contract,
            valid_from: start,
            valid_to: end,
          })
        ).status,
        400,
      );
    },
  );
  await t.test(
    "Dos agencias, datos propios y exportación acotada",
    async () => {
      await invite(
        agencyA,
        "Administrador Atlas",
        "atlas@test.example",
        "operator_admin",
        a().id,
      );
      await invite(
        agencyB,
        "Administrador Nova",
        "nova@test.example",
        "operator_admin",
        b().id,
      );
      const wa = await agencyA("/workspace"),
        wb = await agencyB("/workspace");
      assert.equal(wa.data.games.length, 1);
      assert.equal(wb.data.games.length, 0);
      assert.equal(wa.data.operators.length, 1);
      assert.equal(wa.data.operators[0].id, a().id);
      assert.ok(wa.data.agencies.every((x) => x.operator_id === a().id));
      assert.ok(wa.data.contracts.every((c) => c.tenant_id === a().id));
      assert.ok(wa.data.users.every((u) => u.tenant_id === a().id));
      assert.ok(!JSON.stringify(wa.data).includes("nova@test.example"));
      assert.equal(
        (await agencyA(`/reports/export?tenant=${b().id}`)).status,
        403,
      );
      const csv = await agencyA(`/reports/export`);
      assert.equal(csv.status, 200);
      assert.ok(csv.data.includes("Atlas Gaming"));
      assert.ok(!csv.data.includes("Nova Entertainment"));
      const ticket = await agencyB("/tickets", "POST", {
        tenant_id: b().id,
        subject: "Privado Nova",
        priority: "normal",
        message: "Mensaje privado B",
      });
      assert.equal(ticket.status, 201, JSON.stringify(ticket.data));
      ticketB = ticket.data.id;
      assert.equal(
        (
          await agencyA(`/tickets/${ticketB}`, "PATCH", {
            message: "Intento cruzado",
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await agencyA("/settings", "PATCH", {
            tenant_id: b().id,
            company: "Ataque",
            locale: "es",
            timezone: "UTC",
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await agencyA("/members/invite", "POST", {
            tenant_id: a().id,
            role: "platform_admin",
            name: "Escalada",
            email: "escalada@test.example",
          })
        ).status,
        403,
      );
    },
  );
  await t.test(
    "Demo con motor original, sin dinero y revocación inmediata",
    async () => {
      assert.equal(
        (await agencyB("/demos", "POST", { game_id: game.id })).status,
        403,
      );
      const demo = await agencyA("/demos", "POST", { game_id: game.id });
      assert.equal(demo.status, 201);
      const result = await agencyA(`/demos/${demo.data.id}/round`, "POST", {});
      assert.equal(result.status, 200, JSON.stringify(result.data));
      assert.ok(result.data.grid);
      assert.equal(result.data.mode, "non-monetary");
      assert.equal(result.data.checksum, game.checksum);
      assert.equal(result.data.win, undefined);
      assert.equal(result.data.balance, undefined);
      assert.equal(
        (
          await admin(`/agencies/${a().id}/status`, "PATCH", {
            status: "suspended",
            reason: "Prueba de suspensión",
          })
        ).status,
        200,
      );
      assert.equal(
        (await agencyA(`/demos/${demo.data.id}/round`, "POST", {})).status,
        403,
      );
      assert.equal(
        (await agencyA("/demos", "POST", { game_id: game.id })).status,
        403,
      );
      assert.equal(
        (
          await admin(`/agencies/${a().id}/status`, "PATCH", {
            status: "active",
            reason: "Revisión de reactivación QA",
          })
        ).status,
        200,
      );
      db.transaction(() =>
        db.run("UPDATE entitlements SET valid_to=? WHERE id=?", [
          "2000-01-01",
          grant,
        ]),
      );
      assert.equal(
        (await agencyA("/demos", "POST", { game_id: game.id })).status,
        403,
      );
      db.transaction(() =>
        db.run("UPDATE entitlements SET valid_to=? WHERE id=?", [end, grant]),
      );
      assert.equal(
        (await admin(`/entitlements/${grant}/revoke`, "POST", { reason: "QA" }))
          .status,
        200,
      );
      assert.equal(
        (await agencyA(`/demos/${demo.data.id}/round`, "POST", {})).status,
        403,
      );
    },
  );
  await t.test(
    "Facturas, soporte, marcas y ajustes persisten y quedan auditados",
    async () => {
      const invoice = await admin("/invoices", "POST", {
        tenant_id: a().id,
        contract_id: contract,
        number: "QA-INV-001",
        total: "125.50",
        currency: "USD",
        due_at: end,
      });
      assert.equal(invoice.status, 201, JSON.stringify(invoice.data));
      assert.equal(
        (await admin(`/invoices/${invoice.data.id}/paid`, "POST", {})).status,
        200,
      );
      // Billing exists only in the platform's space.
      assert.equal((await agencyA("/invoices", "POST", {})).status, 404);
      assert.equal(
        (
          await agencyA("/brands", "POST", {
            tenant_id: a().id,
            name: "Atlas Demo",
            color: "#2563eb",
          })
        ).status,
        201,
      );
      assert.equal(
        (
          await agencyA("/settings", "PATCH", {
            tenant_id: a().id,
            company: "Atlas QA",
            locale: "es",
            timezone: "America/Caracas",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await agencyB(`/tickets/${ticketB}`, "PATCH", {
            message: "Respuesta propia",
            status: "resolved",
          })
        ).status,
        200,
      );
      const w = (await agencyA("/workspace")).data;
      assert.equal(w.invoices[0].total_cents, 12550);
      assert.equal(w.invoices[0].status, "paid");
      assert.equal(w.settings.company, "Atlas QA");
      assert.equal(w.brands[0].name, "Atlas Demo");
      assert.ok(w.audit.some((e) => e.action === "entitlement.revoked"));
    },
  );
  await t.test(
    "CSRF, modalidad monetaria y sesiones revocadas se bloquean",
    async () => {
      const csrf = await fetch(`${host}/api/admin/v1/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-App-Request": "1",
          Origin: "https://malicioso.example",
        },
        body: JSON.stringify({ email: "admin@test.example", password }),
      });
      assert.equal(csrf.status, 403);
      assert.equal(
        (await agencyA("/wallet/deposit", "POST", { amount: 100 })).status,
        404,
      );
      assert.equal(
        (await agencyA("/auth/revoke-sessions", "POST", {})).status,
        200,
      );
      assert.equal((await agencyA("/workspace")).status, 401);
    },
  );
  await t.test(
    "Los 43 motores originales generan una prueba sin campos monetarios",
    async () => {
      const w = (await admin("/workspace")).data;
      for (const g of w.games) {
        if (g.status !== "published")
          assert.equal(
            (
              await reviewer(
                `/versions/${g.versions.find((v) => v.status === "review").id}/review`,
                "POST",
                {
                  status: "published",
                  reference: "TEST-ONLY-RIGHTS — temporary QA database",
                },
              )
            ).status,
            200,
          );
        const session = await admin("/demos", "POST", { game_id: g.id });
        assert.equal(session.status, 201, g.id);
        const round = await admin(
          `/demos/${session.data.id}/round`,
          "POST",
          {},
        );
        assert.equal(
          round.status,
          200,
          `${g.id}: ${JSON.stringify(round.data)}`,
        );
        assert.equal(round.data.mode, "non-monetary");
        assert.ok(
          !("win" in round.data) &&
            !("paid" in round.data) &&
            !("balance" in round.data),
        );
      }
    },
  );
  await t.test(
    "Restauración de snapshot conserva agencias, catálogo y auditoría",
    async () => {
      db.save();
      const restoreDir = mkdtempSync(path.join(tmpdir(), "ml-restore-"));
      copyFileSync(
        path.join(directory, "platform.sqlite"),
        path.join(restoreDir, "platform.sqlite"),
      );
      const restored = await openDatabase(restoreDir);
      assert.equal(restored.get("SELECT COUNT(*) AS n FROM games").n, 43);
      assert.equal(restored.get("SELECT COUNT(*) AS n FROM operators").n, 6);
      assert.equal(restored.get("SELECT COUNT(*) AS n FROM agencies").n, 8);
      assert.ok(restored.get("SELECT COUNT(*) AS n FROM audit").n > 15);
      restored.close();
      rmSync(restoreDir, { recursive: true, force: true });
      assert.ok(
        readFileSync(path.join(directory, "platform.sqlite")).length > 0,
      );
    },
  );
});
