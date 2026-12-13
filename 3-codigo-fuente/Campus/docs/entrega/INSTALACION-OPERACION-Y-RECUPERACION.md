# Manual de instalación, operación local y recuperación — SLE EDUcaT

Este manual explica cómo instalar y arrancar SLE EDUcaT en un ordenador local, cómo operarlo sin exponerlo, cómo mantenerlo, cómo hacer y restaurar copias de seguridad y cómo defender el proyecto si falla Internet. Está pensado para quien entrega y defiende el TFG. Todo el material es sintético: no cargues datos reales de alumnado, familias ni docentes.

> **Estado de verificación (léelo primero).** Este documento separa lo **verificado** de lo **no ejecutado** (sección 2). Una instrucción marcada como «no ejecutada» es la forma prevista de hacerlo, no una garantía de que funcione.

## 1. Ruta rápida

Elige **una** vía. Ambas dejan el sistema escuchando solo en `127.0.0.1`.

| Vía | Requiere | Estado |
|---|---|---|
| A. Local sin Docker (recomendada como respaldo de defensa) | Node.js, JDK 21, Maven, PostgreSQL 16 | Arranque verificado desde el ZIP (sección 2) |
| B. Docker Compose | Docker Engine con Compose | Solo `config --quiet` verificado; `up` **no ejecutado** |

Pasos comunes:

1. Obtén el código de la entrega (ZIP extraído en un directorio limpio) y comprueba su SHA-256 (sección 4).
2. Genera los secretos en un archivo **fuera** del repositorio (sección 5).
3. Construye la interfaz conectada: `node ui/build.cjs --connected` (genera `ui/dist/index.html`).
4. Arranca por la vía A (sección 6) o B (sección 7).
5. Comprueba la salud: `curl -fsS http://127.0.0.1:<puerto>/health`. El núcleo debe responder `{"status":"UP"}` y notificaciones `{"status":"ok"}`.

## 2. Qué está verificado y qué no

### 2.1 ZIP técnico verificado (sin aceptación ni release)

| Registro | Resultado |
|---|---|
| job-13/14 | SHA-256 `2be52a7596f1ddf32f8852323c5515c6d3923278cafa8a8f6366bb852c122991`; 137 archivos + manifiesto. Arranque local y semilla: 420 alumnos, 35 docentes, 18 grupos. |
| job-17, mismo ZIP, Chromium 159 | PASS: siete opciones sin preselección, entrada por teclado, inicio y fin del fichaje, recarga y controles visibles en móvil. No equivale al ensayo en el equipo de defensa. |

### 2.2 Laboratorio histórico (candidato `b6a4f684261e162f4c2652c0e8f978faca15a3e3`)

| Hecho | Evidencia |
|---|---|
| El ZIP contiene 6119 rutas; SHA-256 `5c256b83758e4f36d337e4ed13cf8587c98ac5d803419fd84d81e50e160c56f8`; árbol `787c65…` (identificador truncado en el encargo; compáralo completo con el manifiesto de entrega) | Registro de la verificación del ZIP |
| `docker compose … config --quiet` válido para `infrastructure/compose.yaml` | Ejecución sin acceso al daemon de Docker |
| Arranque local sin Docker desde la extracción del ZIP: UI conectada compilada con Node 24, backend y notificaciones empaquetados con JDK 21 y Maven (`BUILD SUCCESS` en ambos), dos bases PostgreSQL 16.16 desechables en loopback | Registro `job-4.log` del laboratorio y script `run-zip-pg16.sh` |
| Flyway del núcleo aplicó V1, V2 y V3 con éxito; el de notificaciones aplicó V1 | Consulta a `flyway_schema_history` |
| `/health` respondió en ambos servicios (`UP` / `ok`) | Salida del laboratorio |
| El HTML servido por el backend coincide byte a byte con `ui/dist/index.html` de la extracción | Comparación `cmp` |

### 2.3 No acreditado para el ZIP técnico

