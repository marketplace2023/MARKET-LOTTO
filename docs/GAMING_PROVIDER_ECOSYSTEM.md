# GAMING PROVIDER ECOSYSTEM
## Documento maestro de arquitectura y desarrollo — B2B Multi-Tenant

**Versión:** 1.0 | **Fecha:** 2026-12-01 | **Estado:** propuesta para validación

## 1. Propósito y alcance

Construir una plataforma de provisión de contenido digital en la que una empresa propietaria o distribuidora autorizada de juegos administra un catálogo central y concede acceso contractual a agencias independientes. Cada agencia dispone de un espacio lógico (tenant), usuarios, configuraciones, catálogo autorizado y panel propio. La propiedad del catálogo y la administración global permanecen en el proveedor.

El MVP contempla gestión B2B y demostraciones sin dinero real. La operación de juegos de azar con dinero real, custodia de fondos, apuestas, premios y componentes regulados queda fuera del MVP y requiere definición jurídica, certificaciones, proveedores autorizados y una revisión técnica independiente antes de habilitarse. Este documento no especifica motores de apuestas ni mecanismos de liquidación de jugadores.

### 1.1 Decisiones propuestas, no aprobadas

- Agencia = empresa cliente independiente; una empresa podrá tener varias marcas o sucursales.
- Tenant = frontera de datos y permisos, no necesariamente un servidor dedicado.
- Proveedor único inicialmente; agregación de terceros como extensión contractual futura.
- Arquitectura inicial de monolito modular con posibilidad de separar servicios.
- White label opcional, no obligatorio. La agencia puede consumir el catálogo sin operar un portal propio de marca.
- Jurisdicciones, escala, presupuesto, modalidad de licenciamiento y responsabilidades legales pendientes de validación.

## 2. Modelo de negocio y entidades

| Entidad | Responsabilidad | Alcance |
|---|---|---|
| Proveedor global | Propiedad intelectual, catálogo, contratos, soporte y gobierno | Ecosistema |
| Agencia | Empresa cliente titular de un espacio | Tenant |
| Marca | Identidad comercial de una agencia | Tenant |
| Sucursal | Unidad organizativa opcional | Marca o agencia |
| Usuario interno | Persona autorizada a gestionar recursos | Global o tenant |
| Usuario de demostración | Acceso limitado a contenido no monetario | Tenant autorizado |
| Auditor | Revisión independiente de evidencias | Alcance expresamente concedido |

```mermaid
flowchart TD
 P[Proveedor global] --> C[Catálogo maestro]
 P --> T[Gestión de tenants]
 P --> G[Contratos y gobierno]
 T --> A[Agencia A]
 T --> B[Agencia B]
 T --> N[Agencia N]
 C --> E[Derechos de acceso al catálogo]
 E --> A
 E --> B
 E --> N
 A --> A1[Marcas y sucursales]
 A --> A2[Usuarios y roles]
 A --> A3[Catálogo autorizado y reportes]
 B --> B1[Espacio independiente]
 N --> N1[Espacio independiente]
```

## 3. Portales y navegación

### 3.1 Portal público

Inicio, catálogo público, ficha de juego, demostraciones autorizadas, información de empresa, solicitud de agencia, contacto, términos y privacidad. No expone contratos, credenciales ni datos internos.

### 3.2 Back office global

Dashboard, agencias, espacios, catálogo, versiones, derechos de acceso, contratos, licencias, cumplimiento, integraciones, facturación B2B, reportes, soporte, seguridad, auditoría y configuración global.

### 3.3 Back office de agencia

Dashboard, perfil de agencia, marcas, sucursales, mis juegos, usuarios, roles delegables, documentación, contratos, integraciones autorizadas, facturas, reportes, soporte y preferencias.

### 3.4 Portal de demostraciones

Catálogo permitido, ficha, modo de prueba sin valor económico, ayuda y accesibilidad. No debe contener depósitos, retiros, premios canjeables ni conversión de puntos a dinero.

