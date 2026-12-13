# Arquitectura, ADR y matriz de aceptación de SLE EDUcaT

Documento técnico editable para la memoria y la defensa. Describe la arquitectura de `116a3b66` y añade el delta físico del reloj integrado en `c1f3ea3ffd57c0fc77092119d59f1ed75de434e9` (diagramas **técnicos**, sin rediseño visual), sus fronteras, su deuda real y una decisión de arquitectura (ADR). Termina con una matriz que separa la evidencia por SHA y lista lo que **debe comprobarse antes de aprobar**.

> **Alcance.** El ZIP técnico tiene arranque local y recorridos de navegador acreditados, pero no hay aceptación de un candidato ni release. La sección 8 distingue las ejecuciones registradas de la lectura estática; esta actualización documental no vuelve a ejecutarlas.

## 1. Resumen (lee esto primero)

| Pregunta | Respuesta verificada en código |
|---|---|
| ¿Qué arquitectura es? | Monolito modular Spring Boot (**Core**) + microservicio de **notificaciones**, cada uno con su PostgreSQL y su Flyway. |
| ¿Cómo hablan? | Core escribe en su tabla `outbox`; `OutboxDispatcher` reenvía por HTTP con cabecera `X-Service-Token`. El navegador solo habla con Core. |
| ¿Dónde está la mayor deuda? | `ReviewState` (JSON en `module_state`) convive con el modelo relacional `academic_*`; `NominalAcademicGrants` no tiene implementación. |
| ¿Se puede aprobar ya? | No: ver sección 8. Cada SHA tiene evidencia distinta y ninguna suma a las demás. |

Mapa de rutas reales (sin `infra/`; la ruta es `infrastructure/`):

| Elemento | Ruta |
|---|---|
| Core (`edu.educat`, `edu.educat.academic`) | [`backend/src/main/java/edu/educat/`](../../backend/src/main/java/edu/educat/) |
| Notificaciones (`local.educat.notifications`) | [`services/notifications/src/main/java/local/educat/notifications/`](../../services/notifications/src/main/java/local/educat/notifications/) |
| Frontend conectado | [`ui/connected.js`](../../ui/connected.js), [`ui/core.js`](../../ui/core.js), [`ui/modules/`](../../ui/modules/) |
| Compose (ruta efectiva) | [`infrastructure/compose.yaml`](../../infrastructure/compose.yaml) |
| Migraciones Core | [`backend/src/main/resources/db/migration/`](../../backend/src/main/resources/db/migration/) (V1–V4 en `c1f3ea3f`) |
| Migración Notificaciones | [`services/notifications/src/main/resources/db/migration/V1__baseline_notifications.sql`](../../services/notifications/src/main/resources/db/migration/V1__baseline_notifications.sql) |
| Semilla opt-in | [`infrastructure/demo-fixtures/academic/GOAL-DEMO-SEED-01.md`](../../infrastructure/demo-fixtures/academic/GOAL-DEMO-SEED-01.md) |

## 2. Componentes y comunicación

```mermaid
flowchart LR
  subgraph Navegador
    UI["ui/connected.js + core.js + modules/*"]
  end
  subgraph Core["Core · Spring Boot 3.5.7 · puerto 8080 (127.0.0.1)"]
    SEC["SecurityConfiguration\nCSRF + sesión JDBC"]
    API["ApiController /api\nNotificationController /api/notifications"]
    RS["ReviewState\n(module_state JSONB)"]
    AC["academic.AcademicCommandController\n/api/academic"]
    PD["PdV1Controller → PdV1Service\nAuthorityPort · StorePort"]
    OB["OutboxDispatcher\n@Scheduled 2000 ms"]
    NC["NotificationClient"]
  end
  subgraph Notif["Notificaciones · puerto 8081 · red interna"]
    TF["ServiceTokenFilter"]
    NCt["NotificationsController /internal"]
  end
  CDB[("core-db\nPostgres 16")]
  NDB[("notifications-db\nPostgres 16")]
  UI -- "HTTP mismo origen\n/api/*, SSE /api/notifications/stream" --> SEC --> API
  SEC --> AC
  SEC --> PD
  API --> RS --> CDB
  AC --> CDB
  PD --> CDB
  RS -- "INSERT outbox" --> CDB
  OB -- "SELECT outbox pendiente" --> CDB
  OB --> NC -- "POST /internal/events\nX-Service-Token" --> TF --> NCt --> NDB
  API -- "GET lista / POST read" --> NC
```

Rutas de comunicación comprobadas en código:

