"""Ejecutar pruebas Java con una base PostgreSQL recién creada, sin usar datos de Campus."""
import os,tempfile,runpy,xml.etree.ElementTree as ET
from pathlib import Path
os.umask(0o077)
kit=Path(__file__).resolve().parent
lab=runpy.run_path(str(kit/'reusar.py'))
repo=Path(os.environ.get('MAVEN_REPO',Path.home()/'.m2/repository')).resolve()
env={k:os.environ[k] for k in ('JAVA_HOME','PATH','LANG','HOME') if k in os.environ}
temp=Path(tempfile.mkdtemp(dir=os.environ.get('EDUCAT_LAB_DIR','/var/tmp'),prefix='campus-suites-'))
env.update(TMPDIR=str(temp),JAVA_TOOL_OPTIONS='-Xmx448m -XX:ActiveProcessorCount=2')
jdbc=repo/'org/postgresql/postgresql/42.7.8/postgresql-42.7.8.jar'
with lab['postgres'](temp,'campus',env,jdbc) as (pg,_):
 for part in ('services/notifications','backend'):
  data=dict(env)
  if part=='backend':data.update(TEACHER_CLOCK_TEST_JDBC_URL=pg['DB_URL'],TEACHER_CLOCK_TEST_JDBC_USER=pg['DB_USERNAME'],TEACHER_CLOCK_TEST_JDBC_PASSWORD=pg['DB_PASSWORD'])
  lab['run'](['mvn','-B','-ntp','-o','-Dmaven.repo.local='+str(repo),'-f',part+'/pom.xml','test'],data)
  reports=[ET.parse(f).getroot() for f in (kit.parent/part/'target/surefire-reports').glob('TEST-*.xml')]
  counts={k:sum(int(r.attrib[k]) for r in reports) for k in ('tests','errors','failures','skipped')}
  print(part,counts,flush=True)
  if not counts['tests'] or any(counts[k] for k in ('errors','failures','skipped')):raise RuntimeError('Revisar los resultados de '+part)
