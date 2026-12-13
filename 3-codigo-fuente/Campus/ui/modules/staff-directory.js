(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const roles = { teacher: 'Profesorado', tutor: 'Tutoría', head: 'Jefatura de estudios' };
  const path = '/api/direccion/personal';
  const empty = () => ({ records: null, editing: null, busy: false, error: false, message: '', loaded: false });
  let view = empty();
  let send;

  app.connectStaff = transport => { send = transport; };
  app.resetStaffDirectory = () => { view = empty(); };

  function render() {
    const loading = !view.loaded && send && app.user()?.role === 'director' && window.location.hash === '#personal';
    if (loading && !view.busy) {
      const target = view;
      queueMicrotask(() => {
        if (view === target && !view.loaded && !view.busy && window.location.hash === '#personal') {
          view.loaded = true;
          void change('GET');
        }
      });
    }
    const { records, editing, busy, error, message } = view;
    const unready = busy || loading ? ' disabled' : '';
    const options = Object.entries(roles).map(([id, title]) => '<option value="' + id + '">' + title + '</option>').join('');
    const list = records?.map(row => `<li class="card">
      <strong>${esc(row.name)}</strong> · ${esc(roles[row.role])}<br><small>Cuenta nominal: <code>${esc(row.id)}</code></small>
      <div class="toolbar">
        <button type="button" class="button secondary" data-action="staff-edit" data-id="${esc(row.id)}">Editar</button>
        <button type="button" class="button secondary" data-action="staff-depart" data-id="${esc(row.id)}">Dar de baja</button>
      </div>
      </li>`).join('');
    return `<section class="page-header"><p><a href="#home">‹ Volver al inicio</a></p><h1>Personal</h1><p class="muted">Gestión nominal de cuentas de profesorado, tutoría y jefatura. Las bajas revocan el acceso al instante.</p></section>
      <section class="card stack">
        <h2>${editing ? 'Modificar ficha' : 'Nuevo perfil nominal'}</h2>
        <form data-action="staff-save" class="stack">
          <label class="field">Nombre<input name="name" required maxlength="120" value="${esc(editing?.name || '')}"${unready}></label>
          ${editing ? '' : `<label class="field">Perfil<select name="role"${unready}>${options}</select></label>
            <label class="field">Contraseña inicial (mín. 12 caracteres)<input name="password" type="password" minlength="12" maxlength="72" autocomplete="new-password" required${unready}></label>`}
          <div class="toolbar"><button class="button" type="submit"${unready}>${editing ? 'Guardar cambios' : 'Dar de alta'}</button>
          ${editing ? '<button class="button secondary" type="button" data-action="staff-cancel">Cancelar</button>' : ''}</div>
        </form>
        <p role="${error ? 'alert' : 'status'}">${esc(loading || (busy && !records) ? 'Consultando personal…' : message)}</p>
        <div><button type="button" class="button secondary" data-action="staff-list"${unready}>Consultar personal activo</button></div>
        ${records ? (list ? `<ul class="stack" data-staff-list>${list}</ul>` : '<p>Sin personal activo.</p>') : ''}
      </section>`;
  }

  async function change(method, entry, input) {
    if (!send || view.busy || app.user()?.role !== 'director') return;
    const operation = view;
    const headers = entry ? { 'X-Record-Version': entry.version } : {};
    if (input) headers['Content-Type'] = 'application/json';
    operation.busy = true;
    operation.error = false;
    operation.message = '';
    app.refresh();
    try {
      const records = await send(path + (entry ? '/' + encodeURIComponent(entry.id) : ''), {
        method, headers, cache: 'no-store', body: input ? JSON.stringify(input) : undefined
      });
      if (view === operation) Object.assign(view, empty(), {
        loaded: true,
        records,
        message: { GET: 'Listado actualizado.', POST: 'Alta guardada.', PUT: 'Ficha actualizada.', DELETE: 'Baja aplicada.' }[method]
      });
    } catch (error) {
      if (view === operation) {
        operation.error = true;
        operation.message = error.message || 'No se pudo completar la operación.';
      }
    } finally {
      if (view === operation) {
        operation.busy = false;
        app.refresh();
      }
    }
  }

  function selected(button) {
    return !view.busy && view.records?.find(row => row.id === button.dataset.id);
  }

  app.register({ id: 'personal', title: 'Personal', area: 'academic', roles: ['director'], render,
    actions: {
      'staff-list': () => change('GET'),
      'staff-save': form => {
        const name = form.elements.name.value.trim();
        const entry = view.editing;
        return entry ? change('PUT', entry, { name }) : change('POST', null, {
          name, role: form.elements.role.value, password: form.elements.password.value
        });
      },
      'staff-edit': button => {
        const entry = selected(button);
        if (!entry) return;
        view.editing = entry;
        app.refresh();
        document.querySelector('[data-action="staff-save"] input')?.focus();
      },
      'staff-cancel': () => {
        if (view.busy) return;
        view.editing = null;
        app.refresh();
      },
      'staff-depart': button => {
        const entry = selected(button);
        if (entry && window.confirm('¿Dar de baja a ' + entry.name + '? Perderá el acceso y se conservará su historial.'))
          return change('DELETE', entry);
      }
    }
  });
})();
