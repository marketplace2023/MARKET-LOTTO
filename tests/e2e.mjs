// End-to-end: the marketplace and the three private spaces, each served on its
// own origin, exactly like `npm start` does. Run after `npm run build`.
import { chromium, expect } from "@playwright/test";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../server/app.mjs";
import { secretToken } from "../server/security.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const directory = mkdtempSync(path.join(tmpdir(), "ml-browser-"));
const spaceUrls = {};
const { db, makeServer } = await createApp({
  dataDir: directory,
  allowedOrigins: [],
});
const apps = {
  public: "marketplace",
  admin: "admin",
  operator: "operator",
  agency: "agency",
};
const servers = [];
for (const [space, app] of Object.entries(apps)) {
  const server = makeServer(path.join(root, "dist", app), spaceUrls);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  spaceUrls[space] = `http://127.0.0.1:${server.address().port}`;
  servers.push(server);
}
const url = (space, hash = "#/") => `${spaceUrls[space]}/${hash}`;

// A plain API client per person, for setup steps that are not under test here.
function apiClient(space) {
  let cookie = "";
  return async (route, method = "GET", body) => {
    const res = await fetch(`${spaceUrls[space]}/api/${space}/v1${route}`, {
      method,
      headers: {
        Cookie: cookie,
        ...(method === "GET"
          ? {}
          : { "Content-Type": "application/json", "X-App-Request": "1" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    if (!res.ok) throw new Error(`${route}: ${res.status} ${await res.text()}`);
    return res.json();
  };
}
const password = secretToken();
const admin = apiClient("admin");
await admin("/auth/setup", "POST", {
  name: "Equipo Market Lotto",
  email: "browser@test.example",
  password,
});

async function capture(page, options) {
  const dashboard = page.locator(".gaming-dashboard");
  if (await dashboard.count())
    await expect(dashboard).toHaveCSS("filter", "blur(0px)");
  await page.evaluate(async () => {
    document.querySelectorAll("img").forEach((image) => {
      image.loading = "eager";
    });
    await Promise.allSettled(
      Array.from(document.images, (image) => image.decode()),
    );
    await document.fonts.ready;
  });
  await page.screenshot({ ...options, animations: "disabled" });
}
async function signIn(page, space, email, button) {
  await page.goto(url(space, "#/acceso"));
  await page.getByLabel("Correo de trabajo", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: button, exact: true }).click();
  await expect(page.locator(".app-shell")).toBeVisible();
}
const fitsWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

let browser;
const errors = [];
try {
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
    headless: true,
  });
  mkdirSync("output", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1512, height: 1080 },
    deviceScaleFactor: 1,
  });
  context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const page = await context.newPage();

  /* ---------- Marketplace: operators, their agencies, the catalog ---------- */
  await page.goto(url("public"));
  await expect(
    page.getByRole("heading", { name: /El juego empieza.*tu agencia/ }),
  ).toBeVisible();
  await expect(page.locator(".public-catalog .catalog-game")).toHaveCount(12);
  await page
    .locator(".public-catalog")
    .getByRole("button", { name: "Siguiente", exact: true })
    .click();
  await expect(page.locator(".public-catalog .pagination")).toContainText(
    "43 juegos",
  );
  // Games with a recorded demo show it in their public page, and it plays.
  const withVideo = page.locator(".public-catalog .catalog-game", {
    has: page.locator(".catalog-video-tag"),
  });
  if (await withVideo.count()) {
    await withVideo.first().click();
    const video = page.locator(".game-video video");
    await expect(video).toBeVisible();
    await page.waitForFunction(
      () => document.querySelector(".game-video video")?.currentTime > 0.5,
    );
    const src = await video.evaluate((v) => v.currentSrc);
    const partial = await fetch(src, { headers: { Range: "bytes=0-99" } });
    if (
      partial.status !== 206 ||
      partial.headers.get("content-type") !== "video/webm"
    )
      throw new Error(`El vídeo demo no admite rangos: ${partial.status}`);
    await page.getByRole("button", { name: "Cerrar" }).first().click();
  }
  await expect(page.locator(".lp-agency")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Mostrar imagen: Ruleta", exact: true })
    .click();
  await expect(page.locator(".lp-world-name")).toHaveText("Ruleta");
  await page.getByLabel("Filtrar operadoras por país").selectOption("Colombia");
  await expect(page.locator(".lp-agency")).toHaveCount(1);
  await expect(page.locator(".lp-agency h3")).toHaveText("Atlas Gaming");
  await expect(page.locator(".lp-agency-catalog")).toContainText("2 agencias");
  // No private session lives in the marketplace; its sign-in links leave to other apps.
  await expect(
    page.getByRole("link", { name: "Acceso operadoras", exact: true }),
  ).toHaveAttribute("href", url("operator", "#/acceso"));
  await page.getByRole("link", { name: "Ver operadora", exact: true }).click();
  await expect(page).toHaveURL(/#\/operadoras\/atlas-gaming$/);
  await expect(
    page.getByRole("heading", { name: "Atlas Gaming", level: 1 }),
  ).toBeVisible();
  await expect(page.locator(".ag-others .lp-agency")).toHaveCount(2);
  await page.getByRole("link", { name: "Ver agencia" }).first().click();
  await expect(page).toHaveURL(
    /#\/operadoras\/atlas-gaming\/agencias\/[a-z-]+$/,
  );
  await expect(page.locator(".ag-hero h1")).toContainText("Punto Atlas");
  await page.goto(url("public", "#/agencias/nova-entertainment"));
  await expect(page).toHaveURL(/#\/operadoras\/nova-entertainment$/);
  await page.goto(url("public"));
  await capture(page, {
    path: "output/marketplace-desktop.png",
    fullPage: true,
  });

  /* ---------- An operator registers from the marketplace ---------- */
  await page
    .locator(".lp-header")
    .getByRole("link", { name: "Registrar operadora", exact: true })
    .click();
  await expect(page).toHaveURL(/#\/registro$/);
  for (const [name, value] of [
    ["Tu nombre", "Laura Gómez"],
    ["Correo de tu cuenta", "operadora@test.example"],
    ["Crea una contraseña", password],
    ["Repite la contraseña", password],
    ["Nombre de la empresa", "Fortuna Andina"],
    ["País / jurisdicción", "Colombia"],
  ])
    await page.getByLabel(name, { exact: true }).fill(value);
  await expect(
    page.getByLabel("Identificador del espacio", { exact: true }),
  ).toHaveValue("fortuna-andina");
  await capture(page, { path: "output/register-desktop.png", fullPage: true });
  await page
    .getByRole("button", { name: "Crear cuenta y espacio", exact: true })
    .click();
  // The new account lands in its own app: the operator console.
  await expect(page).toHaveURL(
    new RegExp(`^${spaceUrls.operator}/#/dashboard$`),
  );
  await expect(page.locator(".app-shell.portal-operator")).toBeVisible();
  await expect(page.locator(".agency-onboarding-note")).toContainText(
    "Tu operadora está registrada",
  );
  // That session is useless in the admin console and the agency portal.
  await page.goto(url("admin", "#/dashboard"));
  await expect(page).toHaveURL(/#\/acceso$/);
  await expect(
    page.getByRole("button", { name: "Entrar a la consola" }),
  ).toBeVisible();
  await page.goto(url("agency", "#/dashboard"));
  await expect(page).toHaveURL(/#\/acceso$/);

  /* ---------- The platform activates the operator and grants games ---------- */
  const operatorId = db.get("SELECT id FROM operators WHERE slug=?", [
    "fortuna-andina",
  ]).id;
  const start = new Date(Date.now() - 864e5).toISOString().slice(0, 10),
    end = new Date(Date.now() + 366 * 864e5).toISOString().slice(0, 10);
  const contract = await admin("/contracts", "POST", {
    tenant_id: operatorId,
    reference: "FA-E2E-001",
    starts_at: start,
    ends_at: end,
  });

  await signIn(page, "admin", "browser@test.example", "Entrar a la consola");
  await expect(page.locator(".app-shell.portal-admin")).toBeVisible();
  await page.goto(url("admin", "#/entitlements"));
  await expect(
    page.getByText(
      "Necesitas un contrato aprobado y vigente para asignar juegos.",
    ),
  ).toBeVisible();
  await page.getByRole("link", { name: "Ir a Contratos", exact: true }).click();
  const contractRow = page.getByRole("row").filter({ hasText: "FA-E2E-001" });
  await contractRow
    .getByRole("button", { name: "Aprobar y activar", exact: true })
    .click();
  const activation = page.getByRole("dialog");
  await activation
    .getByLabel("Referencia de cumplimiento")
    .fill("CUMPLIMIENTO-E2E");
  await activation.getByLabel("Vencimiento de la evidencia").fill(end);
  await activation
    .getByLabel("Motivo de aprobación y activación")
    .fill("Activación de prueba");
  await activation
    .getByRole("button", { name: "Aprobar y activar", exact: true })
    .click();
  await expect(
    contractRow.getByText("Aprobado", { exact: true }),
  ).toBeVisible();
  expect(
    db.get("SELECT status FROM operators WHERE id=?", [operatorId]).status,
  ).toBe("active");
  expect(
    db.get("SELECT reference FROM evidence WHERE tenant_id=?", [operatorId])
      .reference,
  ).toBe("CUMPLIMIENTO-E2E");
  for (const action of [
    "contract.approved",
    "evidence.recorded",
    "operator.active",
  ])
    expect(
      db.get("SELECT id FROM audit WHERE tenant_id=? AND action=?", [
        operatorId,
        action,
      ]),
    ).toBeTruthy();
  await page.goto(url("admin", "#/entitlements"));
  await page
    .getByRole("button", { name: "Conceder acceso", exact: true })
    .click();
  const grant = page.getByRole("dialog");
  await grant
    .getByLabel("Operadora y contrato vigente")
    .selectOption(contract.id);
  await grant.getByLabel("Juego publicado").selectOption("dragon-jade");
  await grant
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(
    page.getByRole("row").filter({ hasText: "Dragón de Jade" }),
  ).toContainText("Fortuna Andina");
  for (const game of ["templo-jaguar", "koi-dorado"])
    await admin("/entitlements", "POST", {
      tenant_id: operatorId,
      contract_id: contract.id,
      game_id: game,
      valid_from: start,
      valid_to: end,
    });

  /* ---------- The admin console, in the same browser, is its own session ---------- */
  await page
    .locator("nav")
    .getByRole("button", { name: "Operadoras", exact: true })
    .click();
  await expect(
    page.locator("td").getByText("Fortuna Andina", { exact: true }),
  ).toBeVisible();
  await capture(page, {
    path: "output/admin-operators-desktop.png",
    fullPage: true,
  });
  await page
    .locator("nav")
    .getByRole("button", { name: /Catálogo de juegos/ })
    .click();
  await page.getByRole("textbox", { name: "Buscar juegos…" }).fill("Koi");
  await page.locator(".catalog-game").click();
  await page.getByRole("button", { name: "Versiones y derechos" }).click();
  await page.getByRole("button", { name: "Nueva versión" }).click();
  await page.getByLabel("Versión semántica").fill("1.1.0");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page
    .locator(".version-row")
    .filter({ hasText: "1.1.0" })
    .getByRole("button", { name: "Publicar versión", exact: true })
    .click();
  await page
    .locator("form")
    .getByRole("button", { name: "Publicar versión", exact: true })
    .click();
  await expect(
    page.locator(".version-row").filter({ hasText: "1.1.0" }).locator(".badge"),
  ).toHaveText("Publicado");
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();

  /* ---------- The operator builds its network of agencies ---------- */
  await page.goto(url("operator", "#/agencies"));
  await expect(
    page.getByRole("heading", { name: "Mis agencias" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Nueva agencia" }).first().click();
  const createDialog = page.getByRole("dialog");
  await createDialog.getByLabel("Nombre de la agencia").fill("Fortuna Centro");
  await expect(createDialog.getByLabel("Identificador")).toHaveValue(
    "fortuna-centro",
  );
  await createDialog.getByLabel("Ciudad").fill("Bogotá");
  await createDialog.getByRole("button", { name: "Crear agencia" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const row = page.locator("tr").filter({ hasText: "Fortuna Centro" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Juegos", exact: true }).click();
  const picker = page.getByRole("dialog");
  await expect(picker.locator(".game-pick")).toHaveCount(3);
  await picker.getByText("Dragón de Jade").click();
  await picker.getByText("Koi Dorado").click();
  await expect(picker).toContainText("2 de 3 seleccionados");
  await picker.getByRole("button", { name: "Guardar juegos" }).click();
  await expect(row).toContainText("2 de 3");
  await row.getByRole("button", { name: "Invitar", exact: true }).click();
  const inviteDialog = page.getByRole("dialog");
  await inviteDialog.getByLabel("Nombre").fill("Andrés Ruiz");
  await inviteDialog.getByLabel("Correo").fill("agencia@test.example");
  await inviteDialog.getByRole("button", { name: /Crear invitación/ }).click();
  const inviteLink = await page.locator(".invite-result code").textContent();
  // The invitation opens in the agency portal, not in the operator console.
  expect(inviteLink.startsWith(`${spaceUrls.agency}/#/invitacion/`)).toBe(true);
  await capture(page, {
    path: "output/operator-agencies-desktop.png",
    fullPage: true,
  });

  /* ---------- The agency accepts in its own portal ---------- */
  const agencyContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  agencyContext.on("page", (p) =>
    p.on("pageerror", (e) => errors.push(e.message)),
  );
  const agencyPage = await agencyContext.newPage();
  await agencyPage.goto(inviteLink);
  await agencyPage.getByLabel("Tu nombre", { exact: true }).fill("Andrés Ruiz");
  await agencyPage
    .getByLabel("Crea una contraseña", { exact: true })
    .fill(password);
  await agencyPage.getByRole("button", { name: "Aceptar invitación" }).click();
  await expect(agencyPage.locator(".app-shell.portal-agency")).toBeVisible();
  await expect(agencyPage.locator(".agency-onboarding-note")).toContainText(
    "Fortuna Centro · Fortuna Andina",
  );
  await agencyPage
    .locator("nav")
    .getByRole("button", { name: /Mis juegos/ })
    .click();
  await expect(agencyPage.locator(".catalog-game")).toHaveCount(2);
  for (const hidden of [
    "Mis agencias",
    "Mis contratos",
    "Facturación",
    "Operadoras",
  ])
    await expect(
      agencyPage.locator("nav").getByRole("button", { name: hidden }),
    ).toHaveCount(0);
  await agencyPage
    .locator("nav")
    .getByRole("button", { name: "Inicio" })
    .click();
  await capture(agencyPage, {
    path: "output/agency-dashboard-desktop.png",
    fullPage: true,
  });
  const agencyWorkspace = await (
    await agencyPage.request.get(`${spaceUrls.agency}/api/agency/v1/workspace`)
  ).json();
  expect(agencyWorkspace.user.level).toBe("agency");
  expect(agencyWorkspace.contracts).toEqual([]);
  expect(JSON.stringify(agencyWorkspace)).not.toContain(
    "operadora@test.example",
  );
  expect(
    (
      await agencyPage.request.get(
        `${spaceUrls.operator}/api/operator/v1/workspace`,
      )
    ).status(),
  ).toBe(401);
  await agencyContext.close();

  /* ---------- Public profile reflects the new network ---------- */
  await page.goto(url("public", "#/operadoras/fortuna-andina"));
  await expect(page.locator(".ag-facts")).toContainText("3");
  await expect(page.locator(".ag-others .lp-agency")).toHaveCount(1);
  await page.getByRole("link", { name: "Ver agencia" }).click();
  await expect(page).toHaveURL(/agencias\/fortuna-centro$/);
  await expect(page.locator(".ag-games .catalog-game")).toHaveCount(2);

  /* ---------- Mobile ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url("public"));
  await expect(page.locator(".lp-carousel-nav")).toBeVisible();
  await page.getByRole("button", { name: "Siguientes operadoras" }).click();
  await expect.poll(() => fitsWidth(page)).toBeTruthy();
  await capture(page, {
    path: "output/marketplace-mobile.png",
    fullPage: true,
  });
  await page.goto(url("operator", "#/agencies"));
  await expect(
    page.getByRole("heading", { name: "Mis agencias" }),
  ).toBeVisible();
  await expect.poll(() => fitsWidth(page)).toBeTruthy();
  await expect(page.locator(".sidebar")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, -248, 0)",
  );
  await capture(page, { path: "output/operator-mobile.png", fullPage: true });

  expect(errors).toEqual([]);
  console.log(
    "E2E OK: marketplace de operadoras, registro, consola admin, red de agencias, invitación y portal de agencia en orígenes separados; escritorio y móvil sin errores.",
  );
} finally {
  await browser?.close();
  await Promise.all(
    servers.map((server) => new Promise((resolve) => server.close(resolve))),
  );
  db.close();
  rmSync(directory, { recursive: true, force: true });
}