| Origen → destino | Mecanismo | Fuente |
|---|---|---|
| UI → Core | `fetch` mismo origen, `credentials: 'same-origin'`, CSRF en `/api/auth/csrf`; comandos con `X-Command-Id` | `ui/connected.js` |
| UI → Core (notificaciones) | `GET /api/notifications`, `POST …/{id}/read`, `EventSource('/api/notifications/stream')` | `ui/connected.js`, `NotificationController` |
| Core → Notificaciones | HTTP, timeouts 2 s (conexión) y 3 s (petición); error ⇒ `503 notifications_unavailable` | `NotificationClient` |
| Reintentos | Lote de 10 filas `delivered_at IS NULL`; en fallo la fila queda pendiente y se reintenta | `OutboxDispatcher` |
| Notificaciones → su BD | `NotificationRepository`; `event_id UNIQUE` evita duplicados | `V1__baseline_notifications.sql` |

## 3. Paquetes y fronteras de servicio

| Unidad | Responsabilidad | Frontera / puerto |
|---|---|---|
| `edu.educat` (25 ficheros .java en un solo paquete) | Seguridad, controladores `/api`, `ReviewState`, cuentas demo, outbox, PD V1 | Sin sub-paquetes por módulo salvo `academic` |
| `edu.educat.academic` | Comandos y lectura del grafo `academic_*` | `NominalAcademicGrants` (interfaz sin implementación en el repo) |
| `PdV1Service` | Reglas PD V1 independientes de Spring | Puertos `AuthorityPort` (3 métodos) y `StorePort` (transacción, bloqueo, revisiones, eventos, recibos); implementados por `PdV1Authority` y `PdV1JdbcStore` (paquete privado) |
| `NotificationClient` | Único cliente del servicio externo | Exige `NOTIFICATIONS_URL` y `SERVICE_TOKEN` al arrancar |
| `local.educat.notifications` | Persistir y listar notificaciones por `recipientId` | `/internal/*` protegido por `ServiceTokenFilter`; `/health` público (GET) |
| Compose | Cuatro servicios: `core-db`, `notifications-db`, `notifications`, `backend` | Solo `backend` publica puerto, en `127.0.0.1:${EDUCAT_BACKEND_BIND_PORT:-8080}` |

Límites que el código impone hoy:

- Core **nunca** lee la BD de notificaciones ni al revés; el único contrato es HTTP + token compartido.
- `docker compose` pasa a Core `EDUCAT_DEVELOPMENT_LOGIN`, `EDUCAT_SYNTHETIC_CALENDAR`, `EDUCAT_ACADEMIC_DEMO_ENABLED` y `EDUCAT_PD_V1_DEMO`, todos `false` por defecto.
- El acceso demo exige que la base se llame `educat_demo_<sufijo>` (`SecurityConfiguration`); la semilla de `GOAL-DEMO-SEED-01` aplica el mismo patrón.

## 4. ERD (modelo físico Flyway V1–V4 y notificaciones)

Recuento de `CREATE TABLE`: Core V1 = 8, V2 = 15, V3 = 6, V4 = 1 (**30 tablas**, sin contar el historial Flyway); Notificaciones V1 = 1 en su propia base. El diagrama omite columnas no clave salvo las marcas del reloj.

```mermaid
erDiagram
  users ||--o{ authorities : "username"
  users ||--o| accounts : "id = username"
  spring_session ||--o{ spring_session_attributes : "primary_id (ON DELETE CASCADE)"
  academic_center ||--o{ academic_year : center_id
  academic_center ||--o{ academic_subject : center_id
  academic_center ||--o{ academic_student : center_id
  academic_center ||--o{ academic_educator_center : center_id
  academic_stage ||--o{ academic_grade : stage_code
  academic_year ||--o{ academic_group : "center_id, year_code"
  academic_grade ||--o{ academic_group : "stage_code, grade_no"
  academic_group ||--o{ academic_group_subject : "center_id, group_id"
  academic_subject ||--o{ academic_group_subject : "center_id, subject_id"
  academic_student ||--o{ academic_enrollment : "center_id, student_id"
  academic_group ||--o{ academic_enrollment : "center_id, group_id"
  academic_educator ||--o{ academic_educator_center : person_id
  academic_educator_center ||--o{ academic_teaching : "person_id, center_id"
  academic_group_subject ||--o{ academic_teaching : "center_id, group_id, subject_id"
  academic_educator_center ||--o{ academic_tutorship : "person_id, center_id"
  academic_group ||--o{ academic_tutorship : "center_id, group_id"
  pd_assignment ||--o{ pd_teacher_assignment : assignment_id
  pd_assignment ||--o{ pd_snapshot : assignment_id
  pd_assignment ||--o{ pd_event : assignment_id
  users { varchar username PK }
  accounts { varchar id PK }
  module_state { varchar module PK }
  command_receipts { varchar actor_id PK }
  outbox { uuid id PK }
  academic_demo_grant { varchar actor PK }
  academic_command_receipt { varchar actor PK }
  pd_head_grant { varchar actor_id PK }
  pd_receipt { varchar actor_id PK }
  teacher_clock_demo {
    date clock_day PK
    timestamptz entered_at
    timestamptz exited_at
  }
  notification { varchar id PK }
```