| Procedimiento | Motivo |
|---|---|
| `docker compose up` (arranque completo en contenedores) | No hay acceso al daemon de Docker en el entorno de verificación |
| Copia de seguridad y **restauración** de ambas bases (sección 9) | Pendientes para el ZIP técnico. job-9 acredita restauración física de PostgreSQL solo en el laboratorio V4 histórico. |
| Arranque **sin Internet desde cero** (Maven sin caché, sin descarga de dependencias) | El laboratorio estuvo conectado para Maven; no se probó un equipo sin red |
| Aceptación integral y acceso remoto privado | El PASS de job-17 tiene alcance limitado. VPS, túnel y cualquier acceso fuera de loopback requieren autorización; no se han acreditado aquí. |
| Un paquete distinto del ZIP técnico | Debe verificarse por separado; no se trasladan los resultados. |

Los 56/56 de backend y 90/90 de frontend citados en el encargo son pruebas de versiones anteriores y **no** equivalen a aceptación.

## 3. Requisitos

| Componente | Versión | Fuente |
|---|---|---|
| Node.js | 18 o superior para compilar la UI (verificado con 24) | `ui/BUILDING.md` |
| JDK | 21 | `java.version` en `backend/pom.xml`; imágenes `eclipse-temurin:21` |
| Maven | 3.9.x (los Dockerfile usan 3.9.9) | `backend/Dockerfile` |
| PostgreSQL | 16 (verificado 16.16; Compose usa `postgres:16`) | `infrastructure/compose.yaml` |
| Docker + Compose | Solo para la vía B | `infrastructure/compose.yaml` |

Puertos: núcleo 8080 (en Compose, publicado solo en `127.0.0.1`, por defecto `EDUCAT_BACKEND_BIND_PORT=8080`); notificaciones 8081 interno (sin puerto publicado). Las dos bases PostgreSQL no se publican en Compose.

## 4. Obtener y comprobar la entrega

```bash
# Ajusta la ruta a tu ZIP. El hash esperado está en el manifiesto de entrega.
sha256sum EDUCAT-tecnico.zip
# esperado (job-13/14): 2be52a7596f1ddf32f8852323c5515c6d3923278cafa8a8f6366bb852c122991
mkdir educat && unzip -q EDUCAT-tecnico.zip -d educat
```

El nombre del ZIP es un ejemplo. Si la huella no coincide, no lo extraigas como ZIP verificado. Un paquete distinto requiere su propio manifiesto y comprobaciones.

## 5. Secretos y configuración

Reglas: genera los valores al instalar, guárdalos **fuera** del repositorio con permisos restrictivos y no los copies a documentos, capturas ni chats. Este manual no incluye ninguna credencial.

Variables que usa la aplicación (nombres tomados de `compose.yaml` y `application.yml`):

| Variable | Uso |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Base del núcleo (backend) y base propia de notificaciones |
| `SERVICE_TOKEN` | Mismo valor en backend y notificaciones; autentica las llamadas internas |
| `NOTIFICATIONS_URL` | URL interna del servicio de notificaciones (backend) |
| `SERVER_PORT` | Puerto de notificaciones (por defecto 8081) |
| `EDUCAT_DEVELOPMENT_LOGIN`, `EDUCAT_SYNTHETIC_CALENDAR`, `EDUCAT_ACADEMIC_DEMO_ENABLED`, `EDUCAT_PD_V1_DEMO` | Modo demo; todos `false` por defecto |

El modo demo (selector de siete perfiles ficticios) exige `EDUCAT_DEVELOPMENT_LOGIN=true` **y** que la base del núcleo se llame `educat_demo_<sufijo>` (minúsculas, dígitos y `_`); si no, el backend se niega a arrancar (`SecurityConfiguration`). No actives estos indicadores en una base con datos reales.

Archivo de variables para Compose (generación recomendada por `infrastructure/demo-fixtures/README.md`):