## 4. Inventario funcional de módulos

P0 = indispensable para MVP; P1 = ampliación posterior; P2 = sujeto a validación específica.

| ID | Módulo | Ámbito | Prioridad | Funciones y reglas |
|---|---|---|---|---|
| M01 | Identidad | Ambos | P0 | Inicio de sesión, MFA, invitación, recuperación, revocación de sesiones |
| M02 | Roles y permisos | Ambos | P0 | RBAC con alcance por tenant; denegación por defecto |
| M03 | Agencias | Global | P0 | Alta, evaluación, documentación, estado, contactos y responsable |
| M04 | Espacios | Global | P0 | Reserva lógica, identificador, estado, límites administrativos, aislamiento |
| M05 | Marcas y sucursales | Tenant | P1 | Jerarquía organizativa, identidad y permisos internos |
| M06 | Catálogo maestro | Global | P0 | Fichas, categorías, etiquetas, búsqueda, activos gráficos y titularidad |
| M07 | Versiones de contenido | Global | P0 | Historial, revisión, publicación, retiro y trazabilidad |
| M08 | Derechos de acceso | Ambos | P0 | Asignación de contenido por contrato, vigencia y restricciones |
| M09 | Contratos | Ambos | P0 | Registro de acuerdos, anexos, fechas, responsables, renovaciones |
| M10 | Licencias y certificaciones | Global | P0 | Evidencias, jurisdicción, alcance, vencimiento y revisión |
| M11 | Catálogo de agencia | Tenant | P0 | Consulta y preferencias dentro de los derechos concedidos |
| M12 | Integraciones B2B | Ambos | P1 | Documentación de catálogo, entorno de pruebas, credenciales limitadas |
| M13 | Facturación B2B | Ambos | P1 | Facturas por servicios contratados, notas de crédito y conciliación documental |
| M14 | Reportes | Ambos | P0 | Inventario, cobertura contractual, actividad administrativa, exportaciones |
| M15 | Auditoría | Global y lectura delegada | P0 | Registro de cambios y accesos, búsqueda, conservación |
| M16 | Soporte | Ambos | P0 | Tickets, prioridades, responsables, adjuntos, historial y SLA |
| M17 | Notificaciones | Ambos | P1 | Invitaciones, vencimientos, cambios de estado y preferencias |
| M18 | Configuración | Ambos | P0 | Idioma, zona horaria, identidad de marca y parámetros autorizados |
| M19 | Cumplimiento y privacidad | Global | P0 | Revisión de requisitos, evidencias, solicitudes de datos y bloqueos |
| M20 | Operación técnica | Global | P0 | Salud del servicio, alertas, respaldos, incidentes y recuperación |
| M21 | Demostraciones | Ambos | P1 | Acceso a contenido sin dinero real, límites de sesión y accesibilidad |
| M22 | Distribuidores terceros | Global | P2 | Registro de titulares y contratos; evaluación de derechos antes de integrar |

### 4.1 Requisitos de interacción por módulo

| Módulo | Pantallas | Validaciones / resultado esperado |
|---|---|---|
| Agencias | Listado, solicitud, detalle, revisión | No duplicar identificador legal dentro de la jurisdicción; cambios auditados |
| Espacios | Listado, reserva, detalle, suspensión | Slug único; no activar sin aprobación; ninguna fuga entre agencias |
| Catálogo | Listado, ficha, editor, historial | Identificador único, titularidad comprobada, versión aprobada |
| Derechos | Matriz agencia-juego, detalle, historial | Contrato vigente y acceso limitado al alcance concedido |
| Contratos | Listado, editor, anexos, revisión | Fechas coherentes, aprobación independiente, historial de revisiones |
| Usuarios | Listado, invitación, perfil, permisos | MFA para privilegios elevados, sin autoescalamiento |
| Reportes | Filtros, resumen, exportación | Todos los datos respetan alcance y permisos |
| Soporte | Bandeja, ticket, comentarios | Visibilidad por tenant y personal autorizado |
| Auditoría | Eventos, detalle, exportación | Solo lectura para auditores; prohibida edición ordinaria |

