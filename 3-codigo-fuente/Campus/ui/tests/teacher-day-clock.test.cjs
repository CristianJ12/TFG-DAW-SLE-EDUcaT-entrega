'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');

// Reopen Node's actual file-backed Web Storage in separate processes, as a browser reload would.
const modulePath = join(__dirname, '../modules/teacher-day.js');
const scenario = `
const fs = require('node:fs');
const vm = require('node:vm');
const [source, action, scope, timestamp] = process.argv.slice(1);
const actor = { id: scope === 'other' ? 'u-tutor' : 'u-teacher', role: 'teacher', group: '3A', name: 'Demo' };
const app = { user: () => actor, esc: String, state: {}, today: '2026-11-09' };
const options = { synthetic: scope !== 'real', clock: true };
const window = { Edu: app, localStorage, navigator };
class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [timestamp])); } }
vm.runInNewContext(fs.readFileSync(source, 'utf8'), { window, Date: FixedDate });
(async () => {
  let result;
  if (action === 'render') result = app.teacherDay.render(options);
  else if (action === 'double-in') result = await Promise.all(['in', 'in'].map(value => app.teacherDay.markClock(value, options)));
  else result = await app.teacherDay.markClock(action, options);
  process.stdout.write(JSON.stringify({ result, entries: Object.keys(localStorage).map(key => localStorage.getItem(key)) }));
})().catch(error => { console.error(error); process.exitCode = 1; });
`;

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'educat-clock-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return (action, hour, scope = 'demo') => {
    const child = spawnSync(process.execPath, ['--experimental-webstorage', `--localstorage-file=${join(directory, 'storage.sqlite')}`, '-e', scenario,
      modulePath, action, scope, `2026-11-09T${hour}:00:00.000Z`], { encoding: 'utf8', env: { ...process.env, NODE_NO_WARNINGS: '1' } });
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stderr, '');
    return JSON.parse(child.stdout);
  };
}

test('marks once in order and reopens the saved timestamps without overwriting on repeats', t => {
  const run = fixture(t);
  assert.deepEqual(run('out', '08'), { result: { code: 'entry-required' }, entries: [] });
  assert.match(run('render', '08').result, /Registrar entrada/);
  const entered = run('double-in', '09');
  assert.deepEqual(entered.result.map(value => value.code).sort(), ['saved', 'unchanged']);
  assert.equal(run('in', '10').result.code, 'unchanged');
  assert.deepEqual(run('in', '10').entries, entered.entries);
  const open = run('render', '11').result;
  assert.match(open, /2026-11-09T09:00:00.000Z/);
  assert.match(open, /Registrar salida/);
  const closed = run('out', '17');
  assert.equal(closed.result.code, 'saved');
  assert.deepEqual(run('out', '18'), { result: { code: 'unchanged' }, entries: closed.entries });
  assert.deepEqual(JSON.parse(closed.entries[0]), { entry: '2026-11-09T09:00:00.000Z', exit: '2026-11-09T17:00:00.000Z' });
  assert.doesNotMatch(run('render', '18').result, /Registrar (entrada|salida)/);
});

test('rejects non-demo, wrong actor and invalid actions before any write', t => {
  const run = fixture(t);
  assert.deepEqual(run('in', '08', 'real'), { result: { code: 'forbidden' }, entries: [] });
  assert.deepEqual(run('in', '08', 'other'), { result: { code: 'forbidden' }, entries: [] });
  assert.deepEqual(run('replace', '08'), { result: { code: 'invalid' }, entries: [] });
});
