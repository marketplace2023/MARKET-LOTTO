# Market Lotto · Marketplace de operadoras

MVP local del ecosistema B2B descrito en [GAMING_PROVIDER_ECOSYSTEM.md](docs/GAMING_PROVIDER_ECOSYSTEM.md). React, TypeScript y Vite con API Node, SQLite persistente y 43 juegos importados del catálogo VLT.

## Ejecutar

Requiere Node 20.19 o superior y npm.

```powershell
npm install
npm run dev
```

Market Lotto es un **marketplace de operadoras** con tres niveles: la **plataforma** (el proveedor de los juegos), las **operadoras** (ofrecen esos juegos y gestionan sus agencias) y las **agencias** (puntos de venta de una operadora). Cada espacio es una aplicación independiente en su propio puerto:

| Espacio | Dirección | Quién entra |
|---|---|---|
| Marketplace público | http://127.0.0.1:5173 | Cualquiera, sin sesión |
| Consola de administración | http://127.0.0.1:5174 | Equipo del proveedor |
| Consola de operadoras | http://127.0.0.1:5175 | Cada operadora y su equipo |
| Portal de agencias | http://127.0.0.1:5176 | Cada agencia y su equipo |
| Salud de la API | http://127.0.0.1:4100/api/v1/health | — |

**Sesiones separadas de verdad.** Cada espacio habla con su propia API (`/api/admin/v1`, `/api/operator/v1`, `/api/agency/v1`, `/api/public/v1`) y usa su propia cookie (`ml_admin`, `ml_operator`, `ml_agency`) limitada a esa ruta. La sesión queda ligada a su espacio en la base de datos: una cookie de un espacio no sirve en otro, y el acceso de cada espacio solo admite cuentas de su nivel. Puedes tener abiertas a la vez las tres consolas en el mismo navegador sin que se mezclen.

- **Marketplace:** operadoras de la red (carrusel con búsqueda y filtros), ficha de cada operadora `#/operadoras/<slug>` con sus juegos y sus agencias, ficha de agencia `#/operadoras/<slug>/agencias/<slug>` y el catálogo. **Registrar operadora** (`#/registro`) crea la cuenta y la operadora, y abre su consola.
- **Consola de administración:** la configuración inicial se hace una sola vez en `#/configuracion-inicial`. Gestiona operadoras, catálogo, contratos, cumplimiento, derechos de acceso, facturación y auditoría.
- **Consola de operadora:** **Mis agencias** permite crear agencias, asignarles juegos (solo de los concedidos por la plataforma), invitar a su responsable y suspenderlas. Si la plataforma retira un juego a la operadora, desaparece también de sus agencias.
- **Portal de agencia:** los juegos que su operadora le asignó (demos sin dinero), su equipo, soporte (dirigido a su operadora) y actividad.

Para servir la compilación (cuatro puertos, cada uno con su app y su API):

```powershell
npm run build
npm start
```

## Primer recorrido

1. Abre la consola de administración (5174) y crea la cuenta inicial del proveedor en `#/configuracion-inicial`.
2. Si otra persona revisará contratos, invítala como **Revisor de cumplimiento** desde **Equipo y permisos**. La consola genera un enlace para compartir.
3. En el marketplace (5173), **Registrar operadora** crea una operadora y su cuenta. También puedes compartir el enlace desde **Invitar operadora** en la consola.
4. Registra un contrato para la operadora. Desde **Contratos → Aprobar y activar**, el administrador registra el motivo y, si hace falta, la referencia y el vencimiento de la evidencia de cumplimiento. Luego usa **Derechos de acceso → Conceder acceso**.
5. En la consola de operadoras (5175), **Mis agencias → Nueva agencia**, asígnale juegos e invita a su responsable. El enlace de invitación abre el portal de agencias (5176).
6. La agencia acepta la invitación, crea su contraseña y ve solo los juegos que su operadora le asignó.

Las operadoras y agencias de ejemplo están marcadas como «Ejemplo». Los contratos de ejemplo comienzan en borrador. La activación, los permisos, la vigencia y la suspensión se comprueban en el backend.

## Comandos

```powershell
npm test             # Backend: tres niveles, aislamiento de espacios y flujos B2B
npm run test:e2e     # Build + recorrido de navegador por los cuatro orígenes (Edge)
npm run lint         # Análisis estático
npm run build        # TypeScript y compilación de las cuatro apps en dist/
npm run backup       # Snapshot local con fecha en backups/
npm run reset-password -- correo@ejemplo.com nueva-clave   # Restablece una contraseña (mín. 8); reinicia el servidor después
npm run catalog:import -- "C:\Users\username\demos_2026\vlt"
npm run catalog:videos -- "C:\Users\username\demos_2026\vlt"   # Vídeo demo de cada juego
```

