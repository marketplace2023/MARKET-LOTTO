# Autorización y operación local

## Roles

Tres niveles, y cada cuenta pertenece a uno solo: la **plataforma** (proveedor), las **operadoras** y las **agencias** de cada operadora.

| Rol              | Espacio     | Alcance                     | Cambios permitidos                                                                                         |
| ---------------- | ----------- | --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| platform_admin   | Admin       | Toda la plataforma          | Operadoras, versiones en revisión, contratos en borrador, concesiones, invitaciones, facturas, soporte      |
| reviewer         | Admin       | Toda la plataforma          | Aprobar/rechazar versiones y contratos, registrar evidencias, suspensión preventiva y soporte              |
| auditor          | Admin       | Toda la plataforma          | Lectura y exportaciones                                                                                    |
| operator_admin   | Operadora   | Su operadora y sus agencias | Crear, editar y suspender agencias, asignarles juegos concedidos, invitar equipo y responsables, marcas    |
| operator_viewer  | Operadora   | Su operadora y sus agencias | Lectura y demos autorizadas                                                                                |
| operator_support | Operadora   | Su operadora y sus agencias | Lectura, demos autorizadas y soporte                                                                       |
| agency_admin     | Agencia     | Su agencia                  | Invitar y suspender miembros de su agencia, soporte hacia su operadora                                     |
| agency_staff     | Agencia     | Su agencia                  | Lectura y demos de los juegos asignados                                                                    |

El acceso usa correo y contraseña. El administrador de la plataforma puede aprobar sus propios contratos y registrar evidencia de cumplimiento. **Aprobar y activar** exige seleccionar un contrato de esa operadora cuyas fechas incluyan el día actual y aportar una referencia de cumplimiento con vencimiento válido si no existe evidencia aprobada y vigente. El contrato, la evidencia y la activación se registran en una transacción con auditoría. La revisión de versiones de terceros requiere un revisor distinto de su autor. La auditoría es de solo lectura en la API.

## Espacios separados

- Cada espacio es una aplicación con su propio origen (puertos 5173–5176 en local) y su propia API: `/api/admin/v1`, `/api/operator/v1`, `/api/agency/v1` y `/api/public/v1`. No existe una API compartida sin espacio.
- Cada espacio tiene su cookie (`ml_admin`, `ml_operator`, `ml_agency`), HttpOnly, SameSite=Strict, con `Path` limitado a la API de ese espacio: el navegador nunca la envía a otro espacio.
- La sesión guarda su espacio en la base de datos (`sessions.space`). Una sesión solo es válida en su espacio, aunque se envíe a mano con el nombre de cookie de otro.
- El acceso, la aceptación de invitaciones y el registro de cada espacio solo admiten cuentas de su nivel; las de otro nivel reciben 403 sin abrir sesión.
- Los endpoints que no pertenecen a un espacio devuelven 404 en él (por ejemplo, contratos o facturación fuera de la consola de administración).
- El marketplace público no tiene sesión.

## Controles verificados

- `POST /api/operator/v1/auth/register-operator` crea operadora, propietario `operator_admin`, auditoría y sesión de operadora en una transacción. El rol y el alcance se fijan en el servidor; se rechazan atributos de privilegios aportados por el cliente. Los duplicados revierten toda la operación. El alta no activa juegos.
- La migración `004-operators.sql` convierte los inquilinos anteriores en operadoras y aplica en la base de datos la regla de tres niveles: roles de plataforma sin operadora ni agencia; roles de operadora con operadora y sin agencia; roles de agencia con operadora y una agencia **de esa misma operadora**.
- Una operadora solo alcanza sus propias agencias; una agencia solo se alcanza a sí misma. Los identificadores ajenos se rechazan sin revelar si existen.
- Una operadora solo puede asignar a sus agencias juegos que tiene concedidos y vigentes. Lo que ve una agencia se calcula siempre como «asignado por su operadora» ∩ «concedido hoy a la operadora», así que revocar o caducar un derecho lo retira también de sus agencias.
- Suspender una agencia cierra las sesiones de su equipo y la retira del marketplace.
- El espacio de agencia no expone contratos, facturas, evidencias ni los datos de contacto de su operadora.
- Los tickets de una agencia llegan a su operadora; los de una operadora, a la plataforma.
- El selector global solo se devuelve a roles de la plataforma. Inspeccionar una operadora conserva el usuario real del administrador; no existe un endpoint de suplantación.
- La demo necesita una versión publicada con referencia de derechos, checksum del motor importado, operadora activa con concesión vigente y, para agencias, agencia activa con el juego asignado. Se comprueba de nuevo en cada resultado.
- Contraseñas con scrypt y sal aleatoria. Tokens de sesión e invitación guardados como hashes. Las escrituras requieren JSON, cabecera propia y origen autorizado.
- Límites de intentos de acceso y solicitudes públicas; límites de tamaño de entrada; sentencias SQL parametrizadas; errores sin trazas ni datos privados. Exportación CSV con escape de fórmulas.

El directorio público (`/api/public/v1/operators` y sus fichas de operadora y agencia) usa una proyección explícita de campos públicos y omite identificadores internos, identificación legal, contactos, usuarios, contratos, facturas y evidencias.

## Límites importantes

Este servidor está diseñado para un proceso local y se enlaza únicamente a loopback. La base SQLite y sus copias no están cifradas a nivel de aplicación; deben quedar bajo permisos del usuario del sistema. No hay terminación TLS, OIDC, cifrado de secretos externo, control distribuido de intentos, antivirus de archivos, registro inmutable externo ni garantía de SLA. La revisión automática no reemplaza una auditoría independiente.

Antes de exponer el sistema se debe sustituir el modelo local por identidad, base de datos, almacenamiento, red y controles operativos aprobados. Cambiar el host del servidor o publicarlo como sitio estático no completa esos requisitos. No existen garantías de certificación o de titularidad del contenido.

## Copias y recuperación

`npm run backup` crea una copia con fecha de `data/platform.sqlite` dentro de `backups/`. El servidor persiste cada transacción mediante archivo temporal y renombrado; copiar el archivo publicado toma un snapshot completo. Al abrir una base existente se conserva además `platform.sqlite.bak`.

Para restaurar, detener la aplicación, conservar una copia del archivo actual y copiar el snapshot elegido a `data/platform.sqlite`; después reiniciar y comprobar `/api/v1/health`, el catálogo y el historial. No sustituir la base mientras el proceso escritor sigue abierto. La prueba de restauración comprueba integridad funcional del snapshot; no acredita RPO/RTO productivos ni recuperación ante todos los fallos de disco.
