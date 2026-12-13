"""Laboratorio reproducible de EDUcaT para Linux. Solo loopback y bases sintéticas nuevas."""
import argparse
import contextlib
import json
import os
from pathlib import Path
import secrets
import shutil
import signal
import socket
import subprocess
import tempfile
import time
from urllib.request import build_opener, ProxyHandler

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
HTTP = build_opener(ProxyHandler({}))


def run(command, environment, **extra):
    subprocess.run(command, cwd=PROJECT, env=environment, check=True, **extra)


def available_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return str(sock.getsockname()[1])


@contextlib.contextmanager
def postgres(folder, name, environment, jdbc):
    port = available_port()
    database = "educat_demo_" + name
    data = folder / name
    password = secrets.token_urlsafe(34)
    local = dict(environment, DB_USERNAME="demo_" + name, DB_PASSWORD=password,
                 DB_URL=f"jdbc:postgresql://127.0.0.1:{port}/{database}")
    run(["initdb", "-D", data, "-U", local["DB_USERNAME"], "--no-locale", "-E", "UTF8",
         "--auth=scram-sha-256", "--pwfile=/dev/stdin"], environment, input=password + "\n",
        text=True, stdout=subprocess.DEVNULL)
    control = ["pg_ctl", "-D", data, "-w"]
    settings = f"-h 127.0.0.1 -p {port} -c unix_socket_directories= -c shared_buffers=16MB -c max_connections=35"
    run(control + ["-l", folder / (name + "-pg.log"), "-o", settings, "start"], environment)
    try:
        helper = ["java", "-cp", jdbc, HERE / "BasesDemo.java", port, database]
        run(helper + ["crear"], local)
        yield local, helper
    finally:
        run(control + ["-m", "fast", "stop"], environment)


@contextlib.contextmanager
def service(folder, jar, environment, options=(), secure=None):
    port = available_port()
    url = ("https" if secure else "http")+f"://127.0.0.1:{port}"
    log = folder / (jar.stem + ".log")
    with log.open("wb") as stream:
        process = subprocess.Popen(
            ["java", "-Xmx320m", "-XX:ActiveProcessorCount=2", "-jar", jar,
             "--server.address=127.0.0.1", "--server.port=" + port, *options],
            cwd=PROJECT, env=environment, stdout=stream, stderr=subprocess.STDOUT,
            start_new_session=True)
        try:
            deadline = time.monotonic() + 240
            while process.poll() is None and time.monotonic() < deadline:
                try:
                    with (secure or HTTP).open(url + "/health", timeout=2) as response:
                        if json.load(response)["status"].lower() in {"ok","up"}:
                            break
                except OSError:
                    pass
                time.sleep(0.5)
            else:
                raise RuntimeError(f"No se alcanzó el estado disponible. Revisar {log}")
            yield url, process
        finally:
            if process.poll() is None:
                process.terminate()
            process.wait(timeout=45)


