# Librerías necesarias

Relación de las librerías de las que depende la revisión entregada (`6c66a52235ed`, V53), con su versión exacta.
Las versiones de servidor proceden de los JAR compilados de la carpeta `ejecutables/`; las del cliente, de `ui/package-lock.json`.

## Cómo se obtienen

- **Servidor.** Maven las descarga a partir de `backend/pom.xml` y `services/notifications/pom.xml`. Ambos heredan de `spring-boot-starter-parent` 3.5.7, que fija las versiones.
- **Cliente.** `npm ci --prefix ui` instala Sass, la única dependencia, usada solo para compilar los estilos.
- **Ya incluidas.** Los JAR de `ejecutables/` llevan dentro todas las librerías de servidor: no hay que descargar nada para ejecutarlos.

## Dependencias declaradas

| Servicio | Dependencia | Ámbito |
|---|---|---|
| Núcleo | `org.springframework.boot:spring-boot-starter-web` | compilación |
| Núcleo | `org.springframework.boot:spring-boot-starter-security` | compilación |
| Núcleo | `org.springframework.boot:spring-boot-starter-jdbc` | compilación |
| Núcleo | `org.springframework.session:spring-session-jdbc` | compilación |
| Núcleo | `org.postgresql:postgresql` | runtime |
| Núcleo | `org.springframework.boot:spring-boot-starter-actuator` | compilación |
| Núcleo | `org.springframework.boot:spring-boot-starter-test` | test |
| Núcleo | `com.h2database:h2` | test |
| Núcleo | `org.flywaydb:flyway-core` | compilación |
| Núcleo | `org.flywaydb:flyway-database-postgresql` | compilación |
| Avisos | `org.springframework.boot:spring-boot-starter-web` | compilación |
| Avisos | `org.springframework.boot:spring-boot-starter-jdbc` | compilación |
| Avisos | `org.postgresql:postgresql` | runtime |
| Avisos | `org.springframework.boot:spring-boot-starter-validation` | compilación |
| Avisos | `org.springframework.boot:spring-boot-starter-test` | test |
| Avisos | `com.h2database:h2` | test |
| Avisos | `org.flywaydb:flyway-core` | compilación |
| Avisos | `org.flywaydb:flyway-database-postgresql` | compilación |
| Interfaz | `sass` 1.109.0 | desarrollo |

## Librerías empaquetadas en el núcleo (50)

| Librería | Versión |
|---|---|
| `HdrHistogram` | 2.2.2 |
| `HikariCP` | 6.3.3 |
| `LatencyUtils` | 2.0.3 |
| `checker-qual` | 3.49.5 |
| `flyway-core` | 11.7.2 |
| `flyway-database-postgresql` | 11.7.2 |
| `jackson-annotations` | 2.19.2 |
| `jackson-core` | 2.19.2 |
| `jackson-databind` | 2.19.2 |
| `jackson-dataformat-toml` | 2.19.2 |
| `jackson-datatype-jdk8` | 2.19.2 |
| `jackson-datatype-jsr310` | 2.19.2 |
| `jackson-module-parameter-names` | 2.19.2 |
| `jakarta.annotation-api` | 2.1.1 |
| `jul-to-slf4j` | 2.0.17 |
| `log4j-api` | 2.24.3 |
| `log4j-to-slf4j` | 2.24.3 |
| `logback-classic` | 1.5.20 |
| `logback-core` | 1.5.20 |
| `micrometer-commons` | 1.15.5 |
| `micrometer-core` | 1.15.5 |
| `micrometer-jakarta9` | 1.15.5 |
| `micrometer-observation` | 1.15.5 |
| `postgresql` | 42.7.8 |
| `slf4j-api` | 2.0.17 |
| `snakeyaml` | 2.4 |
| `spring-aop` | 6.2.12 |
| `spring-beans` | 6.2.12 |
| `spring-boot` | 3.5.7 |
| `spring-boot-actuator` | 3.5.7 |
| `spring-boot-actuator-autoconfigure` | 3.5.7 |
| `spring-boot-autoconfigure` | 3.5.7 |
| `spring-boot-jarmode-tools` | 3.5.7 |
| `spring-context` | 6.2.12 |
| `spring-core` | 6.2.12 |
| `spring-expression` | 6.2.12 |
| `spring-jcl` | 6.2.12 |
| `spring-jdbc` | 6.2.12 |
| `spring-security-config` | 6.5.6 |
| `spring-security-core` | 6.5.6 |
| `spring-security-crypto` | 6.5.6 |
| `spring-security-web` | 6.5.6 |
| `spring-session-core` | 3.5.3 |
| `spring-session-jdbc` | 3.5.3 |
| `spring-tx` | 6.2.12 |
| `spring-web` | 6.2.12 |
| `spring-webmvc` | 6.2.12 |
| `tomcat-embed-core` | 10.1.48 |
| `tomcat-embed-el` | 10.1.48 |
| `tomcat-embed-websocket` | 10.1.48 |

## Librerías empaquetadas en el servicio de avisos (42)

Comparte 38 librerías con el núcleo en la misma versión. Propias de este servicio:

| Librería | Versión |
|---|---|
| `classmate` | 1.7.1 |
| `hibernate-validator` | 8.0.3.Final |
| `jakarta.validation-api` | 3.0.2 |
| `jboss-logging` | 3.6.1.Final |

## Paquetes npm de desarrollo (23)

| Paquete | Versión |
|---|---|
| `@parcel/watcher` | 2.6.0 |
| `@parcel/watcher-android-arm64` | 2.6.0 |
| `@parcel/watcher-darwin-arm64` | 2.6.0 |
| `@parcel/watcher-darwin-x64` | 2.6.0 |
| `@parcel/watcher-freebsd-x64` | 2.6.0 |
| `@parcel/watcher-linux-arm-glibc` | 2.6.0 |
| `@parcel/watcher-linux-arm-musl` | 2.6.0 |
| `@parcel/watcher-linux-arm64-glibc` | 2.6.0 |
| `@parcel/watcher-linux-arm64-musl` | 2.6.0 |
| `@parcel/watcher-linux-x64-glibc` | 2.6.0 |
| `@parcel/watcher-linux-x64-musl` | 2.6.0 |
| `@parcel/watcher-win32-arm64` | 2.6.0 |
| `@parcel/watcher-win32-x64` | 2.6.0 |
| `chokidar` | 5.0.0 |
| `detect-libc` | 2.1.2 |
| `immutable` | 5.2.1 |
| `is-extglob` | 2.1.1 |
| `is-glob` | 4.0.3 |
| `node-addon-api` | 7.1.1 |
| `picomatch` | 4.0.7 |
| `readdirp` | 5.1.1 |
| `sass` | 1.109.0 |
| `source-map-js` | 1.3.0 |

## Herramientas

| Herramienta | Versión usada |
|---|---|
| Java (JDK) | 21 |
| Maven | 3.9.9 |
| Node.js | 24 |
| PostgreSQL | 16 |
| Python | 3 |
| Playwright con Chromium (solo pruebas de navegador) | — |

## Licencias de terceros

Spring Framework, Spring Boot, Spring Security, Spring Session, Tomcat embebido, Jackson, Micrometer, HikariCP y Flyway: Apache 2.0. Controlador JDBC de PostgreSQL: BSD de 2 cláusulas. H2 (solo pruebas): MPL 2.0 o EPL 1.0. Sass: MIT. Tipografía DM Sans: SIL Open Font License 1.1 (texto en `ui/assets/dm-sans-OFL.txt`).
