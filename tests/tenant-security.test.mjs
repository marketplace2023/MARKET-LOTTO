import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../server/app.mjs";
import {
  secretToken,
  hasValidScope,
  permissions,
} from "../server/security.mjs";

test("Registro autónomo y separación entre proveedor y operadoras", async (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "ml-isolation-"));
  const { server, db } = await createApp({ dataDir: directory });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  // Operator registration always happens in the operator space, like the marketplace does.
  function client(space = "admin") {
    let cookie = "";
    const call = async (route, method = "GET", body) => {
      const url = route.startsWith("/auth/register-agency")
        ? `${origin}/api/operator/v1/auth/register-operator`
        : `${origin}/api/${space}/v1${route}`;
      const res = await fetch(url, {
        method,
        headers: {
          Cookie: cookie,
          ...(method === "GET"
            ? {}
            : { "Content-Type": "application/json", "X-App-Request": "1" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.headers.get("set-cookie"))
        cookie = res.headers.get("set-cookie").split(";")[0];
      return {
        status: res.status,
        data: res.headers.get("content-type")?.includes("json")
          ? await res.json()
          : await res.text(),
      };
    };
    call.cookie = () => cookie;
    return call;
  }
  const admin = client(),
    a = client("operator"),
    b = client("operator"),
    password = secretToken();
  let aId, bId, adminId, aUser, bUser;
  const registration = (slug, email) => ({
    name: `Agencia ${slug}`,
    slug,
    jurisdiction: "Test",
    owner_name: `Propietario ${slug}`,
    email,
    password,
    password_confirm: password,
  });
  await t.test("Proveedor y cuentas de operadora independientes", async () => {
    assert.equal(
      (
        await admin("/auth/setup", "POST", {
          name: "Proveedor QA",
          email: "provider@test.example",
          password,
        })
      ).status,
      200,
    );
    adminId = (await admin("/me")).data.user.id;
    const first = await a(
      "/auth/register-agency",
      "POST",
      registration("propia-a", "a@test.example"),
    );
    const second = await b(
      "/auth/register-agency",
      "POST",
      registration("propia-b", "b@test.example"),
    );
    assert.equal(first.status, 201, JSON.stringify(first.data));
    assert.equal(second.status, 201, JSON.stringify(second.data));
    aId = first.data.operator.id;
    bId = second.data.operator.id;
    aUser = first.data.user.id;
    bUser = second.data.user.id;
    assert.notEqual(aId, bId);
    assert.equal(first.data.user.tenant_id, aId);
    assert.equal(second.data.user.tenant_id, bId);
    assert.equal(first.data.user.role, "operator_admin");
    assert.equal(first.data.user.level, "operator");
    assert.equal(first.data.user.global, false);
    assert.equal(
      (await a("/auth/login", "POST", { email: "a@test.example", password }))
        .status,
      200,
    );
    assert.equal((await a("/me")).data.user.id, aUser);
  });
  await t.test(
    "La operadora no puede consultar el panel global ni otro espacio",
    async () => {
      const own = (await a("/workspace")).data;
      assert.equal(own.user.id, aUser);
      assert.equal(own.user.global, false);
      assert.equal(own.tenant, aId);
      assert.deepEqual(own.availableWorkspaces, []);
      assert.equal(own.operators.length, 1);
      assert.equal(own.operators[0].id, aId);
      assert.deepEqual(own.agencies, []);
      assert.equal(own.users.length, 1);
      for (const resource of [
        "contracts",
        "invoices",
        "tickets",
        "entitlements",
        "brands",
        "evidence",
      ])
        assert.deepEqual(own[resource], []);
      assert.ok(!JSON.stringify(own).includes("provider@test.example"));
      assert.ok(!JSON.stringify(own).includes("b@test.example"));
      for (const target of [bId, "", adminId, "all"]) {
        assert.equal(
          (await a(`/workspace?tenant=${encodeURIComponent(target)}`)).status,
          403,
        );
        assert.equal(
          (await a(`/reports/export?tenant=${encodeURIComponent(target)}`))
            .status,
          403,
        );
      }
      assert.equal((await a(`/workspace?tenant=${aId}`)).status, 200);
      const csv = await a("/reports/export");
      assert.equal(csv.status, 200);
      assert.ok(csv.data.includes("Agencia propia-a"));
      assert.ok(!csv.data.includes("Agencia propia-b"));
    },
  );
  await t.test(
    "Cambiar de espacio no suplanta a otro usuario y conserva todas las opciones globales",
    async () => {
      for (const tenant of [aId, bId, aId, ""]) {
        const result = await admin(
          `/workspace${tenant ? `?tenant=${tenant}` : ""}`,
        );
        assert.equal(result.status, 200);
        assert.equal(result.data.user.id, adminId);
        assert.equal(result.data.user.role, "platform_admin");
        assert.equal(result.data.tenant, tenant || null);
        assert.ok(
          result.data.availableWorkspaces.some((item) => item.id === aId),
        );
        assert.ok(
          result.data.availableWorkspaces.some((item) => item.id === bId),
        );
        if (tenant) {
          assert.equal(result.data.operators.length, 1);
          assert.equal(result.data.operators[0].id, tenant);
        }
      }
      assert.equal((await admin("/me")).data.user.id, adminId);
      assert.equal((await a("/me")).data.user.id, aUser);
    },
  );
  await t.test(
    "El rol global y los permisos no se pueden obtener manipulando el registro",
    async () => {
      for (const addition of [
        { role: "platform_admin" },
        { tenant_id: aId },
        { global: true },
        { permissions: ["operator.write"] },
        { agency_id: "x" },
        { user_id: adminId },
        { status: "active" },
      ]) {
        const attacker = client("operator");
        const result = await attacker("/auth/register-agency", "POST", {
          ...registration("injection", "injection@test.example"),
          ...addition,
        });
        assert.equal(result.status, 400);
        assert.equal((await attacker("/workspace")).status, 401);
      }
      assert.equal(
        db.get("SELECT COUNT(*) AS n FROM operators WHERE slug=?", [
          "injection",
        ]).n,
        0,
      );
      assert.equal(
        (
          await a("/members/invite", "POST", {
            name: "Escalada",
            email: "attack@test.example",
            role: "platform_admin",
            tenant_id: aId,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await a("/auth/setup", "POST", {
            name: "Escalada",
            email: "attack@test.example",
            password,
          })
        ).status,
        404,
      );
    },
  );
  await t.test(
    "Todas las operaciones globales quedan fuera del espacio de operadora",
    async () => {
      // Provider-only endpoints do not exist in the operator space at all.
      for (const [route, method, body] of [
        ["/operators", "POST", {}],
        [
          `/operators/${bId}/status`,
          "PATCH",
          { status: "active", reason: "Ataque" },
        ],
        ["/contracts", "POST", {}],
        ["/entitlements", "POST", {}],
        ["/operators/no-existe/activate", "POST", {}],
        ["/evidence", "POST", {}],
        ["/invoices", "POST", {}],
        ["/games/koi-dorado/versions", "POST", {}],
        ["/versions/no-existe/review", "POST", {}],
        ["/versions/no-existe/publish", "POST", {}],
      ])
        assert.equal((await a(route, method, body)).status, 404, route);
      assert.equal(
        (
          await a("/settings", "PATCH", {
            tenant_id: bId,
            company: "Ataque",
            locale: "es",
            timezone: "UTC",
          })
        ).status,
        403,
      );
      // A ticket always lands in the author's own operator, whatever it asks for.
      const ticket = await a("/tickets", "POST", {
        tenant_id: bId,
        subject: "Propio",
        priority: "normal",
        message: "Siempre a mi operadora",
      });
      assert.equal(ticket.status, 201);
      assert.equal(
        db.get("SELECT tenant_id FROM tickets WHERE id=?", [ticket.data.id])
          .tenant_id,
        aId,
      );
      db.transaction(() =>
        db.run("DELETE FROM messages WHERE ticket_id=?", [ticket.data.id]),
      );
      db.transaction(() =>
        db.run("DELETE FROM tickets WHERE id=?", [ticket.data.id]),
      );
      assert.equal(
        (await a(`/members/${adminId}/suspend`, "POST", {})).status,
        404,
      );
      assert.equal(
        (await a(`/members/${bUser}/suspend`, "POST", {})).status,
        404,
      );
      assert.equal((await a("/me")).data.user.role, "operator_admin");
      assert.ok(
        (await a("/workspace")).data.audit.some(
          (event) => event.action === "access.denied",
        ),
      );
    },
  );
  await t.test(
    "Soporte propio, sin acceso cruzado por identificadores",
    async () => {
      const ticket = await b("/tickets", "POST", {
        tenant_id: bId,
        subject: "Privado B",
        priority: "normal",
        message: "Solo operadora B",
      });
      assert.equal(ticket.status, 201);
      assert.equal(
        (await a(`/tickets/${ticket.data.id}`, "PATCH", { message: "Ataque" }))
          .status,
        404,
      );
      assert.equal((await a("/workspace")).data.tickets.length, 0);
      assert.equal(
        (await b("/workspace")).data.tickets[0].subject,
        "Privado B",
      );
    },
  );
  await t.test(
    "Duplicados y contraseñas inválidas no dejan cuentas o espacios huérfanos",
    async () => {
      const requester = client();
      assert.equal(
        (
          await requester("/auth/register-agency", "POST", {
            ...registration("mismatch", "mismatch@test.example"),
            password_confirm: "incorrect",
          })
        ).status,
        400,
      );
      assert.equal(
        db.get("SELECT COUNT(*) AS n FROM operators WHERE slug=?", ["mismatch"])
          .n,
        0,
      );
      assert.equal(
        (
          await requester(
            "/auth/register-agency",
            "POST",
            registration("propia-a", "duplicate@test.example"),
          )
        ).status,
        409,
      );
      assert.equal(
        db.get("SELECT COUNT(*) AS n FROM users WHERE email=?", [
          "duplicate@test.example",
        ]).n,
        0,
      );
      assert.equal(
        (
          await requester(
            "/auth/register-agency",
            "POST",
            registration("orphan", "a@test.example"),
          )
        ).status,
        409,
      );
      assert.equal(
        db.get("SELECT COUNT(*) AS n FROM operators WHERE slug=?", ["orphan"])
          .n,
        0,
      );
    },
  );
  await t.test(
    "Registrar otra cuenta exige cerrar explícitamente la sesión actual",
    async () => {
      assert.equal(
        (
          await a(
            "/auth/register-agency",
            "POST",
            registration("unexpected", "unexpected@test.example"),
          )
        ).status,
        409,
      );
      assert.equal((await a("/me")).data.user.id, aUser);
      const oldCookie = a.cookie();
      assert.equal((await a("/auth/logout", "POST", {})).status, 200);
      const reused = await fetch(`${origin}/api/operator/v1/workspace`, {
        headers: { Cookie: oldCookie },
      });
      assert.equal(reused.status, 401);
      assert.equal(
        (await a("/auth/login", "POST", { email: "b@test.example", password }))
          .status,
        200,
      );
      const current = (await a("/workspace")).data;
      assert.equal(current.user.id, bUser);
      assert.equal(current.tenant, bId);
      assert.ok(!JSON.stringify(current).includes("a@test.example"));
    },
  );
  await t.test(
    "Cada espacio solo abre sesión para su tipo de cuenta y su cookie no sirve en otro",
    async () => {
      const operatorAtAdmin = client("admin");
      const denied = await operatorAtAdmin("/auth/login", "POST", {
        email: "b@test.example",
        password,
      });
      assert.equal(denied.status, 403);
      assert.match(denied.data.error, /consola de operadoras/);
      assert.equal(operatorAtAdmin.cookie(), "");
      assert.equal((await operatorAtAdmin("/me")).status, 401);

      const adminAtAgency = client("agency");
      const refused = await adminAtAgency("/auth/login", "POST", {
        email: "provider@test.example",
        password,
      });
      assert.equal(refused.status, 403);
      assert.match(refused.data.error, /consola de administración/);
      assert.equal(adminAtAgency.cookie(), "");

      const adminSpace = client("admin");
      const okAdmin = await adminSpace("/auth/login", "POST", {
        email: "provider@test.example",
        password,
      });
      assert.equal(okAdmin.status, 200);
      assert.equal(okAdmin.data.user.global, true);
      assert.match(adminSpace.cookie(), /^ml_admin=/);

      const operatorSpace = client("operator");
      const okOperator = await operatorSpace("/auth/login", "POST", {
        email: "b@test.example",
        password,
      });
      assert.equal(okOperator.status, 200);
      assert.equal(okOperator.data.user.tenant_id, bId);
      assert.match(operatorSpace.cookie(), /^ml_operator=/);

      // The cookie is scoped to its space's API path and bound to it server-side.
      const login = await fetch(`${origin}/api/admin/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-App-Request": "1" },
        body: JSON.stringify({ email: "provider@test.example", password }),
      });
      assert.match(login.headers.get("set-cookie"), /Path=\/api\/admin;/);
      const adminToken = adminSpace.cookie().split("=")[1];
      for (const space of ["operator", "agency"]) {
        const forged = await fetch(`${origin}/api/${space}/v1/me`, {
          headers: { Cookie: `ml_${space}=${adminToken}` },
        });
        assert.equal(forged.status, 401, space);
      }
      const operatorToken = operatorSpace.cookie().split("=")[1];
      const escalated = await fetch(`${origin}/api/admin/v1/workspace`, {
        headers: { Cookie: `ml_admin=${operatorToken}` },
      });
      assert.equal(escalated.status, 401);
      assert.equal((await fetch(`${origin}/api/v1/workspace`)).status, 404);
    },
  );
  await t.test(
    "Ámbitos malformados denegados por código y base de datos",
    async () => {
      assert.equal(
        hasValidScope({ role: "agency_admin", tenant_id: null }),
        false,
      );
      assert.equal(
        hasValidScope({ role: "agency_admin", tenant_id: aId }),
        false,
      );
      assert.equal(
        hasValidScope({
          role: "operator_admin",
          tenant_id: aId,
          agency_id: "x",
        }),
        false,
      );
      assert.deepEqual(
        permissions({ role: "agency_admin", tenant_id: null }),
        [],
      );
      assert.equal(
        hasValidScope({ role: "platform_admin", tenant_id: aId }),
        false,
      );
      assert.deepEqual(
        permissions({ role: "platform_admin", tenant_id: aId }),
        [],
      );
      assert.throws(
        () =>
          db.transaction(() =>
            db.run("UPDATE users SET tenant_id=NULL WHERE id=?", [aUser]),
          ),
        /Invalid user role or tenant scope/,
      );
      assert.throws(
        () =>
          db.transaction(() =>
            db.run("UPDATE users SET role='platform_admin' WHERE id=?", [
              aUser,
            ]),
          ),
        /Invalid user role or tenant scope/,
      );
      assert.equal((await b("/workspace")).data.user.role, "operator_admin");
    },
  );
});
