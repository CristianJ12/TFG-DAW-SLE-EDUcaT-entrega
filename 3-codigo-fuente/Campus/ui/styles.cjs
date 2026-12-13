const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { compile } = require('sass');
const options = { style: 'compressed', charset: false };

const targets = ['styles', 'login'].map(name => {
  const source = join(__dirname, name + '.scss');
  const output = join(__dirname, name + '.css');
  return { output, label: 'ui/' + name + '.css', content: compile(source, options).css + '\n' };
});
const portada = join(__dirname, 'entrada/portada.scss');
if (existsSync(portada)) {
  targets.push({
    output: join(__dirname, 'entrada/portada.css'), label: 'ui/entrada/portada.css',
    content: compile(portada, options).css + '\n'
  });
  const staticRoot = join(__dirname, '../backend/src/main/resources/static');
  // The live frontend compiler copies only ui/. Full builds also update the static pages.
  const pages = existsSync(staticRoot) ? [
    ['registro-pago', 'alta-simulacion/index.html'],
    ['error-404', 'assets/error-404.html'],
    ['error-500', 'assets/error-500.html']
  ] : [];
  for (const [source, label] of pages) {
    const output = join(staticRoot, label);
    const html = readFileSync(output, 'utf8');
    const block = /<style data-entrada-sass>[\s\S]*?<\/style>/g;
    if ([...html.matchAll(block)].length !== 1) throw new Error('Bloque Sass ausente o duplicado en ' + label);
    const css = compile(join(__dirname, 'entrada', source + '.scss'), options).css;
    const content = html.replace(block, () => '<style data-entrada-sass>\n' + css + '\n</style>');
    targets.push({ output, label, content });
  }
}
for (const { label, output, content } of targets) {
 if (process.argv.includes('--check')) {
  if (!existsSync(output) || readFileSync(output, 'utf8') !== content) {
    console.error('Sass output is stale. Run npm --prefix ui run styles:build.');
    process.exitCode = 1;
  } else {
    console.log('Sass output is up to date.');
  }
} else {
  writeFileSync(output, content);
  console.log('Generated ' + label + '.');
 }
}
