# Sustituciones de Primaria

En Inicio, solo Jefatura de Estudios puede enviar una propuesta. El servidor obtiene la sesión y ordena a quienes pueden cubrirla. Jefatura ve la recomendación, la prioridad de guardia y los minutos de sustitución del día y la semana de la clase. Puede elegir otra persona de la lista. Si la franja requiere consulta y hay empate en la primera prioridad, debe seleccionar a una persona antes de enviar.

## Planificar las ausencias

En Inicio de Jefatura, abre **Planificar sustituciones**. Elige un día lectivo, selecciona el docente y marca día completo o parcial. Añade las demás ausencias del mismo día antes de calcular. La lista se obtiene del horario fechado y de las guardias del centro. Una casilla vacía deja la disponibilidad sin confirmar. Cada persona tiene un único vínculo docente vigente con su cuenta.

1. Pulsa **Calcular propuesta**. La vista previa muestra el tramo, la clase, el grupo, la persona y el motivo. Se reservan los minutos propuestos al calcular las filas siguientes del mismo día. El servidor deshace los cambios provisionales antes de devolver el resultado.
2. Contesta las consultas con información confirmada y vuelve a calcular. Una consulta sin respuesta permanece pendiente. Por ejemplo, para un apoyo con atención a familias primero hay que comprobar que no haya cita. Una excepción ordenada puede exigir consultar a otra persona antes de pasar al siguiente apoyo.
3. En una cuenta del centro, **Confirmar planificación** registra las ausencias y las respuestas. Si el cálculo cambia, hay que revisarlo de nuevo. Se conservan las sustituciones aceptadas que siguen siendo válidas. Cuando falta el propio sustituto en una clase futura sin iniciar, la vista previa advierte de la retirada de su oferta. Al confirmar, esa franja se vuelve a calcular. Las clases iniciadas conservan su parte.
4. Revisa cada fila en **Sesiones para cubrir**. Cuando haya que elegir en un empate, selecciona una persona. Pulsa **Enviar propuesta** para avisar a su destinatario. Confirmar la planificación por sí solo no envía nuevas ofertas.

### Ensayo en la demo

El horario de práctica del 8 de febrero de 2027 es ficticio. Entra por Demo con Jefatura y marca a Iria Mar y Leo Prado durante todo el día. A las 08:30 se necesitan dos personas distintas. Una ausencia de Iria de 09:30 a 09:31 afecta a los dos tramos de su clase. A las 11:00, comprueba la consulta de cita y contesta «No» para probar el siguiente paso. Cuando dos personas de la misma prioridad requieren una decisión, se muestra la elección pendiente.

La simulación solo calcula. Nunca convierte esos nombres en cuentas ni altera el Campus. La prueba de envío entre Jefatura y Tutoría del horario histórico se mantiene separada.

## Cómo se elige al sustituto

1. Una ausencia total o parcial genera una necesidad por cada clase con la que se solapa. Se cubre la clase entera, con su grupo, aula y fecha original. El centro también puede aportar una sesión directamente en su calendario de sustituciones.
2. Para poder proponer a alguien se requiere una cuenta activa, una vinculación docente vigente y una guardia de Primaria que cubra toda la clase. Se excluyen el titular, los docentes ausentes, los ocupados en otra clase o actividad protegida y quienes tienen otra oferta incompatible. Una sesión ya iniciada conserva su docente.
3. El orden ordinario es guardia verde, guardia negra y apoyo PT. El calendario puede invertir las prioridades para una sesión concreta. Dentro de cada prioridad se favorece a quien lleve menos minutos de sustitución en el día, después en la semana de lunes a domingo. Cuentan las asignaciones efectivas y las propuestas pendientes, sin contar dos veces una aceptación.
4. Si persiste el empate, va primero quien todavía no ha tenido turno. Después se compara el turno confirmado menos reciente, el nombre y finalmente el identificador de centro. Los cálculos usan la fecha local de Madrid.
5. Cada envío vuelve a comprobar disponibilidad y carga. Si cambiaron, se muestra la nueva propuesta. Con la lista agotada, la franja aparece como **Sin cubrir**.

## Qué sucede después del envío

