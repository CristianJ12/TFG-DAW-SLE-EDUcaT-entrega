'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const root = path.join(__dirname, '../..');
const route = '/alta-simulacion/index.html';

function build(setting, args = ['--connected'], classIncidentsLab) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'educat-registration-build-'));
  try {
    for (const entry of ['build.cjs', 'pd-sample.cjs', 'core.js', 'connected.js', 'styles.css', 'modules']) {
      fs.cpSync(path.join(root, 'ui', entry), path.join(temp, 'ui', entry), { recursive: true });
    }
    const fixture = 'ui/fixtures/pd-synthetic';
    const names = ['config-demo.json', 'informe-ejemplo.pdf', 'manifiesto.json', 'muestra-positiva.pdf', 'resultado.json'];
    const target = path.join(temp, fixture);
    fs.mkdirSync(target, { recursive: true });
    for (const name of names) {
      fs.copyFileSync(path.join(root, fixture, name), path.join(target, name));
    }
    const env = { ...process.env };
    delete env.EDUCAT_REGISTRATION_SIMULATION;
    delete env.EDUCAT_CLASS_INCIDENTS_LAB;
    if (classIncidentsLab !== undefined) env.EDUCAT_CLASS_INCIDENTS_LAB = classIncidentsLab;
    if (setting !== undefined) env.EDUCAT_REGISTRATION_SIMULATION = setting;
    const run = spawnSync(process.execPath, ['ui/build.cjs', ...args], { cwd: temp, env, encoding: 'utf8' });
    if (run.error) throw run.error;
    const index = path.join(temp, 'ui/dist/index.html');
    return { exit: run.status, stdout: run.stdout, stderr: run.stderr,
      html: fs.existsSync(index) ? fs.readFileSync(index, 'utf8') : '' };
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}
module.exports = { build, route };

if (require.main === module) {
  function connected(setting) {
    const { html, ...result } = build(setting);
    assert.deepEqual(result, { exit: 0, stdout: 'Built ui/dist/index.html\n', stderr: '' });
    return html;
  }

  test('connected registration is off by default and requires exact opt-in', () => {
    const normal = connected(undefined);
    assert.ok(!normal.includes(route));
    assert.equal(normal.split('app.rollCall = { create,').length, 2);
    assert.equal(normal.split('app.classContinuity = { render };').length, 2);
    assert.match(normal, /Ejemplo simulado y precalculado/);
    assert.match(normal, /Taller ficticio de sombras/);
    assert.equal(connected('TRUE'), normal);
  });

  test('connected opt-in assembles exactly one registration destination', () => {
    const html = connected('true');
    assert.equal(html.split(route).length, 2);
    assert.match(html, /Registrarse/);
  });

  test('class drafts are included only in the explicitly enabled connected lab artifact', () => {
    const normal = build(undefined);
    const lab = build(undefined, ['--connected'], 'true');
    const { html, ...result } = lab;
    assert.deepEqual(result, { exit: 0, stdout: 'Built ui/dist/index.html\n', stderr: '' });
    assert.equal(html.split('app.classIncidents = { create, disruptionCommand, incidentCommand };').length, 2);
    assert.equal(html.split('academic-student-incident-draft').length, 2);
    assert.equal(html.split('academic-class-disruption-draft').length, 2);
    assert.match(html, /Borrador privado guardado · no publicado/);
    assert.doesNotMatch(normal.html, /app\.classIncidents =|academic-class-disruption-draft|academic-student-incident-draft|Borrador privado guardado/);
    assert.deepEqual(build(undefined, ['--connected'], 'TRUE'), normal);
    assert.deepEqual(build(undefined, ['--coverage-demo'], 'true'), build(undefined, ['--coverage-demo']));
  });

  test('coverage artifact is unchanged by the registration flag', () => {
    const baseline = build(undefined, ['--coverage-demo']);
    assert.equal(baseline.exit, 0);
    assert.equal(baseline.stderr, '');
    assert.match(baseline.stdout, /^<!doctype html>/);
    assert.doesNotMatch(baseline.stdout, /app\.(rollCall|classContinuity) =/);
    assert.deepEqual(build('true', ['--coverage-demo']), baseline);
  });
}
