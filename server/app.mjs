import http from "node:http";
import { randomUUID } from "node:crypto";
import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  catalog,
  openDatabase,
  uid,
  now,
  ownCatalogReference,
} from "./database.mjs";
import {
  hash,
  secretToken,
  hashPassword,
  verifyPassword,
  isGlobal,
  isOperatorUser,
  isAgencyUser,
  levelOf,
  rolesFor,
  permissions,
  hasValidScope,
} from "./security.mjs";
import { loadGames } from "./vendor/vlt/server/games/index.js";
import { Drbg, newSeed } from "./vendor/vlt/server/rng.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const engines = loadGames();
const today = () => now().slice(0, 10);
const fail = (status, message) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};
const text = (value, label, max = 200) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    fail(400, `${label}: valor obligatorio, máximo ${max} caracteres.`);
  return value.trim();
};
const email = (value) => {
  const result = text(value, "Correo", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
    fail(400, "Introduce un correo válido.");
  return result;
};
const date = (value, label) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    fail(400, `${label}: fecha inválida.`);
  return value;
};
const password = (value) => {
  if (typeof value !== "string" || value.length < 8 || value.length > 128)
    fail(400, "La contraseña debe tener entre 8 y 128 caracteres.");
  return value;
};
const choose = (value, options, label) => {
  if (!options.includes(value)) fail(400, `${label}: opción inválida.`);
  return value;
};
const safeUser = (u) =>
  u && {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    tenant_id: u.tenant_id,
    agency_id: u.agency_id || null,
    status: u.status,
    created_at: u.created_at,
    permissions: permissions(u),
    global: isGlobal(u),
    level: levelOf(u),
  };