Las pruebas usan directorios temporales. E2E guarda capturas de verificación en `output/`, que no se versiona. Requiere Microsoft Edge instalado; para otro navegador compatible configura `PLAYWRIGHT_CHANNEL`. Los tests no crean cuentas ni modifican la base de tu entorno de trabajo.

## Catálogo VLT

`tools/import-catalog.mjs` importa metadatos, portadas, motores puros, calibración y referencias PAR. No importa cuentas, credenciales, saldos, el servidor HTTP VLT ni su libro mayor. El proyecto `vlt` queda intacto. Los recursos copiados permiten ejecutar este proyecto sin mantener un servidor VLT aparte.

Los juegos importados empiezan **En revisión**. La referencia de derechos debe verificarse antes de publicar. Las PAR originales son referencias de desarrollo, no certificaciones. La interfaz demo muestra resultados del motor importado con controles simplificados; no reproduce los gabinetes completos ni ofrece apuestas o saldos.

**Vídeos demo.** Cada juego tiene un vídeo corto (`public/catalog/video/<id>.webm`, VP9 1280×720, sin audio) que se muestra en su ficha del marketplace y en la pestaña **Vídeo demo** de las consolas. `npm run catalog:videos` arranca el servidor VLT con datos temporales, abre una sesión demo con créditos sin valor, juega cada partida en su gabinete y graba el resultado; no toca saldos ni el libro mayor del proyecto VLT. Para regrabar solo algunos juegos, añade sus ids: `npm run catalog:videos -- ..\vlt koi-dorado ruleta-eclipse`. Requiere Microsoft Edge y usa el ffmpeg que instala Playwright (o el de la variable `FFMPEG`).

Al actualizar un motor, vuelve a importar, reinicia la API y registra una nueva versión con el checksum actualizado. Si la versión publicada no coincide con el motor importado, su demo queda bloqueada hasta revisar la nueva versión.

## Estructura

La interfaz comparte una identidad oscura en marketplace, acceso y paneles. `src/gaming.css` define las superficies, el contraste y las adaptaciones móviles. `GameShowcase.tsx` combina arte local, Background Gradient de Aceternity, Shimmer Button y Blur Fade de Magic UI, controles de shadcn y React Icons. La selección de universos es editorial; las fichas y demos mantienen sus permisos del backend. Se respeta la preferencia de movimiento reducido.

- `src/apps/<app>/`: entrada de cada aplicación (`marketplace`, `admin`, `operator`, `agency`).
- `src/console/ConsoleApp.tsx`: consola privada parametrizada por espacio; `src/market/MarketApp.tsx`: marketplace.
- `src/components/platform/`: acceso, dashboard, gestión, agencias de la operadora, fichas, demos y portal público.
- `src/actions.ts`, `src/types.ts`, `src/api.ts`, `src/routes.ts`, `src/spaces.ts`: formularios, tipos, cliente REST por espacio, rutas y direcciones de cada app.
- `server/app.mjs`: API versionada y autorización de casos de uso.
- `server/security.mjs`: roles, contraseñas y tokens de sesión e invitación.
- `server/database.mjs`, `server/migrations/`: persistencia y esquema.
- `server/catalog/`, `server/vendor/vlt/`: metadatos y motores importados.
- `public/catalog/`: portadas locales.
- `tests/`: aceptación API y recorrido de navegador.
- `data/`: SQLite local y snapshot de arranque; no se versiona.

## Alcance y operación

[Decisiones y pendientes](docs/DECISIONS.md) · [Roles, controles y recuperación](docs/SECURITY.md) · [Contrato OpenAPI](docs/openapi.json)

Este es un MVP de desarrollo local. Quedan pendientes OIDC empresarial, PostgreSQL/RLS, adjuntos privados, membresías múltiples, integraciones B2B externas, correo, infraestructura y revisión independiente para producción. Se registran referencias documentales de contratos y evidencias; no se cargan archivos ni se firman contratos. La facturación registra servicios B2B y pagos documentales, sin procesar fondos.

Variables opcionales: `API_PORT` (4100, solo en desarrollo), `PORT_MARKETPLACE`/`PORT_ADMIN`/`PORT_OPERATOR`/`PORT_AGENCY` (5173–5176 con `npm start`), `URL_MARKETPLACE`/`URL_ADMIN`/`URL_OPERATOR`/`URL_AGENCY` (dirección pública de cada app detrás de un dominio o proxy; el servidor la inyecta en cada página para los enlaces entre apps), `ALLOWED_ORIGINS` (orígenes extra separados por comas) y `COOKIE_SECURE` (1 únicamente detrás de HTTPS). SQLite/sql.js admite un proceso escritor; no ejecutar varias instancias contra el mismo archivo. La configuración de idioma y zona horaria se guarda como preferencia; la interfaz de este incremento está en español y los timestamps se almacenan en UTC.
