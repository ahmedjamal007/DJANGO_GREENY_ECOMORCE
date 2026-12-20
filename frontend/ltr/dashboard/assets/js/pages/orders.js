/* Order management: filters, status tabs, bulk actions, status updates,
   create order (with stock check), delete, CSV export. */
document.addEventListener('DOMContentLoaded', () => {
  const PER = 12;
  const q = new URLSearchParams(location.search);
  const state = {
    status: q.get('status') || 'all', q: q.get('q') || '', from: '', to: '',
    payment: '', paid: '', sort: 'new', page: 1, selected: new Set(),
  };
  $('#q').value = state.q;

  /* ---------- filtering ---------- */
  function matches(o, ignoreStatus) {
    if (!ignoreStatus && state.status !== 'all' && o.status !== state.status) return false;
    if (state.payment && o.payment_method !== state.payment) return false;
    if (state.paid !== '' && o.is_paid !== (state.paid === '1')) return false;
    if (state.from && new Date(o.created_at) < new Date(state.from + 'T00:00')) return false;
    if (state.to && new Date(o.created_at) >= Range.addDays(new Date(state.to + 'T00:00'), 1)) return false;
    if (state.q) {
      const s = state.q.toLowerCase();
      if (![o.code, o.full_name, o.email, o.phone, o.city].some(v => String(v || '').toLowerCase().includes(s))) return false;
    }
    return true;
  }
  function filtered() {
    const list = Store.orders().filter(o => matches(o));
    const tot = o => Store.orderTotals(o).total;
    const sorters = {
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      old: (a, b) => new Date(a.created_at) - new Date(b.created_at),
      high: (a, b) => tot(b) - tot(a),
      low: (a, b) => tot(a) - tot(b),
    };
    return list.sort(sorters[state.sort]);
  }

  /* ---------- render ---------- */
  function renderStats() {
    const all = Store.orders();
    const count = s => all.filter(o => o.status === s).length;
    const unpaid = all.filter(o => !o.is_paid && o.status !== 'cancelled');
    const unpaidValue = unpaid.reduce((a, o) => a + Store.orderTotals(o).total, 0);
    const card = (label, value, icon, tone, meta, status) => `<a class="card stat" href="#" data-goto="${status}">
      <div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${tone}"><i class="fas ${icon}"></i></span></div>
      <div class="stat-value">${value}</div><div class="stat-meta">${meta}</div></a>`;
    $('#orderStats').innerHTML = [
      card('Pending', fmt.num(count('pending')), 'fa-clock', 'warn', 'Waiting to be processed', 'pending'),
      card('Processing', fmt.num(count('processing')), 'fa-box', 'neutral', 'Being packed', 'processing'),
      card('Shipped', fmt.num(count('shipped')), 'fa-truck', 'info', 'On the way to customers', 'shipped'),
      card('Unpaid', fmt.money0(unpaidValue), 'fa-money-bill-wave', 'bad', `${fmt.num(unpaid.length)} open orders not paid`, 'all'),
    ].join('');
  }

  function renderTabs() {
    const base = Store.orders().filter(o => matches(o, true));
    const tabs = [['all', 'All orders', base.length], ...Object.keys(STATUS).map(s => [s, STATUS[s].label, base.filter(o => o.status === s).length])];
    $('#statusTabs').innerHTML = tabs.map(([k, l, n]) =>
      `<button role="tab" aria-selected="${state.status === k}" class="${state.status === k ? 'active' : ''}" data-status="${k}">${l}<span class="n">${fmt.num(n)}</span></button>`).join('');
  }

  function render() {
    renderTabs();
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PER));
    if (state.page > pages) state.page = pages;
    const slice = list.slice((state.page - 1) * PER, state.page * PER);
    $('#rows').innerHTML = slice.length ? slice.map(o => {
      const t = Store.orderTotals(o);
      return `<tr>
        <td><label class="check"><input type="checkbox" data-sel="${o.id}" ${state.selected.has(o.id) ? 'checked' : ''} aria-label="Select ${o.code}"></label></td>
        <td><a href="order-detail.html?id=${o.id}"><b>${o.code}</b></a></td>
        <td><div class="cell-main"><span class="avatar">${esc(initials(...o.full_name.split(' ')))}</span><div><div class="t">${esc(o.full_name)}</div><div class="s">${esc(o.city || o.email)}</div></div></div></td>
        <td class="nowrap">${fmt.date(o.created_at)}<div class="s subtle" style="font-size:12px">${new Date(o.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div></td>
        <td class="num">${t.qty}</td>
        <td class="num"><b>${fmt.money(t.total)}</b></td>
        <td class="num ${o.status === 'cancelled' ? 'subtle' : ''}">${o.status === 'cancelled' ? '—' : fmt.money(t.profit)}</td>
        <td><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start">${badge.paid(o.is_paid)}<span class="subtle" style="font-size:12px">${PAYMENT[o.payment_method]}</span></div></td>
        <td>${badge.status(o.status)}</td>
        <td><div class="row-actions">
          <a class="btn btn-ghost btn-sm btn-icon" href="order-detail.html?id=${o.id}" title="View order" aria-label="View ${o.code}"><i class="far fa-eye"></i></a>
          <button class="btn btn-ghost btn-sm btn-icon" data-edit="${o.id}" title="Update status" aria-label="Update status of ${o.code}"><i class="fas fa-pen"></i></button>
          <button class="btn btn-danger-ghost btn-sm btn-icon" data-del="${o.id}" title="Delete order" aria-label="Delete ${o.code}"><i class="far fa-trash-alt"></i></button>
        </div></td>
      </tr>`;
    }).join('') : `<tr><td colspan="10"><div class="empty"><i class="fas fa-inbox"></i>No orders match these filters.</div></td></tr>`;
    UI.pagination($('#pager'), list.length, state.page, PER, p => { state.page = p; render(); });
    syncBulk(slice);
  }

  function syncBulk(slice = []) {
    $('#bulkCount').textContent = state.selected.size;
    $('#bulkBar').classList.toggle('show', state.selected.size > 0);
    const ids = slice.map(o => o.id);
    $('#checkAll').checked = ids.length > 0 && ids.every(id => state.selected.has(id));
  }

  function refresh() { renderStats(); render(); }

  /* ---------- filters ---------- */
  let t;
  $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; render(); }, 200); });
  [['from', 'from'], ['to', 'to'], ['payment', 'payment'], ['paid', 'paid'], ['sort', 'sort']].forEach(([id, key]) =>
    $('#' + id).addEventListener('change', e => { state[key] = e.target.value; state.page = 1; render(); }));
  $('#clearFilters').addEventListener('click', () => {
    Object.assign(state, { q: '', from: '', to: '', payment: '', paid: '', sort: 'new', status: 'all', page: 1 });
    ['q', 'from', 'to', 'payment', 'paid'].forEach(id => { $('#' + id).value = ''; });
    $('#sort').value = 'new';
    history.replaceState(null, '', location.pathname);
    render();
  });
  $('#statusTabs').addEventListener('click', e => {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    state.status = b.dataset.status; state.page = 1; render();
  });
  $('#orderStats').addEventListener('click', e => {
    const a = e.target.closest('[data-goto]');
    if (!a) return;
    e.preventDefault();
    state.status = a.dataset.goto; state.page = 1;
    if (a.dataset.goto === 'all') { state.paid = '0'; $('#paid').value = '0'; }
    render();
  });

  /* ---------- selection & bulk ---------- */
  $('#rows').addEventListener('change', e => {
    const c = e.target.closest('[data-sel]');
    if (!c) return;
    const id = Number(c.dataset.sel);
    c.checked ? state.selected.add(id) : state.selected.delete(id);
    syncBulk(filtered().slice((state.page - 1) * PER, state.page * PER));
  });
  $('#checkAll').addEventListener('change', e => {
    filtered().slice((state.page - 1) * PER, state.page * PER).forEach(o => e.target.checked ? state.selected.add(o.id) : state.selected.delete(o.id));
    render();
  });
  $('#bulkApply').addEventListener('click', () => {
    const s = $('#bulkStatus').value;
    if (!s) return UI.toast('Choose a status first.', 'bad');
    state.selected.forEach(id => Store.changeOrderStatus(id, s));
    UI.toast(`${state.selected.size} orders marked ${STATUS[s].label.toLowerCase()}.`);
    state.selected.clear(); $('#bulkStatus').value = '';
    refresh();
  });
  $('#bulkPaid').addEventListener('click', () => {
    state.selected.forEach(id => Store.updateOrder(id, { is_paid: true }));
    UI.toast(`${state.selected.size} orders marked as paid.`);
    state.selected.clear(); refresh();
  });
  $('#bulkDelete').addEventListener('click', async () => {
    const n = state.selected.size;
    if (!await UI.confirm({ title: `Delete ${n} orders?`, message: 'This permanently removes the selected orders. Pending and processing orders return their items to stock.' })) return;
    state.selected.forEach(id => Store.deleteOrder(id));
    state.selected.clear();
    UI.toast(`${n} orders deleted.`);
    refresh();
  });

  /* ---------- row actions ---------- */
  let editing = null;
  $('#rows').addEventListener('click', async e => {
    const ed = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-del]');
    if (ed) {
      editing = Store.order(ed.dataset.edit);
      $('#statusCode').textContent = editing.code;
      $('#sStatus').value = editing.status;
      $('#statusForm').is_paid.checked = editing.is_paid;
      UI.open('statusModal');
    }
    if (del) {
      const o = Store.order(del.dataset.del);
      if (!await UI.confirm({ title: `Delete ${o.code}?`, message: 'This permanently removes the order. Pending and processing orders return their items to stock.' })) return;
      Store.deleteOrder(o.id);
      state.selected.delete(o.id);
      UI.toast(`${o.code} deleted.`);
      refresh();
    }
  });
  $('#statusForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    Store.changeOrderStatus(editing.id, f.status.value);
    Store.updateOrder(editing.id, { is_paid: f.is_paid.checked });
    UI.close('statusModal');
    UI.toast(`${editing.code} updated.`);
    refresh();
  });

  /* ---------- new order ---------- */
  const form = $('#orderForm');
  const customers = Store.users().filter(u => !u.is_staff && u.is_active).sort((a, b) => a.first_name.localeCompare(b.first_name));
  const productOptions = () => Store.products().filter(p => p.quantity > 0).sort((a, b) => a.name.localeCompare(b.name))
    .map(p => `<option value="${p.id}">${esc(p.name)} — ${fmt.money(p.price)} (${p.quantity} in stock)</option>`).join('');

  function addItemRow() {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td><select class="select sm" name="product" aria-label="Product"><option value="">Select a product…</option>${productOptions()}</select></td>
      <td class="num"><input class="input sm num" type="number" name="qty" min="1" value="1" aria-label="Quantity" style="text-align:right"></td>
      <td class="num" data-price>—</td><td class="num" data-line>—</td>
      <td><button type="button" class="btn btn-danger-ghost btn-sm btn-icon" data-remove aria-label="Remove item"><i class="fas fa-times"></i></button></td>`;
    $('#itemRows').appendChild(tr);
  }
  function readItems() {
    return $$('#itemRows tr').map(tr => ({ tr, product: Store.product($('[name=product]', tr).value), qty: Number($('[name=qty]', tr).value) }));
  }
  function updateSummary() {
    let total = 0, cost = 0;
    readItems().forEach(({ tr, product, qty }) => {
      $('[data-price]', tr).textContent = product ? fmt.money(product.price) : '—';
      $('[data-line]', tr).textContent = product ? fmt.money(product.price * qty) : '—';
      if (product) { total += product.price * qty; cost += product.cost_price * qty; }
    });
    $('#orderSummary').innerHTML = `<span class="muted">Profit <b class="num" style="color:var(--ink)">${fmt.money(total - cost)}</b></span><span class="muted">Total <b class="num" style="color:var(--ink);font-size:16px">${fmt.money(total)}</b></span>`;
  }

  $('#newOrderBtn').addEventListener('click', () => {
    form.reset();
    UI.clearErrors(form);
    $('#itemsError').textContent = '';
    $('#oCustomer').innerHTML = '<option value="">Select a customer…</option>' + customers.map(u => `<option value="${u.id}">${esc(u.first_name + ' ' + u.last_name)} · ${esc(u.email)}</option>`).join('');
    $('#itemRows').innerHTML = '';
    addItemRow();
    updateSummary();
    UI.open('orderModal');
  });
  $('#oCustomer').addEventListener('change', e => {
    const u = Store.user(e.target.value);
    if (!u) return;
    form.full_name.value = `${u.first_name} ${u.last_name}`;
    form.phone.value = u.phone || '';
    const last = Store.orders().find(o => o.customer_id === u.id);
    if (last) { form.address.value = last.address; form.city.value = last.city; }
  });
  $('#addItem').addEventListener('click', () => { addItemRow(); updateSummary(); });
  $('#itemRows').addEventListener('input', updateSummary);
  $('#itemRows').addEventListener('change', updateSummary);
  $('#itemRows').addEventListener('click', e => {
    if (e.target.closest('[data-remove]')) { e.target.closest('tr').remove(); updateSummary(); }
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    UI.clearErrors(form);
    let ok = true;
    if (!form.customer_id.value) { UI.fieldError(form, 'customer_id', 'Choose a customer.'); ok = false; }
    if (!form.full_name.value.trim()) { UI.fieldError(form, 'full_name', 'Enter the name for delivery.'); ok = false; }
    const items = readItems().filter(i => i.product);
    const merged = new Map();
    items.forEach(i => merged.set(i.product.id, (merged.get(i.product.id) || 0) + i.qty));
    let itemErr = '';
    if (!items.length) itemErr = 'Add at least one product.';
    else if (items.some(i => !(i.qty >= 1))) itemErr = 'Quantities must be at least 1.';
    else {
      for (const [pid, qty] of merged) {
        const p = Store.product(pid);
        if (qty > p.quantity) { itemErr = `Only ${p.quantity} × ${p.name} in stock.`; break; }
      }
    }
    $('#itemsError').textContent = itemErr;
    if (itemErr) ok = false;
    if (!ok) return;

    const order = Store.createOrder({
      customer_id: Number(form.customer_id.value),
      full_name: form.full_name.value.trim(), phone: form.phone.value.trim(),
      address: form.address.value.trim(), city: form.city.value.trim(), notes: form.notes.value.trim(),
      payment_method: form.payment_method.value, status: form.status.value, is_paid: form.is_paid.checked,
      email: Store.user(form.customer_id.value).email,
      items: [...merged].map(([product_id, quantity]) => ({ product_id, quantity })),
    });
    UI.close('orderModal');
    UI.toast(`${order.code} created. Stock updated.`);
    state.status = 'all'; state.page = 1;
    refresh();
  });

  /* ---------- export ---------- */
  $('#exportCsv').addEventListener('click', () => {
    const rows = [['Order', 'Date', 'Customer', 'Email', 'City', 'Items', 'Total', 'Cost', 'Profit', 'Payment', 'Paid', 'Status']];
    filtered().forEach(o => {
      const t = Store.orderTotals(o);
      rows.push([o.code, fmt.isoDate(o.created_at), o.full_name, o.email, o.city, t.qty, t.total.toFixed(2), t.cost.toFixed(2), t.profit.toFixed(2), PAYMENT[o.payment_method], o.is_paid ? 'Yes' : 'No', STATUS[o.status].label]);
    });
    UI.downloadCSV(`orders-${fmt.isoDate(new Date())}.csv`, rows);
  });

  refresh();
});
