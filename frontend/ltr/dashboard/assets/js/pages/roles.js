/* Roles (Django groups): create/rename/delete, permission matrix
   with row/column toggles, member list. */
document.addEventListener('DOMContentLoaded', () => {
  const M = Store.PERMISSION_MODELS, ACT = Store.ACTIONS;
  const form = $('#roleForm');
  const ICONS = ['fa-user-tie', 'fa-cash-register', 'fa-boxes', 'fa-headset', 'fa-user-cog', 'fa-user-shield'];
  let current = Store.groups()[0] || null; // null = creating a new role

  const members = g => Store.users().filter(u => u.groups.includes(g.id));

  function renderList() {
    $('#roleCount').textContent = Store.groups().length;
    $('#roleList').innerHTML = Store.groups().map((g, i) => `<li><button type="button" data-role="${g.id}" class="${current && current.id === g.id ? 'active' : ''}">
      <span class="role-ico"><i class="fas ${ICONS[i % ICONS.length]}"></i></span>
      <span style="min-width:0"><span class="t">${esc(g.name)}</span><br><span class="s">${members(g).length} member${members(g).length === 1 ? '' : 's'} · ${g.permissions.length} permissions</span></span></button></li>`).join('')
      + (current ? '' : '<li><button type="button" class="active"><span class="role-ico"><i class="fas fa-plus"></i></span><span class="t">New role</span></button></li>');
  }

  function renderEditor() {
    const perms = new Set(current ? current.permissions : []);
    form.name.value = current ? current.name : '';
    form.description.value = current ? current.description || '' : '';
    UI.clearErrors(form);
    $('#permHead').innerHTML = `<th>Model</th>${ACT.map(a => `<th><button type="button" class="btn btn-ghost btn-sm" data-col="${a}" title="Toggle ${a} for all models">${a[0].toUpperCase() + a.slice(1)}</button></th>`).join('')}<th>All</th>`;
    $('#permBody').innerHTML = M.map(m => `<tr>
      <td><b style="font-weight:500">${m.label}</b><div class="s">${m.note || m.app + '.' + m.model}</div></td>
      ${ACT.map(a => { const p = Store.perm(m, a); return `<td><input type="checkbox" data-perm="${p}" data-a="${a}" data-m="${m.model}" ${perms.has(p) ? 'checked' : ''} aria-label="${a} ${m.label}"></td>`; }).join('')}
      <td><input type="checkbox" data-row="${m.model}" aria-label="All ${m.label} permissions"></td></tr>`).join('');
    $('#deleteRole').classList.toggle('hidden', !current);
    $('#roleSave').textContent = current ? 'Save role' : 'Create role';
    const mem = current ? members(current) : [];
    $('#members').innerHTML = current ? (mem.length
      ? `<span class="subtle">Members:</span>${mem.slice(0, 5).map(u => `<a class="avatar" href="users.html?edit=${u.id}" title="${esc(u.first_name + ' ' + u.last_name)}">${esc(initials(u.first_name, u.last_name))}</a>`).join('')}${mem.length > 5 ? `<span class="subtle">+${mem.length - 5}</span>` : ''}`
      : '<span class="subtle">No members yet. Assign this role from the Users page.</span>') : '';
    syncCounts();
  }

  function syncCounts() {
    const boxes = $$('[data-perm]', form);
    $('#permCount').textContent = `${boxes.filter(b => b.checked).length} of ${boxes.length} permissions`;
    M.forEach(m => {
      const row = boxes.filter(b => b.dataset.m === m.model);
      const all = $(`[data-row="${m.model}"]`, form);
      all.checked = row.every(b => b.checked);
      all.indeterminate = !all.checked && row.some(b => b.checked);
    });
  }

  $('#permBody').addEventListener('change', e => {
    const row = e.target.closest('[data-row]');
    if (row) $$(`[data-m="${row.dataset.row}"]`, form).forEach(b => { b.checked = row.checked; });
    // "add/change/delete" without "view" makes little sense: tick view too.
    if (e.target.dataset.a && e.target.dataset.a !== 'view' && e.target.checked) {
      $(`[data-m="${e.target.dataset.m}"][data-a="view"]`, form).checked = true;
    }
    syncCounts();
  });
  $('#permHead').addEventListener('click', e => {
    const c = e.target.closest('[data-col]');
    if (!c) return;
    const col = $$(`[data-a="${c.dataset.col}"]`, form);
    const on = !col.every(b => b.checked);
    col.forEach(b => { b.checked = on; });
    syncCounts();
  });
  $$('[data-bulk]').forEach(b => b.addEventListener('click', () => {
    $$('[data-perm]', form).forEach(x => { x.checked = b.dataset.bulk === 'all' || (b.dataset.bulk === 'view' && x.dataset.a === 'view'); });
    syncCounts();
  }));

  $('#roleList').addEventListener('click', e => {
    const b = e.target.closest('[data-role]');
    if (!b) return;
    current = Store.group(b.dataset.role);
    renderList(); renderEditor();
  });
  $('#addRole').addEventListener('click', () => {
    current = null;
    renderList(); renderEditor();
    form.name.focus();
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.name.value.trim();
    UI.clearErrors(form);
    if (!name) return UI.fieldError(form, 'name', 'Enter a role name.');
    if (Store.groups().some(g => g.name.toLowerCase() === name.toLowerCase() && (!current || g.id !== current.id))) {
      return UI.fieldError(form, 'name', 'A role with this name already exists.');
    }
    const isNew = !current;
    current = Store.saveGroup({
      id: current ? current.id : undefined, name, description: form.description.value.trim(),
      permissions: $$('[data-perm]:checked', form).map(b => b.dataset.perm),
    });
    UI.toast(`Role "${current.name}" ${isNew ? 'created' : 'saved'}.`);
    renderList(); renderEditor();
  });

  $('#deleteRole').addEventListener('click', async () => {
    const n = members(current).length;
    if (!await UI.confirm({ title: `Delete role "${current.name}"?`, message: n ? `${n} users will lose the permissions this role gives them.` : 'No users have this role.' })) return;
    const name = current.name;
    Store.deleteGroup(current.id);
    current = Store.groups()[0] || null;
    UI.toast(`Role "${name}" deleted.`);
    renderList(); renderEditor();
  });

  renderList();
  renderEditor();
});
