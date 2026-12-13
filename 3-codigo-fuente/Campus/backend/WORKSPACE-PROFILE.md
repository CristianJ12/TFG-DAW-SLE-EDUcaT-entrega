# Workspace docente y perfil propio

Extensión de `/api/bootstrap`, dentro de `state`. Conserva sesión, autenticación, CSRF y comandos idempotentes existentes. No añade una vía de acceso ni modifica credenciales.

## Contrato

`state.workspace` es de consulta:

```json
{
  "teacherId": "u-teacher",
  "academicYear": "2026/2027",
  "students": [{"id":"s1","name":"Lucía Vega","group":"3A","stage":"Primaria","level":3,"academicYear":"2026/2027","tutorName":"Clara Romero","subjects":["Matemáticas","Ciencias Naturales"],"grades":[]}],
  "teachers": [{"id":"u-teacher","name":"Mateo Soler","role":"teacher","label":"Profesorado","group":"3A","subjects":["Matemáticas","Ciencias"]}],
  "timetable": [{"day":1,"time":"09:00–09:50","subject":"Matemáticas","room":"Aula 3A","group":"3A","teacherId":"u-teacher","kind":"class"}],
  "books": [{"id":"book-demo-math","courseId":"course-1","title":"Números en el barrio","author":"Equipo de demostración EDUcaT","edition":"Matemáticas para explorar · edición ficticia 2026","description":"Libro ficticio","chapters":[{"id":"math-1","title":"Agrupar para multiplicar","body":"Texto original de demostración."}]}],
  "courses": [],
  "materials": [],
  "limitations": []
}
```

El ejemplo muestra la forma, no el contenido íntegro. `courses` y `materials` reutilizan los DTO del LMS. `grades` reutiliza la forma académica del alumnado y sólo contiene materias asignadas. El alumnado se limita a cursos o sesiones del actor; libros y materiales a sus cursos. Los docentes son los profesores/tutores relacionados con los grupos asignados. No se devuelven contactos de familias, perfiles de terceros ni datos de apoyo confidenciales.

El espacio significa docencia propia, también para jefatura o dirección. Sin asignaciones propias sus listas están vacías. Administración, alumnado y familias reciben listas vacías. El recreo es una fila `kind:"break"`, `day:1`, grupo `3A`, de 10:50 a 11:20, marcada `demo:true`; no asigna vigilancia ni fija una política real. Los horarios de clase se derivan del agregado académico y respetan la asignación actual de sesión si existe.

Los dos libros ficticios son `book-demo-math`/`course-1` (Números en el barrio) y `book-demo-science`/`course-2` (El patio es un ecosistema), con tres capítulos originales cada uno. No contienen PDFs ni texto de editoriales. Los recursos estándar/adaptados existentes son materiales de uso docente, sin asociar necesidades a un niño.

`state.profile`:

```json
{"userId":"u-teacher","displayName":"Mateo Soler","email":"","phone":"","locale":"es","bio":"","avatarDataUrl":""}
```

`POST /api/commands/profile-update` recibe un objeto parcial con al menos un campo editable. Requiere sesión, token CSRF y `X-Command-Id` UUID del mecanismo actual. Devuelve bootstrap completo; `user.name` refleja `displayName`. `email` es contacto personal y no cambia la cuenta de acceso. No hay traducción automática de la interfaz por elegir locale: se guarda la preferencia.

| Campo editable | Validación |
|---|---|
| displayName | String, tras trim entre 1 y 100 caracteres |
| email | String, vacío o email válido, hasta 120 |
| phone | String, vacío o 7–25 caracteres de teléfono (`0–9 +()-`) |
| locale | `es`, `ca` o `en` |
| bio | String hasta 500 caracteres; permite salto de línea y tabulación |
| avatarDataUrl | Vacío para quitar; PNG/JPEG base64, bytes decodificados hasta 128 KiB, dimensiones 1–1024 por eje. Se comprueba formato real y se decodifican los píxeles. Toda foto nueva se reexporta sin metadatos y su resultado también debe ocupar hasta 128 KiB. Si el cliente devuelve exactamente la foto canónica ya guardada, se valida y conserva sin recomprimir al editar otros campos. La respuesta canónica puede diferir de los bytes subidos; no se promete identidad binaria al subir de nuevo una JPEG distinta. La foto sólo se devuelve a su propietario. |

Campos desconocidos, incluidos `role`, `group`, `userId`, `id`, `studentId` y `password`, se rechazan (400). Valores no válidos no producen escritura ni recibo. Un UUID repetido con cuerpo distinto produce 409. El perfil pertenece siempre al actor autenticado, nunca a una identidad del body.

## Persistencia y migración aditiva

Se añaden los módulos JSONB `workspace` y `profile` a `module_state` mediante insert-if-absent. No se sobrescriben filas preexistentes, no hay reset y no se cambian identidades de alumnado, cursos ni materiales. Reiniciar conserva cualquier contenido existente de esos módulos. No se alteran cuentas, sesiones, recibos ni outbox durante el seed.

El perfil se guarda dentro de `profile.profiles[actor]`, pero cada bootstrap proyecta únicamente su propia ficha. `profile-update` actualiza sólo el agregado `profile`: no reescribe ni incrementa revisiones de académico, LMS, familias, ERP o workspace. Los comandos de dominio anteriores conservan su comportamiento.

Las pruebas nuevas comprueban seed sobre agregados previos con revisión 17, reinicio sin pérdida, ámbito docente, privacidad, actualización parcial, replay/conflicto, rechazo de elevación/campos ajenos y fotos válidas/inválidas. La ejecución Maven se realiza en la build coordinada del Dockerfile existente; no se instala Maven adicional. La comprobación HTTP real y la revisión de UI se coordinan por separado.

## Límites

El grupo, curso escolar y libros son ficticios. No se implementan diagnósticos/ACNEAE, permisos de apoyo educativo, nuevos WebSockets, distribución comercial de libros, sugerencias IA ni cambio de contraseña/email de acceso. La granularidad académica existente fuera de este nuevo namespace no se redefine aquí.
