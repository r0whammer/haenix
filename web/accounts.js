// Native controls hold the unsent form. Blood supplies the choices and validates each draft change.
function showComposerAccount({app, view, choices, requestChange, escapeText, icon}, name, homeTab) {
  const {machine} = view;
  const user = view.users.find(u => u.name === name);
  const local = machine && view.localUsers.includes(name);
  const inherited = machine && view.inheritedUsers.includes(name);
  const config = escapeText(view.name);
  const scope = !machine ? 'Assigned machines inherit this account unless they override it.'
    : !inherited ? 'This account belongs to this machine only.'
    : local ? `This machine overrides the entire account and home profile from ${config}.`
    : `Inherited from ${config}. Editing here overrides the entire account and home profile on this machine.`;
  const options = (values, selected) => values.map(v =>
    `<option value="${escapeText(v)}" ${v===selected?'selected':''}>${escapeText(v)}</option>`).join('');
  const checks = key => choices[key].map(v =>
    `<label><input type="checkbox" name="${key}" value="${escapeText(v)}"
      ${user?.[key].includes(v)?'checked':''}><span>${escapeText(v)}</span></label>`).join('');
  const dialog = document.createElement('dialog');
  dialog.id = 'account-dialog';
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby','account-title');
  dialog.setAttribute('aria-describedby','account-scope');
  dialog.innerHTML = `<form method="dialog" autocomplete="off">
    <header>
      <div class="between">
        <h2 id="account-title">${user?'Edit '+escapeText(name):'Add user'}</h2>
        <span class="account-target">${icon(machine?'server':'layers')}
          ${machine?'Machine · '+escapeText(machine):'Configuration · '+config}</span>
      </div>
      <small id="account-scope">${scope}</small>
      <div role="tablist" aria-label="User settings">
        <button type="button" id="account-tab" role="tab" aria-controls="account-details">Account</button>
        <button type="button" id="account-home-tab" role="tab" aria-controls="account-profile">Home Manager</button>
      </div>
    </header>
    <div class="account-body">
      <div id="account-details" role="tabpanel" aria-labelledby="account-tab">
        <div class="account-pair">
          <div>
            <label for="account-name">Username</label>
            <input id="account-name" name="name" value="${escapeText(user?.name??'')}" spellcheck="false" aria-describedby="account-login-hint"
              autocapitalize="none" ${user?'readonly':'aria-required="true"'}>
            <small id="account-login-hint">${user?'The username is fixed after creation.':
              'Start with a letter. Use up to 32 characters from a–z, 0–9 and internal hyphens. The names root and nobody are reserved.'}</small>
          </div>
          <div>
            <label for="account-full">Full name <span class="sub">(optional)</span></label>
            <input id="account-full" name="full" value="${escapeText(user?.full??'')}" aria-describedby="account-full-hint">
            <small id="account-full-hint">Use letters, digits, spaces, periods, apostrophes or hyphens. Maximum 64 UTF-8 bytes.</small>
          </div>
        </div>
        <div class="account-pair">
          <div>
            <label for="account-role">Role</label>
            <select id="account-role" name="role" aria-describedby="account-privilege">${options(choices.roles,user?.role)}</select>
          </div>
          <div>
            <label for="account-shell">Login shell</label>
            <select id="account-shell" name="shell">${options(choices.shells,user?.shell)}</select>
          </div>
        </div>
        <fieldset>
          <legend>Extra groups</legend>
          <div class="account-checks">${checks('groups')}</div>
          <small>Groups can grant access to devices and system services.</small>
        </fieldset>
      </div>
      <div class="account-enable">
        <label><input id="account-home" name="home" type="checkbox" ${user?.home?'checked':''}
          aria-describedby="account-home-hint">Enable Home Manager</label>
        <button id="account-configure" type="button">Edit profile ${icon('arrow')}</button>
        <small id="account-home-hint" role="status"></small>
      </div>
      <div id="account-profile" role="tabpanel" aria-labelledby="account-home-tab">
        <fieldset id="account-settings">
          <fieldset>
            <legend>Programs</legend>
            <div class="account-checks">${checks('programs')}</div>
          </fieldset>
          <fieldset>
            <legend>Packages</legend>
            <input id="account-search" type="search" aria-label="Search packages" placeholder="Search packages" spellcheck="false">
            <div class="account-checks" id="account-packages">${checks('packages')}</div>
            <small id="account-matches" role="status"></small>
          </fieldset>
          <fieldset>
            <legend>Session variables</legend>
            <small>Choose a non-secret value from the list. It will appear in the Nix file.</small>
            <div id="account-variables"></div>
            <button type="button" class="outline" id="account-add-variable">${icon('add')}Add variable</button>
          </fieldset>
        </fieldset>
      </div>
    </div>
    <footer>
      <small id="account-privilege" role="status"></small>
      <div class="error" role="alert" tabindex="-1"></div>
      <div class="account-actions">
        ${user && (!machine || local) ? inherited
          ? `<button type="button" id="account-inherit">${icon('undo')}Inherit account</button>`
          : `<button type="button" id="account-remove">${icon('remove')}Remove user</button>` : ''}
        <button type="button" id="account-cancel">Cancel</button>
        <button type="submit" id="account-save" class="primary">${user?'Update user':'Add user'}</button>
      </div>
    </footer>
  </form>`;

  const $ = selector => dialog.querySelector(selector);
  const form = $('form'), home = $('#account-home'), profile = $('#account-profile');
  const tabs = [$('#account-tab'), $('#account-home-tab')];
  const variables = $('#account-variables'), addVariable = $('#account-add-variable');
  const search = $('#account-search'), packages = $('#account-packages');
  for (const event of ['click','input','change','keydown','submit','pointerdown','dragstart','drop']) {
    dialog.addEventListener(event, e => e.stopPropagation());
  }
  function privilege() {
    const admin = $('#account-role').value === 'admin';
    const note = $('#account-privilege');
    note.classList.toggle('account-warning',admin || user?.role==='admin');
    note.textContent = admin ? 'Admin adds this user to the wheel group, which can grant sudo access.'
      : user?.role==='admin' ? 'Changing to member removes the wheel group granted by this role.'
      : 'Member · This role does not grant administrator privileges.';
  }
  const clearsHome = () => !home.checked && (user?.home || !!profile.querySelector('input:checked, [data-account-variable]'));
  function showHome() {
    $('#account-settings').disabled = !home.checked;
    $('#account-configure').hidden = !home.checked || !profile.hidden;
    const hint = $('#account-home-hint');
    hint.classList.toggle('account-warning',clearsHome());
    hint.textContent = home.checked
      ? 'This user’s profile uses home.stateVersion 26.05. Import the Home Manager NixOS module in the flake that uses this configuration.'
      : clearsHome() ? 'Submitting clears this profile’s programs, packages and session variables. Turn it back on to keep them.'
      : 'Optional. Manage programs, packages and session variables for this user only.';
  }
  function selectTab(index) {
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected',String(i===index));
      tab.tabIndex = i===index ? 0 : -1;
      $('#'+tab.getAttribute('aria-controls')).hidden = i!==index;
    });
    showHome();
    $('.account-body').scrollTop = 0;
  }
  tabs.forEach((tab,i) => {
    tab.onclick = () => selectTab(i);
    tab.onkeydown = event => {
      const target = {ArrowLeft:1-i, ArrowRight:1-i, Home:0, End:1}[event.key];
      if (target===undefined) return;
      event.preventDefault();
      tabs[target].click();
      tabs[target].focus();
    };
  });
  $('#account-configure').onclick = () => { selectTab(1); home.focus(); };
  $('#account-role').onchange = privilege;
  home.onchange = showHome;

  function filterPackages() {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const label of packages.children) {
      label.hidden = !label.querySelector('input').value.toLowerCase().includes(query);
      if (!label.hidden) count++;
    }
    const selected = Array.from(packages.querySelectorAll('input:checked'), input => input.value);
    $('#account-matches').textContent = (count?'':'No matching packages. ') +
      (selected.length ? 'Selected · '+selected.join(', ') : 'No packages selected.');
  }
  search.oninput = packages.onchange = filterPackages;
  search.onkeydown = e => { if (e.key==='Enter') e.preventDefault(); };

  function variable(entry) {
    const row = document.createElement('div');
    row.dataset.accountVariable = '';
    row.innerHTML = `<select name="key" aria-label="Variable name"></select>
      <select name="value" aria-label="Variable value"></select>
      <button type="button" data-remove-variable aria-label="Remove variable">${icon('remove')}</button>`;
    const [key,value] = row.querySelectorAll('select');
    const used = Array.from(variables.querySelectorAll('[name=key]'), select => select.value);
    const initial = entry || choices.variables.find(v => !used.includes(v.key));
    for (const v of choices.variables) {
      const label = v.key===v.label ? v.key : v.key+' · '+v.label;
      key.add(new Option(label, v.key, false, v.key===initial.key));
    }
    const values = selected => {
      value.innerHTML = options(choices.variables.find(v => v.key===key.value).choices,selected);
    };
    values(entry?.value);
    key.onchange = () => values();
    row.querySelector('button').onclick = () => {
      row.remove();
      addVariable.disabled = false;
      addVariable.focus();
    };
    variables.append(row);
    addVariable.disabled = variables.childElementCount >= choices.variables.length;
    if (!entry) key.focus();
  }
  addVariable.disabled = !choices.variables.length;
  user?.variables.forEach(variable);
  addVariable.onclick = () => variable();

  // A second native dialog keeps the editable form intact if the user goes back or presses Escape.
  function confirmChange(title, detail, label, apply) {
    const question = document.createElement('dialog');
    question.setAttribute('aria-labelledby','account-question');
    question.setAttribute('aria-describedby','account-detail');
    question.innerHTML = `<form method="dialog">
      <h2 id="account-question">${escapeText(title)}</h2><p id="account-detail">${escapeText(detail)}</p>
      <div class="account-actions">
        <button id="account-back" value="back" autofocus>Back</button>
        <button id="account-confirm" value="confirm" class="outline">${label}</button>
      </div>
    </form>`;
    dialog.append(question);
    question.onclose = () => {
      question.remove();
      if (question.returnValue==='confirm') apply();
    };
    question.showModal();
  }
  async function send(action, fields) {
    form.inert = true;
    try { await requestChange(action,{machine,...fields},() => dialog.close()); }
    finally {
      form.inert = false;
      if (dialog.open) $('.error').focus();
    }
  }
  if ($('#account-remove')) $('#account-remove').onclick = () =>
    confirmChange(`Remove ${name}?`, `Remove this account and its home settings from ${machine || view.name} in the draft. ${machine?'':'Machines with their own replacement keep that account. '}Personal files stay untouched.`,
      'Remove user', () => send('remove-user',{value:name}));
  if ($('#account-inherit')) $('#account-inherit').onclick = () =>
    confirmChange(`Inherit ${name} from ${view.name}?`, `Discard the entire account override on ${machine}, including its role, groups and home settings.`,
      'Inherit account', () => send('inherit-user',{value:name}));
  form.onsubmit = event => {
    event.preventDefault();
    // Disabled profile controls are omitted by FormData, but retain their values until the dialog closes.
    const data = new FormData(form), values = data.getAll('value');
    const account = {
      name:user?.name ?? data.get('name'), full:data.get('full'), role:data.get('role'), shell:data.get('shell'),
      groups:data.getAll('groups'), home:home.checked, programs:data.getAll('programs'), packages:data.getAll('packages'),
      variables:data.getAll('key').map((key,i) => ({key,value:values[i]}))
    };
    const save = () => send(user?'edit-user':'add-user',{account});
    if (clearsHome()) {
      confirmChange('Disable Home Manager?', 'Keep the system account and clear its programs, packages and session variables from this draft. Personal files stay untouched.',
        'Clear profile',save);
    } else save();
  };
  $('#account-cancel').onclick = () => dialog.close();
  dialog.oncancel = e => { if (form.inert) e.preventDefault(); };
  dialog.onclose = () => dialog.remove();
  privilege();
  filterPackages();
  selectTab(homeTab ? 1 : 0);
  $(homeTab?'#account-home':user?'#account-full':'#account-name').autofocus = true;
  app.append(dialog);
  dialog.showModal();
}
