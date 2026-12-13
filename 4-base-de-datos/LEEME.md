# Base de datos

PostgreSQL 16. La aplicación usa dos bases independientes: la principal y la del servicio de avisos.

| Fichero | Contenido |
|---|---|
| `01-esquema.sql` | Esquema completo de la base principal: 50 tablas, 6 vistas, 61 claves ajenas, índices y restricciones. |
| `02-datos-iniciales.sql` | Datos de demostración, todos ficticios: 3 centros, 20 grupos, 16 materias, 422 alumnos con su matrícula, 36 docentes, 139 asignaciones de docencia y 8 cuentas. |
| `03-esquema-avisos.sql` | Esquema de la base del servicio de avisos (una tabla). |
| `migraciones-flyway/` | Las migraciones originales, tal como están en el código: `nucleo` (V1 a V12 sin la V5), `nucleo-perfil-demo` (V5) y `avisos` (V1). |

## Cargar la base a mano

```bash
createdb educat_demo_consulta
psql -d educat_demo_consulta -f 01-esquema.sql
psql -d educat_demo_consulta -f 02-datos-iniciales.sql

createdb educat_avisos_consulta
psql -d educat_avisos_consulta -f 03-esquema-avisos.sql
```

La carga se ha probado sobre un PostgreSQL 16 vacío (véase `5-pruebas/resultado-restauracion-bd.txt`).

## Notas

- En el uso normal no hace falta ejecutar estos scripts: cada servicio crea su esquema con Flyway al arrancar sobre una base vacía.
- Si cargas `01` y `02` en la base principal antes de arrancar la aplicación, esta arranca con todos los datos de ejemplo: Flyway reconoce las migraciones como aplicadas. Está probado (`5-pruebas/resultado-arranque-ejecutables.txt`).
- `01-esquema.sql` es el resultado de aplicar todas las migraciones. Sirve para leer el modelo completo de una vez.
- Las cuentas se incluyen sin contraseña y no se incluyen las sesiones. La aplicación genera las credenciales de demostración al arrancar.
- Los diagramas del modelo están en el apartado 7 de la memoria.