def main():
    import fcntl, hashlib, ssl
    from urllib.request import HTTPSHandler
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--comprobar',action='store_true',help='Ejecutar pruebas y cerrar')
    parser.add_argument('--caso',choices=('dia','deberes','clase-real','admin-demo','acceso','crud','aula','prioridades','jornada','jornada-variable','mensajes','personal','entrega',
                                        'av01-cobertura','av01-planificador','av02-sesiones'))
    parser.add_argument('--https-local',action='store_true',help='Ensayar TLS en 127.0.0.1 con un certificado de prueba')
    parser.add_argument('--tutorias',action='store_true')
    parser.add_argument('--academico',action='store_true')
    args=parser.parse_args()
    if args.tutorias and (args.https_local or args.caso):parser.error('Usar la demo local completa para las tutorías')
    if os.geteuid()==0:raise SystemExit('Ejecutar como usuario ordinario')
    os.umask(0o077)
    lock=Path('/var/tmp')/('educat-campus-unico-'+str(os.getuid()))
    lock.mkdir(exist_ok=True,mode=0o700)
    if lock.is_symlink() or lock.stat().st_uid!=os.getuid() or lock.stat().st_mode & 0o077:raise SystemExit('Directorio de bloqueo no válido')
    handle=(lock/'turno').open('a')
    try:fcntl.flock(handle,fcntl.LOCK_EX|fcntl.LOCK_NB)
    except BlockingIOError:raise SystemExit('Ya hay una demostración en ejecución')
    start=time.monotonic()
    html=PROJECT/'ui/dist/index.html'
    corejar=PROJECT/'backend/target/educat-review-1.0.0.jar'
    notesjar=PROJECT/'services/notifications/target/notifications-1.0.0.jar'
    jdbc=Path(os.environ.get('MAVEN_REPO',Path.home()/'.m2/repository'))/'org/postgresql/postgresql/42.7.8/postgresql-42.7.8.jar'
    for f in (html,corejar,notesjar,jdbc):
        if not f.is_file():raise SystemExit('Falta '+str(f))
    if not subprocess.check_output(['postgres','--version'],text=True).split()[-1].startswith('16.'):raise SystemExit('Se necesita PostgreSQL 16')
    temp=Path(tempfile.mkdtemp(prefix='educat-sesion-',dir=os.environ.get('EDUCAT_LAB_DIR','/var/tmp')))
    print('Sesión privada',temp,flush=True)
    env={k:os.environ[k] for k in ('JAVA_HOME','PATH','LANG','HOME') if k in os.environ}
    env.update(TMPDIR=str(temp),JAVA_TOOL_OPTIONS='-Xmx448m -XX:ActiveProcessorCount=2')
    token=secrets.token_urlsafe(48)
    with contextlib.ExitStack() as stack:
        notes,nsql=stack.enter_context(postgres(temp,'avisos',env,jdbc))
        core,csql=stack.enter_context(postgres(temp,'campus',env,jdbc))
        nurl,nproc=stack.enter_context(service(temp,notesjar,dict(notes,SERVICE_TOKEN=token)))
        run(nsql+['verificar'],notes)
        # Acceso privado a la configuración en esta base efímera. No forma parte de los perfiles públicos.
        admin_key=secrets.token_urlsafe(32)
        key_file=temp/'admin-campus.key'
        key_file.write_text(admin_key+'\n')
        key_file.chmod(0o600)
        print('Administración de Demo · usuario admin-campus · clave privada en',key_file,flush=True)
        config=dict(core,EDUCAT_DEMO_ADMIN_KEY=admin_key,SERVICE_TOKEN=token,NOTIFICATIONS_URL=nurl,EDUCAT_DEVELOPMENT_LOGIN='true',
          EDUCAT_TEACHER_CLOCK_DEMO='true',EDUCAT_ACADEMIC_DEMO_ENABLED='true',EDUCAT_PD_V1_DEMO='true',
          EDUCAT_SYNTHETIC_CALENDAR='true',EDUCAT_SYNTHETIC_TIMETABLE_PREVIEW='true',
          EDUCAT_REGISTRATION_SIMULATION='false' if args.https_local else 'true')
        opts=['--spring.web.resources.static-locations='+html.parent.as_uri()+'/,classpath:/static/',
          '--server.forward-headers-strategy=none','--spring.profiles.active=demo-subject-editor',
          '--educat.synthetic-appointments='+str(args.tutorias).lower()]
        secure=None
        if args.https_local:
            certdir=Path(stack.enter_context(tempfile.TemporaryDirectory(dir=temp)))
            key=certdir/'prueba.p12'
            pem=certdir/'prueba.pem'
            tls=dict(env,CLAVE_LOCAL=secrets.token_urlsafe(30))
            store=['-alias','localhost','-keystore',key,'-storetype','PKCS12','-storepass:env','CLAVE_LOCAL']
            run(['keytool','-genkeypair','-keyalg','RSA','-keysize','2048','-dname','CN=localhost','-validity','1','-ext','SAN=ip:127.0.0.1,dns:localhost',*store],tls)
            run(['keytool','-exportcert','-rfc','-file',pem,*store],tls)
            from urllib.request import HTTPCookieProcessor
            secure=build_opener(ProxyHandler({}),HTTPCookieProcessor(),HTTPSHandler(context=ssl.create_default_context(cafile=str(pem))))
            config.update(SERVER_SSL_ENABLED='true',SERVER_SSL_KEY_STORE=key.as_uri(),SERVER_SSL_KEY_STORE_TYPE='PKCS12',
              SERVER_SSL_KEY_STORE_PASSWORD=tls['CLAVE_LOCAL'],SERVER_SERVLET_SESSION_COOKIE_SECURE='true')
        url,proc=stack.enter_context(service(temp,corejar,config,opts,secure))
        run(csql+['verificar'],core)
        if args.tutorias:run(csql+['programacion'],core)
        http=secure or HTTP
        with http.open(url+'/',timeout=10) as res:
            if res.read()!=html.read_bytes():raise RuntimeError('HTML distinto al compilado')
        print('Campus local',url,'HTML',hashlib.sha256(html.read_bytes()).hexdigest(),'inicio s',round(time.monotonic()-start,1),flush=True)
        if secure:
            from urllib.error import HTTPError
            with http.open(url+'/api/auth/csrf',timeout=10) as res:
                cookies=res.headers.get_all('Set-Cookie') or []
                if not any(all(k in c.lower() for k in ('secure','httponly','samesite=strict')) for c in cookies):raise RuntimeError('Cookie de sesión sin garantías')
            for path in ['/api/bootstrap','/alta-simulacion/index.html']:
                try:http.open(url+path,timeout=10)
                except HTTPError as e:
                    if e.code not in (401,403):raise
                else:raise RuntimeError('Ruta inesperadamente accesible '+path)
            print('PASS HTTPS local, certificado de la sesión, cookie Secure HttpOnly SameSite Strict, bootstrap protegido y registro simulado cerrado',flush=True)
            if args.comprobar:
                from urllib.request import Request
                from urllib.parse import urlencode
                def send(path,fields):
                    with http.open(url+'/api/auth/csrf',timeout=10) as res:csrf=json.load(res)
                    req=Request(url+'/api/auth/'+path,data=urlencode(fields).encode(),headers={csrf['headerName']:csrf['token']})
                    with http.open(req,timeout=15) as res:
                        if res.status not in (200,204):raise RuntimeError('Fallo de sesión HTTPS')
                with http.open(url+'/api/auth/demo',timeout=10) as res:demo=json.load(res)
                send('login',dict(username='prof_normal',password=demo['password']))
                with http.open(url+'/api/bootstrap',timeout=10) as res:
                    if json.load(res)['user']['role']!='teacher':raise RuntimeError('Perfil incorrecto')
                send('logout',{})
                try:http.open(url+'/api/bootstrap',timeout=10)
                except HTTPError as e:
                    if e.code!=401:raise
                else:raise RuntimeError('Se mantuvo la sesión')
                print('PASS HTTPS local, profesor sintético, sesión, CSRF, salida y 401',flush=True)
        if (args.comprobar or args.caso) and not secure:
            tests=dict(env,EVIDENCIAS=str(temp),C0_EVIDENCIA=str(temp/'crud.png'),
                       EDUCAT_REGISTRATION_SIMULATION='true')
            cases=[args.caso] if args.caso else ['entrada','acceso','crud','aula']
            if args.caso in ('jornada-variable','av01-planificador'):
                # La cuenta directiva de muestra prepara las altas. Las clases se prueban sin acceso de demo.
                normal=temp/'nominal'
                normal.mkdir()
                nominal=dict(core,SERVICE_TOKEN=token,NOTIFICATIONS_URL=nurl,EDUCAT_DEVELOPMENT_LOGIN='false',
                             EDUCAT_TEACHER_CLOCK_DEMO='false',EDUCAT_ACADEMIC_DEMO_ENABLED='false',
                             EDUCAT_SYNTHETIC_CALENDAR='false',EDUCAT_SYNTHETIC_TIMETABLE_PREVIEW='false')
                address,_=stack.enter_context(service(normal,corejar,nominal,opts))
                tests.update(DB_USERNAME=core['DB_USERNAME'], DB_PASSWORD=core['DB_PASSWORD'],
                             DB_URL=core['DB_URL'], JORNADA_JDBC=str(jdbc), JORNADA_ORIGIN=address)
            if args.caso=='prioridades':cases=['prioridades','crud']
            if args.caso=='entrega':cases=['entrada','acceso','mensajes','jornada','personal']
            if args.tutorias:
                tests['EDUCAT_PRUEBA_TUTORIAS']='1'
                if args.academico:cases=['aula']
                cases.extend(['tutorias','familia','programacion'])
            for case in cases:
                run(['node',HERE/(case+'.cjs'),url],tests,timeout=450)
                if case=='crud':
                    run(csql+['comprobar-crud'],core)
        elif not args.comprobar:
            import select, sys
            interactive=sys.stdin.isatty()
            print('Ctrl+C para cerrar la demostración',flush=True)
            if interactive:print('Intro para ver asignaturas 401 y 970025 y recibos de práctica en PostgreSQL',flush=True)
            while nproc.poll() is None and proc.poll() is None:
                if not interactive:
                    time.sleep(2)
                elif select.select([sys.stdin],[],[],2)[0]:
                    if not sys.stdin.readline():break
                    run(csql+['defensa'],core)
            if nproc.poll() is None and proc.poll() is None:return
            raise RuntimeError('Servicio interrumpido')
    print('Sesión cerrada, segundos',round(time.monotonic()-start,1),flush=True)

if __name__=='__main__':
    signal.signal(signal.SIGTERM,signal.default_int_handler)
    try:main()
    except KeyboardInterrupt:print('Demostración cerrada')
