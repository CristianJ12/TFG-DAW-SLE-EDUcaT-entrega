# Familias y ERP — alcance de revisión

Las dos áreas son una demostración local con nombres ficticios, no un servicio real.

## Familias

- El perfil familiar consulta únicamente el resumen, horario y notas de Lucía Vega (s1); no hay incidencias privadas ni datos de contacto de otras familias.
- Puede solicitar tutoría presencial en un hueco disponible, con título y temas. La solicitud reserva el hueco y queda pendiente de la tutora. La tutora de 3A puede confirmar la hora solicitada o proponer otro hueco; proponerlo libera el original y retiene provisionalmente el nuevo. El familiar debe aceptar la propuesta dentro del periodo indicado (48 horas por defecto). Un perfil de gestión puede configurar el periodo en horas; cada propuesta conserva el plazo vigente al crearse. Al vencer, la propuesta queda caducada y se libera su hueco. No se ofrece integración de calendario ni se afirma que se envíen mensajes: el chat es local.
- El perfil puede validar y guardar su propio correo y teléfono. Los datos y mensajes son ficción de navegador.
- Vista de tutoría limitada a solicitudes del grupo autorizado 3A; no presenta contactos familiares.

## ERP

Solo admin, dirección y jefatura pueden ver inventario, proveedores y pedidos de muestra. Gestión puede añadir proveedor, crear pedidos con cantidades enteras validadas y registrar recepción una vez, actualizando existencias. Nóminas y estado de pagos son paneles ilustrativos explícitamente no conectados; no existe acción de pago ni nómina.

## Límites y verificación

El prototipo no ofrece autenticación segura, comunicaciones, correo, calendario, nómina ni pagos reales. Cada acción de escritura vuelve a comprobar rol y ámbito; los valores insertados en HTML se escapan. Si `app.save()` falla, se informa del error y no se declara persistencia. Verificación focal: `node --test ui/tests/family-erp.test.cjs`.
