/* Overview: KPI cards, sales over time, sales by category/brand,
   recent orders, order status, low stock, top products. */
document.addEventListener('DOMContentLoaded', () => {
  const A = Analytics;

  function statCard({ label, value, icon, tone = '', delta, invert, meta, href }) {
    let d = '';
    if (delta) {
      const cls = invert ? (delta.cls === 'up' ? 'down' : delta.cls === 'down' ? 'up' : 'flat') : delta.cls;
      d = `<span class="delta ${cls}" title="Change vs previous period"><i class="fas ${delta.icon}"></i>${delta.txt}</span>`;
    }
    const tag = href ? 'a' : 'div';
    return `<${tag} class="card stat" ${href ? `href="${href}"` : ''}>
      <div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${tone}"><i class="fas ${icon}"></i></span></div>
      <div class="stat-value">${value}</div>
      <div class="stat-meta">${d}<span>${meta || ''}</span></div>
    </${tag}>`;
  }

  function renderStats(r) {
    const cur = A.summary(r.start, r.end);
    const prev = A.summary(r.prevStart, r.prevEnd);
    const products = Store.products();
    const low = products.filter(p => p.quantity <= Store.lowStock());
    const out = low.filter(p => p.quantity === 0).length;
    const customers = Store.users().filter(u => !u.is_staff);
    $('#stats').innerHTML = [
      statCard({ label: 'Total Sales', value: fmt.money0(cur.revenue), icon: 'fa-dollar-sign', delta: A.delta(cur.revenue, prev.revenue), meta: 'vs previous period' }),
      statCard({ label: 'Total Profit', value: fmt.money0(cur.profit), icon: 'fa-coins', delta: A.delta(cur.profit, prev.profit), meta: `${fmt.pct(cur.margin)} margin`, href: 'profit.html' }),
      statCard({ label: 'Total Orders', value: fmt.num(cur.orders), icon: 'fa-shopping-cart', tone: 'info', delta: A.delta(cur.orders, prev.orders), meta: `AOV ${fmt.money(cur.aov)}`, href: 'orders.html' }),
      statCard({ label: 'Total Customers', value: fmt.num(customers.length), icon: 'fa-user-friends', tone: 'info', meta: `<b>+${fmt.num(cur.newCustomers)}</b> new in period`, href: 'users.html?type=customers' }),
      statCard({ label: 'Total Products', value: fmt.num(products.length), icon: 'fa-boxes', tone: 'neutral', meta: `${Store.categories().length} categories · ${Store.brands().length} brands`, href: 'products.html' }),
      statCard({ label: 'Low Stock', value: fmt.num(low.length), icon: 'fa-exclamation-triangle', tone: 'warn', meta: `${out} out of stock · ≤ ${Store.lowStock()} units`, href: 'products.html?stock=low' }),
      statCard({ label: 'Cancelled Orders', value: fmt.num(cur.cancelled), icon: 'fa-times-circle', tone: 'bad', delta: A.delta(cur.cancelled, prev.cancelled), invert: true, meta: `${fmt.pct(cur.cancelRate)} of orders`, href: 'orders.html?status=cancelled' }),
    ].join('');
  }

  function renderSales(r) {
    const ts = A.timeseries(r.start, r.end, r.gran);
    const sum = A.summary(r.start, r.end);
    $('#salesSub').textContent = `${r.label} · ${r.gran === 'month' ? 'monthly' : 'daily'} · ${fmt.money0(sum.revenue)} sales, ${fmt.money0(sum.profit)} profit`;
    mountChart($('#salesCard'), {
      type: 'line', labels: ts.labels, format: 'money', endLabels: true, labelHeader: r.gran === 'month' ? 'Month' : 'Day',
      series: [
        { label: 'Sales', data: ts.revenue, color: '--series-1' },
        { label: 'Profit', data: ts.profit, color: '--series-2' },
      ],
    });
  }

  function renderGroup(cardId, dim, r) {
    const rows = A.groupBy(r.start, r.end, dim);
    const total = rows.reduce((a, b) => a + b.revenue, 0);
    const card = $(cardId);
    $('.chart-box', card).style.height = Math.max(180, rows.length * 34 + 36) + 'px';
    $('.sub', card).textContent = rows.length ? `${rows[0].name} leads with ${fmt.pct(rows[0].revenue / total)} of sales` : 'No sales in this period';
    mountChart(card, {
      type: 'hbar', labels: rows.map(x => x.name), format: 'money',
      series: [{ label: 'Sales', data: rows.map(x => Math.round(x.revenue * 100) / 100), color: '--series-1' }],
      table: `<table class="table compact"><thead><tr><th>${dim === 'brand' ? 'Brand' : 'Category'}</th><th class="num">Units</th><th class="num">Sales</th><th class="num">Share</th><th class="num">Profit</th></tr></thead><tbody>
        ${rows.map(x => `<tr><td>${esc(x.name)}</td><td class="num">${fmt.num(x.qty)}</td><td class="num">${fmt.money(x.revenue)}</td><td class="num">${fmt.pct(x.revenue / total)}</td><td class="num">${fmt.money(x.profit)}</td></tr>`).join('')}
        </tbody></table>`,
    });
  }

  function renderStatus(r) {
    const c = A.statusCounts(r.start, r.end);
    const total = Object.values(c).reduce((a, b) => a + b, 0) || 1;
    $('#statusList').innerHTML = Object.keys(STATUS).map(s => `
      <a class="status-row" href="orders.html?status=${s}" style="color:inherit;text-decoration:none">
        ${badge.status(s)}
        <div class="bar" aria-hidden="true"><span style="width:${(c[s] / total) * 100}%"></span></div>
        <div class="v"><b>${fmt.num(c[s])}</b> · ${Math.round((c[s] / total) * 100)}%</div>
      </a>`).join('');
  }

  function renderTopProducts(r) {
    const rows = A.groupBy(r.start, r.end, 'product').slice(0, 6);
    const max = rows[0]?.revenue || 1;
    $('#topProducts').innerHTML = rows.length ? rows.map(x => {
      const p = Store.product(x.id);
      return `<li>
        <img class="thumb sm" src="${p ? p.image : ''}" alt="">
        <div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${fmt.num(x.qty)} sold · ${fmt.money(x.profit)} profit</div></div>
        <div class="bar-cell" style="min-width:150px"><div class="bar"><span style="width:${(x.revenue / max) * 100}%"></span></div><b class="num" style="min-width:64px;text-align:right">${fmt.money0(x.revenue)}</b></div>
      </li>`;
    }).join('') : '<li class="subtle">No sales in this period.</li>';
  }

  function renderStatic() {
    const recent = Store.orders().slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 7);
    $('#recentOrders').innerHTML = recent.map(o => {
      const t = Store.orderTotals(o);
      return `<tr>
        <td><a href="order-detail.html?id=${o.id}"><b>${o.code}</b></a></td>
        <td><div class="cell-main"><span class="avatar">${esc(initials(...o.full_name.split(' ')))}</span><div><div class="t">${esc(o.full_name)}</div><div class="s">${fmt.ago(o.created_at)}</div></div></div></td>
        <td class="num">${fmt.money(t.total)}</td>
        <td>${badge.status(o.status)}</td>
      </tr>`;
    }).join('');

    const low = Store.products().filter(p => p.quantity <= Store.lowStock()).sort((a, b) => a.quantity - b.quantity).slice(0, 6);
    $('#lowStock').innerHTML = low.length ? low.map(p => `<li>
        <img class="thumb sm" src="${p.image}" alt="">
        <div class="grow"><div class="t">${esc(p.name)}</div><div class="s">${esc(Store.category(p.category_id)?.name || '')} · ${fmt.money(p.price)}</div></div>
        ${badge.stock(p.quantity)}
        <a class="btn btn-outline btn-sm" href="product-form.html?id=${p.id}#inventory">Restock</a>
      </li>`).join('') : '<li class="subtle">All products are well stocked.</li>';
  }

  function renderAll(r) {
    renderStats(r);
    renderSales(r);
    renderGroup('#catCard', 'category', r);
    renderGroup('#brandCard', 'brand', r);
    renderStatus(r);
    renderTopProducts(r);
    $$('[data-period]').forEach(e => { e.textContent = r.label; });
  }

  const r = Range.mount($('#rangeBar'), renderAll);
  renderStatic();
  renderAll(r);
});
