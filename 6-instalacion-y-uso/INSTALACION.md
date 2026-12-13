# Instalación y uso de SLE EDUcaT (V53)

La aplicación son dos servicios Java y dos bases PostgreSQL. Hay dos formas de ponerla en marcha: compilando desde el código (opción A) o usando los ejecutables ya compilados (opción B). Todos los datos que se cargan son ficticios.

## Requisitos

| Programa | Versión |
|---|---|
| Linux (o WSL2 en Windows) con un usuario normal, no `root` | — |
| Java (JDK) | 21 |
| PostgreSQL (órdenes `initdb`, `pg_ctl` y `postgres` en el PATH) | 16 |
| Python | 3 |
| Maven (solo opción A) | 3.9.9 |
| Node.js (solo opción A) | 24 |

## Opción A · Desde el código fuente

```bash
unzip EDUcaT-Campus-V53-codigo-fuente.zip && cd Campus
sha256sum --check --quiet SHA256SUMS                 # comprueba que el paquete está íntegro
npm ci --prefix ui --ignore-scripts --no-fund --no-audit
python3 -IB campus.py compilar                       # compila los dos servicios y la interfaz
python3 -IB campus.py iniciar --tutorias             # crea las bases, aplica las migraciones y arranca
```

La consola imprime la dirección local, del tipo `http://127.0.0.1:<puerto>`. Ábrela en un navegador del mismo equipo. `Ctrl+C` detiene los servicios y las bases. Cada arranque crea bases nuevas en una carpeta privada (`EDUCAT_LAB_DIR` o `/var/tmp`).

La compilación de Maven trabaja sin conexión: necesita las dependencias en la caché local (`~/.m2/repository` o la carpeta que indique `MAVEN_REPO`). Para llenarla la primera vez, ejecuta con conexión `mvn -f backend/pom.xml dependency:go-offline` y lo mismo con `services/notifications/pom.xml`.

## Opción B · Con los ejecutables ya compilados

Los JAR de `3-codigo-fuente/ejecutables` llevan dentro todas sus librerías. Solo hacen falta Java 21 y PostgreSQL 16.

1. Crea dos bases vacías con un usuario propio. El nombre de la base principal debe empezar por `educat_demo_`.

```bash
createuser --pwprompt educat
createdb -O educat educat_demo_local
createdb -O educat educat_avisos_local
```

2. Arranca el servicio de avisos. `SERVICE_TOKEN` es un secreto compartido entre los dos servicios, de 32 caracteres como mínimo.

```bash
export DB_USERNAME=educat DB_PASSWORD='la-contraseña-de-la-base'
export SERVICE_TOKEN='un-texto-aleatorio-de-al-menos-32-caracteres'
DB_URL=jdbc:postgresql://127.0.0.1:5432/educat_avisos_local \
  java -jar notifications-1.0.0.jar --server.address=127.0.0.1 --server.port=8081 &
```

3. Arranca el núcleo. Coloca `index.html` en una carpeta, por ejemplo `./web/`.

```bash
export NOTIFICATIONS_URL=http://127.0.0.1:8081
export EDUCAT_DEMO_ADMIN_KEY='otra-clave-privada-larga'
export EDUCAT_DEVELOPMENT_LOGIN=true EDUCAT_ACADEMIC_DEMO_ENABLED=true EDUCAT_DEMO_SCHOOL_WEEK=true \
       EDUCAT_PD_V1_DEMO=true EDUCAT_REGISTRATION_SIMULATION=true EDUCAT_SYNTHETIC_CALENDAR=true \
       EDUCAT_SYNTHETIC_TIMETABLE_PREVIEW=true EDUCAT_TEACHER_CLOCK_DEMO=true
DB_URL=jdbc:postgresql://127.0.0.1:5432/educat_demo_local \
  java -jar educat-review-1.0.0.jar --server.address=127.0.0.1 --server.port=8080 \
  --spring.web.resources.static-locations=file:./web/,classpath:/static/ \
  --spring.profiles.active=demo-subject-editor --educat.synthetic-appointments=true
```

4. Abre `http://127.0.0.1:8080`, pulsa **Acceder** y después **Demo** para elegir un perfil.

Al arrancar, cada servicio crea su esquema con las migraciones Flyway. Las variables `EDUCAT_…` activan el modo Demo y los datos de ejemplo; sin ellas la aplicación arranca sin botón Demo y solo admite cuentas con contraseña propia. 

**Datos de ejemplo.** Sobre una base vacía, la opción B arranca sin alumnado, grupos ni docentes de ejemplo: se puede entrar con el botón Demo, pero las pantallas salen sin datos. Para verla con los 422 alumnos, los 20 grupos y el resto de datos de demostración, carga los dos scripts de `4-base-de-datos` en la base principal **antes** del paso 3:

```bash
psql -U educat -d educat_demo_local -f ../../4-base-de-datos/01-esquema.sql
psql -U educat -d educat_demo_local -f ../../4-base-de-datos/02-datos-iniciales.sql
```

Al arrancar, Flyway reconoce las doce migraciones como ya aplicadas y no cambia nada. Las dos formas de arranque están probadas (véase `5-pruebas/resultado-arranque-ejecutables.txt`). La opción A carga los datos de ejemplo por sí sola.

## La base de datos a mano

La carpeta `4-base-de-datos` contiene el esquema completo y los datos de demostración en SQL, para consultarlos o cargarlos sin arrancar la aplicación:

```bash
createdb educat_demo_consulta
psql -d educat_demo_consulta -f 01-esquema.sql
psql -d educat_demo_consulta -f 02-datos-iniciales.sql
```

## Parar y recuperar

- Opción A: `Ctrl+C` en la consola del lanzador. Para empezar de cero basta volver a ejecutar `iniciar`.
- Opción B: detén los dos procesos `java`. Los datos quedan en PostgreSQL; para una copia usa `pg_dump` de las dos bases y para restaurar, `psql` sobre bases vacías.

## Seguridad

- No actives el modo Demo en una instalación con datos reales: sus cuentas comparten una contraseña conocida.
- Los servicios escuchan solo en `127.0.0.1`. Para publicarlos, pon delante un servidor HTTPS y activa el atributo `Secure` de la cookie de sesión.
- No reutilices las claves de ejemplo de este documento.

La documentación de operación completa está dentro del código, en `Campus/docs/entrega/INSTALACION-OPERACION-Y-RECUPERACION.md`.
