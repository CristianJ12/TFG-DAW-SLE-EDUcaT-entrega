(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const labels = new Map([['P', 'Presente'], ['F', 'Ausente'], ['R', 'Retraso'], ['S', 'Se ha ido']]);
  const statusText = code => `${code} · ${labels.get(code)}`;
  const disabled = value => value ? ' disabled' : '';

  function readSnapshot(snapshot) {
    if (typeof snapshot?.readyToContinue !== 'boolean' || !Array.isArray(snapshot.roster) || !snapshot.roster.length) return null;
    const roster = new Map();
    for (const row of snapshot.roster) {
      if (typeof row?.studentId !== 'string' || !row.studentId.trim() || roster.has(row.studentId) ||
          (row.status !== null && !labels.has(row.status))) return null;
      roster.set(row.studentId, row.status);
    }
    const values = [...roster.values()];
    const pending = values.every(code => code === null);
    if ((!pending && values.includes(null)) || (pending && snapshot.readyToContinue)) return null;
    return { roster, pending, ready: snapshot.readyToContinue };
  }

  // One instance per authorized session. The host supplies authorized {id, name} records and
  // binds row changes (index + value), toggle and save to these methods. It owns rerender/focus.
  // confirmBulk must synchronously return true after confirmation. submitMarks must return the
  // successful server snapshot for this same session, or reject/return no snapshot on failure.
  // The host may advance only when readyToContinue() is true and the session is still current.
  function create({ snapshot, students = [], confirmBulk, submitMarks } = {}) {
    let server = readSnapshot(snapshot);
    const ids = server ? [...server.roster.keys()] : [];
    const names = ids.map((id, i) => {
      const name = (Array.isArray(students) ? students : []).find(student => student?.id === id)?.name;
      return esc(typeof name === 'string' && name.trim() ? name : `Estudiante ${i + 1}`);
    });
    const draft = ids.map(id => server.roster.get(id));
    let busy = false;
    let failed = false;
    const editable = () => server?.pending === true && !busy;
    const allPresent = () => draft.every(code => code === 'P');
    const canSave = () => editable() && typeof submitMarks === 'function' && draft.every(code => labels.has(code));
    const readyToContinue = () => server?.ready === true;
    function matchesSnapshot(snapshot) {
      const next = readSnapshot(snapshot);
      return !!server && !!next && next.ready === server.ready && next.roster.size === ids.length &&
        ids.every(id => next.roster.get(id) === server.roster.get(id));
    }

    function setStatus(index, value) {
      const code = value === '' ? null : value;
      if (!editable() || !Number.isInteger(index) || index < 0 || index >= ids.length ||
          (code !== null && !labels.has(code))) return;
      draft[index] = code;
      failed = false;
    }

    function togglePresent() {
      if (!editable()) return;
      const clear = allPresent();
      const warning = clear ? 'Se borrarán todos los estados marcados. ¿Desmarcar todos?' :
        draft.some(code => code !== null && code !== 'P') ? 'Se sustituirán las excepciones por Presente. ¿Marcar todos?' : '';
      if (warning && confirmBulk?.(warning) !== true) return;
      draft.fill(clear ? null : 'P');
      failed = false;
    }

    function fillUnmarked() {
      if (!editable()) return;
      draft.forEach((code, index) => {
        if (code === null) draft[index] = 'P';
      });
      failed = false;
    }

    async function save(inScope = () => true) {
      if (!canSave()) return false;
      busy = true;
      failed = false;
      try {
        const result = await submitMarks(Object.fromEntries(ids.map((id, i) => [id, draft[i]])));
        const next = readSnapshot(result);
        if (inScope() && next?.ready && next.roster.size === ids.length && ids.every((id, i) => next.roster.get(id) === draft[i])) {
          server = next;
          return true;
        }
      } catch (_) {
        // Keep the entire draft, without echoing host or server errors.
      } finally {
        busy = false;
      }
      failed = true;
      return false;
    }

    function presentation() {
      if (!server) return null;
      const marks = server.pending ? draft : ids.map(id => server.roster.get(id));
      return {
        students: names.map((name, index) => ({ name, status: marks[index] })),
        total: ids.length,
        marked: marks.filter(code => labels.has(code)).length,
        canSave: canSave(),
        canContinue: readyToContinue(),
        editable: editable(),
        busy,
        failed
      };
    }

    function render() {
      if (!server) return '<p class="notice" role="alert">Lista de asistencia no disponible.</p>';
      const rows = ids.map((id, i) => {
        const code = server.pending ? draft[i] : server.roster.get(id);
        const options = server.pending ? [['', 'Sin marcar'], ...Array.from(labels.keys(), key => [key, statusText(key)])]
          .map(([key, text]) => `<option value="${key}"${(code ?? '') === key ? ' selected' : ''}>${text}</option>`).join('') : '';
        const status = server.pending ? `<label class="field">Estado de ${names[i]} (fila ${i + 1})<select data-roll-call-row="${i}" required${disabled(busy)}>${options}</select></label>` : statusText(code);
        return `<tr><th scope="row">${names[i]}</th><td>${status}</td></tr>`;
      }).join('');
      const progress = busy ? 'Guardando asistencia…' : server.pending ? 'Marca un estado para cada estudiante antes de guardar.' :
        readyToContinue() ? 'Asistencia guardada.' : 'Asistencia registrada · solo lectura.';
      return `<section class="card">
        <p role="status">${progress}</p>
        ${failed ? '<p class="notice" role="alert">No se ha podido guardar la asistencia. Se conservan las marcas.</p>' : ''}
        <div class="table-wrap" role="region" aria-label="Lista de asistencia" tabindex="0"><table><caption>Lista de asistencia</caption><thead><tr><th scope="col">Estudiante</th><th scope="col">Estado</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${server.pending ? `<button class="button secondary" type="button" data-roll-call="toggle"${disabled(busy)}>${allPresent() ? 'Desmarcar todos' : 'Marcar todos (presentes)'}</button>
        <button class="button" type="button" data-roll-call="save"${disabled(!canSave())}>Guardar asistencia</button>` : ''}
      </section>`;
    }

    return { render, presentation, setStatus, togglePresent, fillUnmarked, canSave, save, readyToContinue, matchesSnapshot };
  }

  app.rollCall = { create, isConfirmed: snapshot => readSnapshot(snapshot)?.ready === true, isPending: snapshot => readSnapshot(snapshot)?.pending === true };
})();
