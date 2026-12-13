"""Genera dos JAR y la UI conectada con el repositorio local de Maven."""
from pathlib import Path
import os,subprocess,sys,hashlib
os.umask(0o077)
root=Path(__file__).resolve().parents[1]
os.chdir(root)
repo=Path(os.environ.get('MAVEN_REPO',Path.home()/'.m2/repository')).resolve()
env={k:os.environ[k] for k in ('JAVA_HOME','PATH','HOME','TMPDIR','LANG') if k in os.environ}
env.update(JAVA_TOOL_OPTIONS='-XX:ActiveProcessorCount=2 -Xmx448m',EDUCAT_LOGIN_1B='true',EDUCAT_REGISTRATION_SIMULATION='true',EDUCAT_CLASS_INCIDENTS_LAB='true',EDUCAT_DEMO_SUBJECT_EDITOR='true')
subprocess.run(['node','ui/build.cjs','--connected'],check=True,env=env)
for part in ['services/notifications','backend']:
 subprocess.run(['mvn','-o','-ntp','-B','-Dmaven.repo.local='+str(repo),'-f',part+'/pom.xml','-DskipTests','package'],check=True,env=env)
for f in ['ui/dist/index.html','services/notifications/target/notifications-1.0.0.jar','backend/target/educat-review-1.0.0.jar']:
 print(hashlib.sha256(Path(f).read_bytes()).hexdigest(),f)