/** Each private space is its own app, API prefix, cookie and session. */
export const SPACES = ["admin", "operator", "agency"];
export const SPACE_PORTS = {
  public: 5173,
  admin: 5174,
  operator: 5175,
  agency: 5176,
};
const defaultOrigins = Object.values(SPACE_PORTS).flatMap((port) => [
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`,
]);
const wrongSpace = {
  admin:
    "Esta cuenta es del equipo administrador. Entra desde la consola de administración.",
  operator:
    "Esta cuenta es de una operadora. Entra desde la consola de operadoras.",
  agency: "Esta cuenta es de una agencia. Entra desde el portal de agencias.",
};

export async function createApp({
  dataDir = path.join(root, "data"),
  allowedOrigins = [
    ...defaultOrigins,
    ...String(process.env.ALLOWED_ORIGINS || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ],
  staticDir = path.join(root, "dist", "marketplace"),
} = {}) {
  const db = await openDatabase(dataDir);
  const rate = new Map();
  const audit = (
    user,
    action,
    type,
    id,
    tenant = null,
    detail = "",
    correlation = uid(),
    agency = user?.agency_id || null,
  ) =>
    db.run(
      "INSERT INTO audit(id,tenant_id,actor_id,actor_name,action,resource_type,resource_id,detail,occurred_at,correlation_id,agency_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      [
        uid(),
        tenant,
        user?.id || null,
        user?.name || "Sistema",
        action,
        type,
        id,
        detail,
        now(),
        correlation,
        agency,
      ],
    );
  const authorize = (u, permission) => {
    if (!permissions(u).includes(permission))
      fail(403, "No tienes permiso para esta acción.");
  };
  // Operator-level scope: the platform sees every operator, everyone else only their own.
  const tenantScope = (u, id) => {
    if (!id || (!isGlobal(u) && u.tenant_id !== id))
      fail(403, "No tienes acceso a este espacio.");
    const operator = db.get("SELECT * FROM operators WHERE id=?", [id]);
    if (!operator) fail(404, "Operadora no encontrada.");
    return operator;
  };
  // Agency-level scope: an operator reaches its own agencies, an agency only itself.
  const agencyScope = (u, id) => {
    const agency = id && db.get("SELECT * FROM agencies WHERE id=?", [id]);
    if (!agency) fail(404, "Agencia no encontrada.");
    if (
      !isGlobal(u) &&
      (agency.operator_id !== u.tenant_id ||
        (isAgencyUser(u) && agency.id !== u.agency_id))
    )
      fail(403, "No tienes acceso a esta agencia.");
    return agency;
  };
  const globalOnly = (u) => {
    if (!isGlobal(u)) fail(403, "Esta acción requiere un rol del proveedor.");
  };
  const requestedTenant = (u, params) => {
    const requested = params.get("tenant");
    if (!isGlobal(u) && params.has("tenant") && requested !== u.tenant_id)
      fail(403, "No tienes acceso a este espacio.");
    const target = isGlobal(u) ? requested : u.tenant_id;
    if (target) tenantScope(u, target);
    if (!isGlobal(u) && !target)
      fail(403, "Tu cuenta no tiene un espacio autorizado.");
    return target;
  };
  const getContract = (id) =>
    db.get("SELECT * FROM contracts WHERE id=?", [id]);
  const currentContract = (c) =>
    c &&
    c.status === "approved" &&
    c.starts_at <= today() &&
    c.ends_at >= today();
  // Games an operator may offer today: live entitlement under a current contract.
  const operatorGameIds = (operatorId, requireActive = true) =>
    new Set(
      db
        .all(
          `SELECT DISTINCT e.game_id FROM entitlements e JOIN operators o ON o.id=e.tenant_id JOIN contracts c ON c.id=e.contract_id JOIN games g ON g.id=e.game_id WHERE e.tenant_id=?${requireActive ? " AND o.status='active'" : ""} AND e.status='active' AND e.valid_from<=? AND e.valid_to>=? AND c.status='approved' AND c.starts_at<=? AND c.ends_at>=? AND g.status='published'`,
          [operatorId, today(), today(), today(), today()],
        )
        .map((row) => row.game_id),
    );
  // An agency only offers what its operator assigned AND the operator still holds.
  const agencyGameIds = (agency, requireActive = true) => {
    if (requireActive && agency.status !== "active") return new Set();
    const allowed = operatorGameIds(agency.operator_id, requireActive);
    return new Set(
      db
        .all("SELECT game_id FROM agency_games WHERE agency_id=?", [agency.id])
        .map((row) => row.game_id)
        .filter((id) => allowed.has(id)),
    );
  };
  const publicGames = (ids) =>
    catalog
      .filter((game) => ids.has(game.id))
      .map(({ symbols, ...game }) => game);
  const entitled = (u, gameId) => {
    const game = db.get("SELECT * FROM games WHERE id=?", [gameId]);
    if (!game || game.status !== "published" || !game.rights_reference)
      return false;
    const published = db.get(
      "SELECT checksum FROM versions WHERE game_id=? AND status='published'",
      [gameId],
    );
    if (!published || published.checksum !== engines.get(gameId)?.configHash)
      return false;
    if (isGlobal(u)) return true;
    if (isOperatorUser(u)) return operatorGameIds(u.tenant_id).has(gameId);
    const agency = db.get("SELECT * FROM agencies WHERE id=?", [u.agency_id]);
    return !!agency && agencyGameIds(agency).has(gameId);
  };
  // A session lives in exactly one space: its own cookie name, scoped to that space's API path.
  const sessionCookie = (space, token, maxAge) =>
    `ml_${space}=${token}; HttpOnly; SameSite=Strict; Path=/api/${space}; Max-Age=${maxAge}${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`;
  const loginSession = (u, res, space) => {
    if (levelOf(u) !== space) fail(403, wrongSpace[levelOf(u)]);
    const token = secretToken();
    db.run(
      "INSERT INTO sessions(token,user_id,expires_at,space) VALUES (?,?,?,?)",
      [
        hash(token),
        u.id,
        new Date(Date.now() + 8 * 3600e3).toISOString(),
        space,
      ],
    );
    res.setHeader("Set-Cookie", sessionCookie(space, token, 28800));
  };
  const publicOperators = () =>
    db
      .all(
        "SELECT id,name,slug,jurisdiction,status,sample,created_at FROM operators ORDER BY created_at DESC,slug",
      )
      .map(({ id, ...operator }) => ({
        ...operator,
        games_count: operatorGameIds(id).size,
        agencies_count: db.get(
          "SELECT COUNT(*) AS n FROM agencies WHERE operator_id=? AND status='active'",
          [id],
        ).n,
      }));
  const publicAgencyRows = (operatorId) =>
    db
      .all(
        "SELECT * FROM agencies WHERE operator_id=? AND status='active' ORDER BY name",
        [operatorId],
      )
      .map((agency) => ({
        name: agency.name,
        slug: agency.slug,
        city: agency.city,
        jurisdiction: agency.jurisdiction,
        address: agency.address,
        sample: agency.sample,
        created_at: agency.created_at,
        games_count: agencyGameIds(agency).size,
      }));
  const invitation = (user) => {
    const token = secretToken();
    db.run("INSERT INTO invitations VALUES (?,?,?,NULL)", [
      hash(token),
      user,
      new Date(Date.now() + 48 * 3600e3).toISOString(),
    ]);
    return token;
  };
  const handle = (appDir, spaceUrls) => async (req, res) => {
    const correlation = randomUUID();
    res.setHeader("X-Request-Id", correlation);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    const url = new URL(req.url, "http://localhost");
    let route = url.pathname;
    let space = "public";
    const method = req.method;
    const json = (status, body) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(body));
    };
    let user = null;
    try {
      if (!route.startsWith("/api/")) {
        if (method !== "GET" && method !== "HEAD")
          fail(405, "Método no permitido.");
        const publicDir = appDir;
        const requested = path.resolve(
          publicDir,
          `.${decodeURIComponent(route)}`,
        );
        if (
          !requested.startsWith(publicDir + path.sep) &&
          requested !== publicDir
        )
          fail(403, "Ruta inválida.");
        const file =
          existsSync(requested) && statSync(requested).isFile()
            ? requested
            : path.join(publicDir, "index.html");
        if (!existsSync(file))
          fail(
            404,
            "Ejecuta npm run dev o npm run build para iniciar el portal.",
          );
        const mime = {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".webp": "image/webp",
          ".webm": "video/webm",
          ".woff2": "font/woff2",
        };
        res.setHeader(
          "Content-Type",
          mime[path.extname(file)] || "application/octet-stream",
        );
        // Each app learns where its sibling apps live in this deployment.
        const content =
          path.extname(file) === ".html" && spaceUrls
            ? readFileSync(file, "utf8").replace(
                "</head>",
                `<script>window.__ML_SPACES__=${JSON.stringify(spaceUrls).replace(/</g, "\\u003c")}</script></head>`,
              )
            : readFileSync(file);
        // Byte ranges let the browser seek inside demo videos.
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
        if (range && path.extname(file) === ".webm") {
          const size = content.length;
          const start = range[1]
            ? Number(range[1])
            : Math.max(0, size - Number(range[2]));
          const end =
            range[1] && range[2]
              ? Math.min(Number(range[2]), size - 1)
              : size - 1;
          if (start >= size || start > end) {
            res.writeHead(416, { "Content-Range": `bytes */${size}` });
            return res.end();
          }
          res.writeHead(206, {
            "Accept-Ranges": "bytes",
            "Content-Range": `bytes ${start}-${end}/${size}`,
            "Content-Length": end - start + 1,
          });
          return res.end(
            method === "HEAD" ? undefined : content.subarray(start, end + 1),
          );
        }
        if (path.extname(file) === ".webm")
          res.setHeader("Accept-Ranges", "bytes");
        res.end(method === "HEAD" ? undefined : content);
        return;
      }
      if (method === "GET" && route === "/api/v1/health")
        return json(200, {
          status: "ok",
          mode: "local-demo",
          catalog: catalog.length,
        });
      // /api/<space>/v1/... selects the space; there is no shared, space-less API.
      const scoped = route.match(
        /^\/api\/(admin|operator|agency|public)\/v1(\/.*)?$/,
      );
      if (!scoped) fail(404, "Recurso no encontrado.");
      space = scoped[1];
      route = `/api/v1${scoped[2] || ""}`;
      const only = (...spaces) => {
        if (!spaces.includes(space)) fail(404, "Recurso no encontrado.");
      };
      let body = {};
      if (!["GET", "HEAD"].includes(method)) {
        if (req.headers["x-app-request"] !== "1")
          fail(403, "Cabecera de seguridad requerida.");
        const origin = req.headers.origin;
        const ownOrigin = `http${req.socket.encrypted ? "s" : ""}://${req.headers.host}`;
        if (origin && origin !== ownOrigin && !allowedOrigins.includes(origin))
          fail(403, "Origen no autorizado.");
        if (!req.headers["content-type"]?.startsWith("application/json"))
          fail(415, "Se requiere JSON.");
        let bytes = 0;
        const chunks = [];
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 65536) fail(413, "Solicitud demasiado grande.");
          chunks.push(chunk);
        }
        try {
          body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
        } catch {
          fail(400, "JSON inválido.");
        }
        if (!body || Array.isArray(body) || typeof body !== "object")
          fail(400, "Objeto JSON requerido.");
      }
      // Only this space's cookie is read, and the session must belong to this space.
      const token =
        space === "public"
          ? undefined
          : req.headers.cookie?.match(
              new RegExp(`(?:^|;\\s*)ml_${space}=([a-f0-9]{64})(?:;|$)`),
            )?.[1];
      const session =
        token &&
        db.get(
          "SELECT * FROM sessions WHERE token=? AND expires_at>? AND space=?",
          [hash(token), now(), space],
        );
      user =
        session &&
        db.get("SELECT * FROM users WHERE id=? AND status='active'", [
          session.user_id,
        ]);
      if (user && !hasValidScope(user))
        fail(403, "La cuenta no tiene un ámbito de acceso válido.");
      if (user && levelOf(user) !== space) user = null;
      if (method === "GET" && route === "/api/v1/auth/status") {
        only(...SPACES);
        return json(200, {
          space,
          setupRequired:
            space === "admin" &&
            !db.get(
              "SELECT id FROM users WHERE role='platform_admin' AND tenant_id IS NULL LIMIT 1",
            ),
          user: safeUser(user) || null,
        });
      }
      if (
        method === "POST" &&
        ["/api/v1/auth/setup", "/api/v1/auth/login"].includes(route)
      ) {
        only(...SPACES);
        const key = `${req.socket.remoteAddress}:${String(body.email).toLowerCase()}`;
        const bucket = rate.get(key) || { count: 0, time: Date.now() };
        if (Date.now() - bucket.time > 300e3) {
          bucket.count = 0;
          bucket.time = Date.now();
        }
        bucket.count++;
        rate.set(key, bucket);
        if (rate.size > 5000) rate.delete(rate.keys().next().value);
        if (bucket.count > 8)
          fail(
            429,
            "Demasiados intentos. Vuelve a intentarlo en cinco minutos.",
          );
        if (route.endsWith("/setup")) {
          only("admin");
          if (
            db.get(
              "SELECT id FROM users WHERE role='platform_admin' AND tenant_id IS NULL LIMIT 1",
            )
          )
            fail(409, "El proveedor ya está configurado.");
          const id = uid(),
            name = text(body.name, "Nombre"),
            mail = email(body.email),
            encoded = hashPassword(password(body.password));
          db.transaction(() => {
            db.run(
              "INSERT INTO users(id,name,email,password,role,created_at) VALUES (?,?,?,?,?,?)",
              [id, name, mail, encoded, "platform_admin", now()],
            );
            user = db.get("SELECT * FROM users WHERE id=?", [id]);
            loginSession(user, res, space);
            audit(user, "provider.created", "user", id);
          });
        } else {
          const mail = email(body.email);
          const found = db.get("SELECT * FROM users WHERE email=?", [mail]);
          if (
            !verifyPassword(
              String(body.password || "").slice(0, 128),
              found?.password,
            ) ||
            found.status !== "active"
          ) {
            db.transaction(() =>
              audit(
                null,
                "auth.failed",
                "session",
                "login",
                null,
                "Credenciales no válidas",
                correlation,
              ),
            );
            fail(401, "Correo o contraseña incorrectos.");
          }
          if (!hasValidScope(found))
            fail(403, "La cuenta no tiene un ámbito de acceso válido.");
          // Each space only opens sessions for its own kind of account.
          if (levelOf(found) !== space) fail(403, wrongSpace[levelOf(found)]);
          user = found;
          db.transaction(() => {
            if (token)
              db.run("DELETE FROM sessions WHERE token=?", [hash(token)]);
            loginSession(user, res, space);
            audit(
              user,
              "auth.password_verified",
              "session",
              user.id,
              user.tenant_id,
            );
          });
        }
        return json(200, { user: safeUser(user) });
      }
      if (method === "POST" && route === "/api/v1/auth/accept-invite") {
        only(...SPACES);
        const invite = db.get(
          "SELECT * FROM invitations WHERE token=? AND used_at IS NULL AND expires_at>?",
          [hash(text(body.token, "Invitación")), now()],
        );
        if (!invite) fail(400, "La invitación expiró o ya fue utilizada.");
        if (user)
          fail(
            409,
            "Cierra tu sesión antes de aceptar una invitación para otra cuenta.",
          );
        const invited = db.get("SELECT * FROM users WHERE id=?", [
          invite.user_id,
        ]);
        if (levelOf(invited) !== space) fail(403, wrongSpace[levelOf(invited)]);
        const encoded = hashPassword(password(body.password));
        db.transaction(() => {
          db.run(
            "UPDATE users SET password=?,status='active',name=? WHERE id=?",
            [encoded, text(body.name, "Nombre"), invite.user_id],
          );
          db.run("UPDATE invitations SET used_at=? WHERE token=?", [
            now(),
            invite.token,
          ]);
          user = db.get("SELECT * FROM users WHERE id=?", [invite.user_id]);
          loginSession(user, res, space);
          audit(user, "invite.accepted", "user", user.id, user.tenant_id);
        });
        return json(200, { user: safeUser(user) });
      }
      if (method === "GET" && route === "/api/v1/operators") {
        only("public");
        return json(200, { items: publicOperators() });
      }
      const publicOperatorMatch = route.match(
        /^\/api\/v1\/operators\/([a-z0-9-]+)(?:\/agencies\/([a-z0-9-]+))?$/,
      );
      if (method === "GET" && publicOperatorMatch) {
        only("public");
        const operator = db.get("SELECT * FROM operators WHERE slug=?", [
          publicOperatorMatch[1],
        ]);
        if (!operator) fail(404, "Operadora no encontrada.");
        const summary = publicOperators().find(
          (item) => item.slug === operator.slug,
        );
        if (publicOperatorMatch[2]) {
          const agency = db.get(
            "SELECT * FROM agencies WHERE operator_id=? AND slug=? AND status='active'",
            [operator.id, publicOperatorMatch[2]],
          );
          if (!agency) fail(404, "Agencia no encontrada.");
          return json(200, {
            operator: summary,
            agency: publicAgencyRows(operator.id).find(
              (item) => item.slug === agency.slug,
            ),
            games: publicGames(agencyGameIds(agency)),
          });
        }
        return json(200, {
          operator: summary,
          games: publicGames(operatorGameIds(operator.id)),
          agencies: publicAgencyRows(operator.id),
        });
      }
      if (method === "GET" && route === "/api/v1/games") {
        only("public");
        return json(200, {
          items: catalog
            .filter((g) =>
              db.get("SELECT id FROM games WHERE id=? AND status='published'", [
                g.id,
              ]),
            )
            .map(({ symbols, ...g }) => g),
        });
      }
      if (method === "POST" && route === "/api/v1/auth/register-operator") {
        only("operator");
        if (user)
          fail(
            409,
            "Cierra tu sesión antes de crear la cuenta de otra operadora.",
          );
        if (
          !db.get(
            "SELECT id FROM users WHERE role='platform_admin' AND tenant_id IS NULL LIMIT 1",
          )
        )
          fail(409, "El proveedor debe completar la configuración inicial.");
        if (
          [
            "role",
            "tenant_id",
            "agency_id",
            "global",
            "permissions",
            "user_id",
            "status",
          ].some((key) => Object.hasOwn(body, key))
        )
          fail(
            400,
            "El rol y el espacio se asignan automáticamente durante el registro.",
          );
        const key = `application:${req.socket.remoteAddress}`,
          bucket = rate.get(key) || { count: 0, time: Date.now() };
        if (Date.now() - bucket.time > 3600e3) {
          bucket.count = 0;
          bucket.time = Date.now();
        }
        bucket.count++;
        rate.set(key, bucket);
        if (bucket.count > 10)
          fail(
            429,
            "Se alcanzó el límite de solicitudes. Inténtalo más tarde.",
          );
        const id = uid(),
          ownerId = uid(),
          mail = email(body.email),
          ownerName = text(body.owner_name, "Tu nombre"),
          slug = text(body.slug, "Identificador").toLowerCase();
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
          fail(400, "Usa minúsculas, números y guiones para el identificador.");
        const encoded = hashPassword(password(body.password));
        if (body.password !== body.password_confirm)
          fail(400, "Las contraseñas no coinciden.");
        db.transaction(() => {
          db.run("INSERT INTO operators VALUES (?,?,?,?,?,?,?,?,?,?,?)", [
            id,
            text(body.name, "Empresa"),
            `PENDIENTE-${id}`,
            text(body.jurisdiction, "País"),
            slug,
            mail,
            "requested",
            ownerName,
            0,
            now(),
            now(),
          ]);
          db.run(
            "INSERT INTO users(id,name,email,password,role,tenant_id,status,created_at) VALUES (?,?,?,?,?,?,?,?)",
            [
              ownerId,
              ownerName,
              mail,
              encoded,
              "operator_admin",
              id,
              "active",
              now(),
            ],
          );
          user = db.get("SELECT * FROM users WHERE id=?", [ownerId]);
          audit(user, "operator.self_registered", "operator", id, id);
          loginSession(user, res, "operator");
        });
        return json(201, {
          user: safeUser(user),
          operator: { id, slug, status: "requested" },
        });
      }
      if (space === "public") fail(404, "Recurso no encontrado.");
      if (!user) fail(401, "Inicia sesión para continuar.");
      if (method === "POST" && route === "/api/v1/auth/logout") {
        db.transaction(() => {
          db.run("DELETE FROM sessions WHERE token=?", [hash(token)]);
          audit(user, "auth.logout", "session", user.id, user.tenant_id);
        });
        res.setHeader("Set-Cookie", sessionCookie(space, "", 0));
        return json(200, { ok: true });
      }
      if (method === "GET" && route === "/api/v1/me")
        return json(200, { user: safeUser(user) });
      if (method === "POST" && route === "/api/v1/auth/revoke-sessions") {
        db.transaction(() => {
          db.run("DELETE FROM sessions WHERE user_id=?", [user.id]);
          audit(user, "sessions.revoked", "user", user.id, user.tenant_id);
        });
        return json(200, { ok: true });
      }
      if (method === "GET" && route === "/api/v1/workspace") {
        const settingsFor = (scope) =>
          JSON.parse(
            db.get("SELECT value FROM settings WHERE scope=?", [scope])
              ?.value || "{}",
          );
        const withMessages = (rows) =>
          rows.map((t) => ({
            ...t,
            messages: db.all(
              "SELECT m.*,u.name AS author_name FROM messages m LEFT JOIN users u ON u.id=m.author_id WHERE ticket_id=? ORDER BY created_at",
              [t.id],
            ),
          }));
        const gameRows = (ids) =>
          catalog
            .map((g) => ({
              ...g,
              ...db.get(
                "SELECT status,rights_reference,ownership,updated_at FROM games WHERE id=?",
                [g.id],
              ),
              versions: db.all(
                "SELECT v.*,u.name AS author_name,r.name AS reviewer_name FROM versions v LEFT JOIN users u ON u.id=v.author_id LEFT JOIN users r ON r.id=v.reviewer_id WHERE game_id=? ORDER BY created_at DESC",
                [g.id],
              ),
              canDemo: entitled(user, g.id),
            }))
            .filter((g) => !ids || ids.has(g.id));
        const activity = (where, params) =>
          db.all(
            `SELECT substr(occurred_at,1,10) AS day,COUNT(*) AS count FROM audit WHERE occurred_at>=?${where} GROUP BY substr(occurred_at,1,10) ORDER BY day`,
            [
              new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10),
              ...params,
            ],
          );
        const agencyGames = (rows) =>
          Object.fromEntries(
            rows.map((agency) => [
              agency.id,
              [...agencyGameIds(agency, false)],
            ]),
          );
        if (space === "agency") {
          const agency = agencyScope(user, user.agency_id);
          const operator = db.get("SELECT * FROM operators WHERE id=?", [
            agency.operator_id,
          ]);
          return json(200, {
            space,
            user: safeUser(user),
            tenant: operator.id,
            availableWorkspaces: [],
            // An agency sees who its operator is, never the operator's contacts or legal data.
            operators: [
              {
                id: operator.id,
                name: operator.name,
                slug: operator.slug,
                jurisdiction: operator.jurisdiction,
                status: operator.status,
              },
            ],
            agencies: [agency],
            agencyGames: agencyGames([agency]),
            games: gameRows(agencyGameIds(agency, false)),
            contracts: [],
            entitlements: [],
            users: db.all(
              "SELECT id,name,email,role,tenant_id,agency_id,status,created_at FROM users WHERE agency_id=? ORDER BY created_at DESC",
              [agency.id],
            ),
            tickets: withMessages(
              db.all(
                "SELECT * FROM tickets WHERE agency_id=? ORDER BY updated_at DESC",
                [agency.id],
              ),
            ),
            evidence: [],
            invoices: [],
            brands: [],
            audit: db.all(
              "SELECT * FROM audit WHERE agency_id=? ORDER BY occurred_at DESC LIMIT 150",
              [agency.id],
            ),
            dailyActivity: activity(" AND agency_id=?", [agency.id]),
            settings: settingsFor(operator.id),
            catalogCount: catalog.length,
            mode: "local-demo",
          });
        }
        const tenant = requestedTenant(user, url.searchParams);
        const scoped = (table, order = "created_at DESC") =>
          db.all(
            `SELECT * FROM ${table}${tenant ? " WHERE tenant_id=?" : ""} ORDER BY ${order}`,
            tenant ? [tenant] : [],
          );
        const agencyRows = db.all(
          `SELECT * FROM agencies${tenant ? " WHERE operator_id=?" : ""} ORDER BY created_at DESC`,
          tenant ? [tenant] : [],
        );
        return json(200, {
          space,
          user: safeUser(user),
          tenant: tenant || null,
          availableWorkspaces: isGlobal(user)
            ? db.all("SELECT id,name FROM operators ORDER BY name")
            : [],
          operators: tenant
            ? [tenantScope(user, tenant)]
            : db.all("SELECT * FROM operators ORDER BY created_at DESC"),
          agencies: agencyRows,
          agencyGames: agencyGames(agencyRows),
          games: gameRows(tenant ? operatorGameIds(tenant, false) : null),
          contracts: scoped("contracts"),
          entitlements: scoped("entitlements"),
          users: db.all(
            `SELECT id,name,email,role,tenant_id,agency_id,status,created_at FROM users${tenant ? " WHERE tenant_id=?" : ""} ORDER BY created_at DESC`,
            tenant ? [tenant] : [],
          ),
          tickets: withMessages(scoped("tickets", "updated_at DESC")),
          evidence: scoped("evidence"),
          invoices: scoped("invoices"),
          brands: scoped("brands"),
          audit: db.all(
            `SELECT * FROM audit${tenant ? " WHERE tenant_id=?" : ""} ORDER BY occurred_at DESC LIMIT 150`,
            tenant ? [tenant] : [],
          ),
          dailyActivity: activity(
            tenant ? " AND tenant_id=?" : "",
            tenant ? [tenant] : [],
          ),
          settings: settingsFor(tenant || "global"),
          catalogCount: catalog.length,
          mode: "local-demo",
        });
      }
      if (method === "GET" && route === "/api/v1/reports/export") {
        only("admin", "operator");
        const tenant = requestedTenant(user, url.searchParams);
        const rows = tenant
          ? [tenantScope(user, tenant)]
          : db.all("SELECT * FROM operators");
        const cell = (v) =>
          `"${String(v ?? "")
            .replace(/^[=+@\-\t\r]/, "'$&")
            .replaceAll('"', '""')}"`;
        const csv =
          "\uFEFF" +
          [
            [
              "Operadora",
              "Espacio",
              "País",
              "Estado",
              "Juegos concedidos",
              "Contratos",
              "Agencias",
            ],
            ...rows.map((a) => [
              a.name,
              a.slug,
              a.jurisdiction,
              a.status,
              db.get(
                "SELECT COUNT(DISTINCT e.game_id) AS n FROM entitlements e JOIN contracts c ON c.id=e.contract_id WHERE e.tenant_id=? AND e.status='active' AND e.valid_from<=? AND e.valid_to>=? AND c.status='approved' AND c.starts_at<=? AND c.ends_at>=?",
                [a.id, today(), today(), today(), today()],
              ).n,
              db.get("SELECT COUNT(*) AS n FROM contracts WHERE tenant_id=?", [
                a.id,
              ]).n,
              db.get("SELECT COUNT(*) AS n FROM agencies WHERE operator_id=?", [
                a.id,
              ]).n,
            ]),
          ]
            .map((row) => row.map(cell).join(","))
            .join("\r\n");
        db.transaction(() =>
          audit(
            user,
            "report.exported",
            "report",
            "operator-inventory",
            tenant,
          ),
        );
        res.writeHead(200, {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="market-lotto-reporte.csv"',
          "Cache-Control": "no-store",
        });
        res.end(csv);
        return;
      }
      if (method === "POST" && route === "/api/v1/operators") {
        only("admin");
        globalOnly(user);
        authorize(user, "operator.write");
        const id = uid(),
          name = text(body.name, "Empresa"),
          slug = text(body.slug, "Identificador").toLowerCase();
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
          fail(
            400,
            "El identificador solo admite minúsculas, números y guiones.",
          );
        db.transaction(() => {
          db.run("INSERT INTO operators VALUES (?,?,?,?,?,?,?,?,?,?,?)", [
            id,
            name,
            text(body.legal_id, "Identificación legal"),
            text(body.jurisdiction, "País"),
            slug,
            email(body.email),
            "requested",
            text(body.contact, "Responsable"),
            0,
            now(),
            now(),
          ]);
          audit(user, "operator.created", "operator", id, id);
        });
        return json(201, { id });
      }
      const operatorStatusMatch = route.match(
        /^\/api\/v1\/operators\/([^/]+)\/status$/,
      );
      if (method === "PATCH" && operatorStatusMatch) {
        only("admin");
        globalOnly(user);
        const a = tenantScope(user, operatorStatusMatch[1]);
        const target = choose(
          body.status,
          [
            "requested",
            "review",
            "approved",
            "reserved",
            "configured",
            "active",
            "suspended",
            "closed",
          ],
          "Estado",
        );
        authorize(
          user,
          target === "suspended" &&
            permissions(user).includes("operator.suspend")
            ? "operator.suspend"
            : "operator.write",
        );
        const allowed = {
          requested: ["review"],
          review: ["approved", "closed"],
          approved: ["reserved"],
          reserved: ["configured"],
          configured: ["active"],
          active: ["suspended", "closed"],
          suspended: ["active", "closed"],
          closed: [],
        };
        if (a.status === target) return json(200, { ok: true });
        if (!allowed[a.status].includes(target))
          fail(
            409,
            "La transición no es válida. Sigue el proceso de evaluación de la operadora.",
          );
        if (target === "active") {
          if (
            !db
              .all("SELECT * FROM contracts WHERE tenant_id=?", [a.id])
              .some(currentContract)
          )
            fail(409, "Se requiere un contrato aprobado y vigente.");
          if (
            !db.get(
              "SELECT id FROM evidence WHERE tenant_id=? AND status='approved' AND expires_at>=?",
              [a.id, today()],
            )
          )
            fail(
              409,
              "Se requiere evidencia de cumplimiento aprobada y vigente.",
            );
          if (
            a.status === "suspended" &&
            !text(body.reason, "Motivo de reactivación")
          )
            fail(400, "La reactivación requiere revisión.");
        }
        db.transaction(() => {
          db.run("UPDATE operators SET status=?,updated_at=? WHERE id=?", [
            target,
            now(),
            a.id,
          ]);
          audit(
            user,
            `operator.${target}`,
            "operator",
            a.id,
            a.id,
            String(body.reason || ""),
          );
        });
        return json(200, { ok: true });
      }
      const operatorActivateMatch = route.match(
        /^\/api\/v1\/operators\/([^/]+)\/activate$/,
      );
      if (method === "POST" && operatorActivateMatch) {
        only("admin");
        globalOnly(user);
        authorize(user, "operator.write");
        authorize(user, "contract.approve");
        authorize(user, "evidence.write");
        const a = tenantScope(user, operatorActivateMatch[1]);
        if (a.status === "closed")
          fail(409, "La operadora está cerrada y no se puede activar.");
        const contract = getContract(text(body.contract_id, "Contrato"));
        if (!contract || contract.tenant_id !== a.id)
          fail(400, "El contrato debe pertenecer a la operadora.");
        const day = today();
        if (
          !["approved", "draft"].includes(contract.status) ||
          contract.starts_at > day ||
          contract.ends_at < day
        )
          fail(
            409,
            "Elige un contrato en borrador o aprobado cuyas fechas incluyan hoy.",
          );
        if (a.status === "active" && contract.status === "approved")
          return json(200, { ok: true });
        const reason = text(
          body.reason,
          "Motivo de aprobación y activación",
          500,
        );
        const evidence = db.get(
          "SELECT id FROM evidence WHERE tenant_id=? AND status='approved' AND expires_at>=?",
          [a.id, day],
        );
        const newEvidence = evidence
          ? null
          : {
              reference: text(
                body.evidence_reference,
                "Referencia de cumplimiento",
                500,
              ),
              expiry: date(
                body.evidence_expires_at,
                "Vencimiento de la evidencia",
              ),
            };
        if (newEvidence && newEvidence.expiry < day)
          fail(400, "La evidencia de cumplimiento debe estar vigente.");
        db.transaction(() => {
          if (contract.status === "draft") {
            db.run(
              "UPDATE contracts SET status='approved',reviewer_id=? WHERE id=?",
              [user.id, contract.id],
            );
            audit(
              user,
              "contract.approved",
              "contract",
              contract.id,
              a.id,
              reason,
            );
          }
          if (newEvidence) {
            const evidenceId = uid();
            db.run("INSERT INTO evidence VALUES (?,?,?,?,?,?,?,?,?)", [
              evidenceId,
              a.id,
              "Evidencia de cumplimiento",
              newEvidence.reference,
              a.jurisdiction,
              newEvidence.expiry,
              "approved",
              user.id,
              now(),
            ]);
            audit(
              user,
              "evidence.recorded",
              "evidence",
              evidenceId,
              a.id,
              newEvidence.reference,
            );
          }
          if (a.status !== "active") {
            db.run(
              "UPDATE operators SET status='active',updated_at=? WHERE id=?",
              [now(), a.id],
            );
            audit(user, "operator.active", "operator", a.id, a.id, reason);
          }
        });
        return json(200, { ok: true, contract: contract.reference });
      }
      const gameMatch = route.match(/^\/api\/v1\/games\/([^/]+)\/versions$/);
      if (method === "POST" && gameMatch) {
        only("admin");
        globalOnly(user);
        authorize(user, "catalog.write");
        const game = catalog.find((g) => g.id === gameMatch[1]);
        if (!game) fail(404, "Juego no encontrado.");
        const version = text(body.version, "Versión", 30);
        if (!/^\d+\.\d+\.\d+$/.test(version))
          fail(400, "Usa una versión como 1.0.1.");
        const checksum = text(body.checksum, "Checksum", 64);
        if (!/^[a-f0-9]{64}$/.test(checksum))
          fail(
            400,
            "El checksum SHA-256 debe tener 64 caracteres hexadecimales.",
          );
        const id = uid();
        db.transaction(() => {
          db.run("INSERT INTO versions VALUES (?,?,?,?,?,?,?,?)", [
            id,
            game.id,
            version,
            checksum,
            "review",
            user.id,
            null,
            now(),
          ]);
          audit(user, "version.submitted", "game", game.id, null, version);
        });
        return json(201, { id });
      }
      const ownPublishMatch = route.match(
        /^\/api\/v1\/versions\/([^/]+)\/publish$/,
      );
      if (method === "POST" && ownPublishMatch) {
        only("admin");
        globalOnly(user);
        authorize(user, "catalog.write");
        const v = db.get("SELECT * FROM versions WHERE id=?", [
          ownPublishMatch[1],
        ]);
        if (!v) fail(404, "Versión no encontrada.");
        const game = db.get("SELECT * FROM games WHERE id=?", [v.game_id]);
        if (game.ownership !== "first_party")
          fail(
            403,
            "El contenido de terceros requiere revisión independiente.",
          );
        if (v.status !== "review")
          fail(409, "La versión ya tiene una decisión de publicación.");
        if (v.checksum !== engines.get(v.game_id)?.configHash)
          fail(
            409,
            "El checksum no corresponde al motor instalado. Importa el motor de esta versión antes de publicarla.",
          );
        db.transaction(() => {
          db.run(
            "UPDATE versions SET status='archived' WHERE game_id=? AND status='published'",
            [v.game_id],
          );
          db.run(
            "UPDATE versions SET status='published',reviewer_id=NULL WHERE id=?",
            [v.id],
          );
          db.run(
            "UPDATE games SET status='published',rights_reference=?,reviewer_id=NULL,updated_at=? WHERE id=?",
            [game.rights_reference || ownCatalogReference, now(), v.game_id],
          );
          audit(
            user,
            "version.published_owner",
            "game",
            v.game_id,
            null,
            `${v.version} · ${v.checksum} · ${ownCatalogReference}`,
          );
        });
        return json(200, { ok: true });
      }
      const reviewMatch = route.match(/^\/api\/v1\/versions\/([^/]+)\/review$/);
      if (method === "POST" && reviewMatch) {
        only("admin");
        globalOnly(user);
        authorize(user, "catalog.approve");
        const v = db.get("SELECT * FROM versions WHERE id=?", [reviewMatch[1]]);
        if (!v) fail(404, "Versión no encontrada.");
        if (v.status !== "review") fail(409, "La versión ya fue revisada.");
        if (v.author_id === user.id)
          fail(403, "El autor no puede aprobar su propia versión.");
        const status = choose(
          body.status,
          ["published", "rejected"],
          "Revisión",
        );
        const reference = text(
          body.reference,
          "Referencia documental de derechos",
          500,
        );
        db.transaction(() => {
          if (status === "published") {
            db.run(
              "UPDATE versions SET status='archived' WHERE game_id=? AND status='published'",
              [v.game_id],
            );
            db.run(
              "UPDATE games SET status='published',rights_reference=?,reviewer_id=?,updated_at=? WHERE id=?",
              [reference, user.id, now(), v.game_id],
            );
          }
          db.run("UPDATE versions SET status=?,reviewer_id=? WHERE id=?", [
            status,
            user.id,
            v.id,
          ]);
          audit(user, `version.${status}`, "game", v.game_id, null, reference);
        });
        return json(200, { ok: true });
      }
      if (method === "POST" && route === "/api/v1/contracts") {
        only("admin");
        globalOnly(user);
        authorize(user, "contract.write");
        const a = tenantScope(user, body.tenant_id),
          start = date(body.starts_at, "Inicio"),
          end = date(body.ends_at, "Fin");
        if (start > end)
          fail(400, "La fecha final debe ser posterior al inicio.");
        const id = uid();
        db.transaction(() => {
          db.run("INSERT INTO contracts VALUES (?,?,?,?,?,?,?,?,?,?)", [
            id,
            a.id,
            text(body.reference, "Referencia"),
            start,
            end,
            "draft",
            user.id,
            null,
            String(body.notes || "").slice(0, 3000),
            now(),
          ]);
          audit(user, "contract.created", "contract", id, a.id);
        });
        return json(201, { id });
      }
      const contractMatch = route.match(
        /^\/api\/v1\/contracts\/([^/]+)\/review$/,
      );
      if (method === "POST" && contractMatch) {
        only("admin");
        globalOnly(user);
        authorize(user, "contract.approve");
        const c = getContract(contractMatch[1]);
        if (!c) fail(404, "Contrato no encontrado.");
        if (c.status !== "draft") fail(409, "Este contrato ya fue revisado.");
        // Reviewers keep four eyes; the platform owner may approve their own drafts.
        if (c.author_id === user.id && user.role !== "platform_admin")
          fail(403, "El autor no puede aprobar su propio contrato.");
        const status = choose(
          body.status,
          ["approved", "rejected"],
          "Revisión",
        );
        const reason = text(body.reason, "Referencia de revisión", 500);
        db.transaction(() => {
          db.run("UPDATE contracts SET status=?,reviewer_id=? WHERE id=?", [
            status,
            user.id,
            c.id,
          ]);
          audit(
            user,
            `contract.${status}`,
            "contract",
            c.id,
            c.tenant_id,
            reason,
          );
        });
        return json(200, { ok: true });
      }
      if (method === "POST" && route === "/api/v1/entitlements") {
        only("admin");
        globalOnly(user);
        authorize(user, "entitlement.write");
        const c = getContract(text(body.contract_id, "Contrato")),
          a = tenantScope(user, body.tenant_id ?? c?.tenant_id),
          game = db.get("SELECT * FROM games WHERE id=?", [body.game_id]);
        if (!c || c.tenant_id !== a.id)
          fail(400, "El contrato debe pertenecer a la operadora.");
        if (!currentContract(c))
          fail(
            409,
            "Selecciona un contrato aprobado y vigente. Puedes aprobarlo desde Contratos.",
          );
        if (!game || game.status !== "published")
          fail(
            409,
            "El juego debe tener una versión publicada y derechos revisados.",
          );
        const start = date(body.valid_from, "Inicio"),
          end = date(body.valid_to || c.ends_at, "Fin");
        if (start > end || start < c.starts_at || end > c.ends_at)
          fail(400, "La vigencia debe estar dentro del contrato.");
        const id = uid();
        db.transaction(() => {
          db.run("INSERT INTO entitlements VALUES (?,?,?,?,?,?,?,?)", [
            id,
            a.id,
            game.id,
            c.id,
            start,
            end,
            "active",
            now(),
          ]);
          audit(user, "entitlement.granted", "entitlement", id, a.id, game.id);
        });
        return json(201, { id });
      }
      const entitlementMatch = route.match(
        /^\/api\/v1\/entitlements\/([^/]+)\/revoke$/,
      );
      if (method === "POST" && entitlementMatch) {
        only("admin");
        globalOnly(user);
        authorize(user, "entitlement.write");
        const e = db.get("SELECT * FROM entitlements WHERE id=?", [
          entitlementMatch[1],
        ]);
        if (!e) fail(404, "Derecho no encontrado.");
        db.transaction(() => {
          db.run("UPDATE entitlements SET status='revoked' WHERE id=?", [e.id]);
          audit(user, "entitlement.revoked", "entitlement", e.id, e.tenant_id);
        });
        return json(200, { ok: true });
      }
      if (method === "POST" && route === "/api/v1/members/invite") {
        authorize(user, "member.write");
        const role = choose(
          body.role,
          [
            ...rolesFor("admin"),
            ...rolesFor("operator"),
            ...rolesFor("agency"),
          ],
          "Rol",
        );
        let tenant = null,
          agencyId = null;
        if (space === "admin") {
          // The platform invites its own team, or the first users of an operator.
          if (body.tenant_id) {
            tenant = tenantScope(user, body.tenant_id).id;
            if (!rolesFor("operator").includes(role))
              fail(400, "El rol no corresponde al espacio.");
          } else if (!rolesFor("admin").includes(role))
            fail(400, "El rol no corresponde al espacio.");
        } else if (space === "operator") {
          // An operator invites its team, or the people of one of its agencies.
          tenant = user.tenant_id;
          if (body.agency_id) {
            agencyId = agencyScope(user, body.agency_id).id;
            if (!rolesFor("agency").includes(role))
              fail(403, "Ese rol no se puede asignar en una agencia.");
          } else if (!rolesFor("operator").includes(role))
            fail(
              403,
              "Solo puedes invitar usuarios a tu operadora o a sus agencias.",
            );
        } else {
          tenant = user.tenant_id;
          agencyId = user.agency_id;
          if (!rolesFor("agency").includes(role))
            fail(403, "Solo puedes invitar usuarios a tu agencia.");
        }
        const mail = email(body.email),
          name = text(body.name, "Nombre"),
          id = uid();
        let inviteToken;
        db.transaction(() => {
          db.run(
            "INSERT INTO users(id,name,email,role,tenant_id,agency_id,status,created_at) VALUES (?,?,?,?,?,?,?,?)",
            [id, name, mail, role, tenant, agencyId, "invited", now()],
          );
          inviteToken = invitation(id);
          audit(
            user,
            "member.invited",
            "user",
            id,
            tenant,
            role,
            uid(),
            agencyId,
          );
        });
        const invitedLevel = agencyId
          ? "agency"
          : tenant
            ? "operator"
            : "admin";
        return json(201, { id, inviteToken, level: invitedLevel });
      }
      const memberMatch = route.match(/^\/api\/v1\/members\/([^/]+)\/suspend$/);
      if (method === "POST" && memberMatch) {
        authorize(user, "member.write");
        const member = db.get("SELECT * FROM users WHERE id=?", [
          memberMatch[1],
        ]);
        const reachable =
          member &&
          (space === "admin"
            ? true
            : space === "operator"
              ? member.tenant_id === user.tenant_id
              : member.agency_id === user.agency_id);
        if (!reachable) fail(404, "Usuario no encontrado.");
        if (member.id === user.id)
          fail(409, "No puedes suspender tu propia cuenta.");
        db.transaction(() => {
          db.run("UPDATE users SET status='suspended' WHERE id=?", [member.id]);
          db.run("DELETE FROM sessions WHERE user_id=?", [member.id]);
          audit(
            user,
            "member.suspended",
            "user",
            member.id,
            member.tenant_id,
            "",
            uid(),
            member.agency_id || null,
          );
        });
        return json(200, { ok: true });
      }
      if (method === "POST" && route === "/api/v1/tickets") {
        authorize(user, "support.write");
        // Agencies write to their operator; operators write to the platform.
        const operator =
          space === "admin"
            ? tenantScope(user, body.tenant_id)
            : tenantScope(user, user.tenant_id);
        const agencyId = space === "agency" ? user.agency_id : null;
        const id = uid();
        db.transaction(() => {
          db.run(
            "INSERT INTO tickets(id,tenant_id,subject,priority,status,author_id,created_at,updated_at,agency_id) VALUES (?,?,?,?,?,?,?,?,?)",
            [
              id,
              operator.id,
              text(body.subject, "Asunto"),
              choose(
                body.priority,
                ["low", "normal", "high", "urgent"],
                "Prioridad",
              ),
              "open",
              user.id,
              now(),
              now(),
              agencyId,
            ],
          );
          db.run("INSERT INTO messages VALUES (?,?,?,?,?)", [
            uid(),
            id,
            user.id,
            text(body.message, "Descripción", 4000),
            now(),
          ]);
          audit(user, "ticket.created", "ticket", id, operator.id);
        });
        return json(201, { id });
      }
      const ticketMatch = route.match(/^\/api\/v1\/tickets\/([^/]+)$/);
      if (method === "PATCH" && ticketMatch) {
        authorize(user, "support.write");
        const ticket = db.get("SELECT * FROM tickets WHERE id=?", [
          ticketMatch[1],
        ]);
        const reachable =
          ticket &&
          (space === "admin"
            ? !ticket.agency_id
            : space === "operator"
              ? ticket.tenant_id === user.tenant_id
              : ticket.agency_id === user.agency_id);
        if (!reachable) fail(404, "Ticket no encontrado.");
        db.transaction(() => {
          if (body.message)
            db.run("INSERT INTO messages VALUES (?,?,?,?,?)", [
              uid(),
              ticket.id,
              user.id,
              text(body.message, "Mensaje", 4000),
              now(),
            ]);
          if (body.status)
            db.run("UPDATE tickets SET status=? WHERE id=?", [
              choose(body.status, ["open", "progress", "resolved"], "Estado"),
              ticket.id,
            ]);
          db.run("UPDATE tickets SET updated_at=? WHERE id=?", [
            now(),
            ticket.id,
          ]);
          audit(
            user,
            "ticket.updated",
            "ticket",
            ticket.id,
            ticket.tenant_id,
            "",
            uid(),
            ticket.agency_id || null,
          );
        });
        return json(200, { ok: true });
      }
      // Operators run their own agencies: create, edit, suspend and assign games.
      if (method === "POST" && route === "/api/v1/agencies") {
        only("operator");
        authorize(user, "agency.write");
        const slug = text(body.slug, "Identificador", 60).toLowerCase();
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
          fail(400, "Usa minúsculas, números y guiones para el identificador.");
        const id = uid();
        db.transaction(() => {
          db.run(
            "INSERT INTO agencies(id,operator_id,name,slug,city,jurisdiction,address,status,sample,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            [
              id,
              user.tenant_id,
              text(body.name, "Nombre de la agencia"),
              slug,
              text(body.city, "Ciudad"),
              text(body.jurisdiction, "País"),
              String(body.address || "")
                .trim()
                .slice(0, 200),
              "active",
              0,
              now(),
              now(),
            ],
          );
          audit(
            user,
            "agency.created",
            "agency",
            id,
            user.tenant_id,
            slug,
            uid(),
            id,
          );
        });
        return json(201, { id, slug });
      }
      const agencyEditMatch = route.match(/^\/api\/v1\/agencies\/([^/]+)$/);
      if (method === "PATCH" && agencyEditMatch) {
        only("operator");
        authorize(user, "agency.write");
        const agency = agencyScope(user, agencyEditMatch[1]);
        const next = {
          name:
            body.name === undefined
              ? agency.name
              : text(body.name, "Nombre de la agencia"),
          city:
            body.city === undefined ? agency.city : text(body.city, "Ciudad"),
          address:
            body.address === undefined
              ? agency.address
              : String(body.address).trim().slice(0, 200),
          status:
            body.status === undefined
              ? agency.status
              : choose(body.status, ["active", "suspended"], "Estado"),
        };
        db.transaction(() => {
          db.run(
            "UPDATE agencies SET name=?,city=?,address=?,status=?,updated_at=? WHERE id=?",
            [next.name, next.city, next.address, next.status, now(), agency.id],
          );
          if (next.status === "suspended" && agency.status !== "suspended")
            db.run(
              "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE agency_id=?)",
              [agency.id],
            );
          audit(
            user,
            next.status !== agency.status
              ? `agency.${next.status}`
              : "agency.updated",
            "agency",
            agency.id,
            agency.operator_id,
            "",
            uid(),
            agency.id,
          );
        });
        return json(200, { ok: true });
      }
      const agencyGamesMatch = route.match(
        /^\/api\/v1\/agencies\/([^/]+)\/games$/,
      );
      if (method === "PUT" && agencyGamesMatch) {
        only("operator");
        authorize(user, "agency.assign");
        const agency = agencyScope(user, agencyGamesMatch[1]);
        if (!Array.isArray(body.game_ids) || body.game_ids.length > 500)
          fail(400, "Indica la lista de juegos.");
        const ids = [...new Set(body.game_ids.map(String))];
        const allowed = operatorGameIds(user.tenant_id, false);
        const foreign = ids.filter((id) => !allowed.has(id));
        if (foreign.length)
          fail(
            403,
            "Solo puedes asignar juegos que tu operadora tiene concedidos y vigentes.",
          );
        db.transaction(() => {
          db.run("DELETE FROM agency_games WHERE agency_id=?", [agency.id]);
          for (const gameId of ids)
            db.run(
              "INSERT INTO agency_games(agency_id,game_id,assigned_by,created_at) VALUES (?,?,?,?)",
              [agency.id, gameId, user.id, now()],
            );
          audit(
            user,
            "agency.games_assigned",
            "agency",
            agency.id,
            agency.operator_id,
            ids.join(","),
            uid(),
            agency.id,
          );
        });
        return json(200, { ok: true, games: ids.length });
      }
      if (method === "POST" && route === "/api/v1/evidence") {
        only("admin");
        globalOnly(user);
        authorize(user, "evidence.write");
        if (body.tenant_id) tenantScope(user, body.tenant_id);
        const id = uid();
        db.transaction(() => {
          db.run("INSERT INTO evidence VALUES (?,?,?,?,?,?,?,?,?)", [
            id,
            body.tenant_id || null,
            text(body.title, "Documento"),
            text(body.reference, "Referencia verificable", 500),
            text(body.jurisdiction, "Jurisdicción"),
            date(body.expires_at, "Vencimiento"),
            choose(body.status, ["review", "approved", "rejected"], "Estado"),
            user.id,
            now(),
          ]);
          audit(
            user,
            "evidence.recorded",
            "evidence",
            id,
            body.tenant_id || null,
          );
        });
        return json(201, { id });
      }
      if (method === "POST" && route === "/api/v1/invoices") {
        only("admin");
        globalOnly(user);
        authorize(user, "invoice.write");
        const a = tenantScope(user, body.tenant_id),
          c = getContract(body.contract_id);
        if (!c || c.tenant_id !== a.id || c.status !== "approved")
          fail(400, "Selecciona un contrato aprobado de esta operadora.");
        const cents = Math.round(Number(body.total) * 100);
        if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 1e11)
          fail(400, "Importe inválido.");
        const id = uid();
        db.transaction(() => {
          db.run("INSERT INTO invoices VALUES (?,?,?,?,?,?,?,?,?)", [
            id,
            a.id,
            c.id,
            text(body.number, "Número"),
            choose(body.currency, ["USD", "EUR"], "Moneda"),
            cents,
            "pending",
            date(body.due_at, "Vencimiento"),
            now(),
          ]);
          audit(user, "invoice.created", "invoice", id, a.id);
        });
        return json(201, { id });
      }
      const invoiceMatch = route.match(/^\/api\/v1\/invoices\/([^/]+)\/paid$/);
      if (method === "POST" && invoiceMatch) {
        only("admin");
        globalOnly(user);
        authorize(user, "invoice.write");
        const i = db.get("SELECT * FROM invoices WHERE id=?", [
          invoiceMatch[1],
        ]);
        if (!i) fail(404, "Factura no encontrada.");
        db.transaction(() => {
          db.run("UPDATE invoices SET status='paid' WHERE id=?", [i.id]);
          audit(user, "invoice.paid", "invoice", i.id, i.tenant_id);
        });
        return json(200, { ok: true });
      }
      if (method === "POST" && route === "/api/v1/brands") {
        only("admin", "operator");
        authorize(user, "brand.write");
        const a = tenantScope(user, body.tenant_id),
          id = uid();
        const color = text(body.color, "Color", 7);
        if (!/^#[a-fA-F0-9]{6}$/.test(color))
          fail(400, "Color hexadecimal inválido.");
        db.transaction(() => {
          db.run("INSERT INTO brands VALUES (?,?,?,?,?)", [
            id,
            a.id,
            text(body.name, "Marca"),
            color,
            now(),
          ]);
          audit(user, "brand.created", "brand", id, a.id);
        });
        return json(201, { id });
      }
      if (method === "PATCH" && route === "/api/v1/settings") {
        only("admin", "operator");
        authorize(user, "settings.write");
        const tenant = body.tenant_id || null;
        if (tenant) tenantScope(user, tenant);
        else globalOnly(user);
        const value = {
          company: text(body.company, "Nombre"),
          locale: choose(body.locale, ["es", "en"], "Idioma"),
          timezone: choose(
            body.timezone,
            [
              "America/Caracas",
              "America/Bogota",
              "America/Mexico_City",
              "America/Lima",
              "UTC",
            ],
            "Zona horaria",
          ),
        };
        db.transaction(() => {
          db.run(
            "INSERT INTO settings VALUES (?,?) ON CONFLICT(scope) DO UPDATE SET value=excluded.value",
            [tenant || "global", JSON.stringify(value)],
          );
          audit(
            user,
            "settings.updated",
            "settings",
            tenant || "global",
            tenant,
          );
        });
        return json(200, { ok: true });
      }
      if (method === "POST" && route === "/api/v1/demos") {
        const gameId = text(body.game_id, "Juego");
        if (!entitled(user, gameId))
          fail(
            403,
            "Esta demostración requiere contenido publicado, contrato vigente y un espacio activo.",
          );
        const id = uid();
        db.transaction(() => {
          db.run("INSERT INTO demo_sessions VALUES (?,?,?,?,?,0)", [
            id,
            user.id,
            user.tenant_id,
            gameId,
            new Date(Date.now() + 15 * 60e3).toISOString(),
          ]);
          audit(user, "demo.started", "game", gameId, user.tenant_id);
        });
        return json(201, { id, expiresIn: 900 });
      }
      const demoMatch = route.match(/^\/api\/v1\/demos\/([^/]+)\/round$/);
      if (method === "POST" && demoMatch) {
        const demo = db.get(
          "SELECT * FROM demo_sessions WHERE id=? AND user_id=? AND expires_at>?",
          [demoMatch[1], user.id, now()],
        );
        if (!demo) fail(404, "La sesión de demostración terminó.");
        if (demo.rounds >= 50)
          fail(429, "Esta sesión alcanzó su límite de 50 pruebas.");
        if (!entitled(user, demo.game_id))
          fail(403, "La autorización del contenido ya no está vigente.");
        const engine = engines.get(demo.game_id),
          seed = newSeed(),
          rng = new Drbg(seed);
        const result =
          engine.def.engine === "race"
            ? engine.play(rng, { offerSeed: newSeed(), horseId: 1 })
            : engine.def.engine === "roulette"
              ? engine.play(rng, [])
              : engine.play(rng);
        const frame = result.frames?.at(-1);
        const output = {
          engine: result.engine,
          grid: frame?.grid || result.grid || null,
          number: result.number ?? null,
          animal: result.animal || null,
          order: result.order || null,
          horses:
            result.card?.horses.map((h) => ({ id: h.id, name: h.name })) ||
            null,
          round: demo.rounds + 1,
          checksum: engine.configHash,
          mode: "non-monetary",
        };
        db.transaction(() => {
          db.run("UPDATE demo_sessions SET rounds=rounds+1 WHERE id=?", [
            demo.id,
          ]);
          audit(
            user,
            "demo.round",
            "game",
            demo.game_id,
            user.tenant_id,
            JSON.stringify({
              session: demo.id,
              round: output.round,
              checksum: engine.configHash,
            }),
          );
        });
        return json(200, output);
      }
      fail(404, "Recurso no encontrado.");
    } catch (error) {
      const status =
        error.status || (/UNIQUE constraint/.test(error.message) ? 409 : 500);
      if (status === 403 && user)
        db.transaction(() =>
          audit(
            user,
            "access.denied",
            "request",
            route,
            user.tenant_id,
            method,
            correlation,
          ),
        );
      if (status === 500) console.error(`[${correlation}]`, error.message);
      if (!res.headersSent)
        json(status, {
          error:
            status === 500
              ? "No se pudo completar la operación."
              : status === 409 && !error.status
                ? "Ya existe un registro con ese identificador."
                : error.message,
          correlationId: correlation,
        });
      else res.end();
    }
  };
  const makeServer = (appDir = staticDir, spaceUrls = null) =>
    http.createServer(handle(appDir, spaceUrls));
  return { server: makeServer(), db, makeServer };
}
