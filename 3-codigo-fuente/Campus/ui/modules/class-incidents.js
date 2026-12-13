(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const other = ['other', 'Otros'];
  const catalog = new Map([
    ['behavior', ['Comportamiento', [
      ['ignores-instructions', 'No sigue las indicaciones', '1'], ['interrupts', 'Interrumpe la clase', '1'],
      ['disrespect', 'Falta de respeto', '2'], ['threats', 'Amenazas o conducta agresiva', '3']]]],
    ['relationships', ['Convivencia', [
      ['argument', 'Discusión entre compañeros', '1'], ['insults', 'Insultos', '2'], ['exclusion', 'Exclusión de compañeros', '2'],
      ['fight', 'Pelea o agresión física', '3'], ['bullying', 'Posible acoso escolar', '3']]]],
    ['health', ['Salud y accidentes', [
      ['unwell', 'Malestar', '1'], ['minor-injury', 'Lesión leve', '1'], ['injury', 'Lesión que requiere atención', '2'],
      ['emergency', 'Emergencia médica', '3']]]],
    ['material', ['Material', [
      ['missing-material', 'No trae el material', '1'], ['loses-material', 'Pierde el material', '1'], ['damage', 'Daña el material', '2']]]],
    ['work', ['Trabajo y deberes', [
      ['missed-work', 'No realiza las tareas en clase', '1'], ['missed-homework', 'No trae los deberes hechos', '1'],
      ['refuses-work', 'Se niega a trabajar', '2']]]],
    ['other', ['Otros', []]]
  ]);
  const disruptions = [['equipment', 'Avería de equipos'], ['drill', 'Simulacro de evacuación'],
    ['special-activity', 'Actividad extraordinaria'], ['external', 'Interrupción externa'], other];
  const severities = [['1', '1 · Leve'], ['2', '2 · Moderada'], ['3', '3 · Grave']];
  const options = (rows, selected) => [['', 'Sin seleccionar'], ...rows].map(([value, label]) =>
    `<option value="${esc(value)}"${selected === value ? ' selected' : ''}>${esc(label)}</option>`).join('');
  const select = (field, label, rows, value, disabled = false) => `<label class="field">${label}<select id="draft-${field}" data-incident-field="${field}"${disabled ? ' disabled' : ''}>${options(rows, value)}</select></label>`;
  const description = (field, label, value, attrs = '') => `<label class="field">${label}<textarea id="draft-${field}" data-incident-field="${field}" rows="3"${attrs}>\n${esc(value)}</textarea></label>`;
  const copy = '<p>Guardado privado · no se publica</p><p class="muted">Catálogo de demostración</p>';
  const blankIncident = () => ({ category: '', type: '', severity: '', pupils: new Set(), description: '', measures: '' });
  const disruptionLabel = category => disruptions.find(([key]) => key === category)?.[1];
  const incidentCommand = 'academic-student-incident-draft';
  const disruptionCommand = 'academic-class-disruption-draft';
  const privateDrafts = rows => Array.isArray(rows) ? rows.filter(row => disruptionLabel(row?.category) &&
    (row.description === undefined || typeof row.description === 'string') &&
    Object.keys(row).every(key => key === 'category' || key === 'description')) : [];
  const sameDisruption = (a, b) => a.category === b.category && a.description === b.description;

  // The host owns the verified occurrence and disposes the instance when scope changes.
  // Only confirmed roster IDs are accepted; display names come from the current projection.
  function create(confirmedRoster) {
    const ids = confirmedRoster.map(row => row.studentId);
    const allowed = new Set(ids);
    let savingIncident = false, incidentAttempt = null;
    const validRecords = rows => Array.isArray(rows) ? rows.filter(row =>
      typeof row?.id === 'string' && catalog.has(row.category) &&
      (row.type === 'other' || catalog.get(row.category)[1].some(([key]) => key === row.type)) &&
      severities.some(([key]) => key === row.severity) && Array.isArray(row.studentIds) &&
      row.studentIds.length && row.studentIds.every(id => allowed.has(id)) &&
      new Set(row.studentIds).size === row.studentIds.length &&
      (row.description === undefined || typeof row.description === 'string') &&
      (row.measures === undefined || typeof row.measures === 'string')) : [];
    const sameIncident = (a, b) => a.category === b.category && a.type === b.type &&
      a.severity === b.severity && a.description === b.description && a.measures === b.measures &&
      a.studentIds.length === b.studentIds.length && a.studentIds.every((id, i) => id === b.studentIds[i]);
    let incident = blankIncident();
    let error = '';
    // DOC-04 has its own field allowlist and never accepts or stores pupil identifiers.
    const disruption = { category: '', description: '' };
    let disruptionError = '', savingDisruption = false, attempt = null;
    const types = () => catalog.has(incident.category) ? [...catalog.get(incident.category)[1], other] : [];

    function update(field, value, checked) {
      if (savingIncident && !field.startsWith('disruption')) return;
      switch (field) {
        case 'category':
          if (value !== '' && !catalog.has(value)) return;
          incident.category = value;
          incident.type = incident.severity = '';
          return value ? 'draft-type' : 'draft-category';
        case 'type': {
          const type = types().find(([key]) => key === value);
          if (value !== '' && !type) return;
          incident.type = value;
          incident.severity = type?.[2] || '';
          return 'draft-type';
        }
        case 'severity':
          if (value === '' || severities.some(([key]) => key === value)) incident.severity = value;
          break;
        case 'pupil':
          if (allowed.has(value) && typeof checked === 'boolean') {
            if (checked) incident.pupils.add(value);
            else incident.pupils.delete(value);
          }
          break;
        case 'incident-description':
          if (typeof value === 'string') incident.description = value;
          break;
        case 'measures-description':
          if (typeof value === 'string') incident.measures = value;
          break;
        case 'disruption':
          if (!savingDisruption && (value === '' || disruptionLabel(value))) disruption.category = value;
          break;
        case 'disruption-description':
          if (!savingDisruption && typeof value === 'string') disruption.description = value;
          break;
      }
    }

    function beginIncident() {
      const description = incident.description.trim();
      const measures = incident.measures.trim();
      error = !incident.pupils.size ? 'Selecciona al menos un alumno.' :
        !incident.category || !incident.type || !incident.severity ? 'Selecciona categoría, tipo y gravedad.' :
        description.length > 500 ? 'La descripción no puede superar los 500 caracteres.' :
        measures.length > 500 ? 'Las medidas no pueden superar los 500 caracteres.' :
        incident.type === 'other' && !description ? 'Describe la incidencia al elegir Otros.' : '';
      if (error) return null;
      const { category, type, severity } = incident;
      const fields = { category, type, severity, studentIds: ids.filter(id => incident.pupils.has(id)),
        ...(description ? { description } : {}), ...(measures ? { measures } : {}) };
      if (!incidentAttempt || !sameIncident(incidentAttempt.fields, fields)) {
        incidentAttempt = { fields, id: crypto.randomUUID() };
      }
      savingIncident = true;
      return incidentAttempt;
    }

    function confirmsIncident(rows) {
      const matches = validRecords(rows).filter(row => row.id === incidentAttempt.id);
      return matches.length === 1 && sameIncident(matches[0], incidentAttempt.fields);
    }

    function finishIncident(saved) {
      savingIncident = false;
      if (saved) {
        incident = blankIncident();
        incidentAttempt = null;
      } else {
        error = 'No se pudo confirmar el guardado. Se conserva el borrador.';
      }
      return saved ? 'draft-category' : 'draft-incident-error';
    }

    function beginDisruption(projectedDrafts) {
      const description = disruption.description.trim();
      disruptionError = !disruption.category ? 'Selecciona una categoría.' :
        description.length > 500 ? 'La descripción no puede superar los 500 caracteres.' : '';
      if (disruptionError) return null;
      const fields = { category: disruption.category, ...(description ? { description } : {}) };
      // Retry an unconfirmed write with its original UUID and comparison baseline.
      if (!attempt || !sameDisruption(attempt.fields, fields)) {
        attempt = { fields, id: crypto.randomUUID(), previous: privateDrafts(projectedDrafts) };
      }
      savingDisruption = true;
      return attempt;
    }

    function confirmsDisruption(projectedDrafts) {
      const saved = privateDrafts(projectedDrafts);
      return Array.isArray(projectedDrafts) && saved.length === projectedDrafts.length &&
        saved.length === attempt.previous.length + 1 &&
        attempt.previous.every((row, i) => sameDisruption(row, saved[i])) &&
        sameDisruption(attempt.fields, saved.at(-1));
    }

    function finishDisruption(saved) {
      savingDisruption = false;
      if (saved) {
        disruption.category = disruption.description = '';
        attempt = null;
      } else {
        disruptionError = 'No se pudo confirmar el guardado. Se conserva el borrador.';
      }
      return saved ? 'draft-save-disruption' : 'draft-disruption-error';
    }

    function render(students, projectedDrafts, projectedIncidents) {
      const records = validRecords(projectedIncidents);
      const names = new Map(ids.map((id, i) => {
        const name = (Array.isArray(students) ? students : []).find(row => row?.id === id)?.name;
        return [id, typeof name === 'string' && name.trim() ? name : `Estudiante ${i + 1}`];
      }));
      const pupils = [...names].sort((a, b) => a[1].localeCompare(b[1], 'es'));
      const saved = privateDrafts(projectedDrafts);
      const disabled = savingDisruption ? ' disabled' : '';
      return `<div id="class-local-drafts" class="stack">
        <section id="class-incidents" class="card stack" aria-labelledby="class-incidents-title">
          <h3 id="class-incidents-title">Incidencias del alumnado</h3>${copy}
          ${select('category', 'Categoría', [...catalog].map(([key, [label]]) => [key, label]), incident.category, savingIncident)}
          ${select('type', 'Tipo', types(), incident.type, savingIncident || !incident.category)}
          ${select('severity', 'Gravedad (sugerida, ajustable)', severities, incident.severity, savingIncident || !incident.type)}
          <fieldset${savingIncident ? ' disabled' : ''}><legend>Alumnado (al menos uno)</legend>${pupils.map(([id, name], i) =>
            `<label class="field"><span><input id="draft-pupil-${i}" type="checkbox" data-incident-field="pupil" value="${esc(id)}"${incident.pupils.has(id) ? ' checked' : ''}> ${esc(name)}</span></label>`).join('')}</fieldset>
          ${description('incident-description', incident.type === 'other' ? 'Descripción (obligatoria para Otros)' : 'Descripción (opcional)', incident.description, savingIncident ? ' maxlength="500" disabled' : ' maxlength="500"')}
          ${description('measures-description', 'Medidas adoptadas (opcional)', incident.measures, savingIncident ? ' maxlength="500" disabled' : ' maxlength="500"')}
          ${error ? `<p id="draft-incident-error" class="notice" role="alert" tabindex="-1">${esc(error)}</p>` : ''}
          <div><button id="draft-add-incident" type="button" class="button secondary" data-incident-add="incident"${savingIncident ? ' disabled' : ''}>${savingIncident ? 'Guardando…' : 'Guardar incidencia privada'}</button></div>
          ${records.length ? `<ol aria-label="Incidencias guardadas">${records.map(record => `<li data-incident-record>
            <span>Incidencia privada guardada</span>
            <strong>${esc(catalog.get(record.category)[0])}: ${esc(record.type === 'other' ? other[1] : catalog.get(record.category)[1].find(([key]) => key === record.type)[1])} · Gravedad ${esc(record.severity)}</strong>
            <div>${esc(record.studentIds.map(id => names.get(id)).join(', '))}</div>
            ${record.description ? `<p>${esc(record.description)}</p>` : ''}
            ${record.measures ? `<p>Medidas adoptadas · ${esc(record.measures)}</p>` : ''}
          </li>`).join('')}</ol>` : ''}
        </section>
        <section id="class-disruptions" class="card stack" aria-labelledby="class-disruption-title">
          <h3 id="class-disruption-title">Imprevistos generales de clase</h3>
          <p>Guardado privado · no se publica</p><p class="muted">Catálogo de demostración. No incluyas datos del alumnado.</p>
          ${select('disruption', 'Categoría', disruptions, disruption.category, savingDisruption)}
          ${description('disruption-description', 'Descripción (opcional)', disruption.description, ` maxlength="500"${disabled}`)}
          ${disruptionError ? `<p id="draft-disruption-error" class="notice" role="alert" tabindex="-1">${esc(disruptionError)}</p>` : ''}
          <div><button id="draft-save-disruption" type="button" class="button secondary" data-disruption-save${disabled}>${savingDisruption ? 'Guardando…' : 'Guardar borrador privado'}</button></div>
          ${saved.length ? `<ol aria-label="Imprevistos guardados">${saved.map(record => `<li>
            <strong>Borrador privado guardado · no publicado</strong>
            <div>${esc(disruptionLabel(record.category))}</div>
            ${record.description ? `<p>${esc(record.description)}</p>` : ''}
          </li>`).join('')}</ol>` : ''}
        </section>
      </div>`;
    }

    function panel(students, row) {
      const names = new Map((students || []).map(s => [s.id, s.name]));
      const pupils = ids.map((id, i) => ({ id, name:names.get(id) || 'Estudiante ' + (i+1) }));
      return { pupils, incident, disruption, catalog, disruptions, types:types(), severities,
        records:validRecords(row.incidentDrafts), saved:privateDrafts(row.disruptionDrafts),
        error, disruptionError, saving:savingIncident || savingDisruption };
    }
    function clearPanel() {
      if (savingIncident || savingDisruption) return;
      incident = blankIncident();
      disruption.category = disruption.description = error = disruptionError = '';
    }
    return { panel, clearPanel, update, beginIncident, confirmsIncident, finishIncident, beginDisruption, confirmsDisruption, finishDisruption, render };
  }
  app.classIncidents = { create, disruptionCommand, incidentCommand };
})();