```bash
set -eu
umask 077
demo_dir=$(mktemp -d)          # fuera del repositorio
demo_env="$demo_dir/compose.env"
cat > "$demo_env" <<EOF
CORE_DB_USERNAME=core_fixture
CORE_DB_PASSWORD=$(openssl rand -hex 32)
NOTIFICATIONS_DB_NAME=notifications_fixture
NOTIFICATIONS_DB_USERNAME=notifications_fixture
NOTIFICATIONS_DB_PASSWORD=$(openssl rand -hex 32)
SERVICE_TOKEN=$(openssl rand -hex 32)
EDUCAT_CORE_DB_NAME=educat_demo_defensa
EDUCAT_BACKEND_BIND_PORT=18093
EDUCAT_DEVELOPMENT_LOGIN=true
EDUCAT_SYNTHETIC_CALENDAR=true
EDUCAT_ACADEMIC_DEMO_ENABLED=true
EDUCAT_PD_V1_DEMO=false
EOF
echo "Variables en $demo_env"
```

## 6. Vía A — Local sin Docker (arranque verificado)

La secuencia adapta el laboratorio histórico para una extracción limpia; el bloque no se volvió a ejecutar tal cual para esta actualización. Sustituye las rutas por las de tu máquina.

```bash
set -euo pipefail
umask 077
REPO=/ruta/a/la/extraccion            # raíz del ZIP extraído
PG_BIN=/ruta/a/postgresql16/bin       # initdb, pg_ctl, psql, pg_dump, pg_restore
LAB=$(mktemp -d)                      # datos y logs del laboratorio

# 1. Compilar UI conectada y los dos jar (sin tests, como en la verificación)
cd "$REPO"
node ui/build.cjs --connected
mvn -B -f backend/pom.xml -DskipTests package
mvn -B -f services/notifications/pom.xml -DskipTests package

# 2. Dos clústeres PostgreSQL 16 en loopback, con autenticación scram-sha-256
for n in core notes; do
  openssl rand -hex 32 > "$LAB/$n.pw"
  mkdir "$LAB/$n-sock"
  "$PG_BIN/initdb" -D "$LAB/$n" -U "fixture_$n" --pwfile="$LAB/$n.pw" \
      --auth=scram-sha-256 --no-locale -E UTF8
done
PG_CORE=15432; PG_NOTES=15433         # elige puertos libres
"$PG_BIN/pg_ctl" -D "$LAB/core"  -o "-h 127.0.0.1 -p $PG_CORE  -k $LAB/core-sock"  -l "$LAB/core-pg.log"  -w start
"$PG_BIN/pg_ctl" -D "$LAB/notes" -o "-h 127.0.0.1 -p $PG_NOTES -k $LAB/notes-sock" -l "$LAB/notes-pg.log" -w start

# 3. Crear las bases (el nombre del núcleo debe ser educat_demo_<sufijo> para la demo)
PGPASSWORD=$(<"$LAB/core.pw")  "$PG_BIN/psql" -h 127.0.0.1 -p "$PG_CORE"  -U fixture_core  -d postgres -c 'CREATE DATABASE educat_demo_defensa'
PGPASSWORD=$(<"$LAB/notes.pw") "$PG_BIN/psql" -h 127.0.0.1 -p "$PG_NOTES" -U fixture_notes -d postgres -c 'CREATE DATABASE notifications_defensa'

# 4. Arrancar notificaciones y núcleo (Flyway migra al arrancar)
TOKEN=$(openssl rand -hex 32)
DB_URL="jdbc:postgresql://127.0.0.1:$PG_NOTES/notifications_defensa" DB_USERNAME=fixture_notes \
DB_PASSWORD="$(<"$LAB/notes.pw")" SERVICE_TOKEN="$TOKEN" SERVER_PORT=18081 \
  java -jar services/notifications/target/notifications-1.0.0.jar --server.address=127.0.0.1 \
  > "$LAB/notes-app.log" 2>&1 &

DB_URL="jdbc:postgresql://127.0.0.1:$PG_CORE/educat_demo_defensa" DB_USERNAME=fixture_core \
DB_PASSWORD="$(<"$LAB/core.pw")" SERVICE_TOKEN="$TOKEN" NOTIFICATIONS_URL=http://127.0.0.1:18081 \
EDUCAT_DEVELOPMENT_LOGIN=true EDUCAT_SYNTHETIC_CALENDAR=true EDUCAT_ACADEMIC_DEMO_ENABLED=true EDUCAT_PD_V1_DEMO=false \
  java -jar backend/target/educat-review-1.0.0.jar --server.address=127.0.0.1 --server.port=18080 \
  --spring.web.resources.static-locations="file:$REPO/ui/dist/,classpath:/static/" \
  > "$LAB/core-app.log" 2>&1 &

# 5. Comprobar (espera unos segundos a que arranquen)
curl -fsS http://127.0.0.1:18081/health ; echo
curl -fsS http://127.0.0.1:18080/health ; echo
```

