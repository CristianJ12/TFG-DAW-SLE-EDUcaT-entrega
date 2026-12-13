(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const roles = { student: 'Alumno', teacher: 'Profesor', tutor: 'Tutor', family: 'Familia' };
  const blank = () => ({ records: null, editing: null, name: '', role: 'student', message: '', busy: false });
  let view = blank();
  app.resetPracticeUsers = () => { view = blank(); };
  app.connectUsers = send => { app.sendPractice = send; };

  function renderRecord(row) {
    return `<li class="card"><strong>${esc(row.name)}</strong> · ${esc(roles[row.role])}
      <button type="button" class="button secondary" data-action="practice-edit" data-id="${esc(row.id)}">Modificar</button>
      <button type="button" class="button secondary" data-action="practice-delete" data-id="${esc(row.id)}">Eliminar</button></li>`;
  }

  function render() {
    const options = Object.entries(roles).map(([role, label]) =>
      `<option value="${role}"${role === view.role ? ' selected' : ''}>${label}</option>`);
    return `<section class="page-header"><h1>Usuarios de práctica</h1>
      <p>Solo datos ficticios. El perfil es descriptivo. Estas fichas no pueden iniciar sesión ni reciben permisos.</p></section>
      <section class="card stack">
        <form data-action="practice-save" class="stack">
          <label class="field">Nombre ficticio<input name="name" required maxlength="120" value="${esc(view.name)}"></label>
          <label class="field">Perfil<select name="role">${options.join('')}</select></label>
          <div><button class="button" type="submit"${view.busy ? ' disabled' : ''}>${view.editing ? 'Guardar cambios' : 'Crear usuario'}</button>
          ${view.editing ? '<button class="button secondary" type="button" data-action="practice-cancel">Cancelar</button>' : ''}</div>
        </form>
        <p data-user-status role="${view.error ? 'alert' : 'status'}">${esc(view.message)}</p>
        <div><button type="button" class="button" data-action="practice-list">Consultar usuarios</button></div>
        ${view.records ? (view.records.length ? `<ul class="stack">${view.records.map(renderRecord).join('')}</ul>` : '<p>Sin usuarios de práctica.</p>') : ''}
      </section>`;
  }

  document.addEventListener('input', ({ target }) => {
    if (target.form?.dataset.action === 'practice-save' && !view.busy && ['name', 'role'].includes(target.name)) {
      view[target.name] = target.value;
    }
  });

  async function run(method, record, details) {
    if (view.busy || app.user()?.id !== 'u-admin') return;
    const active = view;
    const headers = record ? { 'X-Record-Version': record.version } : {};
    if (details) headers['Content-Type'] = 'application/json';
    view.busy = true;
    app.refresh();
    try {
      const records = await app.sendPractice('/api/practice-users' + (record ? '/' + encodeURIComponent(record.id) : ''),
        { method, headers, cache: 'no-store', body: JSON.stringify(details) });
      if (view !== active) return;
      const messages = { GET: 'Listado actualizado.', POST: 'Usuario creado.', PUT: 'Usuario modificado.', DELETE: 'Usuario eliminado.' };
      Object.assign(view, blank(), { records, message: messages[method] });
    } catch (error) {
      if (view !== active) return;
      view.error = true;
      view.message = error.message || 'Consulta el listado antes de volver a intentarlo.';
    } finally {
      if (view === active) {
        view.busy = false;
        app.refresh();
      }
    }
  }

  function select(button) {
    return !view.busy && view.records?.find(row => row.id === button.dataset.id);
  }

  app.register({ id: 'practice-users', title: 'Usuarios de práctica', area: 'academic', roles: ['admin'], render,
    actions: {
      'practice-list': () => run('GET'),
      'practice-save': form => {
        const name = form.elements.name.value.trim();
        if (!name) return app.toast('Escribe un nombre ficticio.', 'error');
        return run(view.editing ? 'PUT' : 'POST', view.editing, { name, role: form.elements.role.value });
      },
      'practice-edit': button => {
        const row = select(button);
        if (!row) return;
        Object.assign(view, { editing: row, name: row.name, role: row.role, message: '' });
        app.refresh();
        document.querySelector('[data-action="practice-save"] input')?.focus();
      },
      'practice-cancel': () => {
        if (view.busy) return;
        view = { ...blank(), records: view.records };
        app.refresh();
      },
      'practice-delete': button => {
        const row = select(button);
        if (row && window.confirm(`¿Eliminar la ficha de ${row.name}?`)) return run('DELETE', row);
      }
    }
  });
})();
