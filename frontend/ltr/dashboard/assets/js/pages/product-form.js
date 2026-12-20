/* Create / edit product with image gallery (ProductImage), tags,
   pricing margin preview, specifications and stock. */
document.addEventListener('DOMContentLoaded', () => {
  const form = $('#productForm');
  const id = Number(new URLSearchParams(location.search).get('id')) || null;
  const existing = id ? Store.product(id) : null;
  const threshold = Store.lowStock();
  let images = [];
  let tags = [];
  let slugTouched = false;

  $$('[data-threshold]').forEach(e => { e.textContent = threshold; });
  form.category_id.innerHTML += Store.categories().map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  form.brand_id.innerHTML += Store.brands().map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('');

  if (id && !existing) {
    UI.toast('That product no longer exists.', 'bad');
    history.replaceState(null, '', 'product-form.html');
  }

  if (existing) {
    document.title = `${existing.name} · Greeny Admin`;
    $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === 'products'));
    $('#formTitle').textContent = 'Edit product';
    $('#crumb').textContent = existing.name;
    $('#formSub').textContent = `Created ${fmt.date(existing.created_at)} · ID ${existing.id}`;
    $('#saveLabel').textContent = 'Save changes';
    $('#deleteBtn').classList.remove('hidden');
    ['name', 'slug', 'subtitle', 'description', 'price', 'cost_price', 'quantity', 'flag', 'category_id', 'brand_id', 'video_url', 'weight', 'properties']
      .forEach(k => { if (form[k]) form[k].value = existing[k] ?? ''; });
    images = (existing.images && existing.images.length ? existing.images : existing.image ? [existing.image] : []).slice();
    tags = (existing.tags || []).slice();
    slugTouched = true;
    renderSales();
  } else {
    form.quantity.value = 0;
  }

  /* ---------- slug ---------- */
  form.name.addEventListener('input', () => { if (!slugTouched) form.slug.value = Store.slugify(form.name.value); });
  form.slug.addEventListener('input', () => { slugTouched = form.slug.value !== ''; });

  /* ---------- pricing preview ---------- */
  function renderMargin() {
    const price = parseFloat(form.price.value) || 0;
    const costRaw = form.cost_price.value;
    const cost = costRaw === '' ? Math.round(price * 20) / 100 : parseFloat(costRaw) || 0;
    const profit = price - cost;
    const m = price ? profit / price : 0;
    $('#marginPreview').innerHTML = `
      <div><span class="subtle">Cost${costRaw === '' ? ' (auto)' : ''}</span><b class="num">${fmt.money(cost)}</b></div>
      <div><span class="subtle">Profit per unit</span><b class="num" style="color:${profit < 0 ? 'var(--critical-ink)' : 'inherit'}">${fmt.money(profit)}</b></div>
      <div><span class="subtle">Margin</span><b class="num">${fmt.pct(m)}</b></div>
      ${profit < 0 ? '<div class="badge bad" style="align-self:center"><i class="fas fa-exclamation-triangle"></i>Selling below cost</div>' : ''}`;
  }
  form.price.addEventListener('input', renderMargin);
  form.cost_price.addEventListener('input', renderMargin);

  /* ---------- stock ---------- */
  function renderStock() {
    const q = parseInt(form.quantity.value, 10);
    $('#stockBadge').innerHTML = !Number.isInteger(q) || q < 0 ? ''
      : q > threshold ? '<span class="badge good"><i class="fas fa-check"></i>In stock</span>' : badge.stock(q);
  }
  form.quantity.addEventListener('input', renderStock);
  $$('[data-adj]').forEach(b => b.addEventListener('click', () => {
    form.quantity.value = Math.max(0, (parseInt(form.quantity.value, 10) || 0) + Number(b.dataset.adj));
    renderStock();
  }));

  /* ---------- properties counter ---------- */
  const propCount = () => { $('#propCount').textContent = form.properties.value.length; };
  form.properties.addEventListener('input', propCount);

  /* ---------- tags ---------- */
  function renderTags() {
    $('#tags').innerHTML = tags.map((t, i) => `<span class="chip">${esc(t)}<button type="button" data-tag="${i}" aria-label="Remove tag ${esc(t)}"><i class="fas fa-times"></i></button></span>`).join('');
  }
  $('#tagInput').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    const v = Store.slugify(e.target.value);
    if (v && !tags.includes(v)) tags.push(v);
    e.target.value = '';
    renderTags();
  });
  $('#tags').addEventListener('click', e => {
    const b = e.target.closest('[data-tag]');
    if (b) { tags.splice(Number(b.dataset.tag), 1); renderTags(); }
  });

  /* ---------- images ---------- */
  function renderGallery() {
    $('#imgCount').textContent = `${images.length} image${images.length === 1 ? '' : 's'}`;
    $('#gallery').innerHTML = images.map((src, i) => `
      <div class="gallery-item ${i === 0 ? 'is-main' : ''}">
        <img src="${src}" alt="Product image ${i + 1}">
        ${i === 0 ? '<span class="main-tag">Main</span>' : ''}
        <div class="ops">
          ${i > 0 ? `<button type="button" data-main="${i}" title="Set as main image" aria-label="Set image ${i + 1} as main"><i class="fas fa-star"></i></button>` : ''}
          <button type="button" data-remove="${i}" title="Remove image" aria-label="Remove image ${i + 1}"><i class="fas fa-trash-alt"></i></button>
        </div>
      </div>`).join('');
  }
  async function addFiles(files) {
    const list = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (!list.length) return UI.toast('Please choose image files.', 'bad');
    for (const f of list) {
      try { images.push(await UI.readImage(f)); } catch (e) { UI.toast(`Couldn't read ${f.name}.`, 'bad'); }
    }
    renderGallery();
    UI.toast(`${list.length} image${list.length > 1 ? 's' : ''} added. Save to keep them.`);
  }
  $('#imageInput').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  const dz = $('#dropzone');
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  $('#gallery').addEventListener('click', e => {
    const m = e.target.closest('[data-main]');
    const r = e.target.closest('[data-remove]');
    if (m) { const [img] = images.splice(Number(m.dataset.main), 1); images.unshift(img); renderGallery(); }
    if (r) { images.splice(Number(r.dataset.remove), 1); renderGallery(); }
  });

  /* ---------- sales summary ---------- */
  function renderSales() {
    let units = 0, revenue = 0, profit = 0, orders = 0;
    Store.orders().forEach(o => {
      if (o.status === 'cancelled') return;
      const it = o.items.find(x => x.product_id === existing.id);
      if (!it) return;
      orders++; units += it.quantity; revenue += it.unit_price * it.quantity; profit += (it.unit_price - it.unit_cost) * it.quantity;
    });
    $('#salesSummary').classList.remove('hidden');
    $('#salesKv').innerHTML = `<dt>Orders</dt><dd>${fmt.num(orders)}</dd><dt>Units sold</dt><dd>${fmt.num(units)}</dd><dt>Sales</dt><dd>${fmt.money(revenue)}</dd><dt>Profit</dt><dd>${fmt.money(profit)}</dd>`;
  }

  /* ---------- save ---------- */
  form.addEventListener('submit', e => {
    e.preventDefault();
    UI.clearErrors(form);
    const errors = {};
    const name = form.name.value.trim();
    const price = parseFloat(form.price.value);
    const costRaw = form.cost_price.value.trim();
    const qty = Number(form.quantity.value);
    if (!name) errors.name = 'Enter a product name.';
    if (!(price > 0)) errors.price = 'Enter a price greater than 0.';
    if (costRaw !== '' && !(parseFloat(costRaw) >= 0)) errors.cost_price = 'Cost must be 0 or more.';
    if (form.quantity.value === '' || !Number.isInteger(qty) || qty < 0) errors.quantity = 'Enter a whole number, 0 or more.';
    if (!form.category_id.value) errors.category_id = 'Choose a category.';
    if (!form.brand_id.value) errors.brand_id = 'Choose a brand.';
    if (form.video_url.value && !/^https?:\/\/\S+\.\S+/.test(form.video_url.value)) errors.video_url = 'Enter a full URL starting with http:// or https://';
    Object.entries(errors).forEach(([k, m]) => UI.fieldError(form, k, m));
    if (Object.keys(errors).length) {
      form.elements[Object.keys(errors)[0]].focus();
      UI.toast('Please fix the highlighted fields.', 'bad');
      return;
    }
    const data = {
      ...(existing || {}),
      id: existing ? existing.id : undefined,
      name, slug: form.slug.value.trim() || Store.slugify(name),
      subtitle: form.subtitle.value.trim(), description: form.description.value.trim(),
      price: Math.round(price * 100) / 100,
      cost_price: costRaw === '' ? null : Math.round(parseFloat(costRaw) * 100) / 100,
      quantity: qty, flag: qty === 0 ? 'sold_out' : form.flag.value,
      category_id: Number(form.category_id.value), brand_id: Number(form.brand_id.value),
      tags, images, image: images[0] || '',
      video_url: form.video_url.value.trim(), weight: form.weight.value === '' ? null : Number(form.weight.value),
      properties: form.properties.value.trim(),
    };
    const saved = Store.saveProduct(data);
    if (!saved) return;
    const action = e.submitter && e.submitter.value;
    if (action === 'continue') {
      UI.toast(`"${saved.name}" saved.`);
      if (!existing) setTimeout(() => { location.href = `product-form.html?id=${saved.id}`; }, 600);
      else { form.slug.value = saved.slug; form.flag.value = saved.flag; form.cost_price.value = saved.cost_price; renderMargin(); renderSales(); }
    } else {
      sessionStorage.setItem('greeny-flash', `"${saved.name}" ${existing ? 'updated' : 'created'}.`);
      location.href = 'products.html';
    }
  });

  $('#deleteBtn').addEventListener('click', async () => {
    if (!await UI.confirm({ title: `Delete "${existing.name}"?`, message: 'It will be removed from the catalog with its images. Past orders keep their line items.' })) return;
    Store.deleteProduct(existing.id);
    sessionStorage.setItem('greeny-flash', `"${existing.name}" deleted.`);
    location.href = 'products.html';
  });

  renderMargin(); renderStock(); renderTags(); renderGallery(); propCount();
  if (location.hash === '#inventory') setTimeout(() => form.quantity.focus(), 100);
});