Tablas sin FK en el diagrama (por diseño en el SQL):

| Tabla | Finalidad | Relación lógica |
|---|---|---|
| `module_state` | Estado JSONB por módulo (`academic`, `lms`, `family`, `erp`, `workspace`, `profile`) con `revision` | Sin FK; lo gestiona `ReviewState` |
| `command_receipts` | Idempotencia de comandos de `ReviewState` (`actor_id, action, command_id`) | Sin FK a `users` |
| `outbox` | Eventos pendientes; `event_id UNIQUE`, `delivered_at` | Lógica con `notification.event_id` en **otra base** (sin FK posible) |
| `academic_demo_grant` | Concesiones sintéticas; `CHECK` de `kind`/`scope_id` | Sin FK; **no** es concesión nominal |
| `academic_command_receipt` | Recibo e idempotencia de comandos académicos; `identity_source IN ('DEMO','NOMINAL')` | Sin FK |
| `pd_head_grant`, `pd_receipt` | Concesiones de Jefatura y recibos PD V1 | Sin FK; Flyway **no** instala filas |
| `notification` | Bandeja por destinatario; índice `(recipient_id, created_at DESC)` | Base `notifications` |

El delta V4 integrado en `c1f3ea3f` añade [`teacher_clock_demo`](../../backend/src/main/resources/db/migration/V4__teacher_clock_demo.sql), sin FK ni identidad. Guarda una entrada obligatoria y una salida opcional, del mismo día UTC y en ese orden. El ERD anterior de `116a3b66` solo abarcaba V1–V3.

## 5. Decisión de arquitectura (ADR-001)

| Campo | Contenido |
|---|---|
| Estado | Propuesta para revisión; no aprobada. |
| Contexto | TFG DAW; necesita un dominio coherente (centro, aula, familias, PD) y una pieza distribuida defendible, sin sobrecoste operativo. |
| Decisión | (1) **Core modular** en un único despliegue Spring Boot. (2) **Notificaciones** como servicio separado con su propia Postgres. (3) Entrega desacoplada por **outbox transaccional** en Core + `X-Service-Token`. (4) **Dos bases PostgreSQL** distintas, cada una con Flyway propio. |
| Por qué | Un monolito evita transacciones distribuidas en el dominio; las notificaciones son asíncronas, tolerantes a retraso y con ciclo de vida distinto. El outbox escribe evento y cambio de estado en la misma transacción de Core y reintenta si el servicio cae. La separación de BD impide acceso cruzado a datos y permite restaurar cada una por separado. |
| Consecuencias | Entrega **al-menos-una-vez** (de ahí `event_id UNIQUE` en destino). Un fallo de Notificaciones no bloquea la escritura en Core, pero sí la bandeja (503). Dos Postgres, dos backups y dos conjuntos de credenciales. |
| Alternativas descartadas | Un solo esquema compartido (acopla despliegue y datos); mensajería externa tipo broker (más piezas que defender para este alcance). |
| Riesgos abiertos | Sin backoff ni contador de intentos; sin `SKIP LOCKED` (una sola instancia de Core asumida). Véase sección 6. |

## 6. Deuda de arquitectura real (sin reorganizar)

Solo hallazgos con evidencia en el árbol; ninguno se corrige aquí.

