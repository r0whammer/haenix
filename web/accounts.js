// Native controls hold the unsent form. Blood supplies the choices and validates each draft change.
function showComposerAccount({app, view, choices, profiles, copies, starters, requestChange, escapeText, icon}, name, homeTab, editing) {
  // The same Home Manager controls edit a folder profile or an individual account.
  const managing = editing !== undefined;
  const machine = managing ? '' : view.machine;
  const user = managing ? null : view.users.find(u => u.name === name);
  const initial = managing ? editing?.home : user;
  let linked = user?.profile || '';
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
      ${initial?.[key]?.includes(v)?'checked':''}><span>${escapeText(v)}</span></label>`).join('');
  const sources = {saved:profiles.map(p=>p.home), user:copies, starter:starters};
  const group = (key,label) => sources[key].length ? `<optgroup label="${label}">
    ${sources[key].map((p,i)=>`<option value="${key}:${i}">${escapeText(p.name)}</option>`).join('')}
    </optgroup>` : '';
  const profileName = `<div id="home-name-field">
    <label for="home-new-name">Profile name</label>
    <input id="home-new-name" maxlength="48" value="${escapeText(editing?.home.name || '')}"
      placeholder="Developer tools" ${editing?'readonly':''} aria-describedby="home-name-hint">
    <small id="home-name-hint">${editing?(editing.usedBy.length?'To remove a profile, detach its linked users first.':'This profile has no linked users yet.'):
      'Use up to 48 letters, digits, spaces, periods, hyphens or underscores.'}</small>
  </div>`;
  const dialog = document.createElement('dialog');
  dialog.id = 'account-dialog';
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby','account-title');
  dialog.setAttribute('aria-describedby','account-scope');
  dialog.innerHTML = `<form method="dialog" autocomplete="off">
    ${managing ? `<header class="home-heading">
      <div class="between"><h2 id="account-title">${editing?'Edit':'New'} home profile</h2>
        <span class="account-target">${icon('layers')}Shared in this folder</span></div>
      <small id="account-scope">Changes apply to all linked users. Account details stay separate.</small>
    </header>
    <div class="account-body">
      ${profileName}
      ${editing?.usedBy.length ? `<div class="home-note"><strong>Linked users</strong>
        ${editing.usedBy.map(label=>`<small>${escapeText(label)}</small>`).join('')}</div>` : ''}
      <div id="account-profile">` : `<header>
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
      <div id="account-profile" role="tabpanel" aria-labelledby="account-home-tab">`}
        <div id="home-reuse" class="home-note">
          ${managing?'':`<div id="home-linked">
            <strong></strong>
            <small>Updates from Users → Home profiles apply here. Make a copy to customize just this account.</small>
            <button type="button" id="home-detach" class="outline">Make independent</button>
          </div>`}
          <label for="home-source">Start from a profile, user or starter</label>
          <select id="home-source">
            <option value="">Keep current settings</option>
            ${group('saved','Shared profiles') + group('user','Copy from a user') + group('starter','Starters')}
          </select>
          <div id="home-selection" hidden>
            <small id="home-preview" aria-live="polite"></small>
            <div class="account-actions">
              <button type="button" id="home-copy" class="outline">Use a copy</button>
              <button type="button" id="home-link" class="primary">Link profile</button>
            </div>
          </div>
          ${managing?'':`<div id="home-save">
            <label><input type="checkbox" id="home-save-as">Save as a shared profile and link this user</label>
            ${profileName}
          </div>`}
        </div>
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
      ${managing?'':'<small id="account-privilege" role="status"></small>'}
      <div class="error" role="alert" tabindex="-1"></div>
      <div class="account-actions">
        ${editing && !editing.usedBy.length ? `<button type="button" id="home-remove">${icon('remove')}Remove profile</button>` : ''}
        ${user && (!machine || local) ? inherited
          ? `<button type="button" id="account-inherit">${icon('undo')}Inherit account</button>`
          : `<button type="button" id="account-remove">${icon('remove')}Remove user</button>` : ''}
        <button type="button" id="account-cancel">Cancel</button>
        <button type="submit" id="account-save" class="primary">${managing?(editing?'Update profile':'Create profile'):(user?'Update user':'Add user')}</button>
      </div>
    </footer>
  </form>`;

  const $ = selector => dialog.querySelector(selector);
  const form = $('form'), home = $('#account-home'), profile = $('#account-profile');
  const tabs = managing ? [] : [$('#account-tab'), $('#account-home-tab')];
  const saveAs = $('#home-save-as'), newName = $('#home-new-name');
  const source = $('#home-source'), settings = $('#account-settings');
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
  const hasSettings = () => linked || settings.querySelector('input:checked, [data-account-variable]');
  const clearsHome = () => !home.checked && (user?.home || hasSettings());
  function showHome() {
    if (managing) return;
    $('#home-reuse').hidden = !home.checked;
    $('#home-linked').hidden = !linked;
    $('#home-linked strong').textContent = 'Linked to '+linked;
    $('#home-save').hidden = !!linked;
    $('#home-name-field').hidden = !saveAs.checked;
    settings.disabled = !home.checked || !!linked;
    $('#account-configure').hidden = !home.checked || !profile.hidden;
    const hint = $('#account-home-hint');
    hint.classList.toggle('account-warning',clearsHome());
    hint.textContent = home.checked
      ? 'This user’s profile uses home.stateVersion 26.05. Import the Home Manager NixOS module in the flake that uses this configuration.'
      : clearsHome() ? 'Saving removes this user’s home settings. Shared profiles stay in this folder.'
      : 'Optional. Set up programs, packages and session variables, or reuse a home profile.';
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
  if (!managing) {
    $('#account-configure').onclick = () => { selectTab(1); home.focus(); };
    $('#account-role').onchange = privilege;
    home.onchange = showHome;
    saveAs.onchange = () => { showHome(); if (saveAs.checked) newName.focus(); };
    $('#home-detach').onclick = () => { linked = ''; showHome(); };
  }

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
  initial?.variables.forEach(variable);
  addVariable.onclick = () => variable();

  function selection() {
    const [kind,index] = source.value.split(':');
    return sources[kind]?.[index];
  }
  source.onchange = () => {
    $('.error').textContent = '';
    const p = selection();
    $('#home-selection').hidden = !p;
    if (!p) return;
    const canLink = !managing && source.value.startsWith('saved:');
    $('#home-link').hidden = !canLink;
    const items = [...p.programs,...p.packages,...p.variables.map(v=>v.key+'='+v.value)];
    $('#home-preview').textContent = (items.join(' · ') || 'Empty profile') +
      (canLink ? '. Linked users follow updates. Copies stay independent.' : '. Copies stay independent.');
  };
  function useSelection(link) {
    const p = selection();
    if (!p) return;
    const apply = () => {
      for (const el of settings.querySelectorAll('input[type=checkbox]')) el.checked = p[el.name].includes(el.value);
      variables.replaceChildren();
      addVariable.disabled = !choices.variables.length;
      p.variables.forEach(variable);
      search.value = '';
      filterPackages();
      linked = link ? p.name : '';
      if (link) saveAs.checked = false;
      source.value = '';
      source.onchange();
      showHome();
    };
    if (hasSettings()) confirmChange('Replace home settings?',
      'Use '+p.name+' in place of the current programs, packages and variables. You can still cancel before saving.',
      link?'Link profile':'Use a copy',apply);
    else apply();
  }
  $('#home-link').onclick = () => useSelection(true);
  $('#home-copy').onclick = () => useSelection(false);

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
  if ($('#home-remove')) $('#home-remove').onclick = () =>
    confirmChange('Remove '+initial.name+'?', 'Remove this unused profile from the draft. Independent copies stay unchanged.',
      'Remove profile', () => send('remove-profile',{value:initial.name}));
  form.onsubmit = event => {
    event.preventDefault();
    if ((managing || home.checked) && selection()) {
      if (!managing) selectTab(1);
      $('.error').textContent = $('#home-link').hidden
        ? 'Choose Use a copy or select Keep current settings.'
        : 'Choose Link profile, Use a copy or Keep current settings.';
      source.focus();
      return;
    }
    // Disabled profile controls are omitted by FormData, but retain their values until the dialog closes.
    const data = new FormData(form), values = data.getAll('value');
    const details = {
      programs:data.getAll('programs'), packages:data.getAll('packages'),
      variables:data.getAll('key').map((key,i) => ({key,value:values[i]}))
    };
    const creating = managing || (home.checked && !linked && saveAs.checked);
    const title = creating ? newName.value.trim() : '';
    if (creating && !title) {
      if (!managing) selectTab(1);
      $('.error').textContent = 'Enter a name for the shared profile.';
      newName.focus();
      return;
    }
    if (managing) {
      const update = () => send(editing?'edit-profile':'add-profile',{profile:{name:title,...details}});
      if (editing?.usedBy.length) confirmChange('Update '+title+' for all linked users?',
        editing.usedBy.join(' / '), 'Update profile',update);
      else update();
      return;
    }
    const account = {
      name:user?.name ?? data.get('name'), full:data.get('full'), role:data.get('role'), shell:data.get('shell'),
      groups:data.getAll('groups'), home:home.checked, profile:home.checked?linked:'', ...details
    };
    const save = () => send(user?'edit-user':'add-user',{account,saveAs:title});
    if (clearsHome()) {
      confirmChange('Disable Home Manager?', 'Clear this account’s home settings from the draft. The account, shared profiles and personal files stay intact.',
        'Disable for user',save);
    } else save();
  };
  $('#account-cancel').onclick = () => dialog.close();
  dialog.oncancel = e => { if (form.inert) e.preventDefault(); };
  dialog.onclose = () => dialog.remove();
  filterPackages();
  if (!managing) {
    privilege();
    selectTab(homeTab ? 1 : 0);
  }
  $(managing?'#home-new-name':homeTab?'#account-home':user?'#account-full':'#account-name').autofocus = true;
  app.append(dialog);
  dialog.showModal();
}
