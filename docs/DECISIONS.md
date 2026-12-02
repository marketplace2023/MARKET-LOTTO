# Decisiones del MVP local

Referencia funcional: [documento del propietario](GAMING_PROVIDER_ECOSYSTEM.md). Las decisiones comerciales pendientes del documento siguen abiertas; estos valores permiten desarrollar y probar sin asumir una operación productiva.

| Tema                 | Decisión implementada                                                      | Límite / siguiente paso                                                  |
| -------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Identidad comercial  | Market Lotto, nombre del proyecto existente                                | Nombre definitivo, dominio y titular pendientes                          |
| Entorno              | Desarrollo local, servidor enlazado a 127.0.0.1                            | No se ha publicado ni conectado un entorno de producción                 |
| Modalidad            | Gestión B2B y demos sin valor económico                                    | No existen endpoints de dinero, monederos, depósitos o premios           |
| Proveedor            | Un catálogo central VLT de 43 juegos                                       | No se asumen derechos de distribución ni certificaciones                 |
| Jurisdicciones       | Campo por agencia; los países semilla son ejemplos                         | El propietario debe definir mercados y revisar cada autorización         |
| Tenancy              | Aplicación compartida, consultas y claves foráneas con tenant              | No es aislamiento físico ni PostgreSQL RLS                               |
| Backend              | Node 20.19+, HTTP nativo, módulos de aplicación, seguridad y persistencia  | Dividir los casos de uso por módulo al crecer                            |
| Persistencia         | SQLite vía sql.js con exportación atómica en cada transacción              | Un proceso escritor; PostgreSQL y RLS antes de escalar                   |
| Frontend             | React/TypeScript/Vite existentes; Magic UI para transiciones y cifras      | Aceternity sigue instalado para futuras extensiones                      |
| Autenticación        | Correo y contraseña con scrypt, cookie HttpOnly/SameSite                   | OIDC empresarial, recuperación de cuenta y gestor de secretos pendientes |
| Aprobaciones         | Administrador prepara; revisor independiente aprueba contratos y versiones | La referencia documental requiere verificación humana fuera de la app    |
| Archivos             | Portadas locales y referencias documentales                                | Subidas privadas, antivirus, S3 y enlaces temporales pendientes          |
| Contratos y facturas | Registro y revisión documental B2B                                         | No firma electrónica, contabilidad fiscal ni pasarela de pagos           |
| Juegos               | Copia de motores puros y metadatos; solo demo autorizada                   | No se copió el servidor VLT, sus usuarios, saldos o libro mayor          |
| Observabilidad       | Salud API y auditoría de acciones                                          | Sin SLA, alertas externas, OTel ni recuperación automatizada             |
| Escala               | Piloto local con datos sintéticos                                          | Volumen, presupuesto, residencia de datos y equipo pendientes            |

## Alcance entregado

Portal público con catálogo publicado, ficha, solicitud de agencia y textos informativos del entorno local. Alta del proveedor, invitaciones de un solo uso, sesiones revocables, seis roles y autorización en backend. Panel global y vista de agencia; gestión del ciclo de vida de espacios; catálogo, versiones, revisión y derechos; contratos; evidencias; equipo; marcas; facturación documental; soporte con conversación; reportes CSV; configuración y auditoría de lectura.

El dashboard usa conteos de la base de datos y eventos administrativos reales del entorno. Las cuatro agencias precargadas y sus contratos están identificados como ejemplos. Los contratos empiezan en borrador y los 43 juegos en revisión. No se publican ni se habilitan demos automáticamente.

Las demos muestran una prueba del resultado del motor VLT importado (rodillos, número/animal o clasificación de carrera). No reproducen la interfaz arcade completa ni admiten apuestas. El servidor elimina pagos, multiplicadores de premio y saldos de la respuesta. Verifica autorización nuevamente en cada prueba; límite de 15 minutos y 50 pruebas por sesión.

## Trabajo posterior

### Home y marketplace de agencias

Por indicación del propietario, el inicio del sitio es el directorio público de todas las agencias registradas. Se accede sin autenticación y conserva esa función aunque haya una sesión abierta. El panel se abre desde «Acceder al espacio» y tiene una opción para volver al marketplace.

El directorio publica únicamente nombre, slug, país, estado, fecha de registro, marca de ejemplo y número de juegos disponibles. La ficha muestra solo juegos publicados con concesión y contrato vigentes en un espacio activo. Ninguna ficha pública expone contactos, identificación legal, contratos, facturas, usuarios ni documentos. Una solicitud aparece como registro pendiente; aparecer en el marketplace no activa su espacio ni acredita licencias.

### Ampliaciones pendientes

- OIDC empresarial, recuperación por correo, gestión completa de membresías múltiples y credenciales rotables.
- PostgreSQL, RLS, migraciones incrementales y almacenamiento privado de adjuntos.
- Sucursales, anexos y revisiones contractuales completas, webhooks y clientes API B2B.
- Retención y exportación completa de auditoría; registro externo resistente a manipulación.
- Notificaciones por correo, trabajos en cola, monitorización y ejercicios de continuidad bajo carga acordada.
- Evaluación independiente de seguridad, accesibilidad, contratos, derechos y requisitos jurisdiccionales antes de producción.

## Cambio solicitado por el propietario

El registro público es autónomo: cada agencia crea su cuenta y espacio mediante `/#register`. El administrador comparte el enlace desde «Invitar agencia». El propietario recibe exclusivamente `agency_admin` en el tenant nuevo; no elige roles globales ni puede reclamar agencias existentes. La configuración inicial del proveedor usa una ruta separada de inicialización local. Los campos legales se completan en la etapa comercial; el identificador interno `PENDIENTE-<uuid>` indica que aún no se ha aportado esa identificación y no se publica.

Seleccionar una agencia como administrador es una vista de administración que conserva su identidad global. Se muestran todas las opciones y un retorno explícito. Cambiar de persona requiere cerrar sesión y autenticarse de nuevo. Una agencia solo recibe su panel y registros privados; puede consultar las fichas públicas del marketplace como cualquier visitante.

La verificación en dos pasos se retiró temporalmente a petición expresa del propietario. El registro, el inicio de sesión y las invitaciones acceden directamente con correo y contraseña. Esta decisión sustituye el requisito de MFA del documento inicial para este incremento local.
