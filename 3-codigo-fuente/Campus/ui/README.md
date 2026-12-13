# EDUcaT · UI de revisión

La interfaz tiene dos artefactos deliberadamente separados: una maqueta offline de diseño y una aplicación conectada al backend same-origin. Ambos usan registros ficticios; no introduzcas información real. La fecha de revisión es el lunes 9 de noviembre de 2026.

- Maqueta offline: `design/educat-review/01-campus.html`. Login por perfil ficticio, datos locales y servicios simulados; no ofrece autorización segura.
- Aplicación conectada: `ui/dist/index.html`, servida por Spring Boot en `/`. La sesión, CSRF, estado y permisos dependen del servidor. El formulario **Modo real** recibe usuario y contraseña. Al habilitar la demo sintética, **Modo demo** permite seleccionar un perfil ficticio y acceder con el teclado. La demo está desactivada por defecto. Consulta la [guía de arranque](../infrastructure/demo-fixtures/README.md).

## Uso

Abre `design/educat-review/01-campus.html` en un navegador moderno. Builds desde la raíz:

```sh
node ui/build.cjs                 # maqueta offline en design/educat-review/01-campus.html
node ui/build.cjs --connected     # cliente conectado en ui/dist/index.html
node --test ui/tests/*.test.cjs
```

La maqueta offline conserva estado en `localStorage` con clave `educat-review-v1`. El cliente conectado no usa `localStorage` como fuente autoritativa: lee `/api/bootstrap`, publica acciones en `/api/commands/{action}` y requiere el backend disponible. Descargar texto de materiales es una acción local del navegador.

## Perfiles de demostración

La demo conectada ofrece siete opciones de perfil: profesor, tutor, jefatura de estudios, dirección, administración, familia y alumnado. Cierra sesión para cambiar de cuenta. El Campus muestra las pantallas permitidas para cada perfil e incluye Asistencia, Perfil y Notificaciones, con el calendario y Programación Didáctica cuando corresponde. La maqueta offline permite cambiar de cuenta desde Perfil y simula sus conversaciones en el navegador.


### Cobertura docente conectada (T4d.1)

En **Inicio**, Jefatura ve **Cobertura aceptada** junto a la oferta emitida cuando la lectura autorizada confirma que la sesión sigue asignada al docente que aceptó. El aviso identifica al docente, la asignatura, la fecha y la franja. No se muestra para ofertas pendientes, rechazadas o sin datos de confirmación. **Actualizar ofertas** vuelve a comprobar el estado. Consultar este aviso no envía ni marca como leída la notificación de la bandeja.

La **Bandeja de notificaciones** se actualiza mediante la consulta de avisos de la sesión autenticada. El refresco de Campus no borra los avisos de esa sesión ni la actualización de la bandeja sustituye un editor abierto. Una consulta que devuelve una lista vacía vacía la bandeja; el cierre de sesión, el cambio de identidad o la pérdida de acceso también retiran los avisos anteriores.

### Horario efectivo conectado (T4b.3)

En **Inicio**, el profesorado y las tutorías pueden consultar **Día** y **Semana** sin modificar las sesiones. Las dos vistas usan únicamente las sesiones con fecha válida y asignación efectiva a la cuenta en la proyección autenticada del servidor. Una sustitución aceptada aparece al actualizarse esa proyección, sin completar huecos a partir de la vista previa. El día de referencia es la fecha civil del Campus y la semana va de lunes a domingo, sin depender de la zona horaria del navegador.

La ausencia de sesiones fechadas disponibles no implica que no haya clase. Queda pendiente una fuente autorizada para el horario semanal completo. No se habilita `Mi aula` en el cliente conectado P0 ni se cambia el comportamiento offline.

### Inicio de clase conectado (T4b.5)

**Empezar clase** se muestra en **Inicio** únicamente para la sesión efectiva fechada que el servidor autoriza. Es independiente del fichaje. La lista empieza sin marcar y requiere P/F/R/S para todos los estudiantes. El marcado colectivo es reversible y un fallo al guardar conserva las marcas en la vista actual mientras coincidan la cuenta, la sesión y la lista del servidor. Tras recargar la página, **Retomar asistencia** abre la lista pendiente del servidor; las marcas no guardadas no se almacenan en el navegador.

**Continuar** se habilita solo cuando el servidor confirma la lista completa con las mismas marcas. Abre un panel de continuidad de solo lectura: sin una fuente autorizada explícita, los datos se muestran como no disponibles. Este paso no registra progreso ni cierra la clase.

### Borradores de clase · solo laboratorio (T4c.2 y T4c.4)

Solo en el laboratorio con datos sintéticos, `EDUCAT_CLASS_INCIDENTS_LAB=true node ui/build.cjs --connected` incluye los dos bloques en **Inicio**, tras **Continuar** en la clase abierta con asistencia confirmada. La compilación normal y las maquetas no los incluyen. Los catálogos son de demostración, no una política aprobada.

**Incidencias del alumnado (INC-01)**. Selecciona categoría, tipo, gravedad y uno o varios alumnos de la lista confirmada. La descripción admite hasta 500 caracteres y es obligatoria para el tipo Otros. Pulsa **Guardar incidencia privada** y comprueba que aparezca en la lista de guardadas. Si falta la confirmación, el formulario conserva los datos y permite reintentar sin duplicar la operación.

El servidor registra cada incidencia en la sesión académica mediante `academic-student-incident-draft`. Solo el autor asignado a esa clase puede consultarla mientras siga abierta. Al recargar, vuelve a Inicio y pulsa **Retomar incidencias e imprevistos** en la clase correspondiente. Esta acción recupera los dos tipos de borrador sin volver a pasar lista. Los cambios sin guardar se pierden al salir. Los registros privados no generan avisos ni se publican en el resumen familiar. Cada arranque independiente de la demo crea bases sintéticas nuevas.

**Imprevistos generales de clase (DOC-04)** permite **Guardar borrador privado** con una categoría y una descripción opcional de hasta 500 caracteres, sin datos del alumnado. El comando usa la sesión conectada y el servidor decide si la cuenta puede escribir en esa clase, grupo y fecha. Si no se confirma el guardado, se conserva el texto en la misma vista; el reintento sin cambios usa el mismo identificador. Solo se muestran los registros privados devueltos por el servidor para esa clase, con la etiqueta **Borrador privado guardado · no publicado**. No se cambia la asistencia ni la programación oficial, no se cierra la clase y no se publica ni se avisa a nadie.

### Calendario mínimo conectado (D06-01)

En una demo local ya configurada con `EDUCAT_DEVELOPMENT_LOGIN=true` y una base dedicada `educat_demo_<sufijo>`, activá `EDUCAT_SYNTHETIC_CALENDAR=true` explícitamente antes de iniciar el backend. Está desactivado por defecto. En Inicio, solo la sesión demo docente/tutora que tenga la asignación SIS efectiva de `session-1` en `demo-campus` / `3A` ve el evento ficticio. `GET /api/bootstrap` entrega la lista proyectada en `calendar`, con `capabilities.calendarRead` y `Cache-Control: no-store`; no se usa el día civil de asistencia para fechar el evento.

El evento de prueba no representa un horario. La integración externa y el horario completo quedan pendientes de F02/F03; la validación oficial de D05-03 sigue siendo necesaria para cerrar D06-01.
