import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Four separate apps, one per space. `vite --mode admin` serves the admin console
// on its own port; `vite build --mode admin` writes dist/admin.
const apps = {
  marketplace: 5173,
  admin: 5174,
  operator: 5175,
  agency: 5176,
} as const;
type App = keyof typeof apps;

export default defineConfig(({ mode }) => {
  const app: App = mode in apps ? (mode as App) : "marketplace";
  const project = import.meta.dirname;
  return {
    root: path.resolve(project, "src/apps", app),
    publicDir: path.resolve(project, "public"),
    envDir: project,
    // One dependency cache per app: the four dev servers start together and
    // would otherwise race to rename the same node_modules/.vite/deps (EPERM on Windows).
    cacheDir: path.resolve(project, "node_modules/.vite", app),
    plugins: [react(), tailwindcss()],
    server: {
      host: "127.0.0.1",
      port: apps[app],
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:4100" },
      fs: { allow: [project] },
    },
    preview: { host: "127.0.0.1", port: apps[app], strictPort: true },
    build: {
      outDir: path.resolve(project, "dist", app),
      emptyOutDir: true,
    },
    resolve: {
      alias: {
        "@": path.resolve(project, "./src"),
      },
    },
  };
});
