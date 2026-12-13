(() => {
  'use strict';
  const app = window.Edu;
  const states = new WeakMap();
  const lookup = (v, key) => key.split('.').reduce((value,k) => value?.[k],v);
  function expand(root, values) {
    const fill = text => text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_,key) => lookup(values,key) ?? '');
    for (const n of [...root.childNodes]) {
      if (n.nodeType === 3) { n.nodeValue = fill(n.nodeValue); continue; }
      if (n.nodeType !== 1) continue;
      if (n.tagName === 'TEMPLATE') {
        const {if:condition,list,item} = n.dataset;
        const rows = list ? (values[list] || []).map(x => ({...values,[item]:x})) : lookup(values,condition) ? [values] : [];
        for (const row of rows) {
          const content = n.content.cloneNode(true);
          expand(content,row);
          n.before(content);
        }
        n.remove();
      } else {
        for (const a of n.attributes) n.setAttribute(a.name,fill(a.value));
        expand(n,values);
        if (n.tagName === 'TEXTAREA') n.textContent = n.getAttribute('value');
        if (n.tagName === 'SELECT') for (const o of n.options) o.defaultSelected = o.value === n.getAttribute('value');
      }
    }
  }
  function template(values,html = app.duringTemplate) {
    const t = document.createElement('template');
    t.innerHTML = html;
    expand(t.content,values);
    return t;
  }
  function render(draft,students,row) {
    if (!states.has(draft)) states.set(draft,{...app.finish.create(row),open:false,general:false,q:'',closing:false});
    const s = states.get(draft);
    if (s.closing) return app.finish.view(s,row);
    const v = draft.panel(students,row);
    const {incident:i,disruption:d,catalog,disruptions,records,saved,pupils} = v;
    const types = s.general ? disruptions : v.types;
    const labels = new Map(pupils.map(p=>[p.id,p.name]));
    const group = s.general;
    const selected = pupils.filter(p=>i.pupils.has(p.id));
    const visible = pupils.filter(p=>p.name.toLocaleLowerCase('es').includes(s.q.toLocaleLowerCase('es')));
    const categories = [...catalog].map(([key,[label]])=>[key,label]);
    categories.push(['class','Imprevisto de clase']);
    s.visible = visible; s.selected = selected;
    const qty = (n,one,many) => n+' '+(n===1?one:many);
    const level = ['','L','M','G'];
    const n = k=>records.filter(r=>r.severity===k).length;
    const lista = records.map(r=>({
      dot:'d'+level[r.severity],titulo:catalog.get(r.category)[1].find(a=>a[0]===r.type)?.[1] || 'Otros',
      sub:[v.severities[Number(r.severity)-1][1],r.studentIds.map(id=>labels.get(id)).join(', '),r.description,
        r.measures && 'Medidas adoptadas · '+r.measures].filter(Boolean).join(' · ')
    })).concat(saved.map(r=>({titulo:disruptions.find(a=>a[0]===r.category)[1],sub:r.description})));
    const previous = app.state.academic.sessions.filter(p=>p.closed && p.teacherId===app.user().id &&
      p.group===row.group && p.subject===row.subject && p.centerId===row.centerId &&
      (p.date<row.date || (p.date===row.date && p.time<row.time)))
      .sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))[0];
    const attendance = [['F','Ausencias'],['R','Retrasos'],['S','Salidas']].map(([code,text])=>{
      const names=row.rollCall.roster.filter(p=>p.status===code).map(p=>labels.get(p.studentId)).filter(Boolean);
      return names.length ? text+': '+new Intl.ListFormat('es').format(names)+'.':'';
    }).filter(Boolean).join(' ');
    const values = {
      ...app.finish.values(s,row),group:row.group,
      previous:previous ? ['Última clase ('+previous.date+')',previous.lesson,previous.note].filter(Boolean).join(' · ') : '',
      attendance,
      anOpen:s.open,anCerrado:!s.open,esInc:true,esObs:false,tabIncCls:'on',
      tc0:true,noClaseSolo:!group,siClaseSolo:group,desc:group?d.description:i.description,med:i.measures,
      gravs:v.severities.map(([k,label])=>({t:label.split(' · ')[1],cls:'g'+level[k]+(i.severity===k?' on':''),on:i.severity===k})),
      alumnos:visible.map(p=>({n:p.name,on:i.pupils.has(p.id),cls:i.pupils.has(p.id)?'on':''})),
      sinResultados:!visible.length,haySel:selected.length>0,q:s.q,
      sels:selected.map(p=>({n:p.name,aria:'Quitar a '+p.name})),nSelTxt:qty(selected.length,'seleccionado','seleccionados'),
      puede:true,lista,hayLista:!!lista.length,sinLista:!lista.length,
      nL:qty(n('1'),'leve','leves'),nM:qty(n('2'),'moderada','moderadas'),nG:qty(n('3'),'grave','graves')
    };
    const t=template(values), root=t.content;
    const find=selector=>root.querySelector(selector);
    const toggle=find('.an-tog');
    toggle.id='during-open';
    if (s.open) {
      find('[data-during="onDesc"]').setAttribute('aria-label','Descripción');
      if(!group && i.type==='other') find('[data-during="onDesc"]').previousElementSibling.querySelector('span').textContent='obligatoria para Otros';
      if(group) find('.i-col + .i-col h3')?.remove();
      const options=(id,rows,current)=>{
        const el=find('#'+id);
        el.length=1;
        for (const [key,label] of rows) el.add(new Option(label,key,key===current,key===current));
        el.disabled=v.saving || !rows.length;
      };
      options('inc-cat',categories,group?'class':i.category);
      options('inc-tipo',types,group?d.category:i.type);
      if(!group) {
        const measures=find('[data-during="onMed"]');
        measures.id='draft-incident-measures';
        measures.maxLength=500;
        measures.disabled=v.saving;
      }
      for(const el of root.querySelectorAll('[data-during="irObs"],[data-during="i.quitar"]')) el.disabled=true;
      if(v.saving) for(const el of root.querySelectorAll('[data-during]')) el.disabled=true;
      const error=group?v.disruptionError:v.error;
      if(error) {
        const alert=document.createElement('p');
        alert.setAttribute('role','alert');alert.tabIndex=-1;
        alert.id=group?'draft-disruption-error':'draft-incident-error';
        alert.textContent=error;find('.i-pie').after(alert);
      }
      find('[data-during="anadir"]').disabled=v.saving || !(group?d.category:i.type && i.severity && selected.length);
    }
    app.finish.prepare(t,s);
    return '<div class="durante-c" id="class-local-drafts">'+t.innerHTML+'</div>';
  }
  function handle(event,draft,save) {
    const el=event.target.closest('[data-during]');
    if (!el || el.disabled) return;
    const a=el.dataset.during,s=states.get(draft);
    if(!s || s.saving || el.closest('[data-closed-entry]')) {
      if (el.tagName==='A') event.preventDefault();
      return;
    }
    const idx=[...el.closest('.durante-c').querySelectorAll('[data-during="'+a+'"]')].indexOf(el);
    if (['onPend','entry','homework','add','remove','c.setH','c.setM','c.setN','togEdit','togNota',
         'terminar','resume','cerrar','back','retry'].includes(a)) return app.finish.handle(event,el,s,idx);
    if(event.type!==(a==='onQ'||a==='onDesc'||a==='onMed'?'input':a==='onCat'||a==='onTipo'?'change':'click')) return;
    const focus=el.id, caret=el.selectionStart;
    switch(a) {
      case 'togAn': s.open=!s.open;break;
      case 'onCat':
        if(s.general!==(el.value==='class')) {draft.clearPanel();s.q='';}
        s.general=el.value==='class';
        if(!s.general) draft.update('category',el.value);
        break;
      case 'onTipo': draft.update(s.general?'disruption':'type',el.value);break;
      case 'onDesc': draft.update(s.general?'disruption-description':'incident-description',el.value);return;
      case 'onMed':if(!s.general) draft.update('measures-description',el.value);return;
      case 'onQ':s.q=el.value;break;
      case 'g.set':draft.update('severity',String(idx+1));break;
      case 'a.tog':draft.update('pupil',s.visible[idx].id,el.getAttribute('aria-checked')!=='true');break;
      case 's.quitar':draft.update('pupil',s.selected[idx].id,false);break;
      case 'anadir': {
        s.q='';
        return Promise.resolve(save(!s.general)).then(()=>{
          if(el.isConnected || document.querySelector('#class-local-drafts [role=alert]')) return;
          document.getElementById('inc-cat')?.focus({preventScroll:true});
        });
      }
      case 'cancelar':draft.clearPanel();s.general=false;s.q='';break;
      default:return;
    }
    app.refresh();
    const target=document.getElementById(focus) || document.getElementById('inc-cat');
    target?.focus({preventScroll:true});
    if (a==='onQ') target?.setSelectionRange(caret,caret);
  }
  app.during={render,handle,template,
    closed:()=>app.finish.closed(),openClosed:row=>app.finish.openClosed(row),reset:()=>app.finish.reset()};
})();
