// La portada comparte el enrutador del Campus. Sus secciones no son rutas privadas.
(() => {
  'use strict';
  const template = __PORTADA_HTML__;
  const compact = window.matchMedia('(max-width:900px)');
  const still = window.matchMedia('(prefers-reduced-motion:reduce), (max-width:600px), (min-height:1401px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion:reduce)');
  let lifetime;

  function connectMenu(view, signal) {
    const menu = view.getElementById('menu');
    const groups = [...menu.querySelectorAll('.desp')];
    let current = null;
    let hovered = false;

    function expand(group, hover = false) {
      current = group;
      hovered = hover;
      for (const item of groups) {
        item.classList.toggle('abierto', item === current);
        item.querySelector('button').setAttribute('aria-expanded', String(item === current));
      }
    }
    groups.forEach((item, index) => {
      const button = item.querySelector('button');
      const box = item.querySelector('.caja');
      box.id = 'grupo-' + index;
      button.setAttribute('aria-controls', box.id);
      button.addEventListener('click', () => expand(item === current && !hovered ? null : item));
      item.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && !compact.matches && !menu.querySelector(':focus-visible')) expand(item, true);
      });
      item.addEventListener('pointerleave', () => {
        if (current === item && hovered && !item.contains(view.activeElement)) expand(null);
      });
    });
    expand(null);
    compact.addEventListener('change', () => expand(null), {signal});
    // Un menú abierto con el puntero puede no tener foco dentro del Shadow DOM.
    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !current) return;
      if (current.contains(view.activeElement)) current.querySelector('button').focus();
      expand(null);
    }, {signal});
    view.addEventListener('focusin', ({target}) => {
      if (!current?.contains(target)) expand(null);
    });
    view.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (link || !menu.contains(event.target)) expand(null);
      if (!link || link.hash === '#login') return;
      const target = view.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      target.tabIndex = -1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    });
  }

  function connectMotion(view, signal) {
    const solutions = view.getElementById('soluciones');
    const coupon = view.getElementById('cupon');
    const scene = coupon.querySelector('.escena');
    let lastY = window.scrollY, frame = 0, finished = false;
    let touchY = null;
    const passive = {passive:true, signal};

    // La rueda y el gesto también indican dirección en los extremos de la página.
    function orient(delta) {
      if (!delta || reducedMotion.matches) return;
      solutions.classList.toggle('baja', delta > 0);
      solutions.classList.toggle('sube', delta < 0);
    }
    window.addEventListener('wheel', event => orient(event.deltaY), passive);
    window.addEventListener('touchstart', event => {
      touchY = event.touches[0]?.clientY;
    }, passive);
    window.addEventListener('touchmove', event => {
      const y = event.touches[0]?.clientY;
      if (touchY == null || y == null || Math.abs(touchY - y) < 4) return;
      orient(touchY - y);
      touchY = y;
    }, passive);

    // La tabulación puede llegar al enlace antes de terminar el recorrido del cupón.
    coupon.addEventListener('focusin', () => {
      finished = true;
      coupon.style.setProperty('--p', 1);
    }, {signal});

    function paint() {
      frame = 0;
      const y = window.scrollY;
      if (Math.abs(y - lastY) > 1) {
        orient(y - lastY);
        lastY = y;
      }
      if (finished || still.matches) return;
      const rect = coupon.getBoundingClientRect();
      const start = window.innerHeight * .95;
      const progress = Math.max(0, (start - rect.top) / Math.max(1, rect.height - scene.offsetHeight + start - 68));
      finished = progress >= .86;
      coupon.style.setProperty('--p', finished ? 1 : progress.toFixed(3));
    }
    function queue() { if (!frame && !reducedMotion.matches) frame = requestAnimationFrame(paint); }
    function mode() {
      coupon.classList.toggle('estatico', still.matches);
      coupon.classList.toggle('animado', !still.matches);
      if (still.matches) coupon.style.setProperty('--p', 1);
      else queue();
    }
    window.addEventListener('scroll', queue, {passive:true, signal});
    window.addEventListener('resize', queue, {signal});
    still.addEventListener('change', mode, {signal});
    signal.addEventListener('abort', () => cancelAnimationFrame(frame));
    mode();
  }

  function unmount() { lifetime?.abort(); lifetime = null; }
  function registration() {
    const view = document.querySelector('[data-portada]')?.shadowRoot;
    if (!view) return;
    for (const link of view.querySelectorAll('a[data-registro]')) {
      if (window.Edu.registrationLab) {
        link.href = window.Edu.registrationLab;
        link.removeAttribute('role');
        link.removeAttribute('aria-disabled');
      } else {
        link.removeAttribute('href');
        link.setAttribute('role','link');
        link.setAttribute('aria-disabled','true');
      }
    }
  }
  function mount(root) {
    if (lifetime && root.querySelector('[data-portada]')) return;
    unmount();
    lifetime = new AbortController();
    const host = document.createElement('div');
    host.setAttribute('data-portada','');
    const view = host.attachShadow({mode:'open'});
    view.innerHTML = template; // Solo HTML de la compilación, sin datos de sesión.
    root.replaceChildren(host);
    registration();
    window.scrollTo(0, 0);
    connectMenu(view, lifetime.signal);
    connectMotion(view, lifetime.signal);
  }
  window.Edu.portada = {mount, unmount, registration};
})();
