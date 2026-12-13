'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const connected = process.argv.includes('--connected');
const brandLogin = connected && process.env.EDUCAT_LOGIN_1B === 'true';
const professorHome = connected && (brandLogin || process.env.EDUCAT_PROFESOR_A_LAB === 'true');
let profesorHead = '';
if (professorHome) {
  const sass = require('sass');
  for (const name of ['profesor-a', 'inicio-tutor']) {
    const [tokens, ...styles] = read('ui/entrada/' + name + '.scss').split('\n');
    const compiled = sass.compileString(tokens + '\n.' + name + ' {\n' + styles.join('\n') + '\n}', {
      loadPaths: [path.join(root, 'ui/entrada')]
    }).css;
    profesorHead += '<style>' + compiled + '</style>';
  }
}
const modules = ['ui/modules/academic.js', 'ui/modules/lms.js', 'ui/modules/family.js', 'ui/modules/erp.js', 'ui/modules/workspace.js', 'ui/modules/profile.js'];
const registration = connected && process.env.EDUCAT_REGISTRATION_SIMULATION === 'true';
const coverageDemo = process.argv.includes('--coverage-demo');
if (connected && coverageDemo) {
  console.error('--coverage-demo cannot be used with --connected.');
  process.exit(1);
}
const output = connected ? path.join(root, 'ui/dist/index.html') : path.join(root, 'design/educat-review/01-campus.html');
const scripts = ['ui/core.js', ...((connected || coverageDemo) ? ['ui/modules/coverage-demo.js'] : []), ...modules].map(read);
if (professorHome) {
  scripts.push(`window.Edu.profesorATemplate = ${JSON.stringify(read('ui/entrada/profesor-a.html'))};`,
    read('ui/entrada/profesor-a.js'),
    'window.Edu.inicioTutorTemplate = ' + JSON.stringify(read('ui/entrada/inicio-tutor.html')) + ';',
    read('ui/entrada/inicio-tutor.js'));
}
if (registration && !brandLogin) {
  // Extend only the anonymous connected login renderer in this lab artifact.
  const login = 'if (connectedMode) return connectedLogin();';
  if (scripts[0].split(login).length !== 2) throw new Error('Registration simulation login hook not found exactly once.');
  scripts[0] = scripts[0].replace(login, `if (connectedMode) {
    const markup = connectedLogin();
    if (location.protocol !== 'http:' || location.hostname !== '127.0.0.1') return markup;
    return markup.replace('</section>', '<p><a class="button secondary" href="/alta-simulacion/index.html">Registrarse</a> <span class="muted">Simulación de laboratorio</span></p></section>');
  }`);
}
if (connected) {
  // El cliente conectado registra la actualización de Demo al crear la portada.
  if (brandLogin) scripts.push(require('./entrada/compilar.cjs')());
  scripts.push(read('ui/modules/staff-directory.js'), read('ui/modules/messages.js'));
  const sample = require('./pd-sample.cjs')(root);
  scripts.push(`window.Edu.pdSampleArtifact = ${JSON.stringify(sample)};`,
    ...['ui/modules/attendance-p0.js', 'ui/modules/calendar-display.js', 'ui/modules/teacher-day.js', 'ui/modules/roll-call.js', 'ui/modules/class-continuity.js',
      ...(process.env.EDUCAT_CLASS_INCIDENTS_LAB === 'true' ? ['ui/modules/class-incidents.js'] : []),
      ...(process.env.EDUCAT_DEMO_SUBJECT_EDITOR === 'true' ? ['ui/modules/demo-subjects.js', 'ui/modules/practice-users.js'] : []),
      'ui/modules/class-close.js', 'ui/modules/pd-sample.js', 'ui/modules/pd-v1.js', 'ui/connected.js'].map(read));
}
if (brandLogin || (connected && process.env.EDUCAT_PASAR_LISTA_A_LAB === "true")) {
  const view = read('ui/entrada/pasar-lista-a.html').match(/<section class="card" aria-labelledby="pl-t">[\s\S]*?<\/section>/)?.[0];
  if (!view) throw new Error('Falta el bloque aprobado de Pasar lista A.');
  scripts.push(`window.Edu.pasarListaTemplate = ${JSON.stringify(view)};`, read('ui/entrada/pasar-lista-a.js'));
}
let brandHead = '';
if (brandLogin) {
  const asset = (file, type) => `data:${type};base64,${fs.readFileSync(path.join(root, 'ui/assets', file)).toString('base64')}`;
  const font = asset('dm-sans.woff2', 'font/woff2');
  brandHead = `<link rel="icon" type="image/svg+xml" href="${asset('educat-1b-favicon.svg', 'image/svg+xml')}">`;
  brandHead += `<style>/*\n${read('ui/assets/dm-sans-OFL.txt')}\n*/\n@font-face{font-family:"EDUcaT DM Sans";font-weight:400 700;font-display:swap;src:url("${font}") format("woff2")}\n${read('ui/login.css')}</style>`;
  if (registration) scripts.push(
    "if (location.protocol === 'http:' && location.hostname === '127.0.0.1') window.Edu.registrationCandidate = '/alta-simulacion/index.html';"
  );
  brandHead += '<style>' + require('sass').compile(path.join(root,'ui/entrada/demo-settings.scss')).css + '</style>';
  scripts.push(read('ui/modules/login-1b.js'), read('ui/modules/demo-settings.js'));
}
if (brandLogin || (connected && process.env.EDUCAT_PASAR_LISTA_A_LAB === "true")) {
  const sass = require('sass');
  const source = read('ui/entrada/pasar-lista-a.scss').split('\n');
  const tokens = source.shift();
  const style = sass.compileString(tokens + '\n.pasar-lista-a {\n' + source.join('\n') + '\n}', {
    loadPaths: [path.join(root, 'ui/entrada')]
  }).css;
  brandHead += '<style>' + style + '</style>';
}
if (brandLogin) {
  const css = require('sass').compile(path.join(root, 'ui/entrada/mensajes-a.scss')).css;
  brandHead += '<style>' + css + '</style>';
  scripts.push('window.Edu.messageTemplate = ' + JSON.stringify(read('ui/entrada/mensajes-a.html')) + ';',
    read('ui/entrada/mensajes-a.js'));
}
if (brandLogin) {
  const views = [
    ['loader-b'], ['dia-b','dayTemplate'], ['durante-c','duringTemplate'], ['terminar-b','finishTemplate'],
    ['espacio-a','espacioATemplate'], ['mis-incidencias','misIncidenciasTemplate'], ['perfil-b']
  ];
  scripts.push(read('ui/modules/horario-a.js'), read('ui/modules/fichaje-b.js'), read('ui/entrada/libro.js'));
  for (const [name,template] of views) {
    const base = 'ui/entrada/' + name;
    brandHead += '<style>' + require('sass').compile(path.join(root,base+'.scss')).css + '</style>';
    if (template) scripts.push('window.Edu.'+template+' = '+JSON.stringify(read(base+'.html'))+';');
    if (name !== 'perfil-b') scripts.push(read(base+'.js'));
  }
}
const bundle = scripts.join('\n\n') + `\nwindow.Edu.start(${connected ? 'true' : 'false'});`;
const html = `<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#f5f6fa"><title>EDUcaT · Campus ${connected ? 'conectado' : 'de demostración'}</title><style>\n${read('ui/styles.css')}\n</style></head><body><div data-app></div><script>\n${bundle.replace(/<\/(script)/gi, '<\\/$1')}\n</script></body></html>\n`;
if (coverageDemo) {
  process.stdout.write(html);
} else {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const head = brandHead + profesorHead;
  fs.writeFileSync(output, head ? html.replace('</head>', () => head + '</head>') : html);
  console.log(`Built ${path.relative(root, output)}`);
}
