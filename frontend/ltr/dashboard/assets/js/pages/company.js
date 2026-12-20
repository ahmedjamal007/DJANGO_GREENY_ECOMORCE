/* Company info (settings.CompanyInfo): logo, contact, social links + live preview. */
document.addEventListener('DOMContentLoaded', () => {
  const form = $('#companyForm');
  // Same choices as django-social-links-field's default SOCIAL_MEDIA_TYPES.
  const NETWORKS = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['twitter', 'Twitter'], ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['youtube', 'YouTube']];
  const FIELDS = ['name', 'subtitle', 'support_email', 'carrer_email', 'primary_phone', 'secondary_phone', 'address'];
  let logo = '';
  let dirty = false;

  function load() {
    const c = Store.company();
    FIELDS.forEach(k => { form[k].value = c[k] || ''; });
    logo = c.logo || '';
    $('#socialRows').innerHTML = '';
    (c.social_links || []).forEach(addSocialRow);
    setDirty(false);
    preview();
  }

  function addSocialRow(s = {}) {
    const row = document.createElement('div');
    row.className = 'social-row';
    row.innerHTML = `
      <select class="select" data-k="type" aria-label="Network">${NETWORKS.map(([v, l]) => `<option value="${v}" ${s.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <input class="input" data-k="link" type="url" placeholder="https://…" value="${esc(s.link || '')}" aria-label="Link">
      <input class="input" data-k="label" placeholder="Label" value="${esc(s.label || '')}" aria-label="Label">
      <button type="button" class="btn btn-danger-ghost btn-icon" data-remove aria-label="Remove link"><i class="fas fa-times"></i></button>`;
    $('#socialRows').appendChild(row);
  }
  const socials = () => $$('#socialRows .social-row').map(r => ({ type: $('[data-k=type]', r).value, link: $('[data-k=link]', r).value.trim(), label: $('[data-k=label]', r).value.trim() }));

  function preview() {
    $('#logoImg').src = logo; $('#pLogo').src = logo;
    $('#pSubtitle').textContent = form.subtitle.value || form.name.value;
    $('#pAddress').textContent = form.address.value || '—';
    $('#pPhones').textContent = [form.primary_phone.value, form.secondary_phone.value].filter(Boolean).join(' · ') || '—';
    $('#pSupport').textContent = form.support_email.value || '—';
    $('#pCareer').textContent = form.carrer_email.value || '—';
    const icon = t => t === 'linkedin' ? 'fab fa-linkedin-in' : t === 'facebook' ? 'fab fa-facebook-f' : `fab fa-${t}`;
    $('#pSocials').innerHTML = socials().filter(s => s.link).map(s => `<a href="${esc(s.link)}" target="_blank" rel="noopener" title="${esc(s.label || s.type)}" aria-label="${esc(s.type)}"><i class="${icon(s.type)}"></i></a>`).join('');
  }

  function setDirty(v) {
    dirty = v;
    $('#dirtyNote').textContent = v ? 'You have unsaved changes' : '';
  }

  form.addEventListener('input', () => { setDirty(true); preview(); });
  form.addEventListener('change', () => { setDirty(true); preview(); });
  $('#addSocial').addEventListener('click', () => { addSocialRow({ type: 'facebook' }); setDirty(true); $('#socialRows .social-row:last-child [data-k=link]').focus(); });
  $('#socialRows').addEventListener('click', e => { if (e.target.closest('[data-remove]')) { e.target.closest('.social-row').remove(); setDirty(true); preview(); } });
  $('#logoInput').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try { logo = await UI.readImage(f, 480); setDirty(true); preview(); } catch (err) { UI.toast('Please choose an image file.', 'bad'); }
    e.target.value = '';
  });
  $('#discard').addEventListener('click', () => { load(); UI.toast('Changes discarded.'); });

  form.addEventListener('submit', e => {
    e.preventDefault();
    UI.clearErrors(form);
    const errors = {};
    const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (!form.name.value.trim()) errors.name = 'Enter the company name.';
    if (!emailOk(form.support_email.value.trim())) errors.support_email = 'Enter a valid email address.';
    if (!emailOk(form.carrer_email.value.trim())) errors.carrer_email = 'Enter a valid email address.';
    if (!form.primary_phone.value.trim()) errors.primary_phone = 'Enter a phone number.';
    if (!form.address.value.trim()) errors.address = 'Enter the address.';
    Object.entries(errors).forEach(([k, m]) => UI.fieldError(form, k, m));
    const links = socials().filter(s => s.link || s.label);
    const bad = links.find(s => !/^https?:\/\/\S+\.\S+/.test(s.link));
    $('#socialError').textContent = bad ? `The ${bad.type} link must be a full URL starting with http:// or https://` : '';
    if (Object.keys(errors).length || bad) { UI.toast('Please fix the highlighted fields.', 'bad'); return; }
    if (!logo) { UI.toast('Upload a logo.', 'bad'); return; }

    const data = { logo, social_links: links };
    FIELDS.forEach(k => { data[k] = form[k].value.trim(); });
    if (Store.saveCompany(data)) {
      setDirty(false);
      UI.toast('Company info saved.');
      $$('[data-company-name]').forEach(el => { el.textContent = data.name; });
      UI.setSidebarLogo(logo);
    }
  });

  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  load();
});
