(() => {
  'use strict';
  const app = window.Edu;
  const esc = app.esc;
  const statuses = new Set(['Pendiente', 'Impartido', 'Parcialmente impartido', 'Aplazado', 'No se impartirá']);
  const text = value => typeof value === 'string' ? value.trim() : '';
  const list = value => Array.isArray(value) ? value : [];
  const availableText = value => esc(text(value) || 'No disponible');

  // The host supplies the exact effective-session key, its attendance confirmation,
  // and already authorized display data. This renderer does not resolve identity,
  // select a previous session, consult official PD/PA, or load any material.
  // authorizedMaterialLabels contains text only; progress contains { content, status } rows.
  function render(input) {
    const { sessionId, attendance, previousSession, plannedContent, authorizedMaterialLabels, progress } = input ?? {};
    if (!text(sessionId) || attendance?.confirmed !== true || attendance.sessionId !== sessionId) return '';

    const previous = previousSession?.closed === true ? previousSession : null;
    const materials = list(authorizedMaterialLabels).map(text).filter(Boolean);
    const rows = list(progress).filter(row => statuses.has(row?.status) && text(row.content));

    return `<section class="card stack" aria-labelledby="class-continuity-title">
      <h2 id="class-continuity-title" tabindex="-1">Panel de continuidad</h2>
      <div>
        <h3>Última sesión cerrada</h3>
        <p>Resumen: ${availableText(previous?.summary)}</p>
        <p>Unidad didáctica: ${availableText(previous?.unit)}</p>
      </div>
      <div>
        <h3>Plan de la sesión actual</h3>
        <p>Contenido previsto: ${availableText(plannedContent)}</p>
        ${materials.length ? `<p>Materiales autorizados:</p><ul>${materials.map(label => `<li>${esc(label)}</li>`).join('')}</ul>` : '<p>Materiales autorizados: No disponibles</p>'}
      </div>
      <div>
        <h3>Progreso operativo registrado</h3>
        ${rows.length ? `<ul>${rows.map(row => `<li>${esc(text(row.content))} — ${esc(row.status)}</li>`).join('')}</ul>` : '<p>No disponible</p>'}
      </div>
    </section>`;
  }

  app.classContinuity = { render };
})();
