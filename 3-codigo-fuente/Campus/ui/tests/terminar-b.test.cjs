const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function lesson() {
  const app = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../entrada/terminar-b.js'), 'utf8'), {window:{Edu:app}});
  return app.finish;
}
test('El resumen separa lo trabajado de lo pendiente sin inventar contenidos', () => {
  const { summarize } = lesson();
  const result = summarize([
    {title:'Suma',status:'H'}, {title:'Resta',status:'M'},
    {title:'División',status:'N'}, {title:'Sin marcar',status:''}
  ]);
  assert.equal(result.fHecho,'Suma.');
  assert.equal(result.fPend,'Resta (a medias) y División (no dado).');
});
test('Solo se puede cerrar una clase con contenidos marcados en sus tres estados', () => {
  const { complete } = lesson();
  assert.equal(complete([]),false);
  for (const status of ['H','M','N','','X']) {
    assert.equal(complete([{status:'H'},{status}]), ['H','M','N'].includes(status));
  }
});
test('La asistencia y las anotaciones se cuentan en la sesión indicada', () => {
  const { values } = lesson();
  const row = {subject:'Lengua',group:'B',rollCall:{roster:['P','F','F','R','S'].map(status=>({status}))},
    incidentCount:1,disruptionCount:3};
  const v = values({progress:[]},row);
  assert.equal(v.heading,'Lengua · B');
  assert.equal(v.attendanceSummary,'1 presente, 2 faltas, 1 retraso y 1 salida anticipada.');
  assert.equal(v.annotations,'1 incidencia y 3 imprevistos.');
});