| # | Deuda | Evidencia | Impacto |
|---|---|---|---|
| D1 | Dos modelos de datos académicos: JSON en `module_state` y relacional `academic_*` | `ReviewState` no consulta tablas `academic_*`; las usan `AcademicCommands`, `AcademicResource` | Doble fuente; la semilla de 420 alumnos **no** alimenta la UI basada en `ReviewState` |
| D2 | `ReviewState` de 706 líneas y 7 métodos `synchronized`; bloquea con `FOR UPDATE` sobre todo `module_state` | `ReviewState.java` | Concurrencia limitada a una instancia; difícil de probar por partes |
| D3 | `NominalAcademicGrants` sin implementación: toda identidad no demo es denegada | `AcademicCommands.permits` (`directory != null && …`) | No hay concesiones nominales; solo demo explícita |
| D4 | Identidades demo dependientes de `ApiController.actor()` estático | `DemoAccounts.load` y `configuration` | Acopla seguridad con datos de ejemplo |
| D5 | `schema.sql` duplica `V1` (con `IF NOT EXISTS`) | Ambos ficheros en Core y Notificaciones; `RuntimeConfigurationTest` lo lee | Riesgo de deriva; hoy `spring.sql.init.mode=never` |
| D6 | Doble rama PostgreSQL/otra BD en tiempo de ejecución (`postgres` booleano) | `OutboxDispatcher`, `ReviewState`; H2 solo en `test` | Las pruebas con H2 no sustituyen a PostgreSQL real |
| D7 | Outbox sin backoff, sin intentos y sin registro del fallo | Bloque `catch` vacío de `OutboxDispatcher` | Fallos permanentes invisibles |
| D8 | `NotificationClient`: parámetro `ignored` sin uso y causa descartada en `unavailable` | `NotificationClient.java` | Código muerto menor |
| D9 | `backend` depende de `notifications` con `service_started`, no `service_healthy` | `infrastructure/compose.yaml` | Posible 503 transitorio al arrancar |
| D10 | Cookie de sesión `secure: false` | `application.yml` | Válida solo para HTTP en loopback |
| D11 | Paquete `edu.educat` plano con PD V1 dentro | 25 ficheros .java | Legibilidad; no justifica reorganización masiva |

## 7. Límites declarados de la entrega

| Tema | Límite verificado |
|---|---|
| **Siete perfiles** | `DemoAccounts` define **8 usuarios** de desarrollo que cubren **7 roles**: admin, director, head, teacher, tutor, family, student (dos alumnos: `alu_acneae`, `alu_normal`). «7» cuenta roles, no cuentas. Con `EDUCAT_DEVELOPMENT_LOGIN=false` no existe ninguno. |
| Sesiones | Spring Session JDBC, `timeout: 30m`, cookie `http-only` y `same-site: strict`. `DemoSessionFilter` invalida sesiones demo si el acceso demo se desactiva. Sin pruebas de carga ni de expiración acreditadas aquí. |
| Despliegue seguro | Compose publica solo en loopback; no hay TLS, túnel ni VPS en este documento. Cualquier acceso remoto requiere autorización expresa. Los secretos se aportan en un fichero de entorno privado, nunca en el repositorio. |
| Concesiones nominales ausentes | Véase D3. Las filas de `academic_demo_grant` y `pd_*` no instalan ningún permiso real en Flyway. |
| Playwright | Ningún fichero con «playwright» en `ui/`, `backend/`, `services/`, `infrastructure/` ni `docs/` de este SHA: **no acredita una suite E2E integrada**. El PASS de Chromium de job-17 es una comprobación separada del ZIP técnico. |
| Datos | Solo sintéticos. La semilla opt-in cargó 420 alumnos, 35 docentes y 18 grupos en el arranque del ZIP técnico. El [horario sintético de 450 clases](../../infrastructure/demo-fixtures/academic/GOAL-DEMO-TIMETABLE.md) se genera aparte: Campus aún no lo consume. |
| Seguridad | Documento defensivo: describe controles, no procedimientos de ataque. |

## 8. Matriz de criterios de aceptación

**Regla:** cada fila vale solo para su referencia y su entorno. No se suman pruebas de SHAs distintos (S11).

| Registro | Referencia | Resultado y límite |
|---|---|---|
| job-10 | Integración del reloj `c1f3ea3f` | UI 95/95, HTTP básico 7/7 y reloj sintético persistente con PostgreSQL 16.16. No es fichaje nominal ni aceptación integral. |
| job-12 | Suites de Core y Notificaciones | Core 59/59 y Notificaciones 4/4, 0 omitidas. No equivale al ensayo de navegador del ZIP. |
| job-13/14 | ZIP técnico SHA-256 `2be52a7596f1ddf32f8852323c5515c6d3923278cafa8a8f6366bb852c122991` | 137 archivos + manifiesto; arranque y semilla 420 alumnos / 35 docentes / 18 grupos. Sin `docker compose up`. |
| job-17 | El mismo ZIP técnico, Chromium 159 | PASS: selector vacío con siete opciones, entrada por teclado, inicio y fin del fichaje, marcas tras recargar y controles visibles en móvil. No fue un ensayo personal. |
| job-19 | `694878cd`, variante separada | Segunda familia con acceso opt-in, sin bandeja ni SSE; no acredita aceptación de citas. |
| Registro de centros | `aa4f06a4`, variante separada | 3 pruebas; no prueban pago. |

