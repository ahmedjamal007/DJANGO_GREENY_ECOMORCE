/* Profit analysis: KPIs, P&L over time, margin trend, breakdown,
   profit by category/brand, product profitability table. */
document.addEventListener('DOMContentLoaded', () => {
  const A = Analytics;
  const PER = 10;
  const LOW_MARGIN = 0.25;
  let range, products = [], view = 'profit', sortKey = null, sortDir = -1, page = 1, search = '';

  function kpi(label, value, icon, tone, delta, meta) {
    return `<div class="card stat">
      <div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${tone}"><i class="fas ${icon}"></i></span></div>
      <div class="stat-value">${value}</div>
      <div class="stat-meta">${delta ? `<span class="delta ${delta.cls}" title="Change vs previous period"><i class="fas ${delta.icon}"></i>${delta.txt}</span>` : ''}<span>${meta}</span></div></div>`;
  }
  function marginDelta(cur, prev) {
    const d = (cur - prev) * 100;
    if (Math.abs(d) < 0.05) return { cls: 'flat', txt: '0 pts', icon: 'fa-minus' };
    return { cls: d > 0 ? 'up' : 'down', txt: Math.abs(d).toFixed(1) + ' pts', icon: d > 0 ? 'fa-arrow-up' : 'fa-arrow-down' };
  }

  function renderKpis(cur, prev) {
    const costDelta = A.delta(cur.cost, prev.cost);
    $('#kpis').innerHTML = [
      kpi('Sales', fmt.money0(cur.revenue), 'fa-dollar-sign', '', A.delta(cur.revenue, prev.revenue), 'vs previous period'),
      kpi('Cost of goods', fmt.money0(cur.cost), 'fa-receipt', 'neutral', { ...costDelta, cls: 'flat' }, `${fmt.pct(cur.revenue ? cur.cost / cur.revenue : 0)} of sales`),
      kpi('Gross profit', fmt.money0(cur.profit), 'fa-coins', '', A.delta(cur.profit, prev.profit), 'vs previous period'),
      kpi('Profit margin', fmt.pct(cur.margin), 'fa-percentage', 'info', marginDelta(cur.margin, prev.margin), `was ${fmt.pct(prev.margin)}`),
      kpi('Avg. order value', fmt.money(cur.aov), 'fa-shopping-basket', 'info', A.delta(cur.aov, prev.aov), `${fmt.num(cur.validOrders)} orders`),
      kpi('Profit per order', fmt.money(cur.profitPerOrder), 'fa-hand-holding-usd', '', A.delta(cur.profitPerOrder, prev.profitPerOrder), `${fmt.num(cur.items)} units sold`),
    ].join('');
  }

  function renderCharts(cur) {
    const ts = A.timeseries(range.start, range.end, range.gran);
    $('#pnlSub').textContent = `${range.label} · ${range.gran === 'month' ? 'monthly' : 'daily'}`;
    mountChart($('#pnlCard'), {
      type: 'line', labels: ts.labels, format: 'money', endLabels: true, labelHeader: range.gran === 'month' ? 'Month' : 'Day',
      series: [
        { label: 'Sales', data: ts.revenue, color: '--series-1' },
        { label: 'Cost', data: ts.cost, color: '--series-3' },
        { label: 'Profit', data: ts.profit, color: '--series-2' },
      ],
    });
    const margin = ts.revenue.map((v, i) => v ? Math.round((ts.profit[i] / v) * 1000) / 1000 : null);
    const valid = margin.filter(v => v !== null);
    $('#marginSub').textContent = valid.length ? `Ranged ${fmt.pct(Math.min(...valid))} – ${fmt.pct(Math.max(...valid))} · average ${fmt.pct(cur.margin)}` : 'No sales in this period';
    mountChart($('#marginCard'), {
      type: 'line', labels: ts.labels, format: 'pct', labelHeader: range.gran === 'month' ? 'Month' : 'Day',
      series: [{ label: 'Margin', data: margin, color: '--series-2' }],
    });

    $('#breakdown').innerHTML = `
      <div class="row"><span class="muted">Gross sales <span class="subtle">(incl. cancelled)</span></span><span class="num">${fmt.money(cur.revenue + cur.cancelledValue)}</span></div>
      <div class="row"><span class="muted">Cancelled orders (${fmt.num(cur.cancelled)})</span><span class="num">−${fmt.money(cur.cancelledValue)}</span></div>
      <div class="row"><span><b>Net sales</b></span><span class="num"><b>${fmt.money(cur.revenue)}</b></span></div>
      <div class="row"><span class="muted">Cost of goods sold</span><span class="num">−${fmt.money(cur.cost)}</span></div>
      <div class="row total"><span>Gross profit</span><span class="num">${fmt.money(cur.profit)}</span></div>
      <div class="row"><span class="muted">Margin</span><span class="num">${fmt.pct(cur.margin)}</span></div>`;
  }

  function renderGroup(cardId, dim) {
    const rows = A.groupBy(range.start, range.end, dim).sort((a, b) => b.profit - a.profit);
    const card = $(cardId);
    const best = rows.slice().sort((a, b) => b.margin - a.margin)[0];
    $('.sub', card).textContent = best ? `Highest margin: ${best.name} (${fmt.pct(best.margin)})` : 'No sales in this period';
    $('.chart-box', card).style.height = Math.max(180, rows.length * 34 + 36) + 'px';
    const label = dim === 'brand' ? 'Brand' : 'Category';
    mountChart(card, {
      type: 'hbar', labels: rows.map(r => r.name), format: 'money',
      series: [{ label: 'Profit', data: rows.map(r => Math.round(r.profit * 100) / 100), color: '--series-2' }],
      table: `<table class="table compact"><thead><tr><th>${label}</th><th class="num">Sales</th><th class="num">Cost</th><th class="num">Profit</th><th class="num">Margin</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${esc(r.name)}</td><td class="num">${fmt.money(r.revenue)}</td><td class="num">${fmt.money(r.cost)}</td><td class="num">${fmt.money(r.profit)}</td><td class="num">${fmt.pct(r.margin)}</td></tr>`).join('')}
        </tbody></table>`,
    });
  }

  function renderProducts() {
    let rows = products.filter(r => !search || r.name.toLowerCase().includes(search));
    const key = sortKey || (view === 'margin_low' ? 'margin' : view);
    const dir = sortKey ? sortDir : view === 'margin_low' ? 1 : -1;
    rows = rows.slice().sort((a, b) => (a[key] - b[key]) * dir);
    const maxMargin = Math.max(0.01, ...products.map(r => r.margin));
    const slice = rows.slice((page - 1) * PER, page * PER);
    $('#prodRows').innerHTML = slice.length ? slice.map((r, i) => {
      const p = Store.product(r.id);
      const low = r.margin < LOW_MARGIN;
      return `<tr>
        <td class="subtle num">${(page - 1) * PER + i + 1}</td>
        <td><div class="cell-main"><img class="thumb sm" src="${p ? p.image : ''}" alt=""><div>
          ${p ? `<a class="t" href="product-form.html?id=${p.id}">${esc(r.name)}</a>` : `<span class="t">${esc(r.name)}</span>`}
          <div class="s">${p ? esc(Store.category(p.category_id)?.name || '') : 'Deleted'}</div></div></div></td>
        <td class="num">${fmt.num(r.qty)}</td>
        <td class="num">${fmt.money(r.revenue)}</td>
        <td class="num subtle">${fmt.money(r.cost)}</td>
        <td class="num"><b>${fmt.money(r.profit)}</b></td>
        <td><div class="bar-cell"><div class="bar"><span style="width:${Math.max(0, r.margin / maxMargin) * 100}%;background:var(--series-2)"></span></div>
          <span class="num" style="min-width:52px;text-align:right">${fmt.pct(r.margin)}</span>
          ${low ? '<span class="badge warn" title="Margin below 25%"><i class="fas fa-exclamation-triangle"></i>Low</span>' : ''}</div></td>
      </tr>`;
    }).join('') : '<tr><td colspan="7"><div class="empty"><i class="fas fa-search"></i>No products sold in this period.</div></td></tr>';
    UI.pagination($('#prodPager'), rows.length, page, PER, p => { page = p; renderProducts(); });
    $$('th.sort').forEach(th => {
      th.innerHTML = th.innerHTML.replace(/ <i.*<\/i>$/, '');
      if (th.dataset.sort === key) th.innerHTML += ` <i class="fas fa-sort-${dir > 0 ? 'up' : 'down'}"></i>`;
    });
  }

  function renderAll(r) {
    range = r;
    const cur = A.summary(r.start, r.end);
    const prev = A.summary(r.prevStart, r.prevEnd);
    renderKpis(cur, prev);
    renderCharts(cur);
    renderGroup('#catProfit', 'category');
    renderGroup('#brandProfit', 'brand');
    products = A.groupBy(r.start, r.end, 'product');
    page = 1;
    renderProducts();
    $$('[data-period]').forEach(e => { e.textContent = r.label; });
  }

  $('#prodView').addEventListener('click', e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    view = b.dataset.v; sortKey = null; page = 1;
    $$('#prodView button').forEach(x => x.classList.toggle('active', x === b));
    renderProducts();
  });
  $$('th.sort').forEach(th => th.addEventListener('click', () => {
    const k = th.dataset.sort;
    if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = -1; }
    page = 1; renderProducts();
  }));
  let t;
  $('#prodSearch').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { search = e.target.value.trim().toLowerCase(); page = 1; renderProducts(); }, 200); });

  $('#exportProfit').addEventListener('click', () => {
    const rows = [['Product', 'Units', 'Sales', 'Cost', 'Profit', 'Margin %']];
    products.forEach(r => rows.push([r.name, r.qty, r.revenue.toFixed(2), r.cost.toFixed(2), r.profit.toFixed(2), (r.margin * 100).toFixed(1)]));
    UI.downloadCSV(`profit-${fmt.isoDate(range.start)}-to-${fmt.isoDate(Range.addDays(range.end, -1))}.csv`, rows);
  });

  renderAll(Range.mount($('#rangeBar'), renderAll));
});