## 5. Roles y autorización

### 5.1 Roles globales

- Superadministrador: configura el ecosistema y delega roles; acceso excepcional a datos de agencia, auditado.
- Gestor de agencias: solicitudes, datos comerciales y coordinación de alta.
- Gestor de catálogo: crea fichas y versiones; solicita publicación.
- Revisor de contenido: aprueba o rechaza versiones; distinto del autor cuando el riesgo lo exige.
- Responsable de cumplimiento: revisa documentos, licencias, restricciones y suspensión preventiva.
- Finanzas B2B: contratos comerciales autorizados, facturas y conciliación documental.
- Soporte global: tickets y acceso temporal explícito a información necesaria.
- Operaciones/SRE: disponibilidad y despliegues; no modifica contratos ni permisos comerciales.
- Auditor global: lectura de evidencias y eventos dentro de su mandato.

### 5.2 Roles de agencia

- Administrador de agencia: gestiona usuarios, marcas y preferencias del tenant.
- Gestor de contenido: consulta catálogo concedido y administra preferencias permitidas.
- Responsable financiero: consulta facturas y contratos propios.
- Supervisor: consulta reportes y coordina personal autorizado.
- Soporte de agencia: crea y atiende tickets propios.
- Auditor de agencia: consulta evidencias propias.
- Usuario de lectura: consulta recursos expresamente autorizados.
- Usuario de demostración: acceso únicamente a contenido de prueba concedido.

### 5.3 Matriz de permisos resumida

C = crear, R = leer, U = actualizar, A = aprobar, S = suspender, — = denegado. Todas las celdas se limitan al alcance del rol; no sustituyen políticas de autorización detalladas.

| Recurso | Superadmin | Gestor agencias | Gestor catálogo | Cumplimiento | Admin agencia | Auditor agencia |
|---|---|---|---|---|---|---|
| Agencias | CRUS | CRU | — | RS | R propia | R propia |
| Espacios | CRUS | CR | — | RS | R propio | R propio |
| Catálogo maestro | R | R | CRU | R | R permitido | R permitido |
| Derechos catálogo | CRUS | CRU | R | RS | R propio | R propio |
| Contratos | R | CRU | — | RA | R propios | R propios autorizados |
| Roles globales | CRU | — | — | R | — | — |
| Usuarios tenant | R excepcional | — | — | R autorizado | CRUS propios | R autorizado |
| Auditoría | R | R limitada | R limitada | R | R propia limitada | R propia |

El revisor de contenido posee permiso independiente `catalog.version.approve`; el responsable financiero y los firmantes autorizados poseen permisos de aprobación contractual definidos por política. El superadministrador no debe saltarse las aprobaciones regulatorias. No se permite la eliminación física ordinaria de contratos, evidencias o eventos sujetos a retención.

### 5.4 Modelo de autorización

RBAC para capacidades y reglas contextuales (ABAC) para alcance, vigencia, estado y sensibilidad. Ejemplos: `agency.read`, `tenant.provision`, `catalog.version.create`, `catalog.version.approve`, `entitlement.read`, `contract.review`, `audit.read`. Validar identidad, membresía activa, permiso, alcance y estado del recurso en backend; ocultar botones no constituye seguridad. Una cuenta puede pertenecer a varios tenants con roles distintos, sin heredar permisos entre ellos.

## 6. Ciclo de vida de una agencia y su espacio

```mermaid
stateDiagram-v2
 [*] --> Solicitada
 Solicitada --> EnRevision
 EnRevision --> Rechazada
 EnRevision --> Aprobada
 Aprobada --> Reservada
 Reservada --> Configurada
 Configurada --> ActivaDemo: contrato y controles aprobados
 ActivaDemo --> Suspendida
 Suspendida --> ActivaDemo: revisión autorizada
 ActivaDemo --> Cerrada
 Suspendida --> Cerrada
 Cerrada --> [*]
```