### Evidencia histórica (no atribuible al ZIP técnico)

| Evidencia | SHA exacto | Alcance verificado en logs / código | **No** acredita |
|---|---|---|---|
| Arranque desde ZIP, PG 16 | `b6a4f684261e162f4c2652c0e8f978faca15a3e3` | `job-6.log`: dos clústeres PostgreSQL 16.16 desechables en loopback, sin Docker; Core V1–V3 y Notificaciones V1 con Flyway «successful»; `/health` de ambos OK; HTML servido = build conectado | V4, E2E, restauración, `docker compose up`, aceptación |
| UI: perfil demo explícito | `4054998d` | `git diff b6a4f684 4054998d`: `ui/core.js` y `ui/tests/p0.test.cjs` (+15/−1, 2 ficheros) | Ejecución de la suite (no se ejecutó aquí); comportamiento en navegador real |
| Semilla opt-in (lectura estática) | `116a3b66` | `4054998d..116a3b66`: 3 docs de `docs/entrega/`, `GOAL-DEMO-SEED-01.md`, `goal_demo_seed.sql`, `verify_goal_demo_seed.sql`; Flyway no la ejecuta | Que se haya cargado o verificado en PG; datos funcionales para la UI (ver D1) |
| V4 aislada, reloj sintético | `4ab947fffb920718e5fb74607ac51dc135d035df` (**no** ancestro de `116a3b66`) | `job-8.log`: PG 16.16; `TeacherClockRepositoryTest` (1) y `TeacherClockControllerTest` (2), «Tests run: 3, Failures: 0», BUILD SUCCESS | Integración con `116a3b66`; fichaje nominal; jornada real |
| V3→V4 sin reset (referencia) | `e93ca096` | `job-6.log`: V4 aplicada al mismo clúster Core de ensayo | Es V4 de otra referencia, **no** del ZIP `b6a4f684` ni de `4ab947ff` |

job-9 acredita restauración física de PostgreSQL en el laboratorio V4 histórico, no restauración del ZIP técnico ni de ambas bases de una entrega aceptada.

Recuentos estáticos en `116a3b66` (`grep`, sin ejecutar): 57 ocurrencias de `@Test` en `backend/src/test` (10 ficheros), 4 en `services/notifications/src/test`, 90 llamadas `test(`/`it(` en `ui/tests` (18 ficheros). Los «90/90 frontend y 56/56 backend» del encargo pertenecen a otro candidato y **no** se reutilizan.

### Comprobaciones previas a la aprobación

Cada paso debe ejecutarse sobre el SHA exacto que se entrega y registrarse con SHA, entorno, resultado y limitaciones. Ninguno está hecho por este documento.

- [ ] Fijar un candidato único y registrar su SHA y el SHA-256 de su ZIP; las evidencias parciales de arriba no son una aprobación.
- [ ] Migrar bases vacías de Core y Notificaciones con Flyway y comprobar `flyway_schema_history` de cada una.
- [ ] Contrastar los recuentos de tablas (30 Core con V4 + 1 Notificaciones) con el ERD de la sección 4.
- [ ] Cargar `goal_demo_seed.sql` en `educat_demo_<sufijo>` y ejecutar `verify_goal_demo_seed.sql` (C1–C10 del documento de la semilla).
- [ ] Arrancar con `infrastructure/compose.yaml` desde instalación limpia y comprobar `/health` de ambos servicios.
- [ ] Probar la entrega por outbox: evento creado en Core, notificación visible en destino, reintento tras caída de Notificaciones, sin duplicados por `event_id`.
- [ ] Revisar con QA independiente autenticación, revocación de permisos y aislamiento de datos (ver D3).
- [ ] Comprobar sesiones, cookie y SSE en el despliegue real; decidir `secure` antes de cualquier acceso no loopback (D10).
- [ ] Definir qué recorridos de navegador faltan respecto al PASS acotado de job-17.
- [ ] Copia de seguridad y restauración de **ambas** bases (procedimiento en [`INSTALACION-OPERACION-Y-RECUPERACION.md`](INSTALACION-OPERACION-Y-RECUPERACION.md), no acreditado para el ZIP técnico).
- [ ] Revisión humana de las pantallas antes de dar por válida la UI (no hay rediseño en este trabajo).

## 9. Siguiente paso

Revisar ADR-001 y D1–D3 con quien defiende el proyecto; después, elegir el SHA candidato y recorrer la lista de la sección 8. Documentos relacionados: [`DEFENSA-20-MIN.md`](DEFENSA-20-MIN.md), [`GUIA-PERSONAL-EDUCAT.md`](GUIA-PERSONAL-EDUCAT.md).
