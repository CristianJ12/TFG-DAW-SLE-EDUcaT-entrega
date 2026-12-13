# SLE EDUcaT · Entrega del proyecto final

Proyecto de Desarrollo de Aplicaciones Web · CFGS Desarrollo de Aplicaciones Web · curso 2026/27, convocatoria de diciembre de 2026.
Autor: Cristian Jorge Jiménez Cortés · Tutora: María Navarro Elbal.

SLE EDUcaT es una aplicación web para centros educativos que reúne la jornada del profesorado (fichaje, horario, pasar lista, contenido, incidencias, deberes y cierre de clase), el seguimiento de la tutoría, las sustituciones de jefatura, la gestión del personal desde dirección y la comunicación con las familias.

**Versión entregada:** V53, revisión `6c66a52235ede1d9500ccbb4bfe9c76b6023a892`.

## Contenido

| Carpeta | Qué contiene | Empieza por |
|---|---|---|
| `1-memoria` | Memoria técnica: tecnologías, arquitectura, modelo de datos, casos de uso, diseño, decisiones, pruebas y dificultades. | `Memoria-tecnica.pdf` |
| `2-manual-de-usuario` | Manual de usuario con capturas de los siete perfiles. | `Manual-de-usuario.pdf` |
| `3-codigo-fuente` | Código fuente completo, relación de librerías y ejecutables ya compilados. | `LEEME.md` |
| `4-base-de-datos` | Scripts SQL de esquema y de datos iniciales, y migraciones originales. | `LEEME.md` |
| `5-pruebas` | Resumen de las pruebas y resultados de su ejecución. | `RESUMEN.md` |
| `6-instalacion-y-uso` | Cómo instalar, arrancar, parar y recuperar la aplicación. | `INSTALACION.md` |

## Para probarla en cinco minutos

Con Java 21 y PostgreSQL 16 instalados, sigue la **opción B** de `6-instalacion-y-uso/INSTALACION.md`: crea dos bases vacías, arranca los dos ejecutables de `3-codigo-fuente/ejecutables` y abre `http://127.0.0.1:8080`. En la pantalla de acceso, el botón **Demo** permite entrar con cualquiera de los siete perfiles sin contraseña.

## Tecnologías

Java 21 · Spring Boot 3.5.7 (Web, Security, JDBC, Session) · PostgreSQL 16 · Flyway · HTML, CSS y JavaScript sin framework · Sass · Maven · Node.js · Playwright.

## Qué está hecho y qué no

Funciona de principio a fin la jornada del profesorado y de la tutoría, el horario semanal, los mensajes, las citas de tutoría, la gestión del personal desde dirección y las autorizaciones a las familias. Son demostraciones, marcadas con una «D» en pantalla, el registro y el pago de un centro, la planificación de sustituciones y la programación didáctica. La página «Mis incidencias» está prevista y no funciona todavía. El detalle está en el apartado 2.2 de la memoria.

## Comprobar la integridad

```bash
sha256sum --check --quiet SHA256SUMS
```

## Licencia

Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0). Véase `LICENCIA.md`. Las librerías de terceros conservan su propia licencia. Todos los datos son ficticios.
