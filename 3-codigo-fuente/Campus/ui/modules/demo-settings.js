(() => {
  'use strict';
  const app = window.Edu;
  const items = [
    ['active','Modo Demo','Habilita el acceso a los perfiles de prueba. Al apagarlo se cierran sus sesiones y se conservan las opciones.'],
    ['badges','Iconos «D»','Muestra la insignia amarilla en el selector y en las tarjetas de los perfiles de prueba.'],
    ['registration','Registro y pago simulados','Activa los enlaces de registro de la portada y del acceso. El pago es ficticio y no cobra nada.'],
    ['practice','Usuarios y asignaturas de práctica','Permite consultar y editar las fichas de práctica desde Administración.'],
    ['samples','Muestras académicas','Muestra la programación didáctica de ejemplo, Mis incidencias y la compra simulada de tokens.'],
    ['coverage','Sustituciones de prueba','Activa el planificador de ejemplo, las ofertas y las tarjetas de sustitución simuladas.']
  ];
  let mounted;
  const reset = () => { mounted = null; };
  function mount(root, actor, api) {
    const cap = app.capabilities;
    const saved = cap.demoSettings;
    const edit = cap.demoManager || cap.demoEditable;
    if (mounted?.id === actor.id && mounted.form.isConnected) {
      if (mounted.version < saved.version && !mounted.saving) {
        if (mounted.changed) {
          mounted.status.textContent = 'Hay cambios de otra sesión. Recarga para verlos.';
          return;
        }
      } else return;
    }
    const row = ([key,title,text]) => `<label class="ds-row">
      <span><strong id="ds-${key}">${title}</strong><span id="ds-info-${key}">${text}</span></span>
      <span class="ds-control"><span aria-hidden="true" data-label="${key}"></span>
      <input type="checkbox" name="${key}" role="switch" aria-labelledby="ds-${key}" aria-describedby="ds-info-${key}">
      </span></label>`;
    root.innerHTML = `<div class="ds-page"><a class="skip" href="#contenido" data-action="skip-content">Saltar al contenido</a>
      <header><div><b>EDUcaT</b><span>Administración</span></div>
      <button type="button" class="ds-alt" data-action="logout">Cerrar sesión</button></header>
      <main id="contenido" tabindex="-1">
      ${cap.demoManager?'':'<a class="ds-back" href="#home">← Volver a Inicio</a>'}
      <h1>Modo Demo</h1>
      <p>Elige qué funciones de presentación se muestran en la web. Los cambios se aplican a todos los perfiles.</p>
      ${edit?'':'<aside>Este perfil de prueba solo puede consultar la configuración. Para cambiarla, entra con la cuenta privada de Administración.</aside>'}
      <form><section>${row(items[0])}</section>
      <h2>Funciones de demostración</h2>
      <section>${items.slice(1).map(row).join('')}</section>
      <div class="ds-actions"><p role="status" aria-live="polite"></p>
      ${edit?'<button type="reset" class="ds-alt">Descartar</button><button type="submit" class="ds-save">Guardar cambios</button>':'<button type="button" class="ds-login">Entrar como administrador</button>'}
      </div></form></main></div>`;
    const form=root.querySelector('form');
    const status=form.querySelector('[role=status]');
    const state=mounted={id:actor.id,version:saved.version,form,status,options:saved.options};
    const values=()=>Object.fromEntries(items.map(([key])=>[key,form.elements[key].checked]));
    function sync(restore=false) {
      if (restore) for (const [k] of items) form.elements[k].checked=state.options[k];
      const next=values();
      state.changed=items.some(([k])=>state.options[k]!==next[k]);
      for (const [k] of items) {
        const input=form.elements[k];
        input.disabled=!edit || state.saving || (k!=='active' && !next.active);
        form.querySelector('[data-label="'+k+'"]').textContent=next.active && next[k]?'Activo':'Inactivo';
        input.closest('label').classList.toggle('ds-muted',k!=='active' && !next.active);
      }
      for (const b of form.querySelectorAll('button:not(.ds-login)')) b.disabled=!!state.saving || !state.changed;
    }
    sync(true);
    form.addEventListener('change',()=>{
      sync();
      status.textContent=state.changed?(form.elements.active.checked?'Cambios sin guardar.':'Al guardar, se cerrarán las sesiones de prueba.'):'';
    });
    form.addEventListener('reset',e=>{ e.preventDefault(); sync(true); status.textContent='Cambios descartados.'; form.elements.active.focus(); });
    form.querySelector('.ds-login')?.addEventListener('click',async()=>{
      await api.logout();
      location.hash='#login';
      const username=document.querySelector('#login-user');
      if (username) username.value='admin-campus';
      document.querySelector('#login-pass')?.focus();
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if (!edit || state.saving || !state.changed || mounted!==state) return;
      const options=values();
      state.saving=true;
      sync();
      status.textContent='Guardando…';
      try {
        const result=await api.saveDemo({version:state.version,options});
        if (mounted!==state) return;
        state.version=result.version;
        state.options=result.options;
        status.textContent=options.active?'Cambios guardados. Demo activa.':'Demo desactivada. Se mantiene el acceso de Administración.';
      } catch (error) {
        status.textContent=error.message.includes('Otra sesión')?error.message:'No se guardaron los cambios. Revisa la conexión y vuelve a intentarlo.';
      } finally {
        state.saving=false;
        sync();
        if (form.isConnected) { status.tabIndex=-1; status.focus(); }
      }
    });
  }
  app.demoSettings={mount,reset};
  app.register({id:'modo-demo',area:'academic',title:'Modo Demo',roles:['admin'],render:()=>''});
})();
