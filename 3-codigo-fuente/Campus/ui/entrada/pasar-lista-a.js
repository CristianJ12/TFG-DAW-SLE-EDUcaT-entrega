(() => {
  'use strict';
  const app = window.Edu;
  const codes = { P: ['presente', 'presentes'], F: ['falta', 'faltas'],
    R: ['retraso', 'retrasos'], S: ['salida anticipada', 'salidas anticipadas'] };
  const lookup = (values, key) => key.split('.').reduce((value, part) => value?.[part], values);
  const fill = (markup, values) => markup.replace(/{{\s*([\w.]+)\s*}}/g,
    (_, key) => String(lookup(values, key) ?? ''));

  function render(view) {
    if (!view) return '';
    const remaining = view.total - view.marked;
    const students = view.students.map(({ name, status }, index) => ({
      index, stripe: ((index % Math.ceil(view.total / 2)) % 2 === 0) ? "alterna" : "", n: index + 1, nombre: name, aria: 'Asistencia de ' + name,
      pCls: status === 'P' ? 'on' : '', pOn: status === 'P',
      fCls: status === 'F' ? 'on' : '', fOn: status === 'F',
      rCls: status === 'R' ? 'on' : '', rOn: status === 'R',
      sCls: status === 'S' ? 'on' : '', sOn: status === 'S'
    }));
    const saved = view.canContinue;
    const values = {
      total: view.total, nMarcados: view.marked,
      noGuardada: !saved, guardada: saved,
      hayPorMarcar: view.editable && remaining > 0,
      puedeGuardar: view.canSave, noPuedeGuardar: !saved && !view.canSave,
      restoTxt: view.marked ? 'Marcar el resto como presentes' : 'Marcar todos como presentes',
      faltanTxt: view.busy ? 'Guardando asistencia…' : remaining === 0 ? 'Lista completa. Ya puedes guardarla.' :
        remaining === 1 ? 'Falta 1 alumno por marcar.' : `Faltan ${remaining} alumnos por marcar.`,
      resumenTxt: Object.entries(codes).map(([code, labels]) => {
        const count = view.students.filter(row => row.status === code).length;
        return `${count} ${labels[count === 1 ? 0 : 1]}`;
      }).join(' · ') + '.',
      bloqueados: view.editable ? '' : 'disabled',
      corregirDisabled: 'disabled'
    };
    let markup = app.pasarListaTemplate.replace(/<template data-if="(\w+)">((?:(?!<template)[\s\S])*?)<\/template>/g,
      (_, key, inner) => values[key] ? inner : '');
    markup = markup.replace(/<template data-if="(\w+)">([\s\S]*?)<\/template>/g,
      (_, key, inner) => values[key] ? inner : '');
    markup = markup.replace(/<template data-list="alumnos" data-item="al">([\s\S]*?)<\/template>/,
      (_, row) => students.map(al => fill(row, { al, bloqueados: values.bloqueados })).join(''));
    const alert = view.failed ? '<p class="notice" role="alert">No se ha podido guardar la asistencia. Se conservan las marcas.</p>' : '';
    return `<div class="pasar-lista-a" style="--filas-lista:${Math.ceil(view.total / 2)}">${alert}${fill(markup, values)}</div>`;
  }

  app.rollCallA = { render };
})();
