(() => {
  'use strict';
  const app = window.Edu;
  const empty = () => ({ id: '', code: '', operation: 'consultar', confirmed: false, message: '', error: false, waiting: false, pending: null });
  let view = empty();
  app.resetDemoSubjects = () => { view = empty(); };

  document.addEventListener('input', event => {
    const field = event.target;
    if (view.waiting || field.form?.dataset.action !== 'demo-subject-action') return;
    if (field.name === 'operation' || field.name === 'id') {
      view.confirmed = false;
      field.form.elements.confirmed.checked = false;
    }
    if (field.name === 'operation') view.operation = field.value;
    if (field.name === 'id') view.id = field.value;
    if (field.name === 'code') view.code = field.value;
    if (field.name === 'confirmed') {
      const { operation, id } = field.form.elements;
      view.confirmed = field.checked && operation.value === 'baja' && id.checkValidity() ? id.value : false;
      field.checked = Boolean(view.confirmed);
    }
  });

  function render() {
    const { esc } = app;
    const option = (value, label) => `<option value="${value}"${view.operation === value ? ' selected' : ''}>${label}</option>`;
    return `<section class="page-header"><p class="eyebrow">ADMIN · CAMPUS SINTÉTICO</p>
      <h1>Asignaturas de práctica</h1></section>
      <section class="card stack">
        <p>Centro de demostración 101. Usa identificadores del 970001 al 979999 y códigos que empiecen por DEMO-.</p>
        <form data-action="demo-subject-action" class="stack">
          <label class="field">Operación
            <select name="operation">${option('consultar','Consultar')}${option('alta','Crear')}
              ${option('editar','Modificar')}${option('baja','Eliminar')}</select>
          </label>
          <label class="field">Identificador
            <input name="id" type="number" min="970001" max="979999" step="1" value="${esc(view.id)}" required>
          </label>
          <label class="field">Código (alta o modificación)
            <input name="code" maxlength="40" pattern="DEMO-[A-Z0-9\\-]+" value="${esc(view.code)}">
          </label>
          <p>Eliminar requiere marcar la confirmación. Solo se puede eliminar una asignatura de práctica sin vínculos.</p>
          <label class="field"><span><input name="confirmed" type="checkbox"${view.confirmed ? ' checked' : ''}> Confirmo la eliminación</span></label>
          <div><button class="button" type="submit"${view.waiting ? ' disabled' : ''}>Ejecutar</button></div>
        </form>
        <p data-subject-result role="${view.error ? 'alert' : 'status'}">${esc(view.message)}</p>
      </section>`;
  }

  app.connectSubjects = send => {
    app.demoSubjectRequest = async (operation, id, code, requestId) => {
      const headers = { 'Idempotency-Key': requestId };
      if (operation === 'consultar') {
        const key = encodeURIComponent(JSON.stringify([id]));
        return send(`/api/academic/records/subject?centerId=101&key=${key}`, { cache: 'no-store' });
      }
      if (operation === 'baja')
        return send(`/api/academic/demo-subjects/${id}`, { method: 'DELETE', headers });
      if (operation !== 'alta' && operation !== 'editar') throw new Error('Operación no válida.');
      const body = { centerId: 101, values: [id, 101, code], ...(operation === 'editar' ? { key: [id] } : {}) };
      return send('/api/academic/commands/subject', {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
    };
  };

  function validOperation(data, operation, code) {
    switch (operation) {
      case 'consultar': return true;
      case 'alta':
      case 'editar': return /^DEMO-[A-Z0-9-]{1,35}$/.test(code);
      case 'baja': return data.has('confirmed') && view.confirmed === data.get('id');
      default: return false;
    }
  }

  async function submit(form) {
    if (view.waiting || app.user()?.role !== 'admin') return;
    const data = new FormData(form);
    const operation = data.get('operation');
    const id = Number(data.get('id'));
    const code = String(data.get('code')).trim();
    if (!Number.isInteger(id) || id < 970001 || id > 979999) return;
    const writing = operation === 'alta' || operation === 'editar';
    if (!validOperation(data, operation, code)) {
      view = { ...view, id, code, operation, message: 'Completa el código de práctica o confirma la eliminación.', error: true };
      app.refresh();
      return;
    }
    const fingerprint = JSON.stringify([operation, id, writing ? code : null]);
    const requestId = view.pending?.fingerprint === fingerprint ? view.pending.requestId : crypto.randomUUID();
    const active = view = { ...view, id, code, operation, confirmed: false, waiting: true, message: 'Procesando la solicitud.', error: false,
      pending: operation === 'consultar' ? view.pending : { fingerprint, requestId } };
    app.refresh();
    try {
      const result = await app.demoSubjectRequest(operation, id, code, requestId);
      if (view !== active) return;
      if (operation === 'consultar') {
        view.code = result.values[2];
        view.message = `Asignatura ${result.values[0]} · ${view.code}`;
      } else {
        view.confirmed = false;
        view.pending = null;
        view.message = operation === 'baja' ? 'Asignatura de práctica eliminada.' : 'Asignatura de práctica guardada.';
      }
    } catch (error) {
      if (view !== active) return;
      view.error = true;
      view.message = error.message || 'No se pudo confirmar la operación.';
    } finally {
      if (view === active) {
        view.waiting = false;
        app.refresh();
        document.querySelector('[data-subject-result]')?.setAttribute('tabindex','-1');
        document.querySelector('[data-subject-result]')?.focus();
      }
    }
  }

  app.register({ id: 'demo-subjects', title: 'Asignaturas de práctica', area: 'academic', roles: ['admin'],
    render, actions: { 'demo-subject-action': submit } });
})();