1. Registrar solicitud y empresa; comprobar identidad empresarial y documentación pertinente.
2. Revisar el alcance legal y comercial; registrar aprobación o rechazo motivado.
3. Reservar identificador y espacio lógico de forma idempotente.
4. Configurar identidad visual, administrador inicial y permisos mínimos.
5. Asociar contrato vigente y derechos de catálogo aprobados.
6. Ejecutar pruebas de aislamiento y entregar acceso de demostración.
7. Supervisar vencimientos, incidencias y cambios contractuales.
8. Suspender acceso cuando corresponda; conservar evidencias y aplicar política de cierre.

**Reglas:** reservar no equivale a activar; un estado suspendido debe impedir nuevos accesos al contenido; la suspensión no elimina facturas ni auditoría; una reactivación requiere revisión. La operación monetaria no es un estado habilitable en el MVP.

## 7. Arquitectura por capas

```mermaid
flowchart TD
 U[Portal público / Back office global / Back office agencia] --> W[WAF y entrada HTTPS]
 W --> API[API administrativa y de catálogo]
 API --> I[Identidad y autorización]
 API --> APP[Casos de uso]
 APP --> D[Dominio: agencias, catálogo, contratos y derechos]
 APP --> INF[Adaptadores e infraestructura]
 INF --> DB[(PostgreSQL)]
 INF --> OBJ[Almacenamiento de documentos y medios]
 INF --> Q[Cola de tareas administrativas]
 INF --> OBS[Logs, métricas y trazas]
 Q --> N[Notificaciones y exportaciones]
```

| Capa | Responsabilidad | Restricciones |
|---|---|---|
| Presentación | Interfaces, formularios, accesibilidad y estados | Sin secretos ni decisiones finales de permisos |
| Entrada/API | Validación, autenticación, límites y contratos de interfaz | No confiar en identificador de tenant aportado sin verificar |
| Aplicación | Casos de uso, transacciones, coordinación y autorización | Sin lógica visual |
| Dominio | Entidades, invariantes, estados y políticas | Independiente de frameworks |
| Persistencia | Repositorios, restricciones y migraciones | Aislamiento obligatorio |
| Integración | Adaptadores de identidad, correo, catálogo y documentos | Credenciales limitadas y revocables |
| Infraestructura | Redes, despliegue, almacenamiento y continuidad | Separación de entornos |
| Observabilidad | Métricas, trazas, auditoría y alertas | Redacción de datos sensibles |
| Gobierno transversal | Seguridad, privacidad, cumplimiento y calidad | Aplicable a todas las capas |

### 7.1 Stack candidato

| Componente | Tecnología propuesta |
|---|---|
| Frontend | React / Next.js / TypeScript |
| Backend | NestJS / TypeScript, monolito modular |
| Datos | PostgreSQL con políticas de aislamiento por fila como defensa adicional |
| Identidad | Proveedor OIDC compatible con MFA |
| Archivos | Almacenamiento compatible con S3, privado por defecto |
| Tareas | Cola gestionada para notificaciones y exportaciones |
| API | REST, OpenAPI, versionado explícito |
| Observabilidad | OpenTelemetry y servicio de logs/métricas |
| Infraestructura | Contenedores, IaC, CI/CD, gestor de secretos |
| Pruebas | Unitarias, integración, E2E y seguridad |

Las tecnologías son recomendaciones, no dependencias fijadas. Evaluar licencias, mantenimiento, presupuesto y versiones soportadas antes de adoptar.

## 8. Diseño multi-tenant y datos

Modelo inicial: aplicación compartida y base de datos compartida con aislamiento lógico. Alternativas: esquema o base independiente por tenant si lo exigen regulación, contrato o riesgo. No prometer aislamiento físico con el modelo compartido.

