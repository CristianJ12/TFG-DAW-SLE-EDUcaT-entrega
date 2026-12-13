# SLE EDUcaT · Campus de demostración privada

Este paquete reúne en una sola aplicación el acceso 1B con DEMO, el Campus conectado, los editores de usuarios y asignaturas de práctica de ADMIN y los estilos Sass. Contiene las fuentes, las migraciones y datos sintéticos. Se identifica mediante el SHA-256 del archivo y el manifiesto. Consulta la revisión exacta en el campo commit de MANIFIESTO.json.

[Guion de comprobación y alcance de la entrega](docs/entrega/ENTREGA-13D.md).

## Arranque en el entorno de ensayo

Se necesita Linux, un usuario ordinario, Python 3, Node 24, JDK 21 con keytool, Maven 3.9.9 con dependencias ya disponibles, PostgreSQL 16 con initdb, pg_ctl y postgres en PATH, y el controlador PostgreSQL 42.7.8 en la caché Maven. El lanzador reconoce la cadena de herramientas privada del VPS y ajusta solo el entorno del proceso. Fuera de allí necesita las mismas herramientas disponibles y MAVEN_REPO apuntando a la caché compatible si no se usa ~/.m2/repository. La compilación Maven es offline. No incluye repositorios de dependencias ni runtimes.

Desde la carpeta Campus recién extraída, en almacenamiento persistente y de uso privado, ejecuta

```bash
sha256sum --check --quiet SHA256SUMS
npm ci --prefix ui --ignore-scripts --no-fund --no-audit
python3 -IB campus.py compilar
python3 -IB campus.py iniciar --tutorias
```

La consola imprime la URL local después de comprobar los dos servicios, sus migraciones y el HTML. Abre esa dirección en el equipo de ejecución. La dirección del VPS en 127.0.0.1 no abre directamente desde la Surface. El lanzador evita duplicar instancias del kit para el mismo usuario. No arranques el Compose histórico en paralelo.

Cada arranque genera dos bases nuevas en una carpeta privada bajo /var/tmp o EDUCAT_LAB_DIR. Las cuentas son sintéticas y los datos sobreviven a la recarga dentro del ensayo. Ctrl+C cierra los servicios y ambas bases. Se conservan las carpetas privadas para trazabilidad. El siguiente ensayo empieza con datos nuevos.

Con la opción `--tutorias` se cargan la asignación de Programación Didáctica y dos familias ficticias para contrastar la privacidad de las citas. Siguen existiendo siete perfiles distintos. La cuenta secundaria de familia solo sirve para tutorías. Se encuentra en «Otra cuenta de tutorías». Si se omite la opción, el selector ofrece las siete cuentas de referencia y queda desactivado este ejemplo adicional. Se usa el mismo cliente y servidor.

## Demostración

1. Abre la portada, pulsa **Acceder** y elige **Demo** si el servidor la ofrece. Selecciona una de las siete cuentas de referencia. El enlace **Volver a la portada** regresa al Índex. El formulario manual conserva la autenticación del servidor. El registro y el fallo de pago solo se prueban directamente en `/alta-simulacion/index.html` en la variante local. No introduzcas datos reales.
2. Como profesor, ficha la entrada y empieza una clase. Marca toda la lista, guarda y continúa. En **Anotaciones** añade incidencias del alumnado o imprevistos de clase. Son borradores privados del autor. En una incidencia de alumnado puedes anotar medidas ordinarias de hasta 500 caracteres. Añade el contenido, marca cada punto y revisa el resumen en **Terminar clase**. Puedes añadir deberes y una nota privada. Al cerrar se publica el resumen para familias autorizadas. Reabrir una sesión propia habilitada lo retira hasta el nuevo cierre. Véase [Consulta familiar](docs/DEBERES.md).
3. Sal y entra como ADMIN. En Asignaturas de práctica crea 970025 con código DEMO-PRUEBA. Recarga, consulta, modifica a DEMO-EDITADA y vuelve a consultar. Para eliminarla confirma el identificador elegido. Cambiarlo invalida la confirmación. Consulta otra vez y comprueba la ausencia.
4. Si has iniciado la demostración en una terminal interactiva, pulsa Intro allí entre pasos. Verás desde PostgreSQL las asignaturas 401 y 970025 y los recibos de la segunda. La consulta en kit/BasesDemo.java es de solo lectura y usa la conexión de esa sesión. La baja solo admite prácticas sin vínculos del centro 101. El editor usa el perfil demo-subject-editor con V5 separada. La migración V5 se aplica también con el editor desactivado.
5. En Usuarios de práctica crea una ficha ficticia, consulta tras recargar, modifica el nombre o perfil y elimina la ficha de prueba. Pulsa Intro en la consola interactiva para contar las fichas deshabilitadas por perfil. La API solo permite el ejercicio con ADMIN de demostración. Las fichas carecen de inicio de sesión, grupos y privilegios.
6. Para comprobar sustituciones usa otro ensayo limpio. Jefatura ofrece una sesión abierta, el tutor la acepta y Jefatura comprueba el aviso en Notificaciones. Una sesión cerrada deja de ser intercambiable.

