(function () {
  'use strict';
  const app = window.Edu;
  const esc = app.esc;
  const fields = ['displayName', 'email', 'phone', 'locale', 'bio', 'avatarDataUrl'];
  const avatarIcons = [
    ["Libro", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 4h12a3 3 0 013 3v13H7a3 3 0 01-3-3zM4 17a3 3 0 013-3h12\"></path></svg>"],
    ["Lápiz", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20l1-4L16 5l3 3L8 19zM14 7l3 3\"></path></svg>"],
    ["Calculadora", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"5\" y=\"3\" width=\"14\" height=\"18\" rx=\"2\"></rect><path d=\"M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2\"></path></svg>"],
    ["Ciencias", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8\"></path></svg>"],
    ["Mundo", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18\"></path></svg>"],
    ["Música", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 18V5l11-2v13\"></path><circle cx=\"6\" cy=\"18\" r=\"3\"></circle><circle cx=\"17\" cy=\"16\" r=\"3\"></circle></svg>"],
    ["Deporte", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18\"></path></svg>"],
    ["Estrella", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17l-5.6 3.3 1.2-6.3L3 9.6l6.3-.8z\"></path></svg>"],
    ["Naturaleza", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l8-8\"></path></svg>"],
    ["Ordenador", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"4\" y=\"5\" width=\"16\" height=\"11\" rx=\"2\"></rect><path d=\"M2 20h20\"></path></svg>"],
    ["Arte", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 003-3c0-6-4-11-8-11zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01\"></path></svg>"],
    ["Sonrisa", "<svg class=\"\" aria-hidden=\"true\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M8 14a5 5 0 008 0M9 9.5h.01M15 9.5h.01\"></path></svg>"],
  ];
  const brand = "<svg role=\"img\" aria-label=\"EDUcaT\" width=\"36\" height=\"36\" viewBox=\"0 0 128 128\"><defs><mask id=\"perfil-b-marca\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"128\" height=\"128\"><rect width=\"128\" height=\"128\" fill=\"#FFFFFF\"></rect><rect x=\"24\" y=\"42\" width=\"80\" height=\"22\" rx=\"1.5\" fill=\"#000000\"></rect><rect x=\"53\" y=\"42\" width=\"22\" height=\"88\" fill=\"#000000\"></rect></mask></defs><g mask=\"url(#perfil-b-marca)\"><path fill=\"#2456A6\" d=\"M 0,0 H 36 A 28,28 0 0 1 64,28 V 64 H 28 A 28,28 0 0 1 0,36 Z\"></path><path fill=\"#6740A6\" d=\"M 128,0 H 92 A 28,28 0 0 0 64,28 V 64 H 100 A 28,28 0 0 0 128,36 Z\"></path><path fill=\"#276C50\" d=\"M 0,128 V 92 A 28,28 0 0 1 28,64 H 64 V 100 A 28,28 0 0 1 36,128 Z\"></path><path fill=\"#94501D\" d=\"M 128,128 V 92 A 28,28 0 0 0 100,64 H 64 V 100 A 28,28 0 0 0 92,128 Z\"></path></g></svg>";
  const bell = "<svg aria-hidden=\"true\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 17V11a6 6 0 1112 0v6l1.5 2h-15z\"></path><path d=\"M10 21h4\"></path></svg>";
  const mail = "<svg aria-hidden=\"true\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2.5\"></rect><path d=\"M3.5 7.5l8.5 6 8.5-6\"></path></svg>";
  const logout = "<svg aria-hidden=\"true\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4M15 8l4 4-4 4M19 12H9\"></path></svg>";
  const pencil = "<svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5z\"></path><path d=\"M15 5l4 4\"></path></svg>";
  const drafts = new Map();
  let photoLoading = false;
  let photoGeneration = 0, profileSaving = false;
  const initialProfiles = () => Object.fromEntries(app.people.map((person, index) => [person.id, {
    userId: person.id, displayName: person.name, email: `${person.id.slice(2)}@educat.example`,
    phone: `+34 600 000 ${String(101 + index)}`, locale: 'es',
    bio: `Cuenta ficticia de ${person.label.toLocaleLowerCase('es')} para explorar EDUcaT.`, avatarDataUrl: ''
  }]));
  app.seed('profiles', initialProfiles);
  function stored() {
    const id = app.user()?.id;
    if (app.isConnected) return app.state.profile?.userId === id ? app.state.profile : null;
    if (!app.state.profiles) app.seed('profiles', initialProfiles);
    return app.state.profiles?.[id] || null;
  }
  function draft() {
    const id = app.user()?.id;
    if (!id || !stored()) return null;
    if (!drafts.has(id)) drafts.set(id, { values: { ...stored() }, dirty: false });
    return drafts.get(id);
  }
  function safeAvatar(value) { if (typeof value !== 'string' || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(value)) return ''; const encoded = value.split(',')[1]; const bytes = encoded.length * 3 / 4 - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0); return bytes <= 131072 ? value : ''; }
  function initials(name) { return String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join(''); }
  function avatar(value, name) {
    const url = safeAvatar(value);
    return url ? `<img class="profile-avatar" src="${esc(url)}" alt="Foto de ${esc(name)}" width="88" height="88">` : `<span class="profile-avatar profile-initials" aria-label="Sin foto de perfil">${esc(initials(name))}</span>`;
  }
  const animationRoles = ['teacher', 'tutor', 'head', 'director'];
  let animation = null;

  // The host passes only routes already authorized by the Campus.
  app.profileBHeader = (person, routes) => {
    const allowed = new Set(routes);
    const teacher = person.role === 'teacher';
    const links = [[teacher ? 'Mi día' : 'Inicio', 'home']];
    if (teacher || person.role === 'tutor') links.push(['Horario', 'horario']);
    links.push(['Fichaje', 'fichaje'], ['Espacio personal', 'espacio'], ['Mis incidencias', 'mis-incidencias']);
    return `<header class="perfil-b-top">
      <a class="perfil-b-marca" href="#home">${brand}<span>EDUcaT</span></a>
      <nav aria-label="Principal">${links.filter(([, route]) => allowed.has(route)).map(([label, route]) => `<a href="#${route}">${label}</a>`).join('')}</nav>
      <div class="perfil-b-user">
        ${allowed.has('messages') ? `<a class="perfil-b-circle" href="#messages" aria-label="Mensajes">${mail}</a>` : ''}
        ${allowed.has('notifications') ? `<a class="perfil-b-circle" href="#notifications" aria-label="Avisos">${bell}</a>` : ''}
        <a class="perfil-b-identity" href="#profile" aria-current="page">${avatar(stored()?.avatarDataUrl, person.name)}<span><b>${esc(person.name)}</b><small>${esc(person.label)}</small></span></a>
        <button class="perfil-b-salir" type="button" data-action="logout">${logout}Salir</button>
      </div>
    </header>`;
  };

  function animationAvailable(person) {
    return app.isConnected && animationRoles.includes(person.role) && typeof app.animationPreference === 'function';
  }
  async function changeAnimation(write = false) {
    const person = app.user();
    if (!person || !animationAvailable(person)) return;
    if (animation?.actor !== person.id) animation = { actor: person.id };
    const pending = animation;
    if (pending.busy || (write && typeof pending.enabled !== 'boolean')) return;
    pending.busy = true;
    const sync = () => {
      if (animation !== pending || app.user()?.id !== pending.actor) return;
      const button = document.querySelector('[data-profile-animation]');
      const text = document.querySelector('[data-profile-animation-state]');
      if (!button || !text) return;
      const known = typeof pending.enabled === 'boolean';
      button.setAttribute('aria-disabled', String(pending.busy || !known));
      button.setAttribute('aria-checked', String(pending.enabled === true));
      text.textContent = pending.error || (pending.busy ? 'Consultando…' : pending.enabled ? 'Activada' : 'Desactivada');
      const retry = document.querySelector('[data-profile-animation-retry]');
      if (retry) retry.hidden = known || pending.busy || !pending.error;
    };
    sync();
    try {
      pending.enabled = await app.animationPreference(write ? !pending.enabled : undefined);
      pending.error = '';
    } catch {
      pending.error = write ? 'No se pudo guardar. Vuelve a intentarlo.' : 'No se pudo consultar la preferencia.';
    } finally {
      pending.busy = false;
      sync();
    }
  }
  window.addEventListener('hashchange', () => { if (window.location.hash !== '#profile') animation = null; });

  function render() {
    const person = app.user();
    const saved = stored();
    if (!saved) return '<section class="page-header"><h1>Mi perfil</h1></section><p class="notice" role="alert">No se ha podido cargar tu perfil. Tus datos no se han sustituido por datos de demostración.</p><button class="button" data-action="profile-reload">Volver a cargar</button>';
    const edit = drafts.get(person.id);
    const data = edit?.dirty ? edit.values : saved;
    const accountName = app.isConnected ? 'Lo gestiona Secretaría' : app.people.find(entry => entry.id === person.id)?.name || person.name;
    const useAnimation = animationAvailable(person);
    const pref = useAnimation && animation?.actor === person.id ? animation : null;
    const known = typeof pref?.enabled === 'boolean';
    if (useAnimation && !pref) Promise.resolve().then(() => {
      if (document.querySelector('[data-profile-animation]') && app.user()?.id === person.id) changeAnimation();
    });
    const inicio = person.role === 'teacher' ? 'Mi día' : 'Inicio';
    return `<div class="perfil-b">
      <a class="perfil-b-volver" href="#home">‹ Volver a ${inicio}</a>
      <div class="perfil-b-cab"><h1>Mi perfil</h1><p>Tus datos personales. Los datos del centro los gestiona Secretaría.</p></div>
      <form class="perfil-b-form" data-action="profile-update" data-profile-form aria-busy="${profileSaving}">
        <fieldset data-profile-fields ${profileSaving ? 'disabled' : ''}>
          <legend class="sr-only">Editar mi perfil</legend>
          <div class="perfil-b-card perfil-b-resumen">
            <details class="perfil-b-galeria" data-profile-gallery>
              <summary aria-label="Cambiar icono"><span data-profile-preview>${avatar(data.avatarDataUrl, data.displayName)}</span><span class="perfil-b-lapiz">${pencil}</span></summary>
              <div class="perfil-b-opciones" role="group" aria-label="Galería de iconos">
                <button type="button" data-action="profile-remove-photo" aria-label="Usar mis iniciales">${esc(initials(data.displayName))}</button>
                ${avatarIcons.map(([name, icon], index) => `<button type="button" data-action="profile-pick-icon" data-profile-icon="${index}" aria-label="${name}" title="${name}">${icon}</button>`).join('')}
              </div>
              <label class="perfil-b-campo">Foto de perfil<input type="file" name="photo" accept="image/png,image/jpeg" data-profile-photo aria-describedby="profile-photo-help"><span id="profile-photo-help" class="perfil-b-hint">PNG o JPEG, hasta 128 KiB y 1024 × 1024 píxeles.</span></label>
            </details>
            <b>${esc(data.displayName)}</b><p>${esc(person.label)}${person.group ? ` · Grupo ${esc(person.group)}` : ''}</p>
            ${!app.isConnected ? '<a href="#accounts">Cambiar cuenta de demostración</a>' : ''}
          </div>
          <div class="perfil-b-card perfil-b-datos">
            <h2>Datos personales</h2>
            <div class="perfil-b-grid">
              <div class="perfil-b-campo">Nombre completo<span class="perfil-b-ro">${esc(accountName)}</span></div>
              <label class="perfil-b-campo">Apodo <span class="perfil-b-hint">Cómo te llamamos en la app</span><input name="displayName" value="${esc(data.displayName)}" required maxlength="100" autocomplete="nickname"></label>
              <div class="perfil-b-campo">Cargo<span class="perfil-b-ro">${esc(person.label)}</span></div>
              <div class="perfil-b-campo">Centro<span class="perfil-b-ro">Lo gestiona Secretaría</span></div>
            </div>
            <h2>Contacto</h2>
            <div class="perfil-b-grid">
              <label class="perfil-b-campo">Teléfono móvil<input name="phone" value="${esc(data.phone)}" type="tel" maxlength="25" autocomplete="tel"></label>
              <label class="perfil-b-campo">Correo personal<span class="perfil-b-hint">Correo de contacto personal</span><input name="email" value="${esc(data.email)}" type="email" maxlength="120" autocomplete="email" spellcheck="false"></label>
              <div class="perfil-b-campo perfil-b-wide">Correo del centro<span class="perfil-b-ro">No disponible</span></div>
            </div>
            <h2>Contraseña</h2>
            <div class="perfil-b-fila perfil-b-seguridad"><p>La recuperación de contraseña aún no está disponible.</p><button class="perfil-b-sec perfil-b-sm" type="button" disabled>Solicitar cambio de contraseña</button></div>
            <h2>Preferencias</h2>
            <div class="perfil-b-fila"><div><b>Animación al terminar el día</b><p>Al terminar el día se abre el libro mágico y después vuelves a la portada. Si la quitas, vas directo a la portada.</p>
              <span class="perfil-b-hint" data-profile-animation-state role="status">${!useAnimation ? 'No disponible para esta cuenta.' : pref?.error || (known ? (pref.enabled ? 'Activada' : 'Desactivada') : 'Consultando…')}</span>
              ${useAnimation ? `<button class="perfil-b-sec perfil-b-sm" type="button" data-action="profile-read-animation" data-profile-animation-retry ${pref?.error && !known ? '' : 'hidden'}>Reintentar</button>` : ''}
              </div><button type="button" role="switch" aria-label="Animación al terminar el día" aria-checked="${pref?.enabled === true}" aria-disabled="${!known || !!pref?.busy}" class="perfil-b-sw" ${useAnimation ? 'data-action="profile-toggle-animation" data-profile-animation' : 'disabled'}><span></span></button></div>
            <details class="perfil-b-extras"><summary>Idioma y presentación</summary>
              <div class="perfil-b-grid">
                <label class="perfil-b-campo">Idioma de preferencia<select name="locale">${[['es', 'Español'], ['ca', 'Catalán'], ['en', 'Inglés']].map(([value, title]) => `<option value="${value}" ${data.locale === value ? 'selected' : ''}>${title}</option>`).join('')}</select><span class="perfil-b-hint">Se guarda tu preferencia. La interfaz está disponible en español.</span></label>
                <label class="perfil-b-campo">Sobre mí<textarea name="bio" rows="3" maxlength="500">${esc(data.bio)}</textarea></label>
              </div>
            </details>
            <input type="hidden" name="avatarDataUrl" value="${esc(data.avatarDataUrl || '')}">
            <div class="perfil-b-pie"><p data-profile-state role="status">${profileSaving ? 'Guardando perfil…' : edit?.dirty ? 'Hay cambios sin guardar.' : 'Sin cambios.'}</p><div>
              <button class="perfil-b-sec" type="button" data-action="profile-discard">Deshacer</button><button class="perfil-b-pri" type="submit">Guardar cambios</button></div></div>
          </div>
        </fieldset>
      </form>
    </div>`;
  }
  function message(text, error = false) { const node = document.querySelector('[data-profile-state]'); if (node) { node.textContent = text; node.setAttribute('role', error ? 'alert' : 'status'); } if (error) app.toast(text, 'error'); }
  function mark() { const edit = draft(); if (edit) { edit.dirty = true; message('Tienes cambios sin guardar.'); } return edit; }
  function capture(form) {
    const edit = draft();
    if (!edit) return null;
    const data = new FormData(form);
    for (const key of fields) edit.values[key] = String(data.get(key) ?? '').trim();
    edit.dirty = true;
    return edit.values;
  }
  function validate(values) {
    if (!values.displayName || values.displayName.length > 100) return 'Escribe un nombre de entre 1 y 100 caracteres.';
    if (values.email.length > 120 || values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return 'Escribe un correo válido o deja el campo vacío.';
    if (values.phone.length > 25 || values.phone && !/^[+\d\s().-]+$/.test(values.phone)) return 'Revisa el teléfono; usa números, espacios, +, paréntesis o guiones.';
    if (!['es', 'ca', 'en'].includes(values.locale)) return 'Selecciona un idioma de la lista.';
    if (values.bio.length > 500) return 'Sobre mí admite hasta 500 caracteres.';
    if (values.avatarDataUrl && !safeAvatar(values.avatarDataUrl)) return 'La foto debe ser una imagen PNG o JPEG válida.';
    return '';
  }
  function updatePhoto(value) {
    const edit = mark(); if (!edit) return;
    edit.values.avatarDataUrl = value;
    const hidden = document.querySelector('[data-profile-form] [name="avatarDataUrl"]'); if (hidden) hidden.value = value;
    const preview = document.querySelector('[data-profile-preview]'); if (preview) preview.innerHTML = avatar(value, edit.values.displayName);
  }
  document.addEventListener('input', event => {
    if (profileSaving) return;
    const form = event.target.closest?.('[data-profile-form]');
    if (!form || !fields.includes(event.target.name)) return;
    const edit = mark(); if (edit) edit.values[event.target.name] = event.target.value;
  });
  document.addEventListener('change', event => {
    if (profileSaving) return;
    const input = event.target;
    if (input.name === 'locale' && input.closest?.('[data-profile-form]')) { const edit = mark(); if (edit) edit.values.locale = input.value; }
    if (!input.matches?.('[data-profile-photo]')) return;
    const file = input.files?.[0]; if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 131072) { input.value = ''; return message('Elige un PNG o JPEG de hasta 128 KiB.', true); }
    const actorId = app.user()?.id, generation = ++photoGeneration;
    const currentRead = () => generation === photoGeneration && actorId === app.user()?.id && !profileSaving;
    photoLoading = true; message('Comprobando la foto…');
    const reader = new FileReader();
    reader.onerror = () => { if (!currentRead()) return; photoLoading = false; message('No se pudo leer la foto. Inténtalo con otra imagen.', true); };
    reader.onload = () => {
      if (!currentRead()) return;
      const picture = new Image();
      picture.onerror = () => { if (!currentRead()) return; photoLoading = false; message('El archivo no contiene una imagen PNG o JPEG válida.', true); };
      picture.onload = () => { if (!currentRead()) return; photoLoading = false; if (!picture.naturalWidth || !picture.naturalHeight || picture.naturalWidth > 1024 || picture.naturalHeight > 1024) return message('La foto debe medir como máximo 1024 × 1024 píxeles.', true); updatePhoto(String(reader.result)); };
      picture.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
  function pickIcon(button) {
    const icon = avatarIcons[Number(button.dataset.profileIcon)];
    if (!icon || profileSaving) return;
    const actor = app.user()?.id;
    const generation = ++photoGeneration;
    const image = new Image();
    photoLoading = true;
    message('Preparando el icono…');
    const current = () => generation === photoGeneration && actor === app.user()?.id && !profileSaving;
    image.onerror = () => { if (current()) { photoLoading = false; message('No se pudo cargar el icono.', true); } };
    image.onload = () => {
      if (!current()) return;
      photoLoading = false;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      const ctx = canvas.getContext('2d');
      if (!ctx) return message('No se pudo preparar el icono.', true);
      ctx.drawImage(image, 24, 24, 48, 48);
      updatePhoto(canvas.toDataURL('image/png'));
    };
    const svg = icon[1].replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace('currentColor', '#2456A6');
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function invalidatePhoto() { photoGeneration++; photoLoading = false; const input = document.querySelector('[data-profile-photo]'); if (input) input.value = ''; }
  app.setProfileSaving = value => { profileSaving = !!value; const fieldset = document.querySelector('[data-profile-fields]'); if (fieldset) fieldset.disabled = profileSaving; const form = document.querySelector('[data-profile-form]'); form?.setAttribute('aria-busy', String(profileSaving)); if (profileSaving) { invalidatePhoto(); message('Guardando perfil…'); } };
  app.hasPendingEdits = () => profileSaving || photoLoading || !!drafts.get(app.user()?.id)?.dirty || !!document.activeElement?.closest?.('[data-profile-form]');
  app.profileSaved = () => { drafts.delete(app.user()?.id); invalidatePhoto(); app.setProfileSaving(false); };
  app.profileSaveFailed = error => message(`${error} Tus cambios siguen pendientes; puedes reintentar.`, true);
  app.prepareProfileUpdate = form => { if (profileSaving) return null; if (photoLoading) { message('Espera a que termine la comprobación de la foto.', true); return null; } const values = capture(form); if (!values) return null; const error = validate(values); if (error) { message(error, true); return null; } return Object.fromEntries(fields.map(key => [key, values[key]])); };
  app.register({ id: 'profile', title: 'Mi perfil', area: 'academic', roles: ['admin', 'director', 'head', 'teacher', 'tutor', 'family', 'student'], render, actions: {
    'profile-update': form => { const values = app.prepareProfileUpdate(form); if (!values || app.isConnected) return; const id = app.user()?.id; const previous = app.state.profiles[id]; app.state.profiles[id] = { userId: id, ...values }; if (!app.save()) { app.state.profiles[id] = previous; message('No se ha guardado el perfil. Conservamos tus cambios para reintentar.', true); return; } app.profileSaved(); app.toast('Perfil guardado.'); app.refresh(); },
    'profile-remove-photo': () => { if (profileSaving) return; invalidatePhoto(); updatePhoto(''); },
    'profile-pick-icon': pickIcon,
    'profile-read-animation': () => changeAnimation(),
    'profile-toggle-animation': button => { if (button.getAttribute('aria-disabled') !== 'true') changeAnimation(true); },
    'profile-discard': () => { if (profileSaving) return; app.profileSaved(); app.refresh(); },
    'profile-reload': () => app.reloadConnected?.()
  } });
})();
