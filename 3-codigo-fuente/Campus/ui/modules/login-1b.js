// Variante de acceso conectada. La sesión y el perfil siempre proceden de Spring.
(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  function brandFlower(id, className) {
    return `<svg class="${className}" aria-hidden="true" focusable="false" viewBox="0 0 128 128">
      <defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128"><rect width="128" height="128" fill="white"/><rect class="educat-login-cut" x="24" y="42" width="80" height="22" rx="1.5"/><rect class="educat-login-cut" x="53" y="42" width="22" height="88"/></mask></defs>
      <g mask="url(#${id})"><path fill="#2456A6" d="M 0,0 H 36 A 28,28 0 0 1 64,28 V 64 H 28 A 28,28 0 0 1 0,36 Z"/><path fill="#6740A6" d="M 128,0 H 92 A 28,28 0 0 0 64,28 V 64 H 100 A 28,28 0 0 0 128,36 Z"/><path fill="#276C50" d="M 0,128 V 92 A 28,28 0 0 1 28,64 H 64 V 100 A 28,28 0 0 1 36,128 Z"/><path fill="#94501D" d="M 128,128 V 92 A 28,28 0 0 0 100,64 H 64 V 100 A 28,28 0 0 0 92,128 Z"/></g></svg>`;
  }

  const closeIcon = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const arrow = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
  const profileLabels = new Map([
    ['prof_normal', 'Profesor'], ['prof_tutor', 'Profesor tutor'],
    ['prof_jefatura', 'Jefatura de estudios'], ['prof_director', 'Dirección'],
    ['fam_normal', 'Familiar'], ['alu_normal', 'Alumno'], ['admin', 'Administración']
  ]);

  function modal(id, title, body) {
    return `<dialog id="${id}" class="educat-modal" aria-labelledby="${id}-title">
      <div class="educat-modal-header"><h2 id="${id}-title">${id === 'educat-demo' ? '<span aria-hidden="true" class="educat-demo-badge">D</span>' : ''}${title}</h2>
      <button type="button" class="educat-modal-close" aria-label="Cerrar">${closeIcon}</button></div>
      ${body}</dialog>`;
  }

  function wireModal(trigger, dialog) {
    trigger.addEventListener('click', () => {
      dialog.showModal();
      trigger.setAttribute('aria-expanded', 'true');
    });
    dialog.querySelector('.educat-modal-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      trigger.setAttribute('aria-expanded', 'false');
      if (trigger.isConnected && !trigger.disabled && !dialog.open) trigger.focus();
    });
  }

  async function submit(root, login, fields) {
    if (!root.isConnected || root.hasAttribute('aria-busy') || app.user()) return;
    const enter = root.querySelector('.educat-login-submit');
    const notice = root.querySelector('[data-feedback]');
    notice.textContent = '';
    root.setAttribute('aria-busy', 'true');
    if (app.loaderB) enter.innerHTML = app.loaderB.renderButton({text:'Entrando…'});
    else enter.textContent = 'Entrando…';
    const controls = [...root.querySelectorAll('button:not(:disabled)')];
    controls.forEach(button => { button.disabled = true; });
    try {
      await login(fields);
    } finally {
      root.removeAttribute('aria-busy');
      controls.forEach(button => { button.disabled = false; });
      enter.textContent = 'Entrar';
      if (root.isConnected && notice.dataset.kind === 'error' && notice.textContent) notice.focus();
    }
  }

  function updateDemo(slot, data, login) {
    slot.replaceChildren();
    if (data?.enabled !== true || !Array.isArray(data.users) || !data.password || typeof data.password !== 'string') return;
    const enabled = new Map(app.p0.demoOptions(data.users.filter(item => typeof item?.username === 'string')));
    // Los siete perfiles de la presentación y la segunda familia de laboratorio son distintos.
    const accounts = [...profileLabels.keys()].filter(id => enabled.has(id));
    if (!accounts.length) return;
    if (enabled.has('fam_tutorias_2')) accounts.push('fam_tutorias_2');
    const buttons = accounts.map(id => {
      const row = `<button class="educat-demo-row" type="button">
        <span class="educat-demo-badge" aria-hidden="true">D</span>
        <span class="educat-demo-account"><b>${esc(profileLabels.get(id) || enabled.get(id))}</b><span>${esc(id)}</span></span>${arrow}
      </button>`;
      return profileLabels.has(id) ? row : `<details><summary>Otra cuenta de tutorías</summary>${row}</details>`;
    }).join('');
    slot.innerHTML = `<button class="educat-demo-open" type="button" aria-haspopup="dialog" aria-controls="educat-demo" aria-expanded="false">Demo</button>
      ${modal('educat-demo', 'Elegir perfil de demostración', '<p class="educat-demo-note">Cuentas de prueba. No hay datos reales.</p><div class="educat-demo-list">' + buttons + '</div>')}`;
    const dialog = slot.querySelector('dialog');
    const open = slot.querySelector('.educat-demo-open');
    wireModal(open, dialog);
    if (data.options?.badges === false) {
      dialog.querySelectorAll('.educat-demo-badge').forEach(node => node.remove());
      dialog.classList.add('without-badges');
    }
    dialog.querySelectorAll('.educat-demo-row').forEach((button, index) => {
      button.addEventListener('click', () => {
        if (!dialog.open || !slot.isConnected || app.user()) return;
        const fields = new FormData();
        fields.set('username', accounts[index]);
        fields.set('password', data.password);
        dialog.close();
        void submit(slot.closest('.educat-login'), login, fields);
      });
    });
  }

  function mount(root, feedback, data, login) {
    window.scrollTo(0, 0);
    root.innerHTML = `<div class="educat-login">
      <a class="skip" href="#contenido" data-action="skip-content">Saltar al contenido</a>
      <div class="educat-login-demo" data-demo-login></div>
      <main class="educat-login-main" id="contenido" tabindex="-1">
        <div class="educat-login-brand">${brandFlower('educat-login-brand-mask', 'educat-login-mark')}<span><b translate="no">EDUcaT</b></span></div>
        <form class="educat-login-form" data-action="login" method="post">
          <div class="educat-login-intro"><h1>Te damos la bienvenida</h1><p>Entra con el usuario que te ha dado el colegio. EDUcaT te mostrará lo que corresponde a tu perfil.</p></div>
          <p class="educat-login-error" data-feedback tabindex="-1" role="${feedback.kind === 'error' ? 'alert' : 'status'}" data-kind="${esc(feedback.kind)}" aria-live="polite">${esc(feedback.message)}</p>
          <label class="educat-login-field" for="login-user">Usuario
            <input id="login-user" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="nombre.apellido" required>
          </label>
          <div class="educat-login-field"><label for="login-pass">Contraseña</label>
            <div class="educat-login-password">
              <input id="login-pass" name="password" type="password" autocomplete="current-password" required>
              <button class="educat-login-toggle" type="button" aria-controls="login-pass" aria-pressed="false">Mostrar</button>
            </div>
          </div>
          <div class="educat-login-options">
            <label class="educat-login-remember" title="Esta opción no está disponible en el laboratorio"><input type="checkbox" name="remember" disabled>Recordarme en este equipo<span class="sr-only"> (no disponible en el laboratorio)</span></label>
            <span class="educat-login-forgot" role="link" aria-disabled="true">¿Has olvidado la contraseña?</span>
          </div>
          <button class="educat-login-submit" type="submit">Entrar</button>
          <p class="educat-login-help" id="ayuda-acceso" tabindex="-1">¿No puedes entrar? La secretaría del colegio puede restablecer tu acceso.</p>
        </form>
        <div class="educat-login-footer">
          ${app.registrationLab
            ? `<a href="${esc(app.registrationLab)}">Registrar un centro</a>`
            : '<span role="link" aria-disabled="true">Registrar un centro</span>'}
          <span class="educat-login-dot" aria-hidden="true">·</span>
          <a href="#portada">Volver a la portada</a>
          <span class="educat-login-dot" aria-hidden="true">·</span>
          <button type="button" aria-controls="educat-access" aria-haspopup="dialog" aria-expanded="false">Accesibilidad</button>
          <span class="educat-login-dot" aria-hidden="true">·</span>
          <button type="button" aria-controls="educat-privacy" aria-haspopup="dialog" aria-expanded="false">Privacidad</button>
        </div>
      </main>
      ${brandFlower('educat-login-watermark-mask', 'educat-login-watermark')}
      ${modal('educat-access', 'Accesibilidad', '<p>Usa Tab para avanzar, Mayús y Tab para retroceder y Escape para cerrar una ventana. Puedes reducir el movimiento en los ajustes de tu dispositivo.</p>')}
      ${modal('educat-privacy', 'Privacidad en el laboratorio', '<p>Utiliza solo cuentas de prueba y datos ficticios. El servidor gestiona la sesión. Al terminar, pulsa «Cerrar sesión», especialmente en equipos compartidos.</p>')}
    </div>`;
    const screen = root.querySelector('.educat-login');
    const password = screen.querySelector('#login-pass');
    const toggle = screen.querySelector('.educat-login-toggle');
    toggle.addEventListener('click', () => {
      const reveal = password.type === 'password';
      password.type = reveal ? 'text' : 'password';
      toggle.textContent = reveal ? 'Ocultar' : 'Mostrar';
      toggle.setAttribute('aria-pressed', String(reveal));
    });
    const form = screen.querySelector('.educat-login-form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      event.stopPropagation();
      void submit(screen, login, form);
    });
    screen.querySelectorAll('.educat-login-footer button').forEach(trigger =>
      wireModal(trigger, screen.querySelector('#' + trigger.getAttribute('aria-controls'))));
    updateDemo(screen.querySelector('[data-demo-login]'), data, login);
  }

  function registration() {
    const link=document.querySelector('.educat-login-footer > :first-child');
    if (!link || link.hasAttribute('href')===!!app.registrationLab) return;
    const updated=document.createElement(app.registrationLab?'a':'span');
    updated.textContent=link.textContent;
    if (app.registrationLab) updated.href=app.registrationLab;
    else { updated.setAttribute('role','link'); updated.setAttribute('aria-disabled','true'); }
    link.replaceWith(updated);
  }
  app.brandLogin = { mount, updateDemo, registration };
})();
