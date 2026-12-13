const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join, resolve} = require('node:path');
const {tmpdir} = require('node:os');
const {createHash} = require('node:crypto');
const {runInNewContext} = require('node:vm');
const load = require('../pd-sample.cjs');
const root = resolve(__dirname, '../..');
const sourceDir = 'ui/fixtures/pd-synthetic';
const artifacts = ['muestra-positiva.pdf', 'resultado.json', 'config-demo.json', 'informe-ejemplo.pdf'];
const filenames = ['manifiesto.json', ...artifacts];
const frozen = {
  'muestra-positiva.pdf':'9d23b5d8a9e15c264a2fb382e56aed26bc8c53e831ab4b20c0871193a69a54a9',
  'resultado.json':'fc8367994c6bf200aa412602af28f7f6146bbddcfff6ba19fcd9ba4fd7239f7c',
  'config-demo.json':'318c9f850cd989c80adaac247ce19c90689d21acce73ec799c1f21b446ebb3c2',
  'informe-ejemplo.pdf':'6199d9af48846b1272b7d58f6aae165286376cb6d3a70a03ac12f27e7cade732',
  'manifiesto.json':'261ea6945945fb3a6c4dc577b7536a45d23584942255b79ba0274d7d3f902b95'
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function copyFixture(t) {
  const scratch = fs.mkdtempSync(join(tmpdir(), 'educat-pd-sample-'));
  t.after(() => fs.rmSync(scratch, {recursive:true, force:true}));
  const target = join(scratch, sourceDir);
  fs.mkdirSync(target, {recursive:true});
  for (const name of filenames) fs.copyFileSync(join(root, sourceDir, name), join(target, name));
  return {scratch, target};
}

test('PD sample displays simulated precomputed evidence and downloads exact synthetic PDFs', t => {
  const {scratch, target} = copyFixture(t);
  assert.deepEqual(fs.readdirSync(join(root, sourceDir)).sort(), filenames.toSorted());
  const read = name => fs.readFileSync(join(target, name));
  for (const name of filenames) {
    const bytes = read(name);
    assert.equal(sha(bytes), frozen[name], name);
    if (name.endsWith('.json')) assert.equal(JSON.parse(bytes).notice, 'Ejemplo simulado y precalculado');
  }
  const artifact = {result:JSON.parse(read('resultado.json')), samplePdf:read('muestra-positiva.pdf').toString('base64'),
    reportPdf:read('informe-ejemplo.pdf').toString('base64')};
  const app = {pdSampleArtifact:artifact, esc:String};
  runInNewContext(fs.readFileSync(join(__dirname, '../modules/pd-sample.js'), 'utf8'), {window:{Edu:app}});
  const html = app.pdSample();
  for (const text of ['Ejemplo simulado y precalculado', 'no analiza archivos', 'Taller ficticio de sombras',
    'Pasa', 'Ajuste', 'No verificable', 'Dos encuentros', 'Sin evidencia inequívoca',
    'Corrección u orientación', 'Luciérnaga de Papel']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /type="file"|<form|Motor de la entrega nocturna/);
  const links = [...html.matchAll(/download="([^"]+)" href="data:application\/pdf;base64,([^"]+)"/g)];
  assert.deepEqual(links.map(([,name, data]) => [name, sha(Buffer.from(data, 'base64'))]), [
    ['muestra-positiva.pdf', frozen['muestra-positiva.pdf']],
    ['informe-pd-sintetico.pdf', frozen['informe-ejemplo.pdf']]
  ]);
  for (const [,, data] of links) {
    const pdf = Buffer.from(data, 'base64').toString('latin1');
    assert.match(pdf, /^%PDF-1\.4\n/);
    assert.match(pdf, /Ejemplo simulado y precalculado/);
    const xref = Number(pdf.match(/\nstartxref\n(\d+)\n%%EOF\n$/)?.[1]);
    const rows = pdf.slice(xref).split('\n');
    assert.deepEqual(rows.slice(0, 3), ['xref', '0 6', '0000000000 65535 f ']);
    rows.slice(3, 8).forEach((row, i) => {
      assert.match(row, /^\d{10} 00000 n $/);
      assert.ok(pdf.startsWith(`${i + 1} 0 obj\n`, Number(row.slice(0, 10))));
    });
    assert.equal(rows[8], 'trailer');
    const [,length, stream] = pdf.match(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/);
    assert.equal(stream.length, Number(length));
  }
  assert.deepEqual(load(scratch), artifact);
});

for (const name of filenames) {
  test(`the loader fails closed when ${name} is missing`, t => {
    const {scratch, target} = copyFixture(t);
    fs.unlinkSync(join(target, name));
    assert.throws(() => load(scratch), {code:'ENOENT', path:join(target, name)});
  });
}

for (const name of artifacts) {
  test(`the loader independently checks length and digest for ${name}`, t => {
    const {scratch, target} = copyFixture(t);
    const file = join(target, name);
    const bytes = fs.readFileSync(file);
    const check = {message:`PD synthetic artifact failed manifest check: ${name}`};
    const manifestFile = join(target, 'manifiesto.json');
    const original = fs.readFileSync(manifestFile);
    const manifest = JSON.parse(original);
    manifest[name].size += 1;
    fs.writeFileSync(manifestFile, JSON.stringify(manifest));
    assert.throws(() => load(scratch), check);
    fs.writeFileSync(manifestFile, original);
    bytes[0] ^= 1;
    fs.writeFileSync(file, bytes);
    assert.throws(() => load(scratch), check);
  });
}

for (const [field, change] of Object.entries({
  pdf_sha256: r => { r.pdf_sha256 = '0'.repeat(64); },
  schema: r => { r.schema = 'unknown'; },
  rule_version: r => { r.rule_version = 'unknown'; },
  min_sessions: r => { r.min_sessions += 1; },
  context: r => { r.context.centro = 'other'; }
})) {
  test(`the loader rejects mismatched ${field} even when the manifest matches`, t => {
    const {scratch, target} = copyFixture(t);
    const resultPath = join(target, 'resultado.json');
    const manifestPath = join(target, 'manifiesto.json');
    const result = JSON.parse(fs.readFileSync(resultPath));
    const manifest = JSON.parse(fs.readFileSync(manifestPath));
    change(result);
    const bytes = Buffer.from(JSON.stringify(result));
    fs.writeFileSync(resultPath, bytes);
    manifest['resultado.json'] = {size:bytes.length, sha256:sha(bytes)};
    fs.writeFileSync(manifestPath, JSON.stringify(manifest));
    assert.throws(() => load(scratch), {message:'PD synthetic result does not match the sample and configuration'});
  });
}