- Entidades globales: juegos, categorías y metadatos generales de versiones.
- Entidades privadas: membresías, marcas, derechos, contratos, tickets, facturas y configuraciones.
- Toda consulta privada se limita al tenant autorizado; las referencias entre registros privados deben compartir tenant.
- RLS como defensa adicional, roles de base de datos sin privilegio de bypass en operación ordinaria; probar también tareas asíncronas, exportaciones, cachés y archivos.
- Claves de caché y rutas de almacenamiento separadas por tenant; enlaces privados temporales.
- No duplicar archivos maestros cuando los derechos permitan referenciar la misma versión.
- Separar metadatos públicos de documentos confidenciales y certificados.

### 8.1 Modelo lógico de entidades

| Tabla | Campos principales (conceptuales) |
|---|---|
| organizations | id, legal_name, legal_identifier, jurisdiction, status |
| tenants | id, organization_id, slug, status, created_at |
| users | id, identity_subject, status, display_name |
| memberships | id, tenant_id, user_id, status |
| roles | id, scope, name, tenant_id opcional |
| permissions | id, code, description |
| role_permissions | role_id, permission_id |
| membership_roles | membership_id, role_id |
| global_role_assignments | user_id, role_id |
| brands | id, tenant_id, name, status |
| branches | id, tenant_id, brand_id, name, status |
| games | id, code, title, category_id, owner_id, status |
| game_categories | id, name, parent_id opcional |
| content_owners | id, legal_name, rights_reference |
| game_versions | id, game_id, version, checksum, review_status, published_at |
| game_assets | id, game_version_id, object_ref, media_type |
| contracts | id, tenant_id, reference, status, starts_at, ends_at |
| contract_revisions | id, tenant_id, contract_id, version, document_ref, approval_status |
| entitlements | id, tenant_id, game_id, contract_id, status, valid_from, valid_to |
| tenant_game_preferences | id, tenant_id, game_id, display_order, visibility |
| compliance_evidence | id, tenant_id opcional, jurisdiction, scope, document_ref, expiry, review_status |
| integration_clients | id, tenant_id, label, scope, status, credential_reference |
| invoices_b2b | id, tenant_id, contract_id, number, currency, total, status |
| support_tickets | id, tenant_id, subject, priority, status, assignee_id |
| ticket_messages | id, tenant_id, ticket_id, author_id, body |
| audit_events | id, tenant_id opcional, actor_id, action, resource_type, resource_id, occurred_at, correlation_id |
| notifications | id, tenant_id opcional, recipient_id, type, read_at |
| tenant_settings | tenant_id, locale, timezone, branding_ref |

Usar identificadores UUID, timestamps UTC, importes B2B con precisión decimal, claves foráneas, unicidad por alcance y restricciones coherentes con los estados. Los campos anteriores son un modelo conceptual, no migraciones ejecutables.

```mermaid
erDiagram
 ORGANIZATIONS ||--o{ TENANTS : owns
 TENANTS ||--o{ MEMBERSHIPS : contains
 USERS ||--o{ MEMBERSHIPS : joins
 MEMBERSHIPS ||--o{ MEMBERSHIP_ROLES : receives
 ROLES ||--o{ MEMBERSHIP_ROLES : assigns
 TENANTS ||--o{ BRANDS : owns
 BRANDS ||--o{ BRANCHES : contains
 TENANTS ||--o{ CONTRACTS : signs
 CONTRACTS ||--o{ ENTITLEMENTS : authorizes
 TENANTS ||--o{ ENTITLEMENTS : receives
 GAMES ||--o{ ENTITLEMENTS : references
 GAMES ||--o{ GAME_VERSIONS : versions
 GAME_VERSIONS ||--o{ GAME_ASSETS : contains
 TENANTS ||--o{ SUPPORT_TICKETS : opens
 TENANTS ||--o{ INVOICES_B2B : receives
```

## 9. API administrativa y de catálogo