Notas:

- El laboratorio verificado creó las bases y leyó `flyway_schema_history` con un pequeño programa JDBC; esta guía usa `psql`, que es una **adaptación no ejecutada tal cual**. El resto (compilación, clústeres, variables, arranque) sigue el script del laboratorio.
- Para parar: termina los dos procesos Java y ejecuta `"$PG_BIN/pg_ctl" -D "$LAB/core" -m fast -w stop` (y lo mismo con `notes`).
- `--spring.web.resources.static-locations` apunta a `ui/dist/` porque fuera de Docker no existe `/app/static`.
- Para reproducir el recorrido del reloj, añade `EDUCAT_TEACHER_CLOCK_DEMO=true` al entorno del proceso Core antes de arrancarlo, además de acceso demo y calendario sintético. Abre `http://127.0.0.1:18080/` en **Modo demo**; espera siete opciones sin selección. No habilites estos flags fuera de este laboratorio.

### 6.1 Comprobar el historial de migraciones

```bash
PGPASSWORD=$(<"$LAB/core.pw") "$PG_BIN/psql" -h 127.0.0.1 -p "$PG_CORE" -U fixture_core -d educat_demo_defensa \
  -c "SELECT version, success FROM flyway_schema_history WHERE version IS NOT NULL ORDER BY installed_rank"
```

Para el árbol con reloj integrado, espera V1–V4 con `success = t` en Core y solo V1 en Notificaciones. El ZIP histórico de `b6a4f684` llega a V3 en Core.

Después de Flyway, carga y verifica la [semilla opt-in](../../infrastructure/demo-fixtures/academic/GOAL-DEMO-SEED-01.md) únicamente en el Core desechable `educat_demo_<sufijo>`. Espera 420/35/18; el horario sintético de 450 clases no se conecta a Campus.

## 7. Vía B — Docker Compose (solo `config` verificado)

`infrastructure/compose.yaml` define `core-db`, `notifications-db`, `notifications` y `backend`. Solo el backend publica puerto, y únicamente en `127.0.0.1`. La interfaz se monta de solo lectura desde `ui/dist`.

```bash
# Desde la raíz del repositorio, con $demo_env generado en la sección 5
node ui/build.cjs --connected
P=sle-educat-defensa
docker compose --env-file "$demo_env" -f infrastructure/compose.yaml -p "$P" config --quiet   # verificado
docker compose --env-file "$demo_env" -f infrastructure/compose.yaml -p "$P" up --build --wait --wait-timeout 240   # NO EJECUTADO
curl -fsS http://127.0.0.1:18093/health
```

Usa siempre un nombre de proyecto y volúmenes desechables distintos de cualquier instancia en uso (`infrastructure/demo-fixtures/README.md`). La construcción de las imágenes descarga imágenes base y paquetes (`apt-get`, Maven): **necesita Internet** salvo que ya estén en caché local.

Para parar conservando datos: `docker compose -p "$P" stop`. Eliminar volúmenes (`down -v`) es destructivo: hazlo solo sobre un proyecto desechable que reconozcas.

## 8. Operación local segura

| Regla | Cómo se cumple |
|---|---|
| Solo loopback | Compose publica `127.0.0.1:<puerto>`; en la vía A usa `--server.address=127.0.0.1` y `-h 127.0.0.1` en PostgreSQL |
| Bases no accesibles desde fuera | Compose no publica PostgreSQL; en la vía A solo escuchan en loopback |
| Notificaciones internas | Sin puerto publicado en Compose; exige `X-Service-Token` |
| Secretos fuera del repositorio | Archivo de variables en directorio temporal con `umask 077` |
| Demo solo con datos sintéticos | Exige base `educat_demo_<sufijo>` y banderas explícitas |
| Sin publicación | No abras puertos en el router, no uses túneles ni proxys y no cambies reglas de cortafuegos para la defensa local |

