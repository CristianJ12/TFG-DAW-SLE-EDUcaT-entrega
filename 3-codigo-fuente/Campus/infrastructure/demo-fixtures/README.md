# Arranque de la demo sintética de Campus

Ejecuta estos pasos desde una copia limpia del commit que vas a verificar. Usa un proyecto Compose y volúmenes desechables distintos de cualquier instancia que esté en uso. Comprueba que el puerto de loopback está libre y registra el commit y el árbol del checkout.

```bash
set -eu
umask 077
demo_dir=$(mktemp -d)
demo_env="$demo_dir/compose.env"
cat > "$demo_env" <<EOF
CORE_DB_USERNAME=core_fixture
CORE_DB_PASSWORD=$(openssl rand -hex 32)
NOTIFICATIONS_DB_NAME=notifications_fixture
NOTIFICATIONS_DB_USERNAME=notifications_fixture
NOTIFICATIONS_DB_PASSWORD=$(openssl rand -hex 32)
SERVICE_TOKEN=$(openssl rand -hex 32)
EDUCAT_CORE_DB_NAME=educat_demo_qa01
EDUCAT_BACKEND_BIND_PORT=18093
EDUCAT_DEVELOPMENT_LOGIN=true
EDUCAT_SYNTHETIC_CALENDAR=true
EDUCAT_TEACHER_CLOCK_DEMO=true
EDUCAT_ACADEMIC_DEMO_ENABLED=true
EDUCAT_PD_V1_DEMO=false
EOF
node ui/build.cjs --connected
docker compose --env-file "$demo_env" -f infrastructure/compose.yaml -p sle-educat-campus-qa01 config --quiet
docker compose --env-file "$demo_env" -f infrastructure/compose.yaml -p sle-educat-campus-qa01 up --build --wait --wait-timeout 240
curl -fsS http://127.0.0.1:18093/health
```

`EDUCAT_TEACHER_CLOCK_DEMO` (por defecto `false`) habilita solo en este laboratorio el fichaje sintético conectado `/api/teacher-clock/demo` (cuenta docente demo `u-teacher`, además de `EDUCAT_DEVELOPMENT_LOGIN` y `EDUCAT_SYNTHETIC_CALENDAR`). Sin el flag el endpoint responde 404 y la UI no muestra controles. No cambia autenticación, roles, CORS ni exposición pública; las marcas viven en la tabla desechable `teacher_clock_demo` (Flyway V4).

Consulta las [pruebas D04](academic/CAMPUS-D04-01.md) y el [recorrido PD](../../backend/PD-V1.md). Carga sus semillas explícitas solo después de comprobar el historial Flyway del núcleo. Empieza PD con su flag apagado y conserva sus datos al recrear el backend con el flag encendido para la fase siguiente.

Para ensayar en paralelo con una vista ya abierta, usa otro nombre de proyecto, otro nombre de base desechable y el puerto de loopback 18094, si está libre. Pasa esa misma URL a los dos runners.

Guarda en el recibo el SHA, las huellas de migraciones y del HTML, la salida de los recorridos y la restauración de la base desechable. El archivo de variables se guarda fuera del repositorio y no se adjunta al recibo.