Contratos ilustrativos para gestión B2B y contenido no monetario. No incluyen sesiones de apuestas, wallets de jugadores ni transacciones de juego.

| Método | Ruta | Finalidad |
|---|---|---|
| GET | /api/v1/me | Identidad y membresías autorizadas |
| GET | /api/v1/public/games | Catálogo público aprobado |
| GET/POST | /api/v1/admin/agencies | Consultar y registrar agencias |
| GET/PATCH | /api/v1/admin/agencies/:id | Detalle y cambios autorizados |
| POST | /api/v1/admin/tenants | Reservar espacio lógico |
| POST | /api/v1/admin/tenants/:id/suspend | Suspensión auditada |
| GET/POST | /api/v1/admin/games | Gestión de fichas maestras |
| POST | /api/v1/admin/games/:id/versions | Registrar versión para revisión |
| GET/POST | /api/v1/admin/contracts | Gestión de contratos B2B |
| GET/POST | /api/v1/admin/entitlements | Derechos de catálogo |
| GET | /api/v1/tenants/:id/games | Catálogo concedido |
| GET/POST | /api/v1/tenants/:id/members | Gestión autorizada de membresías |
| GET | /api/v1/tenants/:id/invoices | Facturas propias |
| GET/POST | /api/v1/tenants/:id/tickets | Soporte propio |
| GET | /api/v1/tenants/:id/reports | Reportes administrativos |

Convenciones: paginación, filtros permitidos, códigos HTTP consistentes, errores sin datos privados, identificador de correlación, idempotencia en altas y control de concurrencia para cambios críticos. Documentar esquemas y permisos en OpenAPI; validar todos los objetos referenciados. No habilitar APIs reguladas sin revisión específica.

## 10. Dashboards y experiencia de usuario

### Global

Indicadores: agencias solicitadas, espacios reservados y activos de demostración, juegos por estado, contratos próximos a vencer, certificaciones pendientes, tickets abiertos, salud técnica. Filtros por fecha, agencia, estado, categoría y jurisdicción. Cada indicador enlaza al listado autorizado correspondiente.

### Agencia

Indicadores: juegos concedidos, juegos disponibles para demostración, contratos vigentes, usuarios internos, tickets y facturas pendientes. Filtros por marca, categoría y fecha. No mostrar información de otras agencias.

### Sistema de diseño propuesto

- Estética empresarial tecnológica; navegación lateral y encabezado con selector de espacio cuando existan varias membresías.
- Azul oscuro #102C49, azul de acción #2563EB, verde petróleo #0D9488, gris #64748B; validar contraste antes de producción.
- Tablas con búsqueda, filtros persistentes no sensibles, paginación y estados vacíos.
- Formularios con validación contextual, confirmación de acciones críticas y mensajes accesibles.
- Diseño responsive, navegación por teclado, foco visible y objetivo WCAG 2.2 AA.
- No emplear patrones manipulativos ni indicadores que incentiven juego excesivo.

## 11. Seguridad, privacidad y cumplimiento

- MFA obligatorio para roles privilegiados; sesiones revocables y credenciales de corta duración cuando proceda.
- Mínimo privilegio, separación de funciones y acceso de soporte temporal aprobado.
- TLS, cifrado en reposo, gestor de secretos, rotación y segregación de ambientes.
- Validación de entradas y archivos, protección contra XSS, CSRF, inyección y acceso indebido a objetos.
- Auditoría de altas, cambios de permisos, contratos, publicación de contenido, suspensión y exportaciones.
- Minimización de datos, política de retención por categoría, procedimientos de privacidad y notificación de incidentes.
- Revisar propiedad intelectual y derecho de distribución antes de publicar contenido.
- Para cualquier futura operación regulada: determinar mercados permitidos, licencias de proveedor y operador, responsabilidades de verificación de edad e identidad, protección al consumidor, autoexclusión, certificaciones y controles financieros aplicables. No presumir que una licencia de un país cubre otros mercados.
- Bloquear por defecto cualquier modalidad monetaria hasta completar revisión jurídica y técnica independiente. No tratar este documento como dictamen legal ni certificación.

