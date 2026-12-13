(() => {
  'use strict';
  const app = window.Edu;
  const source = document.createElement('template');
  source.innerHTML = app.messageTemplate;
  const clock = new Intl.DateTimeFormat('es-ES', { timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit' });
  const calendar = new Intl.DateTimeFormat('es-ES', { timeZone:'Europe/Madrid', day:'numeric', month:'short',year:'numeric' });
  const labels = { family:'Familia', teacher:'Profesor', tutor:'Tutoría', director:'Dirección',
    head:'Jefatura de Estudios', announcement:'Comunicado' };
  const time = stamp => stamp ? clock.format(new Date(stamp)) : '';
  const day = stamp => calendar.format(new Date(stamp));
  const when = stamp => !stamp ? '' : day(stamp) === day(Date.now()) ? time(stamp) : day(stamp);
  const initials = name => name.trim().split(/\s+/).slice(0,2).map(i => i[0]).join('').toUpperCase();
  const total = rows => rows.reduce((a,p) => a + p.unread, 0);
  let page, homeView, opened = '';
  function clear() {
    clearTimeout(homeView?.timer);
    homeView?.controller.abort();
    homeView = page = null;
    opened = '';
  }
  window.addEventListener('hashchange', clear);
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => { if (event.persisted && location.hash === '#home') app.refresh(); });

  function check(field, busy) {
    const button = field.form.querySelector('[type=submit]');
    button.disabled = busy || !field.value.trim();
    button.className = 'sm ' + (button.disabled ? 'off' : 'pri');
    field.disabled = busy;
    if (field.form.elements.subject) field.form.elements.subject.disabled = busy;
  }
  function template(values) {
    const fragment = source.content.cloneNode(true);
    app.profesorA.expand(fragment, values);
    return fragment;
  }
  function counters(rows, preview) {
    const nM = total(rows);
    const alerts = app.state.alerts.filter(a => a.userId === app.user()?.id && !a.offerId);
    const nNuevos = alerts.filter(a => !a.read).length;
    return {
      nM, hayM:nM > 0, nBadgeCls:nM ? 'b-info' : 'b-ok', nBadgeTxt:nM ? nM+' sin leer' : 'Todo leído',
      msgOpen:opened === 'toggleMsg', msgCls:(nM ? 'hay-m ' : '') + (opened === 'toggleMsg' ? 'abierta' : ''),
      mensajes:rows.filter(p => preview.get(p.id)?.received).map(p => {
        const last = preview.get(p.id).received;
        return { de:p.name, hora:when(last.sentAt), texto:last.subject || last.text, cls:p.unread ? 'nuevo' : '', id:last.id };
      }).sort((a,b) => b.id-a.id).slice(0,3),
      nNuevos, hayNuevos:nNuevos > 0, avisosOpen:opened === 'toggleAvisos',
      campCls:(nNuevos ? 'hay-a ' : '') + (opened === 'toggleAvisos' ? 'abierta' : ''),
      avisos:alerts.slice(0,3).map(a => ({ cls:a.read ? '' : 'nuevo', hora:time(a.createdAt), texto:a.title }))
    };
  }
  function store(s, id, data) {
    const rows = data.messages;
    s.preview.set(id, { last:rows.at(-1), received:rows.findLast(m => m.recipientId === s.actor),
      at:data.contacts.find(p => p.id === id)?.lastAt });
  }
  // The current summary exposes lastAt but not message text. Fetch only authorized threads.
  async function previews(s, request, current) {
    const queue = s.contacts.filter(p => p.lastAt && s.preview.get(p.id)?.at !== p.lastAt);
    async function worker() {
      while (current() && queue.length) {
        const contact = queue.shift();
        try {
          const data = await request(s, '?peer=' + encodeURIComponent(contact.id));
          if (current() && data.actorId === s.actor && data.peerId === contact.id) store(s, contact.id, data);
        } catch { s.preview.delete(contact.id); }
      }
    }
    await Promise.all([worker(),worker()]);
  }
  function sync(s, data, request, current) {
    s.preview ??= new Map();
    if (s.peer && !s.before) store(s, s.peer, data);
    for (const cache of [s.drafts,s.preview]) {
      for (const id of cache.keys()) if (!s.contacts.some(p => p.id === id)) cache.delete(id);
    }
    previews(s, request, current).then(() => {
      if (!current()) return;
      for (const row of document.querySelectorAll('.m-c[data-peer]')) {
        const last = s.preview.get(row.dataset.peer)?.last;
        if (last) row.querySelector('.m-cs').textContent = summary(s,last);
      }
      if (opened === 'toggleMsg') updatePanel(s);
    });
  }
  function summary(s,last) {
    return last?.subject || (last ? (last.senderId === s.actor ? 'Tú: ' : '') + last.text : 'Sin mensajes todavía');
  }
  const announcement = c => c?.role === 'announcement';
  const channel = c => announcement(c) && c.canReply === true;
  const avatar = c => announcement(c) ? (channel(c) ? 'm-env' : 'm-com-ic') : '';
  function render(s, routes, repaint, load, schedule, select) {
    page = { s, repaint, load, schedule, select };
    s.preview ??= new Map();
    const actor = app.user();
    const p = s.contacts.find(c => c.id === s.peer);
    const teacher = actor.role === 'teacher' || actor.role === 'tutor';
    const inicio = teacher ? 'Mi día' : 'Inicio';
    const nav = [{ text:inicio,url:'#home' }];
    for (const [id,text] of [['horario','Horario'],['fichaje','Fichaje'],['espacio','Espacio personal'],['mis-incidencias','Mis incidencias']]) {
      if (id === 'espacio' && actor.role === 'tutor') nav.push({text:'Mi tutoría',url:'#home',jump:'tutoria'});
      if (routes.includes(id)) nav.push({text:actor.role === 'tutor' && id === 'mis-incidencias' ? 'Incidencias' : text,url:'#'+id});
    }
    if (!routes.includes('espacio') && routes.includes('pd-v1')) nav.push({text:'Programación',url:'#pd-v1'});
    const channels = s.contacts.filter(channel);
    const compose = s.composing && channel(p);
    const privateRoles = new Set(s.contacts.filter(c => !announcement(c) && c.canReply !== false).map(c => labels[c.role]));
    const targets = new Intl.ListFormat('es').format([...privateRoles].filter(Boolean));
    const permissions = [];
    if (targets) permissions.push('Puedes escribir a '+targets+'.');
    if (actor.role === 'teacher' && targets && !privateRoles.has(labels.head)) {
      permissions.push('Con Jefatura de Estudios, solo puedes responder a un mensaje privado.');
    }
    if (channels.length) permissions.push('Puedes publicar comunicados.');
    const convs = s.contacts.filter(c => (c.lastAt || c.id === s.peer || s.drafts.has(c.id)) && (s.filter === 'com' ? announcement(c) : !s.filter || c.unread)).map(c => ({
      id:c.id, ini:initials(c.name), nombre:c.name, rol:labels[c.role], n:c.unread, nCls:c.unread ? '' : 'oculto',
      avCls:avatar(c), cls:(announcement(c) ? 'com ' : '')+(c.id === s.peer ? 'sel ' : '')+(c.unread ? 'nuevo' : ''), hora:when(c.lastAt),
      resumen:summary(s,s.preview.get(c.id)?.last),
      aria:[c.name,labels[c.role],c.unread ? c.unread+' sin leer' : ''].filter(Boolean).join(', ')
    }));
    const dests = s.contacts.filter(c => c.canReply !== false).map(c => ({
      id:c.id, ini:initials(c.name), nombre:c.name, rol:labels[c.role], aria:'Escribir a '+c.name+', '+labels[c.role],
      nota:c.role === 'announcement' ? 'Sin respuesta' : c.lastAt ? 'Conversación abierta' : 'Nueva'
    }));
    const empty = !convs.length && !s.filter;
    const msgs = (s.page?.messages || []).map(m => {
      const mine = m.senderId === actor.id;
      const counts = mine && announcement(p) && Number.isInteger(m.readCount) && Number.isInteger(m.recipientCount);
      const read = counts ? ' · Leído por '+m.readCount+' de '+m.recipientCount : mine && m.readAt ? ' · Leído' : '';
      return { texto:m.text, cls:mine ? 'mio' : '', subject:m.subject, subjectClass:m.subject ? '' : 'oculto',
        meta:(mine ? 'Tú · ' : '')+day(m.sentAt)+' · '+time(m.sentAt)+read };
    });
    const text = s.drafts.get(s.peer)?.text || '';
    const subject = s.drafts.get(s.peer)?.subject || '';
    const values = {
      vistaComp:compose && !!s.page, comunica:!!channels.length,
      puedeTxt:permissions.join(' '),
      paras:channels.map(c => ({id:c.id, txt:c.name, cls:c.id === s.peer ? 'on' : '', on:c.id === s.peer})),
      paraTxt:p?.name, cAsunto:subject, cAsuntoN:subject.length,
      fComCls:s.filter === 'com' ? 'on' : '', fCom:s.filter === 'com',
      vacioTxt:s.filter === 'com' ? 'No hay comunicados' : s.filter ? 'No tienes nada sin leer' : 'No hay conversaciones',
      listaTitulo:empty ? 'Tu mensajería interna' : 'Elige una conversación',
      listaAyuda:empty ? 'Aquí verás tus mensajes enviados y recibidos.'
        : dests.length ? 'O empieza una nueva con el botón «Nueva conversación».' : 'Selecciona un mensaje de la bandeja.',
      vacioAyuda:empty && dests.length && !s.newThread
        ? 'Pulsa «Nueva conversación» y elige a quién escribir.' : 'Cuando llegue algo, lo verás aquí.',
      selAvCls:avatar(p), puedePublicar:channel(p) && !s.before,
      soloTxt:channel(p) ? 'Comunicado publicado por ti. No admite respuesta.' : announcement(p)
        ? 'Es un comunicado del centro. No admite respuesta.' : 'Esta conversación es de solo lectura.',
      ...counters(s.contacts,s.preview), inicio, nav, rol:labels[actor.role], nombre:actor.name, iniciales:initials(actor.name),
      error:s.error, convs, dests, msgs, hayConvs:!!convs.length, sinConvs:!convs.length && !s.loading && !s.error,
      fTodas:!s.filter, fSin:s.filter === 'sin', fTodasCls:s.filter ? '' : 'on', fSinCls:s.filter === 'sin' ? 'on' : '',
      vistaConv:!!p && !!s.page && !compose, vistaNueva:s.newThread, vistaLista:!s.newThread && !p,
      selIni:p && initials(p.name), selNombre:p?.name, selRol:labels[p?.role], selVacia:!msgs.length,
      destinatarios:[...new Set(dests.map(d => d.rol))].join(' · '),
      peer:s.peer, anteriores:s.page?.hasOlder, ultimos:!!s.before,
      puedeResp:!s.before && !announcement(p) && p?.canReply !== false, soloLectura:announcement(p) || p?.canReply === false,
      compAria:(p?.role === 'announcement' ? 'Comunicado para ' : 'Mensaje para ')+p?.name,
      compPh:p?.role === 'announcement' ? 'Escribe el comunicado…' : 'Escribe a '+p?.name.split(' ')[0]+'…',
      texto:text, textoN:text.length, enviarClase:text.trim() ? 'pri' : 'off'
    };
    const host = document.createElement('div');
    host.className = 'mensajes-a';
    host.append(template(values));
    if (s.loading && !s.page) host.querySelector('.m-lh').setAttribute('aria-busy','true');
    const title = host.querySelector('.m-cab h1');
    title.setAttribute('aria-label','Mensajes');
    if (!s.page && !s.error && s.loading) title.querySelector('.badge').textContent = '…';
    if (s.error) title.querySelector('.badge').remove();
    host.querySelectorAll('[href=""]').forEach(a => { a.removeAttribute('href'); a.setAttribute('aria-disabled','true'); });
    if (!app.canUseInbox()) host.querySelector('[data-mail="toggleAvisos"]').remove();
    const field = host.querySelector('textarea');
    if (field) check(field,s.sending);
    const previousForm = document.querySelector('.mensajes-a .m-otra[open] form');
    const nextDetails = host.querySelector('.m-otra');
    if (nextDetails && previousForm?.dataset.peer === s.peer && !s.notice) nextDetails.open = true;
    for (const control of host.querySelectorAll('[data-peer]:not(form), [data-mail="nuevaConv"]')) control.disabled = s.sending;
    if (!dests.length) host.querySelector('[data-mail="nuevaConv"]').disabled = true;
    if (s.loading && !s.page) host.querySelector('.m-caja:last-child').setAttribute('aria-busy','true');
    const status = document.createElement('span');
    status.className = 'mail-announcement';
    status.setAttribute('role','status');
    status.textContent = s.notice;
    host.append(status);
    return host.outerHTML;
  }
  function updatePanel(s) {
    app.inicioTutor?.updateMail(s.actor,s.contacts);
    const top = document.querySelector('.mensajes-a .top, .profesor-a .top, .dia-b .top');
    if (!top || s.actor !== app.user()?.id) return;
    const values = counters(s.contacts,s.preview);
    const fragment = template(values);
    const previous = top.querySelector('.panel:not(.perfil)');
    const focused = previous?.contains(document.activeElement) && document.activeElement.dataset.mail;
    const button = top.querySelector('[data-mail="toggleMsg"]');
    if (!button) return;
    button.className = 'campana ' + values.msgCls;
    button.setAttribute('aria-expanded', String(values.msgOpen));
    button.querySelector('.cont')?.remove();
    const count = fragment.querySelector('[data-mail="toggleMsg"] .cont');
    if (count) button.append(count);
    const bell = top.querySelector('[data-mail="toggleAvisos"]');
    bell?.setAttribute('aria-expanded',String(values.avisosOpen));
    bell?.classList.toggle('abierta',values.avisosOpen);
    previous?.remove();
    const panel = fragment.querySelector('.panel');
    if (panel) {
      top.append(panel);
      if (focused) panel.querySelector('[data-mail="' + focused + '"]')?.focus({preventScroll:true});
    }
  }
  async function homeRequest(s, path) {
    const r = await fetch('/api/messages' + path, { signal:s.controller.signal, cache:'no-store',credentials:'same-origin' });
    if (!r.ok) throw r;
    const data = await r.json();
    if (data.actorId !== s.actor) throw new Error('Cambio de sesión');
    return data;
  }
  async function reloadHome(s) {
    if (s.busy || homeView !== s) return;
    clearTimeout(s.timer);
    s.busy = true;
    try {
      const data = await homeRequest(s,'');
      if (s !== homeView) return;
      s.contacts = data.contacts;
      for (const id of s.preview.keys()) {
        if (!s.contacts.some(p => p.id === id)) s.preview.delete(id);
      }
      // Leer la vista previa no marca el hilo como leído.
      if (opened === 'toggleMsg' || s.contacts.some(p => p.unread)) {
        await previews(s,homeRequest,() => s === homeView);
      }
    } catch { s.contacts = []; s.preview.clear(); }
    finally {
      s.busy = false;
      if (homeView === s) {
        updatePanel(s);
        s.timer = setTimeout(() => reloadHome(s),10000);
      }
    }
  }
  function home(actor) {
    if (!document.querySelector('.profesor-a [data-mail="toggleMsg"], .dia-b [data-mail="toggleMsg"]')) {
      if (homeView) clear();
      return;
    }
    if (homeView?.actor !== actor.id) {
      clear();
      homeView = {actor:actor.id,controller:new AbortController(),contacts:[],preview:new Map()};
    }
    updatePanel(homeView);
    void reloadHome(homeView);
  }
  async function readAll(s) {
    if (s.reading) return;
    s.reading = true;
    try {
      const opt = {credentials:'same-origin',cache:'no-store',signal:s.controller.signal};
      const token = await (await fetch('/api/auth/csrf',opt)).json();
      for (const contact of s.contacts.filter(p => p.unread)) {
        let path = '?peer=' + encodeURIComponent(contact.id);
        let remaining = contact.unread;
        while (remaining > 0) {
          const data = await homeRequest(s,path);
          if (data.peerId !== contact.id || s.actor !== app.user()?.id || s.controller.signal.aborted) return;
          const ids = data.messages.filter(m => !m.readAt && m.recipientId === s.actor).map(m => m.id);
          if (ids.length) {
            const r = await fetch('/api/messages/read',{ ...opt, method:'POST',
              headers:{ 'Content-Type':'application/json','X-Campus-Account':s.actor,[token.headerName]:token.token },
              body:JSON.stringify({peerId:contact.id,ids}) });
            if (!r.ok) throw r;
            remaining -= ids.length;
          }
          if (!data.hasOlder || !data.messages.length) break;
          path = '?peer=' + encodeURIComponent(contact.id) + '&before=' + data.messages[0].id;
        }
      }
    } catch {
      if (page?.s === s) s.error = 'No se pudo completar la operación. Revisa la conexión y vuelve a intentarlo.';
      else if (homeView === s) app.toast('No se pudo completar la operación.', 'error');
    } finally {
      s.reading = false;
      if (s === homeView) void reloadHome(s);
      if (s === page?.s) void page.load(s,{background:true});
    }
  }
  function closePanel(focus) {
    if (!opened) return;
    const previous = opened;
    opened = '';
    if (page || homeView) updatePanel(page?.s || homeView);
    if (focus) document.querySelector('[data-mail="'+previous+'"]')?.focus();
  }
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closePanel(true); });
  document.addEventListener('click', event => {
    const target = event.target;
    const jump = target.closest('.mensajes-a [data-jump]')?.dataset.jump;
    if (target.closest('.mensajes-a .salir')) event.preventDefault();
    if (jump) window.addEventListener('hashchange', () => {
      if (location.hash !== '#home') return;
      if (jump === 'tutoria') return document.querySelector('.inicio-tutor [data-tutor-jump]')?.click();
      document.querySelector('.profesor-a [data-profesor-action="'+jump+'"]')?.click();
    },{once:true});
    const action = target.closest('[data-mail]')?.dataset.mail;
    const s = page?.s || homeView;
    if (!s || s.actor !== app.user()?.id) return;
    if (!target.closest('.panel, .campana')) closePanel(false);
    if (!action) return;
    if (action === 'toggleMsg' || action === 'toggleAvisos') {
      event.preventDefault();
      opened = opened === action ? '' : action;
      updatePanel(s);
      if (opened) {
        document.querySelector('.top .panel button')?.focus();
        if (homeView) void reloadHome(s);
      }
    } else if (action === 'leerMensajes') void readAll(s);
    else if (action === 'verMensajes') {
      closePanel(true);
      location.hash = '#messages';
    } else if (action === 'sinPantalla') location.hash = '#notifications';
    else if (action === 'leerAvisos') {
      const list = app.state.alerts.filter(a => a.userId === s.actor && !a.offerId && !a.read);
      for (const a of list) app.markAlertRead(a.id);
    } else if (page && !s.sending) {
      if (action === 'nuevoCom') {
        const first = s.contacts.find(channel);
        if (first) page.select(s,first.id,true,true);
      } else if (['verSin','verTodas','verCom'].includes(action)) {
        s.filter = action === 'verSin' ? 'sin' : action === 'verCom' ? 'com' : false;
        page.repaint(s);
        document.querySelector('[data-mail="'+action+'"]')?.focus();
      } else if (action === 'nuevaConv' || action === 'volver') {
        s.composing = false;
        s.newThread = action === 'nuevaConv';
        if (s.loading) { ++s.sequence; s.loading = false; }
        s.peer = s.page = s.before = null;
        s.notice = s.error = '';
        page.repaint(s);
        page.schedule(s);
        document.querySelector(s.newThread ? '.m-d' : '[data-mail="nuevaConv"]')?.focus();
      }
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && page && !page.s.loading) void page.load(page.s,{background:true});
  });
  app.mailScreen = { render, home, check, clear, sync };
})();
