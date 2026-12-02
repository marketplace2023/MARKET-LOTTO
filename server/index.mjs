import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp, SPACE_PORTS } from "./app.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const { db, makeServer } = await createApp();
const servers = [];

if (process.argv.includes("--api-only")) {
  // Development: Vite serves the four apps and proxies /api here.
  const port = Number(process.env.API_PORT || 4100);
  const server = makeServer(path.join(root, "dist", "marketplace"));
  server.listen(port, "127.0.0.1", () =>
    console.log(`Market Lotto API · http://127.0.0.1:${port}`),
  );
  servers.push(server);
} else {
  // Production: one listener per space, each serving its own app and API.
  const apps = [
    ["marketplace", "Marketplace", SPACE_PORTS.public],
    ["admin", "Consola admin", SPACE_PORTS.admin],
    ["operator", "Consola de operadoras", SPACE_PORTS.operator],
    ["agency", "Portal de agencias", SPACE_PORTS.agency],
  ];
  const portOf = (app, fallback) =>
    Number(process.env[`PORT_${app.toUpperCase()}`] || fallback);
  // Public addresses of each app (behind a proxy or domain, set URL_<APP>).
  const spaceKey = {
    marketplace: "public",
    admin: "admin",
    operator: "operator",
    agency: "agency",
  };
  const spaceUrls = Object.fromEntries(
    apps.map(([app, , fallback]) => [
      spaceKey[app],
      process.env[`URL_${app.toUpperCase()}`] ||
        `http://127.0.0.1:${portOf(app, fallback)}`,
    ]),
  );
  for (const [app, label, fallback] of apps) {
    const port = portOf(app, fallback);
    const server = makeServer(path.join(root, "dist", app), spaceUrls);
    server.listen(port, "127.0.0.1", () =>
      console.log(`${label} · http://127.0.0.1:${port}`),
    );
    servers.push(server);
  }
  console.log("Market Lotto · entorno local sin dinero real");
}

for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    let open = servers.length;
    for (const server of servers)
      server.close(() => {
        if (--open === 0) {
          db.close();
          process.exit(0);
        }
      });
  });
