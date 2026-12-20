/* Users: list/filter, create/edit/delete, staff & superuser flags,
   role (group) membership and per-user permissions. */
document.addEventListener('DOMContentLoaded', () => {
  const PER = 12;
  const qs = new URLSearchParams(location.search);
  const state = { type: qs.get('type') || 'all', q: '', role: '', sort: 'joined', page: 1 };
  const me = Store.users().find(u => u.is_superuser);
  const M = Store.PERMISSION_MODELS, ACT = Store.ACTIONS;

  $('#role').innerHTML += Store.groups().map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');

  function orderStats() {
    const s = new Map();
    Store.orders().forEach(o => {
      if (o.status === 'cancelled') return;
      const x = s.get(o.customer_id) || { n: 0, spent: 0 };
      x.n++; x.spent += Store.orderTotals(o).total;
      s.set(o.customer_id, x);
    });
    return s;
  }
  let stats = orderStats();

  const TYPES = {
    all: ['All users', () => true],
    customers: ['Customers', u => !u.is_staff],
    staff: ['Staff', u => u.is_staff],
    inactive: ['Inactive', u => !u.is_active],
  };

  function filtered() {
    const s = state.q.toLowerCase();
    const list = Store.users().filter(u => TYPES[state.type][1](u) &&
      (!s || `${u.first_name} ${u.last_name} ${u.username} ${u.email}`.toLowerCase().includes(s)) &&
      (!state.role || u.groups.includes(Number(state.role))));
    const sorters = {
      joined: (a, b) => new Date(b.date_joined) - new Date(a.date_joined),
      name: (a, b) => `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`),
      orders: (a, b) => (stats.get(b.id)?.n || 0) - (stats.get(a.id)?.n || 0),
      login: (a, b) => new Date(b.last_login || 0) - new Date(a.last_login || 0),
    };
    return list.sort(sorters[state.sort]);
  }

  function typeBadge(u) {
    if (u.is_superuser) return '<span class="badge brand"><i class="fas fa-crown"></i>Superuser</span>';
    if (u.is_staff) return '<span class="badge info"><i class="fas fa-id-badge"></i>Staff</span>';
    return '<span class="badge">Customer</span>';
  }

  function render() {
    $('#typeTabs').innerHTML = Object.entries(TYPES).map(([k, [l, fn]]) =>
      `<button role="tab" aria-selected="${state.type === k}" class="${state.type === k ? 'active' : ''}" data-type="${k}">${l}<span class="n">${Store.users().filter(fn).length}</span></button>`).join('');
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PER));
    if (state.page > pages) state.page = pages;
    const slice = list.slice((state.page - 1) * PER, state.page * PER);
    $('#rows').innerHTML = slice.length ? slice.map(u => {
      const s = stats.get(u.id);
      const roles = u.groups.map(g => Store.group(g)).filter(Boolean);
      return `<tr>
        <td><div class="cell-main"><span class="avatar">${esc(initials(u.first_name || u.username, u.last_name))}</span><div style="min-width:0"><div class="t">${esc(`${u.first_name} ${u.last_name}`.trim() || u.username)}</div><div class="s" title="@${esc(u.username)}">${esc(u.email)}</div></div></div></td>
        <td>${typeBadge(u)}</td>
        <td>${roles.length ? roles.map(g => `<span class="badge outline">${esc(g.name)}</span>`).join(' ') : '<span class="subtle">—</span>'}</td>
        <td class="num">${s ? fmt.num(s.n) : '<span class="subtle">0</span>'}</td>
        <td class="num">${s ? fmt.money(s.spent) : '<span class="subtle">—</span>'}</td>
        <td>${u.is_active ? '<span class="badge good"><i class="fas fa-check"></i>Active</span>' : '<span class="badge"><i class="fas fa-ban"></i>Inactive</span>'}</td>
        <td class="nowrap">${fmt.date(u.date_joined)}</td>
        <td class="nowrap subtle">${fmt.ago(u.last_login)}</td>
        <td><div class="row-actions">
          <button class="btn btn-ghost btn-sm btn-icon" data-edit="${u.id}" title="Edit" aria-label="Edit ${esc(u.username)}"><i class="fas fa-pen"></i></button>
          <button class="btn btn-danger-ghost btn-sm btn-icon" data-del="${u.id}" title="Delete" aria-label="Delete ${esc(u.username)}" ${u.id === me.id ? 'disabled' : ''}><i class="far fa-trash-alt"></i></button>
        </div></td>
      </tr>`;
    }).join('') : '<tr><td colspan="9"><div class="empty"><i class="fas fa-users"></i>No users match these filters.</div></td></tr>';
    UI.pagination($('#pager'), list.length, state.page, PER, p => { state.page = p; render(); });
  }

  let t;
  $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; render(); }, 200); });
  ['role', 'sort'].forEach(k => $('#' + k).addEventListener('change', e => { state[k] = e.target.value; state.page = 1; render(); }));
  $('#typeTabs').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (b) { state.type = b.dataset.type; state.page = 1; render(); } });

  /* ---------- modal form ---------- */
  const form = $('#userForm');
  let editing = null;

  function switchTab(name) {
    $$('#userTabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('[data-pane]', form).forEach(p => p.classList.toggle('hidden', p.dataset.pane !== name));
  }
  $('#userTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) switchTab(b.dataset.tab); });

  function selectedGroups() { return $$('[name=groups]:checked', form).map(c => Number(c.value)); }

  function renderPerms() {
    const fromRoles = new Set();
    selectedGroups().forEach(gid => Store.group(gid)?.permissions.forEach(p => fromRoles.add(p)));
    const own = new Set(editing ? editing.permissions : []);
    // keep unsaved ticks; locked (role-granted) boxes aren't the user's own
    $$('[data-perm]:not(:disabled)', form).forEach(c => own[c.checked ? 'add' : 'delete'](c.dataset.perm));
    $('#userPerms').innerHTML = `<thead><tr><th>Model</th>${ACT.map(a => `<th>${a[0].toUpperCase() + a.slice(1)}</th>`).join('')}</tr></thead><tbody>
      ${M.map(m => `<tr><td><b style="font-weight:500">${m.label}</b><div class="s">${m.app}.${m.model}</div></td>${ACT.map(a => {
        const p = Store.perm(m, a);
        const inh = fromRoles.has(p);
        return `<td><input type="checkbox" data-perm="${p}" ${inh || own.has(p) ? 'checked' : ''} ${inh ? 'disabled title="Granted by a role"' : ''} aria-label="${a} ${m.label}"></td>`;
      }).join('')}</tr>`).join('')}</tbody>`;
  }

  function openForm(u) {
    editing = u || null;
    form.reset();
    UI.clearErrors(form);
    switchTab('account');
    $('#userModalTitle').textContent = u ? `Edit ${u.first_name || u.username}` : 'Add user';
    $('#userSave').textContent = u ? 'Save changes' : 'Create user';
    $('#passReq').classList.toggle('hidden', !!u);
    $('#passHint').textContent = u ? 'Leave blank to keep the current password.' : 'At least 8 characters, not entirely numeric.';
    $('#deleteUser').classList.toggle('hidden', !u || u.id === me.id);
    ['first_name', 'last_name', 'username', 'email', 'phone'].forEach(k => { form[k].value = u ? u[k] || '' : ''; });
    form.is_active.checked = u ? u.is_active : true;
    form.is_staff.checked = u ? u.is_staff : false;
    form.is_superuser.checked = u ? u.is_superuser : false;
    // You can't lock yourself out.
    [form.is_active, form.is_superuser].forEach(c => { c.disabled = !!u && u.id === me.id; });
    $('#groupChecks').innerHTML = Store.groups().map(g => `<label class="check role-check">
      <input type="checkbox" name="groups" value="${g.id}" ${u && u.groups.includes(g.id) ? 'checked' : ''} style="margin-top:3px">
      <span><b style="font-weight:500">${esc(g.name)}</b><br><span class="subtle" style="font-size:12px">${g.permissions.length} permissions</span></span></label>`).join('');
    $('#userPerms').innerHTML = '';
    renderPerms();
    $('#superNote').classList.toggle('hidden', !form.is_superuser.checked);
    UI.open('userModal');
  }

  $('#groupChecks').addEventListener('change', renderPerms);
  form.is_superuser.addEventListener('change', () => {
    $('#superNote').classList.toggle('hidden', !form.is_superuser.checked);
    if (form.is_superuser.checked) form.is_staff.checked = true;
  });
  $('#addUser').addEventListener('click', () => openForm(null));
  $('#rows').addEventListener('click', async e => {
    const ed = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-del]');
    if (ed) openForm(Store.user(ed.dataset.edit));
    if (del) await removeUser(Store.user(del.dataset.del));
  });
  $('#deleteUser').addEventListener('click', async () => { if (await removeUser(editing)) UI.close('userModal'); });

  async function removeUser(u) {
    const n = stats.get(u.id)?.n || 0;
    const ok = await UI.confirm({
      title: `Delete @${u.username}?`,
      message: `This permanently deletes the account.${n ? ` Their ${n} orders are kept for your sales history.` : ''} To block sign-in only, turn off "Active" instead.`,
    });
    if (!ok) return false;
    Store.deleteUser(u.id);
    UI.toast(`@${u.username} deleted.`);
    render();
    return true;
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    UI.clearErrors(form);
    const errors = {};
    const username = form.username.value.trim();
    const email = form.email.value.trim();
    const pw = form.password.value, pw2 = form.password2.value;
    if (!username) errors.username = 'Enter a username.';
    else if (!/^[\w.@+-]+$/.test(username)) errors.username = 'Only letters, digits and @/./+/-/_ are allowed.';
    if (!email) errors.email = 'Enter an email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
    if (!editing || pw) {
      if (pw.length < 8) errors.password = 'Use at least 8 characters.';
      else if (/^\d+$/.test(pw)) errors.password = "The password can't be entirely numeric.";
      else if (pw !== pw2) errors.password2 = "The passwords don't match.";
    }
    Object.entries(errors).forEach(([k, m]) => UI.fieldError(form, k, m));
    if (Object.keys(errors).length) { switchTab('account'); form[Object.keys(errors)[0]].focus(); return; }

    const res = Store.saveUser({
      id: editing ? editing.id : undefined,
      username, email,
      first_name: form.first_name.value.trim(), last_name: form.last_name.value.trim(), phone: form.phone.value.trim(),
      is_active: form.is_active.checked, is_staff: form.is_staff.checked || form.is_superuser.checked, is_superuser: form.is_superuser.checked,
      groups: selectedGroups(),
      permissions: $$('[data-perm]:checked:not(:disabled)', form).map(c => c.dataset.perm),
      password: pw || undefined,
    });
    if (res.error) { switchTab('account'); UI.fieldError(form, res.error, res.message); return; }
    UI.close('userModal');
    UI.toast(editing ? `@${res.username} updated.` : `@${res.username} created.`);
    stats = orderStats();
    render();
  });

  render();
  if (qs.get('edit')) { const u = Store.user(qs.get('edit')); if (u) openForm(u); }
});
