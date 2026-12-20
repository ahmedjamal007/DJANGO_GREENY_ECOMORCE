/* Products list: filters, sorting, bulk flag/delete, quick stock edit. */
document.addEventListener('DOMContentLoaded', () => {
  const PER = 12;
  const qs = new URLSearchParams(location.search);
  const state = { q: '', category: '', brand: '', flag: '', stock: qs.get('stock') || '', sort: 'new', page: 1, selected: new Set() };
  const threshold = Store.lowStock();

  // Low-stock view highlights its own nav item.
  if (state.stock === 'low') {
    $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === 'low-stock'));
    $('#pageTitle').textContent = 'Low stock';
    $('#pageSub').textContent = `Products with ${threshold} units or fewer. Restock them before they sell out.`;
  }

  $('#category').innerHTML += Store.categories().map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('#brand').innerHTML += Store.brands().map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
  $('#stock').value = state.stock;

  const margin = p => p.price ? (p.price - p.cost_price) / p.price : 0;

  function filtered() {
    const s = state.q.toLowerCase();
    const list = Store.products().filter(p =>
      (!s || p.name.toLowerCase().includes(s) || p.slug.includes(s) || (p.tags || []).some(t => t.includes(s))) &&
      (!state.category || p.category_id === Number(state.category)) &&
      (!state.brand || p.brand_id === Number(state.brand)) &&
      (!state.flag || p.flag === state.flag) &&
      (!state.stock || (state.stock === 'in' ? p.quantity > threshold : state.stock === 'low' ? p.quantity <= threshold : p.quantity === 0)));
    const sorters = {
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      name: (a, b) => a.name.localeCompare(b.name),
      price_high: (a, b) => b.price - a.price,
      price_low: (a, b) => a.price - b.price,
      stock_low: (a, b) => a.quantity - b.quantity,
      margin_low: (a, b) => margin(a) - margin(b),
    };
    return list.sort(sorters[state.sort]);
  }

  function renderStats() {
    const all = Store.products();
    const atCost = all.reduce((a, p) => a + p.cost_price * p.quantity, 0);
    const atRetail = all.reduce((a, p) => a + p.price * p.quantity, 0);
    const units = all.reduce((a, p) => a + p.quantity, 0);
    const low = all.filter(p => p.quantity > 0 && p.quantity <= threshold).length;
    const out = all.filter(p => p.quantity === 0).length;
    const card = (label, value, icon, tone, meta, stock) => `<${stock !== undefined ? `a href="products.html${stock ? '?stock=' + stock : ''}"` : 'div'} class="card stat">
      <div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${tone}"><i class="fas ${icon}"></i></span></div>
      <div class="stat-value">${value}</div><div class="stat-meta">${meta}</div></${stock !== undefined ? 'a' : 'div'}>`;
    $('#productStats').innerHTML = [
      card('Total products', fmt.num(all.length), 'fa-boxes', 'neutral', `${fmt.num(units)} units in stock`, ''),
      card('Inventory value (cost)', fmt.money0(atCost), 'fa-warehouse', '', `${fmt.money0(atRetail)} at retail price`),
      card('Low stock', fmt.num(low), 'fa-exclamation-triangle', 'warn', `1–${threshold} units left`, 'low'),
      card('Out of stock', fmt.num(out), 'fa-times-circle', 'bad', 'Unavailable to customers', 'out'),
    ].join('');
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PER));
    if (state.page > pages) state.page = pages;
    const slice = list.slice((state.page - 1) * PER, state.page * PER);
    $('#rows').innerHTML = slice.length ? slice.map(p => {
      const m = margin(p);
      return `<tr>
        <td><label class="check"><input type="checkbox" data-sel="${p.id}" ${state.selected.has(p.id) ? 'checked' : ''} aria-label="Select ${esc(p.name)}"></label></td>
        <td><div class="cell-main"><img class="thumb" src="${p.image || ''}" alt=""><div style="min-width:0">
          <a class="t" href="product-form.html?id=${p.id}">${esc(p.name)}</a><div class="s">/${esc(p.slug)}</div></div></div></td>
        <td>${esc(Store.category(p.category_id)?.name || '—')}</td>
        <td>${esc(Store.brand(p.brand_id)?.name || '—')}</td>
        <td class="num"><b>${fmt.money(p.price)}</b><div class="subtle" style="font-size:12px">cost ${fmt.money(p.cost_price)}</div></td>
        <td class="num">${fmt.pct(m)}</td>
        <td class="num"><button class="btn btn-ghost btn-sm" data-stock="${p.id}" title="Update stock" style="height:auto;padding:4px 6px">${badge.stock(p.quantity)}</button></td>
        <td>${badge.flag(p.flag)}</td>
        <td class="c"><span class="badge outline"><i class="far fa-images"></i>${(p.images || []).length}</span></td>
        <td><div class="row-actions">
          <a class="btn btn-ghost btn-sm btn-icon" href="../product-simple.html" target="_blank" rel="noopener" title="View on store" aria-label="View ${esc(p.name)} on store"><i class="far fa-eye"></i></a>
          <a class="btn btn-ghost btn-sm btn-icon" href="product-form.html?id=${p.id}" title="Edit" aria-label="Edit ${esc(p.name)}"><i class="fas fa-pen"></i></a>
          <button class="btn btn-danger-ghost btn-sm btn-icon" data-del="${p.id}" title="Delete" aria-label="Delete ${esc(p.name)}"><i class="far fa-trash-alt"></i></button>
        </div></td>
      </tr>`;
    }).join('') : `<tr><td colspan="10"><div class="empty"><i class="fas fa-box-open"></i>No products match these filters.</div></td></tr>`;
    UI.pagination($('#pager'), list.length, state.page, PER, p => { state.page = p; render(); });
    $('#bulkCount').textContent = state.selected.size;
    $('#bulkBar').classList.toggle('show', state.selected.size > 0);
    $('#checkAll').checked = slice.length > 0 && slice.every(p => state.selected.has(p.id));
  }
  const refresh = () => { renderStats(); render(); };

  let t;
  $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; render(); }, 200); });
  ['category', 'brand', 'flag', 'stock', 'sort'].forEach(k => $('#' + k).addEventListener('change', e => { state[k] = e.target.value; state.page = 1; render(); }));

  $('#rows').addEventListener('change', e => {
    const c = e.target.closest('[data-sel]');
    if (!c) return;
    c.checked ? state.selected.add(Number(c.dataset.sel)) : state.selected.delete(Number(c.dataset.sel));
    render();
  });
  $('#checkAll').addEventListener('change', e => {
    filtered().slice((state.page - 1) * PER, state.page * PER).forEach(p => e.target.checked ? state.selected.add(p.id) : state.selected.delete(p.id));
    render();
  });
  $('#bulkApply').addEventListener('click', () => {
    const f = $('#bulkFlag').value;
    if (!f) return UI.toast('Choose a flag first.', 'bad');
    state.selected.forEach(id => Store.saveProduct({ ...Store.product(id), flag: f }));
    UI.toast(`Flag set to "${FLAGS[f][0]}" for ${state.selected.size} products.`);
    state.selected.clear(); $('#bulkFlag').value = '';
    refresh();
  });
  $('#bulkDelete').addEventListener('click', async () => {
    const n = state.selected.size;
    if (!await UI.confirm({ title: `Delete ${n} products?`, message: 'They will be removed from the catalog with their images. Past orders keep their line items.' })) return;
    state.selected.forEach(id => Store.deleteProduct(id));
    state.selected.clear();
    UI.toast(`${n} products deleted.`);
    refresh();
  });

  let editing = null;
  $('#rows').addEventListener('click', async e => {
    const del = e.target.closest('[data-del]');
    const st = e.target.closest('[data-stock]');
    if (del) {
      const p = Store.product(del.dataset.del);
      if (!await UI.confirm({ title: `Delete "${p.name}"?`, message: 'It will be removed from the catalog with its images. Past orders keep their line items.' })) return;
      Store.deleteProduct(p.id);
      state.selected.delete(p.id);
      UI.toast(`"${p.name}" deleted.`);
      refresh();
    }
    if (st) {
      editing = Store.product(st.dataset.stock);
      $('#stockImg').src = editing.image || '';
      $('#stockName').textContent = editing.name;
      $('#stockNow').textContent = `Currently ${editing.quantity} units · low-stock alert at ${threshold}`;
      $('#stockQty').value = editing.quantity;
      UI.clearErrors($('#stockForm'));
      UI.open('stockModal');
      $('#stockQty').select();
    }
  });
  $('#stockForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = Number(e.target.quantity.value);
    if (!Number.isInteger(q) || q < 0) return UI.fieldError(e.target, 'quantity', 'Enter a whole number, 0 or more.');
    const flag = q === 0 ? 'sold_out' : editing.flag === 'sold_out' ? 'new' : editing.flag;
    Store.saveProduct({ ...editing, quantity: q, flag });
    UI.close('stockModal');
    UI.toast(`Stock for "${editing.name}" set to ${q}.`);
    refresh();
  });

  $('#exportCsv').addEventListener('click', () => {
    const rows = [['ID', 'Name', 'Slug', 'Category', 'Brand', 'Price', 'Cost price', 'Margin %', 'Quantity', 'Flag', 'Tags']];
    filtered().forEach(p => rows.push([p.id, p.name, p.slug, Store.category(p.category_id)?.name, Store.brand(p.brand_id)?.name, p.price, p.cost_price, (margin(p) * 100).toFixed(1), p.quantity, p.flag, (p.tags || []).join(' ')]));
    UI.downloadCSV(`products-${fmt.isoDate(new Date())}.csv`, rows);
  });

  refresh();
});
