'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

module.exports = function loadPdSample(root) {
  const sources = path.join(root, 'ui', 'fixtures', 'pd-synthetic');
  const read = name => fs.readFileSync(path.join(sources, name));
  const manifest = JSON.parse(read('manifiesto.json'));
  function verified(name) {
    const bytes = read(name);
    if (bytes.length !== manifest[name]?.size || createHash('sha256').update(bytes).digest('hex') !== manifest[name]?.sha256) {
      throw new Error(`PD synthetic artifact failed manifest check: ${name}`);
    }
    return bytes;
  }
  const sampleName = 'muestra-positiva.pdf';
  const sample = verified(sampleName);
  const result = JSON.parse(verified('resultado.json'));
  const config = JSON.parse(verified('config-demo.json'));
  const report = verified('informe-ejemplo.pdf');
  if (result.pdf_sha256 !== manifest[sampleName].sha256 || result.schema !== 'pd-lab-1'
      || result.rule_version !== config.rule.version || result.min_sessions !== config.rule.min_sessions
      || Object.entries(config.context).some(([field, value]) => result.context[field] !== value)) {
    throw new Error('PD synthetic result does not match the sample and configuration');
  }
  return {result, samplePdf: sample.toString('base64'), reportPdf: report.toString('base64')};
};
