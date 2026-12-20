/* Single order: items with cost/profit, totals, history, manage form. */
document.addEventListener('DOMContentLoaded', () => {
  const id = Number(new URLSearchParams(location.search).get('id'));
  let order = Store.order(id);
  if (!order) {
    $('#orderBody').classList.add('hidden');
    $('#notFound').classList.remove('hidden');
    $('#deleteOrder').classList.add('hidden');
    $('#orderCode').textContent = 'Order not found';
    return;
  }

  function render() {
    order = Store.order(id);
    const t = Store.orderTotals(order);
    document.title = `${order.code} · Greeny Admin`;
    $('#crumb').textContent = order.code;
    $('#orderCode').textContent = order.code;
    $('#orderStatus').innerHTML = badge.status(order.status);
    $('#orderPaid').innerHTML = badge.paid(order.is_paid);
    $('#orderMeta').textContent = `Placed ${fmt.datetime(order.created_at)} · ${PAYMENT[order.payment_method]}`;
    $('#itemsSub').textContent = `${order.items.length} products · ${t.qty} units`;

    $('#itemRows').innerHTML = order.items.map(it => {
      const p = Store.product(it.product_id);
      return `<tr>
        <td><div class="cell-main"><img class="thumb" src="${p ? p.image : ''}" alt=""><div>
          ${p ? `<a class="t" href="product-form.html?id=${p.id}">${esc(it.product_name)}</a>` : `<span class="t">${esc(it.product_name)}</span>`}
          <div class="s">${p ? esc(Store.category(p.category_id)?.name || '') + ' · ' + esc(Store.brand(p.brand_id)?.name || '') : 'Product deleted'}</div></div></div></td>
        <td class="num">${fmt.money(it.unit_price)}</td>
        <td class="num subtle">${fmt.money(it.unit_cost)}</td>
        <td class="num">${it.quantity}</td>
        <td class="num"><b>${fmt.money(it.unit_price * it.quantity)}</b></td>
        <td class="num">${fmt.money((it.unit_price - it.unit_cost) * it.quantity)}</td>
      </tr>`;
    }).join('');

    $('#totals').innerHTML = `
      <div class="row"><span class="muted">Subtotal</span><span class="num">${fmt.money(t.total)}</span></div>
      <div class="row"><span class="muted">Cost of goods</span><span class="num">−${fmt.money(t.cost)}</span></div>
      <div class="row"><span class="muted">Gross profit</span><span class="num">${fmt.money(t.profit)} <span class="subtle">(${fmt.pct(t.margin)})</span></span></div>
      <div class="row total"><span>Order total</span><span class="num">${fmt.money(t.total)}</span></div>
      ${order.status === 'cancelled' ? '<p class="subtle" style="font-size:12.5px"><i class="fas fa-info-circle"></i> Cancelled orders are excluded from sales and profit.</p>' : ''}`;

    $('#timeline').innerHTML = (order.history || []).slice().reverse().map(h => `<li><span class="pt" style="border-color:${h.status === 'cancelled' ? 'var(--critical)' : 'var(--primary)'}"></span>
      <div class="t">${STATUS[h.status]?.label || h.status}</div><div class="s">${fmt.datetime(h.at)} · by ${esc(h.by || 'Store Admin')}</div></li>`).join('') || '<li class="subtle">No history yet.</li>';

    const f = $('#manageForm');
    f.status.value = order.status;
    f.payment_method.value = order.payment_method;
    f.is_paid.checked = order.is_paid;
    f.notes.value = order.notes || '';

    const u = Store.user(order.customer_id);
    const count = u ? Store.orders().filter(o => o.customer_id === u.id).length : 0;
    $('#custAvatar').textContent = initials(...order.full_name.split(' '));
    $('#custName').textContent = order.full_name;
    $('#custOrders').textContent = u ? `${count} orders · customer since ${fmt.date(u.date_joined)}` : 'Guest checkout';
    $('#customerLink').href = u ? `users.html?edit=${u.id}` : 'users.html';
    $('#custInfo').innerHTML = `<dt>Email</dt><dd>${esc(order.email || u?.email || '—')}</dd><dt>Phone</dt><dd>${esc(order.phone || '—')}</dd>`;
    $('#shipInfo').innerHTML = `<dt>Recipient</dt><dd>${esc(order.full_name)}</dd><dt>Address</dt><dd>${esc(order.address || '—')}</dd><dt>City</dt><dd>${esc(order.city || '—')}</dd>${order.notes ? `<dt>Notes</dt><dd>${esc(order.notes)}</dd>` : ''}`;
  }

  $('#manageForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    Store.changeOrderStatus(id, f.status.value);
    Store.updateOrder(id, { payment_method: f.payment_method.value, is_paid: f.is_paid.checked, notes: f.notes.value.trim() });
    UI.toast('Order updated.');
    render();
  });

  $('#deleteOrder').addEventListener('click', async () => {
    if (!await UI.confirm({ title: `Delete ${order.code}?`, message: 'This permanently removes the order. Pending and processing orders return their items to stock.' })) return;
    Store.deleteOrder(id);
    location.href = 'orders.html';
  });

  render();
});
