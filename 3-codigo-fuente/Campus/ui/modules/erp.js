(function () {
  const app = window.Edu;
  app.seed('erp', () => ({
    inventory: [{ id: 'item-paper', name: 'Papel A4', quantity: 240, unit: 'paquetes', reorderAt: 80 }, { id: 'item-markers', name: 'Rotuladores', quantity: 36, unit: 'cajas', reorderAt: 20 }],
    suppliers: [{ id: 'supplier-demo', name: 'Suministros Nube', email: 'pedidos@example.test' }],
    orders: [{ id: 'po-demo', supplierId: 'supplier-demo', itemId: 'item-paper', quantity: 50, received: false }],
    payroll: [{ name: 'Nómina de ejemplo · octubre', status: 'Pendiente (ilustrativo)' }],
    payments: [{ name: 'Factura de material · F-104', status: 'Pendiente (ilustrativo)' }]
  }));
  const data = () => app.state.erp;
  const isManager = () => app.isManagement();
  const esc = value => app.esc(value);
  const tableRows = (records, cells) => records.map(record => `<tr>${cells.map(cell => `<td>${esc(record[cell])}</td>`).join('')}</tr>`).join('');
  function render() {
    if (!isManager()) return '<main class="page"><header class="page-header"><p class="eyebrow">ERP</p><h1>Gestión</h1></header><p class="notice">Esta área está disponible solo para perfiles de gestión en la demostración.</p></main>';
    const s = data();
    return `<main class="page"><header class="page-header"><p class="eyebrow">ERP · naranja</p><h1>Gestión de recursos</h1><p class="demo-note">Datos ficticios para revisión; las operaciones solo modifican la demostración local.</p></header>
      <section class="card"><h2>Inventario de muestra</h2><div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Existencias</th><th>Unidad</th><th>Reposición desde</th></tr></thead><tbody>${tableRows(s.inventory, ['name','quantity','unit','reorderAt'])}</tbody></table></div></section>
      <section class="card"><h2>Proveedores</h2><div class="table-wrap"><table><thead><tr><th>Proveedor</th><th>Correo de ejemplo</th></tr></thead><tbody>${tableRows(s.suppliers, ['name','email'])}</tbody></table></div><form data-action="erp-supplier" class="form-grid"><label class="field">Nombre<input required maxlength="100" name="name"></label><label class="field">Correo<input type="email" required maxlength="120" name="email"></label><button class="button" type="submit">Añadir proveedor</button></form></section>
      <section class="card"><h2>Pedidos de compra</h2><div class="table-wrap"><table><thead><tr><th>Proveedor</th><th>Artículo</th><th>Cantidad</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${s.orders.map(order => { const supplier = s.suppliers.find(x => x.id === order.supplierId), item = s.inventory.find(x => x.id === order.itemId); return `<tr><td>${esc(supplier?.name || 'Desconocido')}</td><td>${esc(item?.name || 'Desconocido')}</td><td>${esc(order.quantity)}</td><td>${order.received ? 'Recibido' : 'Pendiente'}</td><td><button class="button secondary" data-action="erp-receive" data-id="${esc(order.id)}" ${order.received ? 'disabled' : ''}>Registrar recepción</button></td></tr>`; }).join('')}</tbody></table></div><form data-action="erp-order" class="form-grid"><label class="field">Proveedor<select required name="supplierId">${s.suppliers.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label><label class="field">Artículo<select required name="itemId">${s.inventory.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label><label class="field">Cantidad<input type="number" required min="1" max="10000" step="1" name="quantity"></label><button class="button" type="submit">Crear pedido</button></form></section>
      <section class="card"><h2>Paneles ilustrativos</h2><p>Nómina y estado de pagos son solo informativos y no están conectados a sistemas financieros.</p><div class="table-wrap"><table><thead><tr><th>Concepto</th><th>Estado</th><th>Alcance</th></tr></thead><tbody>${[...s.payroll, ...s.payments].map(item => `<tr><td>${esc(item.name)}</td><td>${esc(item.status)}</td><td>No conectado</td></tr>`).join('')}</tbody></table></div></section></main>`;
  }
  function formValue(form, key) { return String(new FormData(form).get(key) || '').trim(); }
  function change(fn) {
    if (!isManager()) { app.toast('Solo gestión puede modificar estos datos.', 'error'); return; }
    if (!fn()) return;
    if (!app.save()) { app.toast('No se pudieron guardar los cambios. Inténtalo de nuevo.', 'error'); return; }
    app.toast('Cambio guardado en este navegador.'); app.refresh();
  }
  app.register({ id: 'erp', title: 'ERP', area: 'erp', roles: ['admin','director','head'], render, actions: {
    'erp-supplier': form => change(() => { const name = formValue(form, 'name'), email = formValue(form, 'email'); if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { app.toast('Introduce un nombre y correo válidos.', 'error'); return false; } data().suppliers.push({ id: app.nextId('supplier'), name, email }); return true; }),
    'erp-order': form => change(() => { const supplierId = formValue(form, 'supplierId'), itemId = formValue(form, 'itemId'), quantity = Number(formValue(form, 'quantity')); if (!data().suppliers.some(x => x.id === supplierId) || !data().inventory.some(x => x.id === itemId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000) { app.toast('Selecciona proveedor y artículo válidos e indica una cantidad entera entre 1 y 10000.', 'error'); return false; } data().orders.push({ id: app.nextId('order'), supplierId, itemId, quantity, received: false }); return true; }),
    'erp-receive': button => change(() => { const order = data().orders.find(item => item.id === button.dataset.id); if (!order || order.received) { app.toast('El pedido no existe o ya fue recibido.', 'error'); return false; } const item = data().inventory.find(record => record.id === order.itemId); if (!item || !Number.isSafeInteger(item.quantity + order.quantity)) { app.toast('No se pudo validar el stock de destino.', 'error'); return false; } item.quantity += order.quantity; order.received = true; return true; })
  }});
})();