Limitaciones a conocer: la cookie de sesión tiene `secure: false` (`application.yml`), adecuado para HTTP en loopback pero **no** para acceso por red; `/health` es público y no muestra detalles. El acceso remoto, el túnel HTTPS y el despliegue en VPS están fuera de este manual y requieren autorización expresa.

Consulta privada de la base durante la defensa: usa `psql` por loopback (sección 6.1). pgAdmin u otra herramienta gráfica solo si ya está instalada; apúntala a `127.0.0.1` y al puerto elegido. Su instalación y uso **no están verificados** aquí.

## 9. Copia de seguridad y restauración (no acreditadas para el ZIP técnico)

> Esta sección es el procedimiento previsto con herramientas estándar de PostgreSQL 16. **No se ha probado** en este proyecto. Antes de confiar en él, ensáyalo con una base desechable y registra el resultado (sección 12).

### 9.1 Copia

```bash
BK=$(mktemp -d)                         # directorio privado fuera del repositorio
PGPASSWORD=$(<"$LAB/core.pw") "$PG_BIN/pg_dump" -h 127.0.0.1 -p "$PG_CORE" -U fixture_core -Fc \
   -f "$BK/core.dump" educat_demo_defensa
sha256sum "$BK/core.dump" > "$BK/core.dump.sha256"
```

Repite para la base de notificaciones. En Compose, el equivalente es ejecutar `pg_dump` dentro del contenedor `core-db` con `docker compose exec`; también **no ejecutado**. Un volcado contiene hashes de contraseñas y sesiones: trátalo como confidencial aunque los datos sean sintéticos.

### 9.2 Restauración en una base nueva (nunca sobre la viva)

```bash
export PGPASSWORD=$(<"$LAB/core.pw")
"$PG_BIN/psql" -h 127.0.0.1 -p "$PG_CORE" -U fixture_core -d postgres -c 'CREATE DATABASE educat_demo_restaurada'
"$PG_BIN/pg_restore" -h 127.0.0.1 -p "$PG_CORE" -U fixture_core -d educat_demo_restaurada --no-owner "$BK/core.dump"
unset PGPASSWORD
```

Después, arranca el backend apuntando `DB_URL` a `educat_demo_restaurada`, comprueba `/health` y repite la consulta de Flyway (6.1): el historial restaurado debe coincidir con el original. Para un ensayo de recuperación, compara además el número de filas de algunas tablas de ambas bases. El backend tiene `flyway.clean-disabled: true`, así que no borra datos por sí solo.

## 10. Mantenimiento

| Tarea | Procedimiento |
|---|---|
| Reiniciar | Parar y volver a arrancar los procesos (vía A) o `docker compose -p "$P" restart`; PostgreSQL conserva los datos y Flyway no repite migraciones aplicadas |
| Ver logs | Vía A: `"$LAB"/*-app.log` y `*-pg.log`; Compose: `docker compose -p "$P" logs <servicio>` |
| Actualizar a otra versión | Haz copia (sección 9), extrae la nueva entrega en un directorio limpio, recompila y arranca; Flyway aplicará migraciones nuevas. No ejecutes sobre datos que no puedas restaurar |
| Rotar secretos | Genera un archivo de variables nuevo; en Compose, el usuario/contraseña de PostgreSQL ya inicializado no cambia solo con editar el archivo (requiere cambiarlo en la base) |
| Liberar espacio | Borra solo laboratorios desechables que hayas creado tú, tras confirmar su ruta |
| Pruebas de UI | `node --test ui/tests/*.test.cjs` (`ui/BUILDING.md` también cita `scripts/tests/*.test.cjs`, que no existe en este árbol) |
| Semillas de demostración | `infrastructure/demo-fixtures/academic/` (p. ej. `campus_demo_seed.sql`), solo contra una base `educat_demo_<sufijo>` y tras comprobar Flyway; ver `CAMPUS-D04-01.md` |

