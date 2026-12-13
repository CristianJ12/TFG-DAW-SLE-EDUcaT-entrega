(() => {
  'use strict';
  const app = window.Edu;
  const tpl = document.createElement('template');
  tpl.innerHTML = app.espacioATemplate || '';
  const state = { vista: 'espacio', paq: 0, carga: false, menu: false, timer: 0 };

  function lookup(values, key) {
    return key.split('.').reduce((v, part) => v?.[part], values);
  }
  function expand(root, values) {
    const fill = text => text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => String(lookup(values, k) ?? ''));
    for (const node of [...root.childNodes]) {
      if (node.nodeType === 3) { node.nodeValue = fill(node.nodeValue); continue; }
      if (node.nodeType !== 1) continue;
      if (node.tagName === 'TEMPLATE') {
        const cond = node.dataset.if;
        if (values[cond]) {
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

  function valuesFor(actor) {
    const canProg = app.canNavigate('pd-v1');
    const v = state.vista;
    return {
      name: actor?.name || 'Profesorado',
      roleLabel: actor?.label || 'Profesorado',
      initials: initials(actor?.name),
      menuOpen: state.menu,
      menuAria: String(state.menu),
      vEsp: v === 'espacio',
      vPaq: v === 'paquetes',
      vPas: v === 'pasarela',
      vErr: v === 'error',
      canProgramacion: canProg,
      noProgramacion: !canProg,
      s1: state.paq === 1 ? 'sel' : '', a1: String(state.paq === 1),
      s2: state.paq === 2 ? 'sel' : '', a2: String(state.paq === 2),
      s3: state.paq === 3 ? 'sel' : '', a3: String(state.paq === 3),
      conPaq: state.paq > 0,
      sinPaq: state.paq === 0,
      ayudaPaq: state.paq ? '' : 'Elige primero un paquete.',
      paqNombre: state.paq ? 'Paquete ' + state.paq : '—',
      noCarga: !state.carga,
      carga: state.carga
    };
  }

  function render(actor = app.user?.()) {
    if (app.espacioA && !app.capabilities.demoOptions?.samples) app.espacioA.reset();
    const frag = tpl.content.cloneNode(true);
    expand(frag, valuesFor(actor));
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
    const host = document.querySelector('[data-espacio-a]');
    if (!host) return;
    host.outerHTML = render();
  }

  function go(vista) {
    clearTimeout(state.timer);
    state.vista = vista;
    state.carga = false;
    state.menu = false;
    repaint();
    try { window.scrollTo(0, 0); } catch (_) {}
  }

  function reset() {
    clearTimeout(state.timer);
    state.vista = 'espacio';
    state.paq = 0;
    state.carga = false;
    state.menu = false;
  }

  document.addEventListener('click', event => {
    const btn = event.target.closest('[data-espacio-a] [data-esp-action]');
    if (!btn) return;
    const action = btn.dataset.espAction;
    if (action === 'toggle-menu') {
      state.menu = !state.menu;
      repaint();
      document.querySelector('[data-espacio-a] .menu-b')?.focus();
    } else if (action === 'ir-espacio') {
      go('espacio');
    } else if (action === 'ir-paquetes') {
      go('paquetes');
    } else if (action === 'elegir-paq') {
      state.paq = Number(btn.dataset.paq) || 0;
      repaint();
      document.querySelector(`[data-espacio-a] [data-paq="${state.paq}"]`)?.focus();
    } else if (action === 'ir-pasarela' && state.paq > 0) {
      go('pasarela');
    } else if (action === 'pagar' && !state.carga) {
      state.carga = true;
      repaint();
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      state.timer = setTimeout(() => go('error'), reduce ? 120 : 1400);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && state.menu && document.querySelector('[data-espacio-a]')) {
      state.menu = false;
      repaint();
      document.querySelector('[data-espacio-a] .menu-b')?.focus();
    }
  });

  window.addEventListener('hashchange', () => {
    if (window.location.hash !== '#espacio') reset();
  });

  app.espacioA = { render, reset, repaint };
})();
