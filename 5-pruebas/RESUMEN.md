# Pruebas de la revisión entregada (V53 · 6c66a52235ed)

| Tipo de prueba | Herramienta | Resultado | Registro |
|---|---|---|---|
| Unitarias y de integración del servidor | JUnit 5 con Spring Boot Test, lanzadas con Maven | 118 casos: 92 ejecutados sin fallos y 26 omitidos | `resultado-pruebas-servidor.txt` |
| Interfaz y estilos | Ejecutor de pruebas de Node.js (`node --test`) | 180 pruebas, 0 fallos | `resultado-pruebas-interfaz.txt` |
| Permisos, sesiones y aislamiento entre cuentas | Guion HTTP independiente sobre una copia aislada | 34 de 34 controles correctos | `resultado-permisos-y-sesiones.txt` |
| Comprobación de la versión activa en navegador | Playwright con Chromium a 320, 768 y 1440 px | 251 controles correctos, 0 fallos, 1 observación | — |
| Restauración de la base de datos | PostgreSQL 16 desechable | 50 tablas, 6 vistas, 61 claves ajenas, 422 alumnos y 12 migraciones, sin errores | `resultado-restauracion-bd.txt` |
| Arranque de los ejecutables entregados | Java 21 y PostgreSQL 16 desechable | Arrancan sobre bases vacías y sobre una base cargada con los scripts SQL; entrada correcta con tres perfiles | `resultado-arranque-ejecutables.txt` |

## Qué cubre cada batería

- **Servidor.** Acceso y cierre de sesión, cuentas de demostración, permisos por perfil, personal, mensajes, horario, jornada, sustituciones, programación didáctica y configuración de arranque.
- **Interfaz.** Generación del CSS desde Sass, contratos de cada módulo de pantalla, estados de la jornada, citas, mensajes y accesibilidad básica del marcado.
- **Permisos y sesiones.** Quién puede listar y modificar el personal, quién puede ver el horario semanal, qué ocurre sin sesión, renovación del identificador de sesión al entrar, cierre de sesión y que una cuenta con contraseña propia no hereda permisos de una de demostración.
- **Navegador.** Recorrido por las pantallas de Profesorado y Alumnado con la versión en marcha, sin errores de página ni peticiones a servidores externos.

## Limitaciones conocidas

- Los 26 casos omitidos necesitan una base PostgreSQL real y no se ejecutan en el perfil local, que usa H2 en memoria.
- En una ejecución adicional con las variables del modo Demo activas en el entorno, un caso falla: `DemoAuthTest.timetablePreviewIsReadOnlyAndIndependentOfCalendarFlag`. Con el entorno por defecto, que es el de la tabla, pasa. Queda pendiente aislar ese caso del entorno.
- La observación de la comprobación en navegador corresponde al formulario de Personal, que no se capturó por contener un campo de contraseña.
- La comprobación visual de cada pantalla frente a su diseño aprobado no está cerrada para todas las pantallas.

## Cómo repetirlas

Desde la carpeta `Campus` del código fuente, con la aplicación detenida:

```bash
python3 -IB campus.py probar-ui        # interfaz y estilos
python3 -IB campus.py probar-java      # servidor
python3 -IB campus.py comprobar --tutorias   # recorrido en navegador
```
