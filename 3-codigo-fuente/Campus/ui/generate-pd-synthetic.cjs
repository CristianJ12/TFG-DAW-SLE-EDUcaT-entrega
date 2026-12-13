'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const dir = path.join(__dirname, 'fixtures', 'pd-synthetic');
const notice = 'Ejemplo simulado y precalculado';
const context = {
  curso: 'Nivel ficticio Bruma',
  materia: 'Taller ficticio de sombras',
  centro: 'Centro ficticio Luciérnaga de Papel',
  grupo: 'Grupo ficticio Prisma'
};
const rule = {version:'SOMBRAS-1', min_sessions:2};
const findings = [
  {unit:'Siluetas móviles', status:'pasa', rule:'Indicar dos encuentros como mínimo', page:1,
    evidence:'Dos encuentros: trazar una silueta y mover la luz.', guidance:'Conservar el reparto de los encuentros.'},
  {unit:'Teatro de recortes', status:'ajuste', rule:'Indicar dos encuentros como mínimo', page:1,
    evidence:'Un encuentro: montar el escenario de papel.', guidance:'Reservar otro encuentro para ensayar.'},
  {unit:'Sombras cruzadas', status:'no_verificable', rule:'Indicar dos encuentros como mínimo', page:1,
    evidence:null, guidance:'Anotar cuántos encuentros están previstos.'}
];

// One page, PDF standard font (no font file), explicit byte lengths and xref offsets.
function pdf(lines) {
  const literal = text => text.replace(/[\\()]/g, '\\$&');
  const stream = ['BT', '/F1 12 Tf', '17 TL', '48 784 Td',
    ...lines.map(line => `(${literal(line)}) Tj T*`), 'ET', ''].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}endstream`
  ];
  // A binary comment also prevents text-mode Git conversion of xref rows.
  let body = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\x00\n';
  const offsets = objects.map((object, i) => {
    const offset = Buffer.byteLength(body, 'latin1');
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(body, 'latin1');
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  return Buffer.from(`${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`, 'latin1');
}

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const sample = pdf([
  notice, 'Plan ficticio: luces sobre papel', '', ...Object.values(context), '',
  ...findings.flatMap(item => [item.unit, item.evidence ?? 'Probar dos fuentes de luz y comentar el efecto.', ''])
]);
const result = {notice, schema:'pd-lab-1', pdf_sha256:hash(sample), context,
  rule_version:rule.version, min_sessions:rule.min_sessions, findings};
const labels = {pasa:'Pasa', ajuste:'Ajuste', no_verificable:'No verificable'};
const report = pdf([
  notice, 'Informe ilustrativo: luces sobre papel',
  'Hallazgos redactados a mano; no se ejecutó ningún extractor.', '', ...Object.values(context), '',
  `Regla ficticia ${rule.version}: mínimo de ${rule.min_sessions} encuentros.`, '',
  ...findings.flatMap(item => [`${labels[item.status]}: ${item.unit}`, item.guidance, '']),
  'SHA-256 de la muestra:', result.pdf_sha256
]);
const files = {
  'muestra-positiva.pdf':sample,
  'resultado.json':json(result),
  'config-demo.json':json({notice, context, rule}),
  'informe-ejemplo.pdf':report
};
files['manifiesto.json'] = json({notice, ...Object.fromEntries(Object.entries(files).map(([name, bytes]) =>
  [name, {size:bytes.length, sha256:hash(bytes)}]))});

const args = process.argv.slice(2);
if (args.length === 0) {
  fs.mkdirSync(dir, {recursive:true});
  for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), bytes);
} else if (args.length === 1 && args[0] === '--check') {
  const names = Object.keys(files);
  const actual = fs.readdirSync(dir).sort();
  if (actual.length !== names.length || names.sort().some((name, i) => name !== actual[i])) {
    throw new Error('PD fixture directory must contain exactly the five generated files');
  }
  for (const [name, bytes] of Object.entries(files)) {
    if (!fs.readFileSync(path.join(dir, name)).equals(bytes)) throw new Error(`PD fixture is not reproducible: ${name}`);
  }
  console.log('PD synthetic fixtures match (5 files).');
} else {
  console.error('Usage: node ui/generate-pd-synthetic.cjs [--check]');
  process.exitCode = 1;
}
