# EDUcaT · Guion de comprobación de la entrega

Abrir README.md en la raíz y comprobar SHA256SUMS antes de compilar. El manifiesto identifica el commit. El paquete contiene fuentes, datos sintéticos iniciales en sus migraciones y ensayos. Los binarios se generan con Java 21 y Maven. Sass compila las hojas de estilos y Node genera el frontend. La preparación requiere la caché Maven indicada en el manual y PostgreSQL 16. Ejecutar el Campus con un usuario ordinario y desde una carpeta con permisos de escritura.

En pantallas de hasta 560 px, el lienzo oculta Acceder en portada. Abre `/#login` en la misma dirección para iniciar sesión.

## Recorridos de la defensa

1. Abrir la portada y entrar como Profesorado desde Demo. Fichar entrada. Mostrar las vistas Día y Semana y explicar el alcance del calendario sintético. Abrir cada clase asignada, confirmar asistencia, registrar una incidencia privada, recargar, anotar contenido y deberes y cerrar la clase. Tras la primera, comprobar el salto a la segunda. Fichar salida y recargar. El cierre diario del grupo corresponde a Tutoría.
2. En dos sesiones separadas, entrar como familia ordinaria y tutoría. En Mensajes, enviar una consulta y responder. Recargar y verificar la conversación y su lectura. Abrir una tercera sesión como Dirección y mostrar los hilos separados de Tutoría y Profesorado, cada uno con su propia respuesta. La segunda familia sintética conserva el acceso de citas.
3. En Personal de Dirección, consultar el listado. Crear un tutor sintético con contraseña inicial de prueba, copiar su identificador, acceder en otra sesión y mostrar el contacto con Dirección. Editar el nombre y comprobarlo tras recargar. Dar de baja esa cuenta y comprobar que pierde el acceso. Usar una base desechable si se prueban las bajas de los perfiles iniciales de Profesorado, Tutoría o Jefatura.
4. Volver a portada y abrir el registro. Probar validación, pago simulado, procesamiento, error, reintento y vuelta a Login. La simulación se limita al acceso local de laboratorio y no crea un centro, procesa tarjetas, cobra ni activa una suscripción.

## Arquitectura y persistencia

El navegador utiliza HTML, SCSS compilado a CSS y JavaScript. Core, en Spring Boot, sirve el frontend y la API REST. Spring Security autentica por sesión JDBC y exige CSRF en las operaciones de escritura. Core persiste los datos en PostgreSQL. Avisos se comunica con Core y tiene su propia base. El navegador recibe sus avisos por eventos de servidor HTTP y actualizaciones de lectura.

- Core valida siete migraciones y Avisos una. La quinta de Core corresponde al perfil de laboratorio de asignaturas y el lanzador privado lo activa.
- V6 añade `staff_departures` y `staff_audit`. Cada fila referencia la cuenta de personal y la cuenta de Dirección responsable. La baja conserva la ficha y las relaciones, deshabilita credenciales y revoca las sesiones. `GET`, `POST`, `PUT` y `DELETE` operan en `/api/direccion/personal`, con identificador y `X-Record-Version` en la edición y la baja.
- V7 añade `campus_message`. Cada mensaje vincula una cuenta remitente y una destinataria, almacena la fecha y registra su lectura. La restricción única de remitente y clave de envío evita duplicados. `GET /api/messages` abre conversaciones autorizadas. `POST /api/messages` envía y `POST /api/messages/read` marca la lectura.
- Las altas de Personal no asignan curso ni grupo. Las comunicaciones familiares se acotan al vínculo sintético acreditado. Dirección permanece protegida de las bajas. El ejercicio de usuarios de práctica de ADMIN conserva su propio ámbito.

Las vistas de Registro, Pago y errores se cotejaron con la exportación local a las medidas aprobadas. Quedan la validación en Play, el diseño móvil y tableta de entrada y la conformidad visual de Login y de las nuevas vistas de Campus según las referencias de S3. El alojamiento accesible por el tribunal y la presentación en Moodle requieren el canal acordado con el titular.
