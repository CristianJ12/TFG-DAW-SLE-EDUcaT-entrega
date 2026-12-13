const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { test } = require('node:test');

const ui = resolve(__dirname, '..');
const scss = '$gap: 17px;\n.sample { padding: $gap; }\n';
const css = '.sample{padding:17px}\n';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'educat-sass-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const entry = join(ui, 'styles.cjs');
  if (existsSync(entry)) copyFileSync(entry, join(dir, 'styles.cjs'));
  writeFileSync(join(dir, 'styles.scss'), scss);
  return {
    scssPath: join(dir, 'styles.scss'),
    cssPath: join(dir, 'styles.css'),
    run: (...args) => spawnSync(process.execPath, [join(dir, 'styles.cjs'), ...args], {
      cwd: tmpdir(),
      encoding: 'utf8',
      env: { ...process.env, NODE_PATH: process.env.NODE_PATH || join(ui, 'node_modules') },
    }),
  };
}

function assertResult(result, status, stdout, stderr) {
  assert.ifError(result.error);
  assert.deepEqual([result.status, result.stdout, result.stderr], [status, stdout, stderr]);
}

test('regenerates standalone CSS from SCSS without editing the source', (t) => {
  const files = fixture(t);
  writeFileSync(join(files.scssPath,'../login.scss'), scss);
  writeFileSync(files.cssPath, '.stale{}\n');
  assertResult(files.run(), 0, 'Generated ui/styles.css.\nGenerated ui/login.css.\n', '');
  assert.equal(readFileSync(join(files.scssPath,'../login.css'), 'utf8'), css);
  assert.equal(readFileSync(files.cssPath, 'utf8'), css);
  assert.equal(readFileSync(files.scssPath, 'utf8'), scss);
});

test('reports stale CSS without changing either file and accepts current CSS', (t) => {
  const files = fixture(t);
  const login = join(files.scssPath,'../login.css');
  writeFileSync(join(files.scssPath,'../login.scss'), scss);
  writeFileSync(login,css);
  const stale = '.sample{padding:2px}\n';
  writeFileSync(files.cssPath, stale);
  assertResult(files.run('--check'), 1, 'Sass output is up to date.\n', 'Sass output is stale. Run npm --prefix ui run styles:build.\n');
  assert.equal(readFileSync(files.cssPath, 'utf8'), stale);
  assert.equal(readFileSync(files.scssPath, 'utf8'), scss);

  writeFileSync(files.cssPath, css);
  assertResult(files.run('--check'), 0, 'Sass output is up to date.\n'.repeat(2), '');
  writeFileSync(login,stale);
  assertResult(files.run('--check'), 1, 'Sass output is up to date.\n', 'Sass output is stale. Run npm --prefix ui run styles:build.\n');
  assert.equal(readFileSync(login,'utf8'),stale);
  assert.equal(readFileSync(files.cssPath, 'utf8'), css);
  assert.equal(readFileSync(files.scssPath, 'utf8'), scss);
});