7. En el Inicio del tutor, abre **Mi tutoría** para consultar el grupo y los mensajes familiares. Las faltas corresponden a listas propias del grupo. La revisión de incidencias y el cierre del grupo siguen pendientes. Con las tutorías activadas, solicita cita desde Familia. Entra como tutor y confirma o propón otra hora. Vuelve a Familia y comprueba la cita. La segunda cuenta familiar solo debe mostrar las suyas. Para comprobar asistencia familiar, Dirección debe autorizar el vínculo ficticio. El permiso se puede retirar.
8. Como profesor, consulta la asignación de Programación Didáctica y el historial. Los PDF son ejemplos sintéticos precalculados.

9. En Inicio del profesor abre el sobre y pulsa **Ver todos los mensajes**. Elige un contacto autorizado desde **Nueva conversación**. Los comunicados de Jefatura y Dirección son de solo lectura para quienes los reciben. Consulta [Mensajes](docs/MENSAJES.md) para comprobar las relaciones permitidas.
10. En **Fichaje** consulta el mes y abre **Terminar el día**. Solo se registra la salida y se cierra la sesión del usuario. Las clases abiertas permanecen abiertas. No se envían anotaciones ni se cierra el día del grupo. La animación se configura por usuario desde **Mi perfil** y respeta la preferencia del dispositivo de reducir movimiento.

## Controles de demostración

En el entorno de ensayo el lanzador indica dónde consultar la clave privada de `admin-campus`. Entra con ese usuario en el formulario manual para gestionar el modo Demo, los iconos D, el registro y pago simulados, los editores de práctica, las muestras académicas y las sustituciones de ejemplo. La cuenta de administración del selector de demostración no dispone de esa clave. Al apagar Demo se revocan las sesiones de prueba. El aviso ficticio del profesor se presenta una vez por rol en cada sesión de pestaña. Las ofertas reales conservan su propio flujo.

El núcleo usa doce migraciones. Las preferencias de animación y las reglas de mensajería se almacenan en PostgreSQL. El calendario de fichaje usa los permisos existentes de cada persona. No se crean horarios nominales ni permisos de fichaje para nuevos perfiles.

## Comprobaciones y estilos

Tras compilar, con la demostración detenida, se pueden ejecutar por separado

```bash
python3 -IB campus.py estilos
python3 -IB campus.py probar-ui
python3 -IB campus.py probar-java
python3 -IB campus.py probar-prioridades
python3 -IB campus.py comprobar --tutorias
python3 -IB campus.py probar-https
```

El ensayo probar-prioridades usa una base nueva para ADMIN y el cierre con siguiente sesión. El ensayo conectado usa Playwright en ~/.local/share/educat-playwright/node_modules y Chromium headless shell 1255 de la caché del usuario. Comprueba acceso, CRUD y aula. Con la opción de tutorías se añaden las citas, la consulta de asistencia y la programación didáctica. Las variantes probar-crud, probar-aula y probar-academico acotan el recorrido. El ensayo HTTPS usa un certificado efímero para 127.0.0.1, sin habilitar el registro. Este laboratorio entrega cuentas de demostración, incluida ADMIN. No debe exponerse directamente a Internet.

Para editar estilos usa ui/styles.scss y ui/login.scss. La generación requiere Sass 1.109.0 del entorno local, fijado en ui/package-lock.json. Los CSS generados se incluyen en el paquete. El navegador no necesita Sass. Para regenerarlos y reconstruir la aplicación usa

```bash
python3 -IB campus.py generar-css
python3 -IB campus.py estilos
python3 -IB campus.py compilar
```

Los documentos de docs/entrega y MIGRACION-TFG.md conservan contexto de cortes anteriores. Esta guía describe el arranque de este paquete. Las revisiones pendientes, el cierre docente, la gestión de usuarios, las pantallas definitivas y la autorización del alojamiento se verifican por separado. Uso de laboratorio privado.
