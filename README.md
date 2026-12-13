# SLE EDUcaT

Aplicación web para centros educativos: jornada del profesorado (fichaje, horario, pasar lista, contenido, incidencias, deberes y cierre de clase), seguimiento de la tutoría, sustituciones, gestión del personal y comunicación con las familias.

Proyecto final del CFGS de Desarrollo de Aplicaciones Web · curso 2026/27, convocatoria de diciembre de 2026.
Autor: Cristian Jorge Jiménez Cortés · Tutora: María Navarro Elbal.

**Versión entregada:** V53, revisión `6c66a52235ede1d9500ccbb4bfe9c76b6023a892`.

## Documentos

- [Memoria técnica (PDF)](1-memoria/Memoria-tecnica.pdf)
- [Manual de usuario (PDF)](2-manual-de-usuario/Manual-de-usuario.pdf)
- [Instalación y uso](6-instalacion-y-uso/INSTALACION.md)
- [Resumen de pruebas](5-pruebas/RESUMEN.md)
- [Librerías](3-codigo-fuente/LIBRERIAS.md)

## Contenido del repositorio

| Carpeta | Qué contiene |
|---|---|
| [`1-memoria`](1-memoria) | Memoria técnica en PDF y HTML, con sus figuras. |
| [`2-manual-de-usuario`](2-manual-de-usuario) | Manual de usuario en PDF y HTML, con capturas de los siete perfiles. |
| [`3-codigo-fuente`](3-codigo-fuente) | Código fuente en [`Campus/`](3-codigo-fuente/Campus) (y el mismo código en un ZIP), relación de librerías e interfaz empaquetada. |
| [`4-base-de-datos`](4-base-de-datos) | Scripts SQL de esquema y de datos iniciales, y migraciones Flyway. |
| [`5-pruebas`](5-pruebas) | Resumen de las pruebas y resultados de su ejecución. |
| [`6-instalacion-y-uso`](6-instalacion-y-uso) | Cómo instalar, arrancar, parar y recuperar la aplicación. |

El paquete completo, tal como se entrega y con los ejecutables ya compilados, está en **Releases**.

## Tecnologías

Java 21 · Spring Boot 3.5.7 (Web, Security, JDBC, Session) · PostgreSQL 16 · Flyway · HTML, CSS y JavaScript sin framework · Sass · Maven · Node.js · Playwright.

## Qué está hecho y qué no

Funciona de principio a fin la jornada del profesorado y de la tutoría, el horario semanal, los mensajes, las citas de tutoría, la gestión del personal desde dirección y las autorizaciones a las familias. Son demostraciones, marcadas con una «D» en pantalla, el registro y el pago de un centro, la planificación de sustituciones y la programación didáctica. La página «Mis incidencias» está prevista y no funciona todavía. El detalle está en el apartado 2.2 de la memoria.

## Sobre este repositorio

Es la distribución académica de la entrega. El desarrollo se ha hecho en un repositorio de trabajo privado; este repositorio recoge la revisión entregada y su documentación, no el historial completo de cambios. El uso de herramientas de inteligencia artificial durante el desarrollo se describe en el apartado 14 de la memoria.

Todos los datos de personas, centros y grupos que aparecen en la aplicación, en los scripts y en las capturas son ficticios. El modo Demo y sus cuentas de ejemplo solo sirven para probar la aplicación en un equipo local.

Para comprobar la integridad de los ficheros:

```bash
sha256sum --check --quiet --ignore-missing SHA256SUMS
```

## Licencia

[Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.es). Véase [`LICENCIA.md`](LICENCIA.md). Las librerías de terceros conservan su propia licencia.
