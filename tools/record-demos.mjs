// Records a short demo video of every catalog game from the VLT project.
//
//   node tools/record-demos.mjs [ruta-vlt] [id-juego ...]
//
// Starts the VLT server on a free port with a temporary data directory (no real
// balances or ledger are touched), opens one demo session (play money), plays each
// game in its own cabinet and writes public/catalog/video/<id>.webm (VP9, 1280×720,
// no audio). Needs Microsoft Edge and the ffmpeg build that Playwright installs.
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, readdirSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "..");
const [vltArg, ...only] = process.argv.slice(2);
const vlt = path.resolve(vltArg || path.join(root, "..", "vlt"));
const outDir = path.join(root, "public", "catalog", "video");
const size = { width: 1280, height: 720 };

function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const base = path.join(process.env.LOCALAPPDATA || path.join(process.env.HOME || "", ".cache"), "ms-playwright");
  const dirs = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith("ffmpeg-")).sort().reverse() : [];
  for (const dir of dirs) {
    for (const exe of ["ffmpeg-win64.exe", "ffmpeg-linux", "ffmpeg-mac"]) {
      const candidate = path.join(base, dir, exe);
      if (existsSync(candidate)) return candidate;
    }
  }
  return "ffmpeg";
}
const ffmpeg = findFfmpeg();

const games = JSON.parse(await readFile(path.join(root, "server", "catalog", "games.json"), "utf8"));
const queue = games.filter((g) => !only.length || only.includes(g.id));
if (!queue.length) throw new Error("Ningún juego coincide con los ids indicados");

const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const { port } = probe.address();
await new Promise((resolve) => probe.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const dataDir = await mkdtemp(path.join(tmpdir(), "vlt-demo-video-"));
const rawDir = await mkdtemp(path.join(tmpdir(), "vlt-demo-raw-"));
const server = spawn(process.execPath, ["server/index.js"], {
  cwd: vlt,
  env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, ADMIN_PASSWORD: "grabacion-local-" + Date.now() },
  stdio: ["ignore", "ignore", "inherit"],
  windowsHide: true,
});

// Waits until the slot's spin button is idle again (free spins can run long).
const slotIdle = (page) =>
  page.waitForFunction(() => document.querySelector("#spinBtn")?.getAttribute("aria-busy") === "false", null, { timeout: 120_000 });

