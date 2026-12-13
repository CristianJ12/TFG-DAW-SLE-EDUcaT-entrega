(() => {
  'use strict';
  const app = window.Edu;
  const tpl = document.createElement('template');
  tpl.innerHTML = app.misIncidenciasTemplate || '';
  let menuOpen = false;

  function expand(root, values) {
    const fill = text => text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => String(values[k] ?? ''));
    for (const node of [...root.childNodes]) {
      if (node.nodeType === 3) { node.nodeValue = fill(node.nodeValue); continue; }
      if (node.nodeType !== 1) continue;
      if (node.tagName === 'TEMPLATE') {
        if (values[node.dataset.if]) {
          const frag = node.content.cloneNode(true);
          expand(frag, values);
          node.before(frag);
        }
        node.remove();
      } else {
        for (const attr of node.attributes) node.setAttribute(attr.name, fill(attr.value));
        expand(node, values);
      }
    }
  }

  function initials(name) {
    return String(name || 'PR').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || 'PR';
  }

  function render(actor = app.user?.()) {
    if (app.espacioA && !app.capabilities.demoOptions?.samples) app.espacioA.reset();
    const frag = tpl.content.cloneNode(true);
    expand(frag, {
      name: actor?.name || 'Profesorado',
      roleLabel: actor?.label || 'Profesorado',
      initials: initials(actor?.name),
      menuOpen,
      menuAria: String(menuOpen)
    });
    const wrap = document.createElement('div');
    wrap.appendChild(frag);
    for (const a of wrap.querySelectorAll('a[href^="#"]')) {
      if (!a.dataset.action && !app.canNavigate(a.hash.slice(1))) a.remove();
    }
    if (!app.capabilities.demoOptions?.samples) wrap.querySelector('[aria-labelledby="Compra"]')?.remove();
    if (!app.capabilities.demoOptions?.badges) wrap.querySelectorAll('.chipD').forEach(el=>el.remove());
    return wrap.innerHTML;
  }

  function repaint() {
    const host = document.querySelector('[data-mis-incidencias]');
    if (!host) return;
    host.outerHTML = render();
  }

  document.addEventListener('click', event => {
    const btn = event.target.closest('[data-mis-incidencias] [data-inc-action="toggle-menu"]');
    if (!btn) return;
    menuOpen = !menuOpen;
    repaint();
    document.querySelector('[data-mis-incidencias] .menu-b')?.focus();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuOpen && document.querySelector('[data-mis-incidencias]')) {
      menuOpen = false;
      repaint();
      document.querySelector('[data-mis-incidencias] .menu-b')?.focus();
    }
  });

  window.addEventListener('hashchange', () => {
    if (window.location.hash !== '#mis-incidencias') menuOpen = false;
  });

  app.misIncidencias = { render, repaint };
})();