## 12. Requisitos no funcionales

| Área | Objetivo inicial propuesto | Verificación |
|---|---|---|
| Disponibilidad | 99.9% mensual del portal administrativo | Monitorización externa |
| Rendimiento | p95 inferior a 500 ms para lecturas administrativas comunes, bajo carga acordada | Pruebas de carga |
| Recuperación | RPO <= 24 h y RTO <= 4 h para MVP; revisar según criticidad | Simulacro de restauración |
| Seguridad | Cero accesos cruzados no autorizados | Pruebas negativas y revisión independiente |
| Accesibilidad | WCAG 2.2 AA como objetivo | Pruebas automáticas y manuales |
| Trazabilidad | Eventos críticos con actor, recurso, fecha y alcance | Pruebas de auditoría |
| Mantenibilidad | Módulos con contratos e invariantes documentados | Revisión de código y CI |

Los objetivos no son garantías ni SLA contratados; ajustar después de definir carga, presupuesto y obligaciones.

## 13. Repositorio propuesto

```text
 gaming-provider-ecosystem/
 ├── apps/
 │   ├── public-web/
 │   ├── provider-backoffice/
 │   ├── agency-backoffice/
 │   └── admin-api/
 ├── packages/
 │   ├── ui/
 │   ├── domain/
 │   ├── contracts/
 │   ├── authorization/
 │   └── testing/
 ├── infrastructure/
 ├── database/migrations/
 ├── tests/
 ├── docs/
 │   ├── architecture.md
 │   ├── permissions.md
 │   ├── data-model.md
 │   ├── security.md
 │   └── decisions/
 └── README.md
```

Organizar el backend por módulos de dominio, cada uno con aplicación, dominio y adaptadores. No crear dependencias circulares. Mantener decisiones arquitectónicas (ADR) y contratos de API versionados.

## 14. Entornos y despliegue

Desarrollo local → pruebas automatizadas → staging → producción administrativa. Datos sintéticos en entornos no productivos; nunca copiar datos personales sin autorización y protección. CI ejecuta análisis estático, pruebas, escaneo de dependencias y secretos, y validación de migraciones. Despliegues con aprobación, estrategia de reversión, respaldo y comprobación de salud. Separar cuentas y secretos por entorno. Probar restauraciones regularmente.

## 15. Roadmap y criterios de aceptación

| Fase | Entregables | Criterio de salida |
|---|---|---|
| 0. Descubrimiento | Alcance, jurisdicciones, responsabilidades, modelo contractual y ADR | Requisitos aprobados |
| 1. Fundación | Identidad, RBAC, tenants, UI base, auditoría | Pruebas de aislamiento y permisos aprobadas |
| 2. Núcleo B2B | Agencias, catálogo, versiones, contratos, derechos | Agencia piloto recibe solo catálogo concedido |
| 3. Portales | Dashboards, reportes, soporte, documentación y demostraciones no monetarias | UAT con dos agencias ficticias aisladas |
| 4. Operación | Facturación B2B, notificaciones, observabilidad y continuidad | Restauración probada y revisión de seguridad |
| 5. Evaluación de expansión | White label, terceros y requisitos de mercados regulados | Aprobación jurídica y técnica previa a cualquier nuevo alcance |

### 15.1 Historias de usuario prioritarias

- Como gestor global quiero registrar una agencia para iniciar su evaluación sin activar acceso prematuramente.
- Como administrador global quiero reservar un espacio independiente para evitar cruces de información.
- Como gestor de catálogo quiero registrar una versión y enviarla a revisión para mantener trazabilidad.
- Como administrador de agencia quiero consultar los juegos concedidos y gestionar mis usuarios sin ver otros tenants.
- Como auditor quiero revisar quién modificó un contrato o permiso para verificar responsabilidades.
- Como responsable de cumplimiento quiero suspender un acceso cuando pierda vigencia su autorización.

