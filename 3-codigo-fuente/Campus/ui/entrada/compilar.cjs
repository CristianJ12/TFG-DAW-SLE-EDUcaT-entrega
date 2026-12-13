'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
module.exports = () => {
  const body = read('portada.html').replace(/src="\.\/([a-z]+\.png)"/g, (_, file) => {
    const image = fs.readFileSync(path.join(__dirname, file));
    return 'src="data:image/png;base64,' + image.toString('base64') + '"';
  });
  const html = '<style>' + read('portada.css') + '</style>' + body;
  return read('portada.js').replace('__PORTADA_HTML__', () => JSON.stringify(html));
};
