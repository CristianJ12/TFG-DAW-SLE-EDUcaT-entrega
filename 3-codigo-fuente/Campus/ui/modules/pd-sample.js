(() => {
  'use strict';
  const app = window.Edu;
  const {result, samplePdf, reportPdf} = app.pdSampleArtifact;
  delete app.pdSampleArtifact;
  const esc = app.esc;
  const labels = {pasa:'Pasa', ajuste:'Ajuste', no_verificable:'No verificable'};

  app.pdSample = () => `<section class="card" aria-labelledby="pd-sample-title">
    <h2 id="pd-sample-title">Simulación de revisión de PDF sintético</h2>
    <p>Ejemplo simulado y precalculado para esta muestra. No procede de una auditoría ni de una ejecución del extractor.
      Campus no analiza archivos ni admite subidas.
      El contexto del PDF es ficticio e independiente de tu asignación. Consultar o descargar no modifica tu revisión.</p>
    <dl><dt>Curso de la muestra</dt><dd>${esc(result.context.curso)}</dd>
      <dt>Materia de la muestra</dt><dd>${esc(result.context.materia)}</dd>
      <dt>Centro y grupo de la muestra</dt><dd>${esc(result.context.centro)} · ${esc(result.context.grupo)}</dd>
      <dt>Regla</dt><dd>${esc(result.rule_version)} · Mínimo de sesiones: ${esc(result.min_sessions)}</dd></dl>
    <ul>${result.findings.map(finding => `<li><strong>${esc(labels[finding.status])}</strong> · ${esc(finding.unit)}
      <dl><dt>Criterio</dt><dd>${esc(finding.rule)}</dd>
        <dt>Evidencia (página ${esc(finding.page)})</dt><dd>${esc(finding.evidence ?? 'Sin evidencia inequívoca')}</dd>
        <dt>Corrección u orientación</dt><dd>${esc(finding.guidance)}</dd></dl></li>`).join('')}</ul>
    <p><small>SHA-256 de la muestra:
      <code>${esc(result.pdf_sha256)}</code></small></p>
    <p><a download="muestra-positiva.pdf" href="data:application/pdf;base64,${esc(samplePdf)}">Descargar muestra sintética</a>
      · <a download="informe-pd-sintetico.pdf" href="data:application/pdf;base64,${esc(reportPdf)}">Descargar informe PDF</a></p>
  </section>`;
})();