### 15.2 Casos de prueba de aceptación

| ID | Escenario | Resultado esperado |
|---|---|---|
| QA01 | Usuario A solicita recurso de B por identificador directo | Denegado sin revelar datos |
| QA02 | Usuario sin rol intenta asignarse privilegios | Denegado y auditado |
| QA03 | Reserva de espacio repetida con misma clave | No crea duplicados |
| QA04 | Agencia sin contrato aprobado solicita acceso | Denegado |
| QA05 | Derecho vencido | Contenido deja de estar disponible |
| QA06 | Versión no aprobada | No aparece como publicada |
| QA07 | Agencia suspendida | Sin nuevos accesos; evidencias conservadas |
| QA08 | Exportación desde agencia A | Solo información autorizada de A |
| QA09 | Restauración desde respaldo | Cumple objetivos de recuperación validados |
| QA10 | Solicitud de función monetaria en MVP | Funcionalidad no disponible |
| QA11 | Usuario con dos membresías cambia de tenant | Permisos recalculados sin herencia cruzada |
| QA12 | Tarea asíncrona procesa exportación | Respeta alcance y permisos incluso ante revocación |

## 16. Instrucciones para el equipo de desarrollo o agente de código

1. Leer este documento y registrar las decisiones pendientes antes de implementar.
2. Comenzar por identidad, autorización, aislamiento y auditoría; no comenzar por las pantallas de juegos.
3. Definir contratos de módulos, migraciones, pruebas y criterios de aceptación por cada historia.
4. No ampliar permisos ni transformar una agencia en administrador global para resolver errores.
5. No introducir datos ficticios como si fueran datos productivos ni credenciales dentro del repositorio.
6. Entregar cada incremento con pruebas, documentación y revisión de seguridad.
7. No habilitar funcionalidad monetaria ni asumir licencias o derechos de distribución inexistentes.
8. Actualizar ADR, modelo de datos y matriz de permisos cuando cambie el alcance aprobado.

## 17. Pendientes de definición con el propietario

| Decisión | Impacto |
|---|---|
| Nombre comercial y dominios | Identidad y navegación |
| Países y mercados objetivo | Licencias, residencia de datos y contratos |
| Juegos propios o de terceros | Derechos y responsabilidades |
| Agencia independiente o red de sucursales | Modelo organizativo y permisos |
| Espacios con marca propia o portal compartido | White label e infraestructura |
| Modalidad de facturación B2B | Contratos y contabilidad |
| Volumen de agencias y usuarios | Capacidad y SLA |
| Presupuesto y equipo | Stack y calendario |
| Alcance regulado futuro | Evaluación jurídica, certificaciones y diseño separado |

## 18. Referencias verificadas — 2026-12-01

- [Pragmatic Play: About us](https://www.pragmaticplay.com/en/about-us/): referencia comercial de proveedor B2B y distribución mediante API única.
- [EGT Digital: X-Nave](https://www.egt-digital.com/x-nave-platform/): referencia de plataforma modular y agregación de contenido.
- [SOFTSWISS: Game Aggregator](https://www.softswiss.com/game-aggregator/): referencia de integración centralizada y back office de catálogo y reportes.
- [UK Gambling Commission: RTS](https://www.gamblingcommission.gov.uk/licensees-and-businesses/guide/remote-gambling-and-software-technical-standards): ejemplo de requisitos técnicos en el mercado británico.
- [UK Gambling Commission: seguridad](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/4-remote-gambling-and-software-technical-standards-rts-security-requirements): ejemplo de requisitos de seguridad regulatorios.

Las referencias sustentan el contexto comercial y regulatorio, no revelan ni certifican la arquitectura interna de esas empresas. La arquitectura, entidades, rutas, objetivos y roles de este documento son una propuesta original que requiere validación.
