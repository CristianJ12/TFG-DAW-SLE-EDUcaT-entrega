# Adopción de B, Mi aula y perfil propio

Se integra la variante externa B elegida expresamente. No se cargaron instrucciones visuales nativas. La fusión de B se realizó por bloques: se conservó el tratamiento actual de formularios en el canvas offline y se añadió la corrección del enlace para saltar al contenido. La CSS de partida se comprobó idéntica a la base del experimento antes de incorporar los estilos B. No se reemplazó a ciegas el core ni se eliminaron pruebas previas.

## Decisión visual

Continuidad de B: superficie clara `#f5f6fa`, contenido blanco `#ffffff`, texto `#243248`, secundario `#596579`, académico `#2456a6` y LMS `#6740a6`; se conservan además Familias verde y ERP naranja del shell. Tipografía del sistema con Segoe UI en Windows, sin fuentes remotas. La jornada sigue siendo el inicio docente; Mi aula agrupa fichas, horario y lectura, con alineación izquierda y capítulos desplegables. El perfil separa identidad de la edición de datos. No se introdujo otra estética ni se copiaron interfaces de competidores.

## Contrato y límites

- `workspace.js` consume `state.workspace` en modo conectado, sin fallback a fixtures cuando falta. Offline calcula una proyección de asignaciones propias y usa los mismos dos libros originales de `WorkspaceData.java`. Los grupos, los alumnos y las asignaciones existentes conservan sus IDs. Un cargo de administración o dirección sin docencia propia ve un ámbito vacío.
- Las fichas muestran año, grupo, tutoría, materias y notas ya disponibles. No se añaden diagnósticos ni indicadores de necesidades educativas. El recreo es un periodo ilustrativo, no una asignación de vigilancia. Los recursos adaptados se describen como materiales, sin asociarlos a alumnos.
- `profile.js` permite nombre, correo personal, teléfono, idioma de preferencia, presentación y foto. No edita roles, grupos, usuario de login o contraseña. Idioma es una preferencia almacenada, no una traducción de la interfaz.
- Offline guarda en `state.profiles[userId]`; conectado usa el comando `profile-update` con seis campos exactos, CSRF y UUID existentes. El backend conserva la autoridad. La foto admite PNG/JPEG hasta 128 KiB y 1024 × 1024; el cliente comprueba carga y dimensiones, el servidor valida y normaliza la imagen real.
- Los borradores sobreviven a errores y navegación dentro de la página; no a cerrar o recargar el navegador. El refresco automático se pausa durante edición o foco en el formulario y vuelve a comprobar el estado tras recibir una respuesta. El éxito limpia el borrador; el fallo no afirma que se haya guardado.
- El acceso de desarrollo conserva el selector del servidor e incluye automáticamente la contraseña pública de demostración, sin pedir escribirla. El acceso manual alternativo continúa disponible y fuera del modo demo conserva usuario/contraseña.

## Comprobación

La primera suite completa de UI pasó 41/41. Se añadió después una prueba de la carrera entre refresco y edición y se ajustó la proyección offline de sustituciones para respetar la asignación efectiva de la sesión. El coordinador conserva el resultado final de build, suite completa y navegador. Las pruebas unitarias no certifican interacción visual, carga real de imágenes ni despliegue.
