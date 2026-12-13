'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');

const source = readFileSync(join(__dirname, '../modules/class-continuity.js'), 'utf8');

function setup() {
  const app = {
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  };
  runInNewContext(source, { window: { Edu: app } });
  return app.classContinuity.render;
}

const sessionId = 'synthetic-current';
const attendance = Object.freeze({ sessionId, confirmed: true });

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

test('requires explicit positive attendance confirmation for the exact nonblank session', () => {
  const render = setup();
  for (const confirmation of [undefined, { sessionId }, { sessionId, confirmed: false },
    { sessionId, confirmed: 'true' }, { sessionId: 'synthetic-other', confirmed: true }]) {
    const input = deepFreeze({ sessionId, attendance: confirmation, plannedContent: 'Plan sintético' });
    assert.equal(render(input), '');
  }
  assert.equal(render(), '');
  assert.equal(render({ attendance: { confirmed: true } }), '');
  assert.equal(render({ sessionId: ' ', attendance: { sessionId: ' ', confirmed: true } }), '');
  assert.match(render({ sessionId, attendance }), /Panel de continuidad/);
});

test('reports absent information without borrowing from an open session or fabricating a plan', () => {
  const render = setup();
  const html = render(deepFreeze({ sessionId, attendance,
    previousSession: { closed: false, summary: 'Resumen abierto sintético', unit: 'Unidad abierta sintética' },
    plannedContent: '  ', authorizedMaterialLabels: [{ url: '/sintetico' }, '', null],
    materials: ['Material no autorizado sintético']
  }));
  assert.match(html, /Resumen: No disponible/);
  assert.match(html, /Unidad didáctica: No disponible/);
  assert.match(html, /Contenido previsto: No disponible/);
  assert.match(html, /Materiales autorizados: No disponibles/);
  assert.match(html, /Progreso operativo registrado<\/h3>\s*<p>No disponible<\/p>/);
  assert.doesNotMatch(html, /Resumen abierto|Unidad abierta|Material no autorizado|\/sintetico|Pendiente/);

  const partial = render(deepFreeze({ sessionId, attendance,
    previousSession: { closed: true, summary: 'Resumen cerrado sintético' }
  }));
  assert.match(partial, /Resumen: Resumen cerrado sintético/);
  assert.match(partial, /Unidad didáctica: No disponible/);
  assert.match(partial, /Contenido previsto: No disponible/);
});

test('keeps closed history, current plan and recorded progress separate and read-only', () => {
  const render = setup();
  const statuses = ['Pendiente', 'Impartido', 'Parcialmente impartido', 'Aplazado', 'No se impartirá'];
  const input = deepFreeze({ sessionId, attendance,
    previousSession: { closed: true, summary: 'Resumen <anterior>', unit: 'Unidad "sintética"' },
    plannedContent: 'Plan & solo previsto', authorizedMaterialLabels: ["Material 'sintético' <referencia>"],
    progress: [...statuses.map((status, i) => ({ content: `Contenido <${i}>`, status })),
      { content: 'Contenido desconocido', status: 'constructor' }, { content: 'Sin estado' }]
  });
  const html = render(input);
  const blocks = html.split('<h3>');
  assert.equal(blocks.length, 4);
  assert.match(blocks[1], /^Última sesión cerrada<\/h3>[\s\S]*Resumen &lt;anterior&gt;[\s\S]*Unidad &quot;sintética&quot;/);
  assert.match(blocks[2], /^Plan de la sesión actual<\/h3>[\s\S]*Plan &amp; solo previsto[\s\S]*Material &#39;sintético&#39; &lt;referencia&gt;/);
  assert.match(blocks[3], /^Progreso operativo registrado<\/h3>/);
  assert.deepEqual([...blocks[3].matchAll(/<li>(.*?)<\/li>/g)].map(([, row]) => row),
    statuses.map((status, i) => `Contenido &lt;${i}&gt; — ${status}`));
  assert.doesNotMatch(html, /Contenido desconocido|Sin estado|<\/?(?:a|button|form|input|select|textarea)\b|\b(?:href|src|download|data-action)\s*=/i);
});
