# Jornada de profesorado y tutoría

La jornada usa las clases que el centro ha fechado y atribuido a la cuenta. Cada clase tiene un identificador estable. Cambiar la cantidad de clases, de alumnos o de grupos se resuelve con los datos del horario. La migración V8 crea tablas vacías.

## Recorrido

1. Entrar con una cuenta personal de profesor o tutor. En Inicio se muestran el día local y la semana de lunes a domingo. La fecha de referencia procede del servidor en Europe/Madrid.
2. Registrar la entrada. El fichaje es individual por fecha y se puede hacer en un día sin clases si existe un vínculo docente vigente.
3. Abrir la clase asignada y pasar la lista completa. Una marca por alumno indica presencia, falta, retraso o salida. Una lista incompleta, una matrícula sin alumnos o un horario solapado impiden guardar un parte incorrecto.
4. Después de confirmar se pueden guardar imprevistos e incidencias privadas. Al recargar se recuperan con «Retomar incidencias e imprevistos». Completar contenido y deberes y cerrar la clase.
5. Ir a la siguiente sesión del mismo centro y docente en ese día, incluso si cambia de grupo. El inicio de cada clase requiere una acción del docente. La última queda cerrada sin abrir otra fecha.
6. Registrar la salida. Los fichajes y el estado de cada clase se guardan por separado. Fichar la salida conserva cualquier clase que siga pendiente.

Los accesos sintéticos mantienen su recorrido de muestra y su fichaje de demostración. La cuenta personal funciona con los interruptores de demo apagados. El botón de demostración y los ejemplos de horario carecen de efectos sobre las clases nominales.

## Preparar el horario autorizado

Dirección da de alta la cuenta personal en Personal. El alta por sí sola deja el horario vacío. El responsable de datos del centro debe aportar la correspondencia inequívoca entre la cuenta y la persona docente, la matrícula, las asignaciones y las ocurrencias fechadas.

La carga requiere las relaciones académicas de V2 para centro, año, grupo, materia, docente del centro, alumnado y matrícula. La materia debe estar vinculada al grupo. Se exige docencia de ese grupo y materia o tutoría del grupo vigente para el titular. Todos los intervalos incluyen el día de inicio y excluyen el día de fin. Solo se indica un `substitute_id` cuando la sustitución está confirmada por el centro. Ese docente ha de pertenecer al mismo centro y pasa a ser el único que puede abrir esa clase.

El importador administrativo se ejecuta en la raíz del proyecto con JDK 21, un controlador JDBC PostgreSQL y las variables privadas `DB_URL`, `DB_USERNAME` y `DB_PASSWORD` del destino autorizado. Guardar los datos fuera del repositorio. El atributo `id` es un UUID estable por ocurrencia. El ejemplo utiliza identificadores ficticios y requiere que existan sus referencias.

```json
{
  "cuentas": [
    {"account_id":"staff-00000000-0000-4000-8000-000000000001","person_id":1001,"starts_on":"2026-09-01","ends_on":"2027-07-01"}
  ],
  "clases": [
    {"id":"ef2939f0-5514-492f-bfde-f14cf34d926f","center_id":1,"group_id":21,"subject_id":71,"teacher_id":1001,"substitute_id":null,"class_day":"2026-12-14","starts_at":"08:00","ends_at":"08:50","room":"Aula 2"}
  ],
  "alumnos": [
    {"student_id":301,"display_name":"Estudiante de ejemplo"}
  ]
}
```

Las listas `cuentas` y `clases` son obligatorias. Se admite una lista vacía al vincular a un docente sin clases o al añadir clases a cuentas ya vinculadas. Los nombres de `alumnos` son opcionales y solo sirven para mostrar la matrícula existente. Si falta un nombre, se muestra el identificador de estudiante.

Primero validar contra el destino. La operación por defecto revierte la transacción. Comprobar el resultado, el destino y la huella del archivo antes de aplicar el mismo lote autorizado.

```sh
java -cp "$JDBC" kit/CargarJornada.java "$LOTE"
java -cp "$JDBC" kit/CargarJornada.java "$LOTE" --aplicar
```

La carga es aditiva. Admite repetir el lote idéntico. Rechaza en bloque los solapamientos, las referencias inválidas, los grupos sin matrícula, las cuentas sin acceso y las claves existentes con datos distintos. Conservar la huella y las cantidades del recibo. Un cambio sobre una clase ya cargada exige conciliar el registro original con la fuente del centro. Una clave foránea protege los partes iniciados frente a cambios de docente efectivo, grupo, fecha, materia y franja.

## Comprobar el funcionamiento

En el entorno de pruebas de Campus con las herramientas del proyecto disponibles, ejecutar desde la raíz del proyecto la compilación, la batería Java y el ensayo de navegador.

```sh
python3 -IB campus.py compilar
python3 -IB campus.py probar-java
python3 -IB kit/reusar.py --caso jornada-variable
```

El ensayo de Chromium utiliza PostgreSQL 16 desechable y puertos locales efímeros. Obtiene las cuentas mediante Personal y comprueba la jornada en una instancia con acceso de demostración desactivado. Verifica una carga fallida, validación sin escrituras, repetición del lote, una cuenta sin horario, otra con seis clases, una tutoría con una sustitución y matrículas de distintos tamaños. La prueba de Java cubre también un cambio de día de Madrid, permisos, bajas, reintentos, borradores y cierre. Ninguna prueba requiere datos reales.