## 11. Plan de respaldo para la defensa sin Internet

Objetivo: poder enseñar el proyecto con el portátil sin red. Prepara **todo** antes, con red, y ensáyalo con la red desactivada.

### 11.1 Preparación (con Internet, días antes)

- [ ] ZIP verificado (sección 4) y extraído en un directorio limpio.
- [ ] Node, JDK 21, Maven y PostgreSQL 16 instalados localmente.
- [ ] `node ui/build.cjs --connected` ejecutado; existe `ui/dist/index.html`.
- [ ] Jar compilados (sección 6, paso 1) y **caché de Maven** poblada, porque el empaquetado descarga dependencias la primera vez. Conserva los jar: una vez compilados, arrancar no requiere Maven.
- [ ] Clúster PostgreSQL de defensa creado y base `educat_demo_<sufijo>` migrada; copia de seguridad hecha (sección 9) y guardada en un soporte externo.
- [ ] Opcional: la maqueta sin servidor, `node ui/build.cjs` → `design/educat-review/01-campus.html`, que se abre en el navegador sin backend (datos locales ficticios; **no** ofrece autorización segura).
- [ ] Diapositivas y capturas del recorrido exportadas a un formato que no dependa de Internet.

### 11.2 Ensayo sin red (obligatorio)

1. Desactiva Wi-Fi y cable.
2. Arranca la vía A con los jar ya compilados.
3. Comprueba ambos `/health` y abre la UI en `http://127.0.0.1:<puerto>/`.
4. Anota qué falló (por ejemplo, un recurso remoto) y corrígelo antes de la defensa.

Este ensayo **no se ha realizado**. Hasta que lo hagas, el respaldo sin Internet es una preparación, no un resultado acreditado.

### 11.3 Orden de recurso el día de la defensa

| Situación | Acción |
|---|---|
| Hay Internet y todo funciona | Demostración normal |
| Falla la red | Vía A local con los jar y la base ya preparados |
| Falla la base o el backend | Restaurar la copia en una base nueva (9.2); si no hay tiempo, maqueta offline `01-campus.html` indicando que es simulada |
| Falla todo lo ejecutable | Capturas y diapositivas, explicando honestamente el estado |

## 12. Registro de verificación a completar

Rellena esta tabla cuando ejecutes cada procedimiento pendiente. No marques una fila sin haber visto la salida.

| Procedimiento | SHA/candidato | Fecha | Resultado | Observaciones |
|---|---|---|---|---|
| `docker compose up --wait` | | | | |
| Copia y restauración (sección 9) | | | | |
| Ensayo sin red (11.2) | | | | |
| Repetición local del arranque del ZIP técnico | | | |

## 13. Problemas frecuentes

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| El backend no arranca con «requiere una base PostgreSQL dedicada educat_demo_…» | `EDUCAT_DEVELOPMENT_LOGIN=true` con otro nombre de base | Usa `educat_demo_<sufijo>` o desactiva el modo demo |
| Compose indica `set CORE_DB_USERNAME …` | Falta una variable obligatoria | Revisa el archivo de la sección 5 |
| `/health` no responde | Aún migrando o base inaccesible | Revisa `core-app.log`; busca `Flyway` y `Caused by` |
| La UI muestra una versión antigua | `ui/dist` sin regenerar | Repite `node ui/build.cjs --connected` |
| Puerto ocupado | Otra instancia | Elige otro puerto libre; no pares procesos que no reconozcas |

## 14. Fuera de alcance

Despliegue en VPS, acceso desde otro dispositivo, túnel HTTPS, acceso público, credenciales reales, promociones de versión y subida a Moodle. Requieren autorización expresa y no están descritos aquí.

## Referencias del repositorio

- `infrastructure/compose.yaml` y `infrastructure/demo-fixtures/README.md`
- `backend/README.md`, `services/notifications/README.md`, `ui/README.md`, `ui/BUILDING.md`
- `backend/src/main/resources/application.yml` y migraciones `db/migration`
