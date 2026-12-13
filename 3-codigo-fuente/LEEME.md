# Código fuente

- `EDUcaT-Campus-V53-codigo-fuente.zip`: código fuente completo de la revisión entregada (V53, revisión `6c66a52235ede1d9500ccbb4bfe9c76b6023a892`). SHA-256 `40fdd18da06932fe220c675b5f4ef8d923ac3ddb31fa4db6655bc98efda34034`. Dentro, `SHA256SUMS` y `MANIFIESTO.json` permiten comprobar cada fichero. De esta distribución se han retirado dos documentos de trabajo que no forman parte de la aplicación; el resto es idéntico, byte a byte, a la revisión citada. Contiene el núcleo (`backend/`), el servicio de avisos (`services/notifications/`), la interfaz (`ui/`), las migraciones, los datos de demostración, las pruebas y la documentación técnica.
- `LIBRERIAS.md`: librerías necesarias con su versión exacta.
- `ejecutables/`: los dos servicios ya compilados, con todas sus librerías dentro, y la interfaz empaquetada. Permiten arrancar la aplicación sin compilar (véase `6-instalacion-y-uso/INSTALACION.md`, opción B).

| Ejecutable | Qué es |
|---|---|
| `educat-review-1.0.0.jar` | Núcleo: API, seguridad e interfaz. |
| `notifications-1.0.0.jar` | Servicio de avisos. |
| `index.html` | Interfaz empaquetada que sirve el núcleo. |

Por dónde empezar a leer el código: `backend/src/main/java/edu/educat/SecurityConfiguration.java` (acceso y permisos), `ApiController.java` (API principal), `StaffDirectory.java` (personal), `CampusMessages.java` (mensajes), `TeacherSchedule.java` (horario), `OutboxDispatcher.java` (envío de avisos) y, en el cliente, `ui/connected.js`, `ui/core.js` y `ui/modules/`.
