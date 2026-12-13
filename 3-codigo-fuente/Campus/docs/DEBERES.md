# Contenido y deberes para familias

## Consulta y permisos

En Dirección, abrir Inicio y «Gestionar asistencia y deberes». En el apartado «Autorizaciones de deberes», comprobar familia, alumno y grupo, marcar la casilla de confirmación y conceder o retirar el acceso. El permiso de contenido y deberes (C06) y el permiso de asistencia (C04) tienen vigencia y registro independientes.

La familia autorizada ve en Inicio las clases publicadas en orden de fecha, con la asignatura, el contenido y los deberes. Si la clase está abierta o el alumno queda fuera de su matrícula, esa clase se omite. Al cerrar una clase, la próxima actualización de la página obtiene los datos disponibles. La vista del navegador conectado se actualiza periódicamente. Si se retira el acceso, se elimina la sección en la próxima lectura correcta.

## Contrato del servidor

- `GET /api/bootstrap` devuelve `capabilities.familyHomeworkRead` y `state.family.daySummary` para la consulta. Cada fila contiene exclusivamente `date`, `subject`, `covered` y `homework`. Los registros de asistencia, los imprevistos y las incidencias privadas quedan fuera.
- Dirección recibe `capabilities.familyHomeworkManage` y `state.family.homeworkGrants`. Los comandos `family-homework-grant` y `family-homework-revoke` requieren sesión autorizada, CSRF, identificador de comando y el alcance exacto con centro, grupo, familia, alumno y versión. El servidor comprueba el vínculo antes de acceder y al ejecutar cada cambio. Si la versión cambia, hay que refrescar el estado antes de confirmar de nuevo.
- La autorización dura 30 días en la muestra, igual que la concesión de asistencia. La retirada es efectiva desde la siguiente consulta al servidor. Se conserva un historial separado de C06 en el módulo familiar. Repetir el mismo comando confirmado conserva el estado actual. La publicación se deriva del cierre persistido de la clase.

## Alcance de la muestra

La identidad familiar de prueba enlazada con el primer alumno de 3A es el único vínculo acreditado en estos datos. La segunda familia sigue limitada a las citas de tutoría. Una cuenta nominal necesita su propia fuente de vínculos familiares, matrícula y autorización. La sesión de ejemplo no acredita acceso a datos de otros centros.

## Comprobación local

En un laboratorio de prueba con PostgreSQL 16 nuevo, cuentas de demostración habilitadas y el Campus conectado, ejecutar `node kit/deberes.cjs "$URL_LOCAL"` sobre la dirección local efímera. Para comprobar también la segunda familia, activar las tutorías sintéticas en el laboratorio y definir `EDUCAT_PRUEBA_TUTORIAS=1`. Este recorrido concede y revoca C06, inicia y cierra una clase y crea ejemplos privados. Usar únicamente datos desechables.
