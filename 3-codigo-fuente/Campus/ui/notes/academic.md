# Módulo académico — notas de revisión

Prototipo local de horario, rutina de sesiones, asistencia, incidencias internas, deberes, cobertura docente y notas individuales. Fixtures compatibles con `ui/CONTRACT.md`; no representa autorización segura ni integra servicios reales. La cobertura se muestra al equipo docente, pero asignar se limita a gestión y genera una alerta local al destinatario. Cerrar una sesión deja su contenido de solo lectura. La tutora cierra el cómputo diario únicamente cuando todas las sesiones del grupo 3A constan cerradas.

## Verificación y límites

- RED: `node --test ui/tests/academic.test.cjs` antes de implementar `ui/modules/academic.js` ejecutó cinco pruebas, que fallaron por `ENOENT` del módulo todavía no creado; fue el fallo esperado de disponibilidad del código, no una demostración de comportamiento. El intento previo de preparación se detuvo sin correr pruebas y sin modificar archivos.
- Durante GREEN, el primer pase con módulo detectó dos aserciones equivocadas en prueba (texto que la vista no prometía y un cambio válido atribuido a rol docente); se corrigieron las expectativas/actor de prueba. Un pase intermedio mostró además una expectativa imprecisa de transporte y mismo-grupo; corregida antes de repetir el comando.
- Transporte de alertas expresamente simulado; no hay WebSocket. La fixture de notas y sesiones es demostrativa. Las interacciones reales del navegador dependen de integración con core.js.
- Incidencias restringidas al panel interno del grupo; no se publican a familias. Sin adjuntos, libros digitales ni programación anual algorítmica: dichos detalles no están definidos para este módulo de revisión.
