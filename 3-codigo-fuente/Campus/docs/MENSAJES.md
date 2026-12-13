# Mensajes del Campus

En la bandeja, «Nueva conversación» permite elegir un contacto autorizado. Las conversaciones se conservan al cerrar sesión. El contador y la marca de lectura son individuales. El sobre del profesor y la bandeja usan la misma información.

| Participantes | Condición |
| --- | --- |
| Familia y Tutoría | La familia de la muestra de 3A y su tutoría efectiva. El segundo acceso familiar sigue limitado a citas. |
| Profesorado y Tutoría | Docencia y tutoría vigentes sobre el mismo grupo del mismo centro. |
| Tutoría y Jefatura | Mismo centro y etapa de la tutoría. |
| Dirección y Jefatura, Tutoría o Profesorado | Mismo centro. El personal recién creado por Dirección en la muestra conserva el contacto directo previsto para profesor o tutor. |
| Jefatura y Profesorado | La Jefatura de la etapa inicia la conversación. El docente puede responder una vez recibido el primer mensaje privado y mientras conserve su asignación. |

Salvo el contacto de Jefatura con Profesorado, las demás parejas pueden iniciar en ambos sentidos. Recibir un comunicado deja intactos los permisos para iniciar conversaciones.

## Comunicados sin respuesta

El filtro **Comunicados** reúne los envíos de una sola dirección. **Nuevo comunicado** muestra los destinos autorizados. La migración V12 añade el asunto opcional de hasta 80 caracteres. El texto admite hasta 2000 caracteres. Solo quien publica recibe el número de lecturas y de destinatarios del envío. Al recargar se actualiza el indicador **Leído por X de Y**. Los mensajes anteriores sin asunto siguen disponibles. La D se reserva para las simulaciones.

En «Nueva conversación» se distingue a las personas de los destinos etiquetados como «Comunicado · Sin respuesta». El servidor determina el alcance al enviar.

| Emisor | Destino | Lectores con vínculo vigente |
| --- | --- | --- |
| Dirección | Comunidad del centro | Jefatura, profesorado, tutorías y familias del centro habilitados en Mensajes. |
| Jefatura de estudios | Comunidad de etapa | Profesorado, tutorías y familias de su etapa en ese centro. |
| Jefatura de estudios | Profesorado y tutorías | Equipo docente de la etapa. Las familias quedan fuera de esta comunicación interna. |

Cada persona recibe una copia aunque tenga varias asignaciones. Solo puede marcar su propia entrega. Ni una publicación ni su lectura crean un chat privado. Las cuentas de personal sin adscripción de etapa, el acceso exclusivo a citas, alumnado y administración quedan fuera de estas listas. El soporte familiar de este corte se limita al vínculo de la muestra de 3A. Para familias nominales sigue pendiente una fuente de vínculos y permisos por hijo.

## Relaciones y persistencia

La consulta, el envío y la lectura usan el directorio del servidor. La fecha es la civil de Madrid, con inicio incluido y fin excluido. Para las cuentas de personal se comprueban la habilitación, el rol, la autoridad, las bajas y estos vínculos.

- Profesorado y Tutoría se identifican con `academic_teacher_account`, `academic_teaching` y `academic_tutorship`. El grupo y la etapa salen de `academic_group`. Tener el mismo texto de grupo o haber recibido una oferta de sustitución no concede acceso.
- La Jefatura competente consta en `coverage_head` y `coverage_primary`. En esta versión cubren Primaria. Dirección se relaciona con el centro mediante `campus_message_direction`. La migración no introduce asignaciones ni usuarios.
- Con la demostración habilitada, las cinco identidades sintéticas tienen su ámbito propio. Las cuentas con las que se inicia sesión sin demostración no obtienen contactos de muestra. Una baja o la pérdida de la relación impide volver a abrir, escribir o marcar la conversación.

Se mantienen `GET /api/messages`, `POST /api/messages` y `POST /api/messages/read`. Usar el identificador de contacto devuelto por el servidor, sin construir identificadores en el cliente. Un destino de tipo `announcement` tiene `canReply=false` para quienes lo reciben. El servidor comprueba la dirección permitida aunque se omita el formulario. La petición no acepta una lista de destinatarios.

La migración V11 conserva los mensajes privados de V7 y añade los canales de comunicados. Cada envío tiene un identificador de orden por emisor. `campus_message_delivery` conserva la entrega y la lectura individuales. Un alta posterior no recibe mensajes anteriores, tampoco al reintentar el mismo envío. La notificación no contiene el texto. No hay envíos automáticos al cerrar la jornada. Mensajes usa HTTP y la bandeja visible se actualiza cada diez segundos.

## Pruebas

En el laboratorio local con PostgreSQL desechable del Campus, ejecutar `python3 -IB kit/suites.py`, compilar y ejecutar `python3 -IB kit/reusar.py --caso mensajes` y `python3 -IB kit/reusar.py --caso av02-sesiones`. Estas pruebas generan datos sintéticos. El segundo recorrido comprueba el refresco entre dos sesiones independientes.
