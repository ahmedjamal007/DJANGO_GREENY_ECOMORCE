/* =========================================================
   CORE: shell, formatting, dialogs, date ranges,
   analytics and chart helpers shared by every page.
   ========================================================= */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ================= FORMAT ================= */
  const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const fmt = {
    money: v => usd.format(v || 0),
    money0: v => usd0.format(v || 0),
    moneyShort(v) {
      const a = Math.abs(v);
      if (a >= 1e6) return '$' + (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
      if (a >= 1e3) return '$' + (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'k';
      return '$' + Math.round(v);
    },
    num: v => nf0.format(v || 0),
    pct: (v, d = 1) => (v * 100).toFixed(d) + '%',
    date: d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    dateShort: d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    month: d => new Date(d).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    datetime: d => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
    ago(d) {
      if (!d) return 'Never';
      const s = (Date.now() - new Date(d)) / 1000;
      if (s < 60) return 'just now';
      if (s < 3600) return Math.floor(s / 60) + 'm ago';
      if (s < 86400) return Math.floor(s / 3600) + 'h ago';
      if (s < 86400 * 30) return Math.floor(s / 86400) + 'd ago';
      return fmt.date(d);
    },
    isoDate: d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; },
  };
  const initials = (a, b) => (((a || '?')[0]) + ((b || '')[0] || '')).toUpperCase();

  /* ================= STATUS ================= */
  const STATUS = {
    pending: { label: 'Pending', cls: 'warn', icon: 'fa-clock' },
    processing: { label: 'Processing', cls: '', icon: 'fa-box' },
    shipped: { label: 'Shipped', cls: 'info', icon: 'fa-truck' },
    delivered: { label: 'Delivered', cls: 'good', icon: 'fa-check-circle' },
    cancelled: { label: 'Cancelled', cls: 'bad', icon: 'fa-times-circle' },
  };
  const FLAGS = { new: ['New', 'brand'], sale: ['Sale', 'warn'], featured: ['Featured', 'info'], sold_out: ['Sold out', 'bad'] };
  const PAYMENT = { cash: 'Cash on delivery', card: 'Card', wallet: 'Wallet' };
  const badge = {
    status: s => { const m = STATUS[s] || { label: s, cls: '', icon: 'fa-circle' }; return `<span class="badge ${m.cls}"><i class="fas ${m.icon}"></i>${m.label}</span>`; },
    paid: p => p ? '<span class="badge good"><i class="fas fa-check"></i>Paid</span>' : '<span class="badge outline">Unpaid</span>',
    flag: f => { const m = FLAGS[f] || [f, '']; return `<span class="badge ${m[1]}">${m[0]}</span>`; },
    stock(q) {
      const t = Store.lowStock();
      if (q === 0) return '<span class="badge bad"><i class="fas fa-times-circle"></i>Out of stock</span>';
      if (q <= t) return `<span class="badge warn"><i class="fas fa-exclamation-triangle"></i>${q} left</span>`;
      return `<span class="num">${fmt.num(q)}</span>`;
    },
  };

  /* ================= UI: toast, dialogs ================= */
  const UI = {
    toast(msg, type = 'good') {
      let box = $('.toasts');
      if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
      const el = document.createElement('div');
      el.className = `toast ${type}`;
      el.innerHTML = `<i class="fas ${type === 'bad' ? 'fa-exclamation-circle' : 'fa-check-circle'}"></i><span>${esc(msg)}</span>`;
      box.appendChild(el);
      setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2800);
    },
    confirm({ title = 'Are you sure?', message = '', confirmText = 'Delete', danger = true } = {}) {
      return new Promise(resolve => {
        const d = document.createElement('dialog');
        d.className = 'modal sm';
        d.innerHTML = `
          <div class="modal-body">
            ${danger ? '<div class="confirm-icon"><i class="fas fa-exclamation-triangle"></i></div>' : ''}
            <h3 style="font-size:17px;margin-bottom:6px">${esc(title)}</h3>
            <p class="muted">${esc(message)}</p>
          </div>
          <div class="modal-foot">
            <button class="btn btn-outline" value="no">Cancel</button>
            <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" value="yes">${esc(confirmText)}</button>
          </div>`;
        document.body.appendChild(d);
        d.addEventListener('click', e => {
          const b = e.target.closest('button[value]');
          if (b) { d.close(b.value); } else if (e.target === d) d.close('no');
        });
        d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
        d.showModal();
        $('button[value="yes"]', d).focus();
      });
    },
    open(id) { const d = document.getElementById(id); d.showModal(); return d; },
    close(id) { document.getElementById(id).close(); },
    /** Close dialogs on backdrop click / [data-close]. */
    wireDialogs() {
      document.addEventListener('click', e => {
        const c = e.target.closest('[data-close]');
        if (c) { c.closest('dialog').close(); return; }
        if (e.target.tagName === 'DIALOG' && e.target.classList.contains('modal')) e.target.close();
      });
    },
    fieldError(form, name, msg) {
      const input = form.elements[name];
      const field = input && (input.closest ? input.closest('.field') : input[0].closest('.field'));
      if (!field) return;
      field.classList.toggle('invalid', !!msg);
      const err = $('.error', field);
      if (err) err.textContent = msg || '';
    },
    clearErrors(form) { $$('.field.invalid', form).forEach(f => f.classList.remove('invalid')); },
    /** Render numbered pagination into `el`; calls onPage(n). */
    pagination(el, total, page, per, onPage) {
      const pages = Math.max(1, Math.ceil(total / per));
      const info = el.parentElement.querySelector('.page-info');
      if (info) info.textContent = total ? `Showing ${(page - 1) * per + 1}–${Math.min(page * per, total)} of ${fmt.num(total)}` : 'No results';
      const nums = [];
      for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
      let html = `<button ${page <= 1 ? 'disabled' : ''} data-p="${page - 1}" aria-label="Previous page"><i class="fas fa-chevron-left"></i></button>`;
      nums.forEach((n, i) => {
        if (i && n - nums[i - 1] > 1) html += '<span class="gap">…</span>';
        html += `<button class="${n === page ? 'active' : ''}" data-p="${n}">${n}</button>`;
      });
      html += `<button ${page >= pages ? 'disabled' : ''} data-p="${page + 1}" aria-label="Next page"><i class="fas fa-chevron-right"></i></button>`;
      el.innerHTML = html;
      el.onclick = e => { const b = e.target.closest('button[data-p]'); if (b && !b.disabled) onPage(Number(b.dataset.p)); };
    },
    /** Resize an uploaded image to a data URL so it fits localStorage. */
    readImage(file, max = 640) {
      return new Promise((resolve, reject) => {
        if (!file.type.startsWith('image/')) return reject(new Error('Not an image'));
        const fr = new FileReader();
        fr.onload = () => {
          const img = new Image();
          img.onload = () => {
            const s = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82));
          };
          img.onerror = reject;
          img.src = fr.result;
        };
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });
    },
    /** Uploaded logos (data URLs) replace the wordmark; the theme's placeholder logo doesn't. */
    setSidebarLogo(src) {
      const a = $('.sidebar-brand .wordmark');
      if (!a || !src || !src.startsWith('data:')) return;
      a.innerHTML = `<img src="${src}" alt="${esc(Store.company().name)}">`;
    },
    downloadCSV(name, rows) {
      const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    },
  };

  /* ================= THEME ================= */
  const themeListeners = [];
  const Theme = {
    get: () => document.documentElement.dataset.theme || 'light',
    set(t) {
      document.documentElement.dataset.theme = t;
      localStorage.setItem('greeny-admin-theme', t);
      const i = $('#themeToggle i');
      if (i) i.className = t === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
      themeListeners.forEach(fn => fn(t));
    },
    onChange: fn => themeListeners.push(fn),
  };

  /* ================= DATE RANGE ================= */
  const PRESETS = [
    ['7d', '7D', 7], ['30d', '30D', 30], ['90d', '90D', 90], ['12m', '12M', 365], ['ytd', 'YTD', null],
  ];
  const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const Range = {
    /** Read range from URL (?range= or ?from=&to=), falling back to session/30d. */
    current() {
      const q = new URLSearchParams(location.search);
      let spec = q.get('from') && q.get('to') ? { preset: 'custom', from: q.get('from'), to: q.get('to') } : q.get('range') ? { preset: q.get('range') } : null;
      if (!spec) { try { spec = JSON.parse(sessionStorage.getItem('greeny-range')); } catch (e) { spec = null; } }
      return Range.resolve(spec || { preset: '30d' });
    },
    resolve(spec) {
      const today = startOfDay(new Date());
      let start, end = addDays(today, 1);
      if (spec.preset === 'custom') {
        start = startOfDay(spec.from + 'T00:00');
        end = addDays(startOfDay(spec.to + 'T00:00'), 1);
        if (end <= start) end = addDays(start, 1);
      } else if (spec.preset === 'ytd') {
        start = new Date(today.getFullYear(), 0, 1);
      } else if (spec.preset === '12m') {
        start = new Date(today.getFullYear(), today.getMonth() - 11, 1);
      } else {
        const p = PRESETS.find(x => x[0] === spec.preset) || PRESETS[1];
        spec.preset = p[0];
        start = addDays(today, -(p[2] - 1));
      }
      const days = Math.round((end - start) / 864e5);
      const prevEnd = start, prevStart = addDays(start, -days);
      const gran = days <= 92 ? 'day' : 'month';
      const label = spec.preset === 'custom' ? `${fmt.date(start)} – ${fmt.date(addDays(end, -1))}` :
        spec.preset === 'ytd' ? 'Year to date' : spec.preset === '12m' ? 'Last 12 months' : `Last ${days} days`;
      return { spec, start, end, prevStart, prevEnd, days, gran, label };
    },
    /** Render the filter bar (one row, scopes everything on the page). */
    mount(el, onChange) {
      const r = Range.current();
      el.innerHTML = `
        <div class="seg" role="group" aria-label="Date range">
          ${PRESETS.map(p => `<button type="button" data-preset="${p[0]}" class="${r.spec.preset === p[0] ? 'active' : ''}">${p[1]}</button>`).join('')}
        </div>
        <form class="range-custom" autocomplete="off">
          <input type="date" class="input sm" name="from" aria-label="From date" value="${fmt.isoDate(r.start)}" max="${fmt.isoDate(new Date())}">
          <span class="subtle">to</span>
          <input type="date" class="input sm" name="to" aria-label="To date" value="${fmt.isoDate(addDays(r.end, -1))}" max="${fmt.isoDate(new Date())}">
          <button class="btn btn-outline btn-sm" type="submit"><i class="fas fa-filter"></i>Apply</button>
        </form>
        <span class="range-note"><i class="far fa-calendar-alt"></i> <span data-range-label>${r.label}</span> · compared with previous period</span>`;
      const apply = spec => {
        sessionStorage.setItem('greeny-range', JSON.stringify(spec));
        const q = new URLSearchParams(location.search);
        ['range', 'from', 'to'].forEach(k => q.delete(k));
        if (spec.preset === 'custom') { q.set('from', spec.from); q.set('to', spec.to); } else q.set('range', spec.preset);
        history.replaceState(null, '', '?' + q.toString());
        const nr = Range.resolve(spec);
        $$('[data-preset]', el).forEach(b => b.classList.toggle('active', b.dataset.preset === nr.spec.preset));
        $('[name=from]', el).value = fmt.isoDate(nr.start);
        $('[name=to]', el).value = fmt.isoDate(addDays(nr.end, -1));
        $('[data-range-label]', el).textContent = nr.label;
        onChange(nr);
      };
      el.addEventListener('click', e => { const b = e.target.closest('[data-preset]'); if (b) apply({ preset: b.dataset.preset }); });
      $('form', el).addEventListener('submit', e => {
        e.preventDefault();
        const f = e.target;
        if (!f.from.value || !f.to.value) return;
        apply({ preset: 'custom', from: f.from.value, to: f.to.value });
      });
      return r;
    },
    addDays, startOfDay,
  };

  /* ================= ANALYTICS ================= */
  const A = {
    totals: o => Store.orderTotals(o),
    inRange(start, end) {
      const s = +start, e = +end;
      return Store.orders().filter(o => { const t = +new Date(o.created_at); return t >= s && t < e; });
    },
    /** Sales/profit exclude cancelled orders. */
    summary(start, end) {
      const list = A.inRange(start, end);
      let revenue = 0, cost = 0, items = 0, valid = 0, cancelled = 0, cancelledValue = 0;
      list.forEach(o => {
        const t = A.totals(o);
        if (o.status === 'cancelled') { cancelled++; cancelledValue += t.total; return; }
        valid++; revenue += t.total; cost += t.cost; items += t.qty;
      });
      const profit = revenue - cost;
      return {
        revenue, cost, profit, items, orders: list.length, validOrders: valid, cancelled, cancelledValue,
        margin: revenue ? profit / revenue : 0, aov: valid ? revenue / valid : 0, profitPerOrder: valid ? profit / valid : 0,
        cancelRate: list.length ? cancelled / list.length : 0,
        newCustomers: Store.users().filter(u => !u.is_staff && +new Date(u.date_joined) >= +start && +new Date(u.date_joined) < +end).length,
      };
    },
    buckets(start, end, gran) {
      const out = [];
      if (gran === 'month') {
        let d = new Date(start.getFullYear(), start.getMonth(), 1);
        while (d < end) { out.push(new Date(d)); d = new Date(d.getFullYear(), d.getMonth() + 1, 1); }
      } else {
        let d = startOfDay(start);
        while (d < end) { out.push(new Date(d)); d = addDays(d, 1); }
      }
      return out;
    },
    timeseries(start, end, gran) {
      const keys = A.buckets(start, end, gran);
      const key = d => gran === 'month' ? `${d.getFullYear()}-${d.getMonth()}` : fmt.isoDate(d);
      const idx = new Map(keys.map((k, i) => [key(k), i]));
      const revenue = keys.map(() => 0), cost = keys.map(() => 0), orders = keys.map(() => 0);
      A.inRange(start, end).forEach(o => {
        if (o.status === 'cancelled') return;
        const i = idx.get(key(new Date(o.created_at)));
        if (i === undefined) return;
        const t = A.totals(o);
        revenue[i] += t.total; cost[i] += t.cost; orders[i]++;
      });
      const r2 = v => Math.round(v * 100) / 100;
      return {
        dates: keys,
        labels: keys.map(d => gran === 'month' ? fmt.month(d) : fmt.dateShort(d)),
        revenue: revenue.map(r2), cost: cost.map(r2), profit: revenue.map((v, i) => r2(v - cost[i])), orders,
      };
    },
    /** Group sales by 'category' | 'brand' | 'product'. */
    groupBy(start, end, dim) {
      const map = new Map();
      A.inRange(start, end).forEach(o => {
        if (o.status === 'cancelled') return;
        o.items.forEach(it => {
          const p = Store.product(it.product_id);
          let id, name;
          if (dim === 'product') { id = it.product_id; name = it.product_name; }
          else if (!p) { id = 0; name = 'Deleted products'; }
          else {
            const ent = dim === 'brand' ? Store.brand(p.brand_id) : Store.category(p.category_id);
            id = ent ? ent.id : 0; name = ent ? ent.name : 'Unassigned';
          }
          const row = map.get(id) || { id, name, revenue: 0, cost: 0, qty: 0 };
          row.revenue += it.unit_price * it.quantity;
          row.cost += it.unit_cost * it.quantity;
          row.qty += it.quantity;
          map.set(id, row);
        });
      });
      return [...map.values()].map(r => Object.assign(r, { profit: r.revenue - r.cost, margin: r.revenue ? (r.revenue - r.cost) / r.revenue : 0 }))
        .sort((a, b) => b.revenue - a.revenue);
    },
    statusCounts(start, end) {
      const c = { pending: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0 };
      A.inRange(start, end).forEach(o => { c[o.status] = (c[o.status] || 0) + 1; });
      return c;
    },
    delta(cur, prev) {
      if (!prev) return cur ? { cls: 'up', txt: 'New', icon: 'fa-arrow-up' } : { cls: 'flat', txt: '0%', icon: 'fa-minus' };
      const d = (cur - prev) / Math.abs(prev);
      if (Math.abs(d) < 0.005) return { cls: 'flat', txt: '0%', icon: 'fa-minus' };
      return { cls: d > 0 ? 'up' : 'down', txt: Math.abs(d * 100).toFixed(1) + '%', icon: d > 0 ? 'fa-arrow-up' : 'fa-arrow-down' };
    },
  };

  /* ================= CHARTS ================= */
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const registry = [];
  Theme.onChange(() => registry.forEach(c => c.render()));

  // Vertical hairline at the hovered x (line charts).
  const crosshair = {
    id: 'crosshair',
    afterDatasetsDraw(chart) {
      const a = chart.tooltip && chart.tooltip.getActiveElements();
      if (!a || !a.length || chart.config.type !== 'line') return;
      const x = a[0].element.x, { top, bottom } = chart.chartArea, ctx = chart.ctx;
      ctx.save(); ctx.strokeStyle = css('--axis'); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); ctx.restore();
    },
  };
  // Series name at the end of each line, nudged apart so they never overlap.
  const endLabels = {
    id: 'endLabels',
    afterDatasetsDraw(chart) {
      if (chart.config.type !== 'line' || !chart.options.plugins.endLabels) return;
      const ctx = chart.ctx, items = [];
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden || !meta.data.length) return;
        const pt = meta.data[meta.data.length - 1];
        items.push({ y: pt.y, x: pt.x, label: ds.label, color: ds.borderColor });
      });
      items.sort((a, b) => a.y - b.y);
      for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < 15) items[i].y = items[i - 1].y + 15;
      ctx.save();
      ctx.font = `500 12px ${css('--font')}`;
      ctx.textBaseline = 'middle';
      items.forEach(it => {
        ctx.fillStyle = it.color; ctx.fillRect(it.x + 8, it.y - 1.5, 8, 3);
        ctx.fillStyle = css('--ink-2'); ctx.fillText(it.label, it.x + 20, it.y);
      });
      ctx.restore();
    },
  };

  const fmtFor = f => f === 'money' ? fmt.money : f === 'pct' ? v => fmt.pct(v) : fmt.num;
  const tickFor = f => f === 'money' ? fmt.moneyShort : f === 'pct' ? v => Math.round(v * 100) + '%' : fmt.num;

  /**
   * Mount a chart card: draws the chart into `.chart-box canvas`,
   * builds the table view into `.chart-table`, wires the chart/table toggle.
   * spec: { type:'line'|'hbar', labels, series:[{label,data,color}], format, endLabels, tableCols? }
   */
  function mountChart(card, spec) {
    let entry = registry.find(e => e.card === card);
    if (!entry) {
      entry = { card, chart: null, spec };
      entry.render = () => draw(entry);
      registry.push(entry);
      $$('.view-toggle', card).forEach(b => b.addEventListener('click', () => {
        card.classList.toggle('show-table', b.dataset.view === 'table');
        $$('.view-toggle', card).forEach(x => x.classList.toggle('active', x === b));
      }));
    }
    entry.spec = spec;
    draw(entry);
    buildTable(card, spec);
  }

  function draw(entry) {
    const { card, spec } = entry;
    if (typeof Chart === 'undefined') {
      const box = $('.chart-box', card);
      box.innerHTML = '<div class="empty"><i class="fas fa-wifi"></i>Charts need an internet connection (Chart.js CDN). Use the table view.</div>';
      card.classList.add('show-table');
      return;
    }
    const canvas = $('.chart-box canvas', card);
    if (entry.chart) entry.chart.destroy();
    const ink2 = css('--ink-2'), grid = css('--grid'), axis = css('--axis'), surface = css('--surface'), font = css('--font');
    const vf = fmtFor(spec.format), tf = tickFor(spec.format);
    const isLine = spec.type === 'line';
    const datasets = spec.series.map(s => {
      const color = css(s.color);
      return isLine ? {
        label: s.label, data: s.data, borderColor: color, backgroundColor: color, borderWidth: 2, tension: 0.3,
        pointRadius: s.data.length <= 14 ? 3 : 0, pointHoverRadius: 5, pointBackgroundColor: color,
        pointBorderColor: surface, pointBorderWidth: 2, pointHitRadius: 12,
      } : {
        label: s.label, data: s.data, backgroundColor: color, hoverBackgroundColor: color,
        borderRadius: 4, borderSkipped: 'start', maxBarThickness: 18, categoryPercentage: 0.78, barPercentage: 0.9,
      };
    });
    const tooltip = {
      backgroundColor: css('--surface'), titleColor: css('--ink'), bodyColor: ink2, borderColor: css('--border-strong'), borderWidth: 1,
      padding: 10, cornerRadius: 8, boxWidth: 10, boxHeight: 10, boxPadding: 4, usePointStyle: false,
      titleFont: { family: font, weight: '600' }, bodyFont: { family: font },
      callbacks: { label: c => ` ${c.dataset.label}: ${vf(c.parsed[isLine ? 'y' : 'x'])}` },
    };
    const valueAxis = {
      beginAtZero: true, border: { display: false }, grid: { color: grid, drawTicks: false },
      ticks: { color: ink2, font: { family: font, size: 11 }, padding: 8, callback: tf, maxTicksLimit: 6 },
    };
    const catAxis = {
      border: { color: axis }, grid: { display: false },
      ticks: { color: ink2, font: { family: font, size: 11 }, autoSkip: true, maxRotation: 0, maxTicksLimit: isLine ? (canvas.clientWidth < 520 ? 4 : 8) : undefined, padding: 6 },
    };
    entry.chart = new Chart(canvas, {
      type: isLine ? 'line' : 'bar',
      data: { labels: spec.labels, datasets },
      plugins: [crosshair, endLabels],
      options: {
        indexAxis: isLine ? 'x' : 'y',
        responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
        interaction: isLine ? { mode: 'index', intersect: false } : { mode: 'nearest', axis: 'y', intersect: false },
        layout: { padding: { right: isLine && spec.endLabels ? 74 : 8, top: 6 } },
        plugins: { legend: { display: false }, tooltip, endLabels: !!spec.endLabels },
        scales: isLine ? { x: catAxis, y: valueAxis } : { y: catAxis, x: valueAxis },
      },
    });
  }

  function buildTable(card, spec) {
    const box = $('.chart-table', card);
    if (!box) return;
    if (spec.table) { box.innerHTML = spec.table; return; }
    const vf = fmtFor(spec.format);
    box.innerHTML = `<table class="table compact"><thead><tr><th>${esc(spec.labelHeader || 'Period')}</th>${spec.series.map(s => `<th class="num">${esc(s.label)}</th>`).join('')}</tr></thead>
      <tbody>${spec.labels.map((l, i) => `<tr><td>${esc(l)}</td>${spec.series.map(s => `<td class="num">${s.data[i] == null ? '—' : vf(s.data[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  /* ================= SHELL ================= */
  function shell() {
    // active nav
    const page = document.body.dataset.page;
    $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === page));

    // sidebar (mobile)
    $('.menu-btn')?.addEventListener('click', () => document.body.classList.toggle('nav-open'));
    $('.scrim')?.addEventListener('click', () => document.body.classList.remove('nav-open'));

    // theme
    Theme.set(Theme.get());
    $('#themeToggle')?.addEventListener('click', () => Theme.set(Theme.get() === 'dark' ? 'light' : 'dark'));

    // dropdowns
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-dropdown-toggle]');
      $$('.dropdown.open').forEach(d => { if (!t || d !== t.closest('.dropdown')) d.classList.remove('open'); });
      if (t) { const dd = t.closest('.dropdown'); dd.classList.toggle('open'); t.setAttribute('aria-expanded', dd.classList.contains('open')); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { $$('.dropdown.open').forEach(d => d.classList.remove('open')); document.body.classList.remove('nav-open'); } });

    // counts & notifications
    const pending = Store.orders().filter(o => o.status === 'pending');
    const low = Store.products().filter(p => p.quantity <= Store.lowStock()).sort((a, b) => a.quantity - b.quantity);
    const navPending = $('#navPending'); if (navPending) navPending.textContent = pending.length;
    const navLow = $('#navLow'); if (navLow) navLow.textContent = low.length;
    const notifCount = pending.length + low.length;
    const dot = $('#notifDot'); if (dot) { dot.textContent = notifCount > 99 ? '99+' : notifCount; dot.hidden = !notifCount; }
    const nl = $('#notifList');
    if (nl) {
      const items = [
        ...pending.slice(0, 4).map(o => `<li><span class="stat-icon warn" style="width:32px;height:32px"><i class="fas fa-clock"></i></span><div class="grow"><a class="t" href="order-detail.html?id=${o.id}">${o.code} is pending</a><div class="s">${esc(o.full_name)} · ${fmt.ago(o.created_at)}</div></div></li>`),
        ...low.slice(0, 5).map(p => `<li><span class="stat-icon bad" style="width:32px;height:32px"><i class="fas fa-box-open"></i></span><div class="grow"><a class="t" href="product-form.html?id=${p.id}">${esc(p.name)}</a><div class="s">${p.quantity === 0 ? 'Out of stock' : p.quantity + ' units left'}</div></div></li>`),
      ];
      nl.innerHTML = items.join('') || '<li class="subtle">You\'re all caught up.</li>';
    }

    // signed-in user
    const me = Store.users().find(u => u.is_superuser) || Store.users()[0];
    $$('[data-me-name]').forEach(e => { e.textContent = `${me.first_name} ${me.last_name}`; });
    $$('[data-me-initials]').forEach(e => { e.textContent = initials(me.first_name, me.last_name); });

    // sidebar brand: company name, or the logo once one has been uploaded
    const company = Store.company();
    $$('[data-company-name]').forEach(e => { e.textContent = company.name || 'Greeny'; });
    UI.setSidebarLogo(company.logo);

    // global search -> orders
    $('#globalSearch')?.addEventListener('submit', e => {
      e.preventDefault();
      const q = e.target.q.value.trim();
      location.href = `orders.html${q ? '?q=' + encodeURIComponent(q) : ''}`;
    });

    // reset demo data
    $('#resetData')?.addEventListener('click', async () => {
      if (await UI.confirm({ title: 'Reset demo data?', message: 'All changes you made in this prototype will be replaced with fresh sample data.', confirmText: 'Reset data' })) {
        Store.reset(); location.reload();
      }
    });

    UI.wireDialogs();

    // one-shot message carried across a redirect (e.g. "Product saved")
    const flash = sessionStorage.getItem('greeny-flash');
    if (flash) { sessionStorage.removeItem('greeny-flash'); UI.toast(flash); }
  }

  window.$ = $; window.$$ = $$; window.esc = esc;
  window.fmt = fmt; window.badge = badge; window.STATUS = STATUS; window.FLAGS = FLAGS; window.PAYMENT = PAYMENT;
  window.initials = initials;
  window.UI = UI; window.Theme = Theme; window.Range = Range; window.Analytics = A;
  window.mountChart = mountChart;

  document.addEventListener('DOMContentLoaded', shell);
})();
