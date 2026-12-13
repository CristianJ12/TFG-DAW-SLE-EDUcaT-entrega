"""Lanzador local para el Campus de demostración en VPS48."""
from pathlib import Path
import os,subprocess,sys,shutil,argparse
base=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('accion',choices=['compilar','iniciar','comprobar','probar-https','probar-java','probar-ui','probar-aula','probar-crud','probar-prioridades','probar-academico','estilos','generar-css'])
parser.add_argument('--tutorias',action='store_true',help='Activar las citas sintéticas con dos cuentas de familia en la misma demo privada')
options=parser.parse_args()
a=options.accion
if options.tutorias and a not in ('iniciar','comprobar'):
 parser.error('--tutorias solo es compatible con iniciar y comprobar')
os.umask(0o077)
if os.geteuid()==0:raise SystemExit('Ejecutar como usuario ordinario')
tools=Path.home()/'migracion-msi/recepcion/V3-OPTIMIZACION-RECURSOS-VPS48-02/laboratorios-ext4/CIERRE-NOCTURNO-EDUCAT-08/herramientas'
node=Path.home()/'.gentle-shell/runtime/node-24.21.0/bin'
env={k:os.environ[k] for k in ('JAVA_HOME','PATH','LANG','HOME','MAVEN_REPO','EDUCAT_LAB_DIR') if k in os.environ}
if tools.is_dir():
 env['PATH']=os.pathsep.join(map(str,[node,tools/'microsoft-jdk/bin',tools/'apache-maven-3.9.9/bin',tools/'binroot/bin','/usr/bin','/bin']))
 env['JAVA_HOME']=str(tools/'microsoft-jdk')
 env.setdefault('MAVEN_REPO',str(tools/'maven-repo'))
env['TMPDIR']=env.get('EDUCAT_LAB_DIR','/var/tmp')
if a in ('estilos','generar-css','probar-ui'):
 if not (base/'ui/node_modules/sass').is_dir():
  env['NODE_PATH']=os.environ.get('NODE_PATH',str(Path.home()/'proyectos/Contabo_TFG-DAW-SLE-EDUcaT/ui/node_modules'))
 os.chdir(base)
 if a=='probar-ui':
  for folder in ('tests','sass-tests'):
   files=sorted((base/'ui'/folder).glob('*.test.cjs'))
   if not files:raise SystemExit('Sin pruebas en '+folder)
   subprocess.run(['node','--test','--test-concurrency=1',*files],env=env,check=True)
  sys.exit(0)
 os.execvpe('node',['node','ui/styles.cjs']+(['--check'] if a=='estilos' else []),env)
for tool in ('java','mvn','node','pg_ctl','initdb','postgres'):
 if not shutil.which(tool,path=env['PATH']):raise SystemExit('Falta en el entorno local '+tool)
target={'compilar':'compilar.py','probar-java':'suites.py'}.get(a,'reusar.py')
args={'probar-prioridades':['--caso','prioridades'],'probar-https':['--https-local','--comprobar'],'comprobar':['--comprobar'],'probar-crud':['--caso','crud'],'probar-aula':['--caso','aula']}.get(a,[])
if options.tutorias:args.append('--tutorias')
if a=='probar-academico':args=['--academico','--tutorias','--comprobar']
os.execve(sys.executable,[sys.executable,'-IB',str(base/'kit'/target),*args],env)