const players = {
  async slot(page, until) {
    await page.locator(".themed-machine, #board").first().waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll("#board img")].every((img) => img.naturalWidth > 0));
    await page.waitForFunction(() => document.querySelector("#creditMode")?.textContent.includes("DEMO"));
    return async () => {
      do {
        await page.getByRole("button", { name: "Girar", exact: true }).click();
        await delay(400);
        await slotIdle(page);
        await delay(1300);
      } while (Date.now() < until());
    };
  },
  async "ruleta-eclipse"(page) {
    await page.getByRole("button", { name: "Girar", exact: true }).waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll("canvas")].some((c) => c.width > 0));
    return async () => {
      await delay(700);
      for (const name of ["Ficha de 2 créditos", "17, negro", "Ficha de 1 créditos", "32, rojo", "5, rojo", "Rojo", "2.ª docena"]) {
        await page.getByRole("button", { name, exact: true }).click();
        await delay(450);
      }
      await delay(500);
      await page.locator("#spin").click();
      await page.waitForSelector("#spin.is-spinning", { timeout: 10_000 });
      await page.waitForSelector("#spin:not(.is-spinning)", { timeout: 60_000 });
      await delay(2500);
    };
  },
  async fortunazoo(page) {
    await page.waitForSelector(".animal-cell");
    return async () => {
      await delay(600);
      for (const animal of ["León", "Tucán", "Jaguar", "Capibara"]) {
        await page.getByRole("button", { name: `Apostar a ${animal}`, exact: true }).click();
        await delay(450);
      }
      await delay(400);
      await page.getByRole("button", { name: "Girar ruleta →", exact: true }).click();
      // Placing chips scrolls the table into view; bring the wheel back for the spin.
      await page.evaluate(() => document.querySelector(".wheel-frame")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      await page.waitForSelector("#result:not([hidden])", { timeout: 60_000 });
      await delay(600);
      await page.evaluate(() => document.querySelector("#result")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      await delay(3000);
    };
  },
  async "hipodromo-royale"(page) {
    await page.waitForSelector(".horse");
    await page.waitForTimeout(1500);
    return async () => {
      await delay(600);
      await page.getByRole("button", { name: "Elegir Esmeralda", exact: true }).click();
      await delay(700);
      await page.locator("#stakeUp").click();
      await delay(600);
      await page.getByRole("button", { name: "Iniciar carrera", exact: true }).click();
      await page.waitForSelector("#result:not([hidden])", { timeout: 90_000 });
      await delay(3000);
    };
  },
};

function encode(input, output, start, duration) {
  const args = [
    "-hide_banner", "-loglevel", "error", "-y",
    "-ss", start.toFixed(2), "-i", input, "-t", duration.toFixed(2),
    "-an", "-vf", `scale=${size.width}:${size.height}`,
    "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "37", "-deadline", "good", "-cpu-used", "4", "-row-mt", "1",
    output,
  ];
  const run = spawnSync(ffmpeg, args, { encoding: "utf8" });
  if (run.status !== 0) throw new Error(`ffmpeg falló con ${path.basename(output)}: ${run.stderr || run.error}`);
}

let browser;
try {
  for (let attempt = 0; ; attempt++) {
    if ((await fetch(`${origin}/api/site`).catch(() => null))?.ok) break;
    if (server.exitCode !== null || attempt > 150) throw new Error(`El servidor VLT de ${vlt} no arrancó`);
    await delay(100);
  }
  await mkdir(outDir, { recursive: true });
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });

  // One demo session (play money) shared by every recording.
  const setup = await browser.newContext({ viewport: size });
  const setupPage = await setup.newPage();
  await setupPage.goto(`${origin}/play/koi-dorado`);
  await setupPage.getByRole("button", { name: "Jugar demo", exact: true }).click();
  await setupPage.waitForFunction(() => document.querySelector("#creditMode")?.textContent.includes("DEMO"));
  const storageState = await setup.storageState();
  await setup.close();

  // Records one game; returns false (after cleaning up) if the page misbehaved.
  async function record(game) {
    const context = await browser.newContext({ viewport: size, storageState, recordVideo: { dir: rawDir, size } });
    await context.route(/^https:\/\/fonts\./, (route) => route.abort());
    const page = await context.newPage();
    const videoStart = Date.now();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const kind = players[game.id] ? game.id : "slot";
    const maxLength = kind === "hipodromo-royale" ? 40_000 : kind === "slot" ? 15_000 : 30_000;
    let ready = 0;
    try {
      await page.goto(`${origin}/play/${game.id}`, { waitUntil: "load" });
      const play = await players[kind](page, () => ready + 12_500);
      await page.evaluate(() => document.fonts.ready);
      await delay(900);
      ready = Date.now();
      await play();
    } catch (error) {
      await context.close();
      console.warn(`${game.id}: ${error.message.split("\n")[0]}`);
      return false;
    }
    const end = Date.now();
    const video = page.video();
    await context.close();
    const raw = await video.path();
    const start = Math.max(0, (ready - videoStart) / 1000 - 0.4);
    const duration = Math.min(maxLength, end - ready + 400) / 1000;
    const output = path.join(outDir, `${game.id}.webm`);
    encode(raw, output, start, duration);
    await rm(raw, { force: true });
    const kb = Math.round(statSync(output).size / 1024);
    console.log(`${game.id.padEnd(40)} ${duration.toFixed(1)} s  ${kb} KB${errors.length ? `  (errores de página: ${errors.length})` : ""}`);
    return true;
  }
  const failed = [];
  for (const game of queue) {
    if (!(await record(game)) && !(await record(game))) failed.push(game.id);
  }
  if (failed.length) {
    process.exitCode = 1;
    console.error(`Sin vídeo tras dos intentos: ${failed.join(", ")}`);
  }
  console.log(`Vídeos en ${path.relative(root, outDir)}`);
} finally {
  await browser?.close().catch(() => {});
  if (server.exitCode === null && server.signalCode === null) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
  }
  await rm(dataDir, { recursive: true, force: true });
  await rm(rawDir, { recursive: true, force: true });
}
