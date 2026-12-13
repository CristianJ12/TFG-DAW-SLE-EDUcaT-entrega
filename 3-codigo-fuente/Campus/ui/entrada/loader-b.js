(() => {
  'use strict';
  const app = window.Edu || (window.Edu = {});
  let seq = 0;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function svg(size = 48, { decorative = false, cls = '' } = {}) {
    const id = 'ld-m-' + (++seq);
    const a11y = decorative ? 'aria-hidden="true"' : 'role="img" aria-label="Cargando"';
    const extra = cls ? ' ' + cls : '';
    return `<svg class="ld${extra}" ${a11y} viewBox="0 0 128 128" width="${Number(size)}" height="${Number(size)}">` +
      `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128">` +
      `<rect width="128" height="128" fill="#FFFFFF"></rect>` +
      `<rect class="t" x="24" y="42" width="80" height="22" rx="1.5" fill="#000000"></rect>` +
      `<rect class="t" x="53" y="42" width="22" height="88" fill="#000000"></rect>` +
      `</mask></defs>` +
      `<g mask="url(#${id})">` +
      `<path class="p p1" fill="#2456A6" d="M 0,0 H 36 A 28,28 0 0 1 64,28 V 64 H 28 A 28,28 0 0 1 0,36 Z"></path>` +
      `<path class="p p2" fill="#6740A6" d="M 128,0 H 92 A 28,28 0 0 0 64,28 V 64 H 100 A 28,28 0 0 0 128,36 Z"></path>` +
      `<path class="p p4" fill="#276C50" d="M 0,128 V 92 A 28,28 0 0 1 28,64 H 64 V 100 A 28,28 0 0 1 36,128 Z"></path>` +
      `<path class="p p3" fill="#94501D" d="M 128,128 V 92 A 28,28 0 0 0 100,64 H 64 V 100 A 28,28 0 0 0 92,128 Z"></path>` +
      `</g></svg>`;
  }

  function renderScreen({ text = 'Cargando tu día…', subtext = '', overlay = false } = {}) {
    const cls = overlay ? 'loader-b loader-b-velo' : 'loader-b loader-b-screen';
    const size = overlay ? 180 : 140;
    const svgCls = overlay ? 'ld-velo' : 'ld-screen';
    return `<div class="${cls}" role="status" aria-live="polite" data-loader-b="screen">` +
      svg(size, { decorative: false, cls: svgCls }) +
      `<p class="cargando">${esc(text)}</p>` +
      (subtext ? `<p class="sub">${esc(subtext)}</p>` : '') +
      `</div>`;
  }

  function renderCard({ text = 'Cargando…' } = {}) {
    return `<div class="loader-b loader-b-card" role="status" aria-live="polite" data-loader-b="card">` +
      svg(48, { decorative: false }) +
      `<span class="cargando">${esc(text)}</span>` +
      `</div>`;
  }

  function renderButton({ text = 'Cargando…', variant = 'primary' } = {}) {
    const icon = variant === 'secondary'
      ? svg(20, { decorative: true })
      : `<span class="ld-badge">${svg(22, { decorative: true })}</span>`;
    return `<span class="loader-b loader-b-inline" role="status" data-loader-b="button">${icon}<span>${esc(text)}</span></span>`;
  }

  function mountScreen(container, opts = {}) {
    const host = container || document.body;
    const wrap = document.createElement('div');
    wrap.innerHTML = renderScreen(opts);
    const node = wrap.firstElementChild;
    host.appendChild(node);
    return () => { if (node.parentNode) node.parentNode.removeChild(node); };
  }

  function mountCard(container, opts = {}) {
    if (!container) return () => {};
    const prev = container.innerHTML;
    container.innerHTML = renderCard(opts);
    return () => { container.innerHTML = prev; };
  }

  function mountButton(button, opts = {}) {
    if (!button) return () => {};
    const prevHtml = button.innerHTML;
    const prevDisabled = button.disabled;
    const prevBusy = button.getAttribute('aria-busy');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.innerHTML = renderButton(opts);
    return () => {
      button.innerHTML = prevHtml;
      button.disabled = prevDisabled;
      if (prevBusy == null) button.removeAttribute('aria-busy');
      else button.setAttribute('aria-busy', prevBusy);
    };
  }

  app.loaderB = {
    svg,
    renderScreen,
    renderCard,
    renderButton,
    mountScreen,
    mountCard,
    mountButton
  };
})();