- Una propuesta queda pendiente hasta que responda la persona destinataria o venza el plazo. Mientras está pendiente se conserva el horario original. Las demás personas carecen de acceso a esa propuesta.
- **Aceptar** actualiza la misma clase fechada. El titular original sigue identificado. La jornada y el acceso al aula pasan al docente efectivo. Se vuelve a comprobar que la clase esté disponible y que el horario permita aceptarla.
- **Rechazar** deja el horario intacto. Jefatura recibe la respuesta y decide si envía una nueva propuesta entre las personas que siguen disponibles.
- Si falta un minuto para el comienzo y sigue sin haber respuesta, se caduca la propuesta y se calcula la siguiente. La continuación automática se vincula a la Jefatura que inició el envío y requiere que su autorización siga vigente. Si el primer puesto requiere consulta se espera la elección de Jefatura. Si no quedan candidatos, se indica **Sin cubrir**.
- Una propuesta enviada en el último minuto dispone del tiempo que queda hasta el comienzo de la clase. Si tampoco se contesta, caduca sin encadenar nuevas propuestas al comenzar. El proceso de caducidad comprueba los plazos cada dos segundos. El servidor rechaza las respuestas vencidas aunque la vista todavía se esté actualizando.

## Datos del centro

La migración V9 crea las estructuras vacías. Las cuentas proceden de Personal y las ocurrencias de [Jornada docente](JORNADA-DOCENTE.md). El responsable de datos debe proporcionar los calendarios autorizados con los identificadores de V8. La edición y la importación masiva del horario quedan fuera de esta pantalla.

| Tabla | Datos necesarios |
| --- | --- |
| `coverage_primary` | Centro y código de etapa que identifica Primaria en su sistema. |
| `coverage_head` | Cuenta de Jefatura, centro e intervalo de vigencia con fin exclusivo. |
| `coverage_day` | Centro, fecha y carácter lectivo del día. |
| `coverage_duty` | Docente del centro, fecha y franja completa con tipo GREEN, BLACK o PT. Las ausencias se anotan como ABSENT y las actividades no disponibles como PROTECTED. |
| `coverage_calendar` | Ocurrencia que necesita cobertura por decisión del centro o con una excepción de prioridad o consulta. La ausencia del titular por sí sola ya identifica las sesiones afectadas. |
| `coverage_activity` | Vincula los tramos fechados de una clase mediante `block_id`. Permite clasificar apoyo, acompañamiento, revisión de datos o salida en lugar de una clase ordinaria. |
| `coverage_condition` | Una regla por franja y docente. `step` positivo establece el orden especial entre las guardias de esa secuencia. `consult_tie` exige elegir si esa persona empata en la primera prioridad. `requirement` admite NONE, FAMILY, PRESENCE o AUTHORIZATION. Solo Jefatura confirma la respuesta para esa franja. |
| `coverage_offer` | Historial de propuestas y decisiones generado por el servidor. |

La ausencia de un horario acreditado, la falta de una guardia o una baja impiden proponer a esa persona. El perfil por sí solo no concede acceso a las clases del centro. La demo conserva su concesión sintética anterior, una única persona elegible para dos franjas de muestra y su día simulado. Los plazos de reloj y el reparto entre varias personas se prueban con cuentas nominales y clases fechadas.

Las horas de guardia proceden del calendario que haya autorizado el centro. Un apoyo interrumpible se carga como guardia negra o PT. Una clase lectiva en V8 siempre impide otra asignación simultánea. Las actividades protegidas se señalan en el horario y no se ofrecen. Las clases con varios tramos deben venir delimitadas en el horario, con el mismo identificador de bloque para el mismo docente, centro, fecha, grupo y asignatura. El motor conserva estos límites y puede sugerir personas distintas para cada tramo. No deduce duraciones de celdas vacías.

## Ensayo aislado

Con los requisitos del kit y los servicios y la interfaz compilados, ejecutar `python3 -IB kit/suites.py` para la batería de servidor. Con `python3 -IB kit/reusar.py --caso av01-planificador` se crean cuentas desechables, guardias y una ausencia parcial. El ensayo usa el acceso nominal para enviar, rechazar, volver a proponer y aceptar. El caso `av01-cobertura` comprueba avisos y duplicados en la demo. El caso `av02-sesiones` verifica el intercambio de mensajes con dos cuentas. Ejecutar los casos por separado. Los tres usan únicamente los datos nuevos del laboratorio.
