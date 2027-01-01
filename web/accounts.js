// Native controls hold the unsent form. Blood supplies the choices and validates each draft change.
function showComposerAccount({app, view, choices, profiles, copies, starters, people, savedPeople, requestChange, escapeText, icon}, name, homeTab, editing) {
  // The same Home Manager controls edit a folder profile or an individual account.
  const managing = editing !== undefined;
  const machine = managing ? '' : view.machine;
  const user = managing ? null : view.users.find(u => u.name === name);
  const adding = !managing && !user;
  const local = view.localUsers.includes(name);
  const inherited = view.inheritedUsers.includes(name);
  const conflict = view.accountConflicts.includes(name);
  const config = escapeText(view.name);
  const scope = conflict ? 'This account resolves a conflict between included configurations. Align the sources before inheriting.'
    : !machine && inherited ? local ? 'This configuration overrides the entire included account and home settings.'
      : `Inherited from ${escapeText(user.origin)}. Editing here replaces the entire account, including admin access, groups and home settings.`
    : !machine ? 'Assigned machines and configurations that include this one inherit the account unless they override it.'
    : !inherited ? 'This account belongs to this machine only.'
    : local ? `This machine overrides the entire account and home profile from ${config}.`
    : `Inherited from ${config}. Editing here overrides the entire account and home profile on this machine.`;
  const options = (values, selected) => values.map(v =>
    `<option value="${escapeText(v)}" ${v===selected?'selected':''}>${escapeText(v)}</option>`).join('');
  const checks = (key, selected, items=choices[key]) => items.map(v =>
    `<label><input type="checkbox" name="${key}" value="${escapeText(v)}"
      ${selected.includes(v)?'checked':''}><span>${escapeText(v)}</span></label>`).join('');
  const sources = {saved:profiles.map(p=>p.home), user:copies, starter:starters};
  const summary = p => [...p.programs,...p.packages,...p.variables.map(v=>`${v.key}=${v.value}`)].join(' · ') || 'Empty profile';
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
        <h2 id="account-title">${user?`Edit ${escapeText(name)}`:'Add user'}</h2>
        <span class="account-target">${icon(machine?'server':'layers')}
          ${machine?`Machine · ${escapeText(machine)}`:`Configuration · ${config}`}</span>
      </div>
      <small id="account-scope">${scope}</small>
      <div role="tablist" aria-label="User settings">
        <button type="button" id="account-tab" role="tab" aria-controls="account-details">Account</button>
        <button type="button" id="account-home-tab" role="tab" aria-controls="account-profile">Home Manager</button>
      </div>
    </header>
    <div class="account-body">
      <div id="account-details" role="tabpanel" aria-labelledby="account-tab">
        ${adding?`<div id="account-start">
          <div class="between">
            <strong>Start from</strong>
            <div class="account-sources" role="group" aria-label="Start from">
              <button type="button" data-account-source="blank">Blank</button>
              <button type="button" data-account-source="saved">Saved people</button>
              <button type="button" data-account-source="copy">Copy user</button>
            </div>
          </div>
          <div id="account-suggestions"></div>
          <div id="account-picker" class="home-note">
            <label for="account-person"></label>
            <select id="account-person" aria-describedby="account-person-hint"></select>
            <small id="account-person-hint"></small>
            <button id="account-reuse-id" type="button">Use the same name and login</button>
            <button id="account-forget" type="button">Remove from saved people</button>
          </div>
        </div>`:''}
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
          <div class="account-checks">${checks('groups',user?.groups || [])}</div>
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
          ${managing?'':`<fieldset id="home-links" ${profiles.length?'':'hidden'}>
            <legend>Link home profiles</legend>
            <small>Choose any number. Uncheck one to stop using its settings. Linked users follow profile updates.</small>
            <div class="account-checks">${checks('links',[],sources.saved.map(p=>p.name))}</div>
          </fieldset>
          <div id="home-linked">
            <div class="between">
              <strong></strong>
              <button type="button" id="home-detach" class="outline">Make independent</button>
            </div>
            <div id="home-linked-values"></div>
            <small id="home-copy-hint"></small>
            <div id="home-conflicts" role="status" class="account-warning"></div>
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
          ${managing?'':`<div id="home-personal">
            <strong>Personal settings</strong>
            <small>Dimmed checks come from linked profiles. Personal variables override shared values for this user only.</small>
          </div>`}
          <fieldset>
            <legend>Programs</legend>
            <div class="account-checks" id="account-programs"></div>
          </fieldset>
          <fieldset>
            <legend>Packages · Quick picks</legend>
            <div class="account-checks" id="account-packages"></div>
            <small>After saving ${managing?'this profile':'this user'}, open the Packages tab to browse the full catalog.</small>
          </fieldset>
          <fieldset>
            <legend>Session variables</legend>
            <small>Choose a non-secret value from the list. It will appear in the Nix file.</small>
            <div id="account-variables"></div>
            <button type="button" class="outline" id="account-add-variable">${icon('add')}Add variable</button>
          </fieldset>
        </fieldset>
      </div>
      ${managing?'':`<div class="account-remember">
        <label><input id="account-remember" name="remember" type="checkbox" aria-describedby="account-remember-hint">
          Save this person for reuse in this folder</label>
        <small id="account-remember-hint">Save identity, shell and home settings without privileges. This replaces any saved person with the same username.</small>
      </div>`}
    </div>
    <footer>
      ${managing?'':'<small id="account-privilege" role="status"></small>'}
      <div class="error" role="alert" tabindex="-1"></div>
      <div class="account-actions">
        ${editing && !editing.usedBy.length ? `<button type="button" id="home-remove">${icon('remove')}Remove profile</button>` : ''}
        ${user && local && !conflict ? inherited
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
  const linkChecks = dialog.querySelectorAll('input[name=links]');
  let links = [], snapshot;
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
  const hasPersonal = () => settings.querySelector('input:checked:not([disabled]), [data-account-variable]');
  const clearsHome = () => !home.checked && (user?.home || links.length || hasPersonal());
  function showHome() {
    if (managing) return;
    $('#home-reuse').hidden = !home.checked;
    $('#home-save').hidden = !!links.length;
    $('#home-name-field').hidden = !saveAs.checked;
    settings.disabled = settings.hidden = !home.checked;
    $('#account-configure').hidden = !home.checked || !profile.hidden;
    const hint = $('#account-home-hint');
    const conflicts = home.checked && profile.hidden && $('#home-conflicts').childElementCount;
    hint.classList.toggle('account-warning',clearsHome() || conflicts);
    hint.textContent = conflicts ? 'Linked profiles disagree on session variables. Open Home Manager to choose personal values before saving in Review.'
      : home.checked
      ? (links.length && profile.hidden ? `Linked to ${links.join(', ')}. ` : '') +
        'Import the Home Manager NixOS module in your flake. This home uses home.stateVersion 26.05.'
      : clearsHome() ? 'Saving unlinks all profiles and clears personal home settings. Shared profiles stay in this folder.'
      : 'Optional. System packages are available to everyone. Enable this to manage personal settings or link profiles.';
  }
  function selectTab(index) {
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected',String(i===index));
      tab.tabIndex = i===index ? 0 : -1;
      $(`#${tab.getAttribute('aria-controls')}`).hidden = i!==index;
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
    $('#home-links').onchange = event => {
      const {checked,value} = event.target;
      setLinks(checked ? [...links,value] : links.filter(v=>v!==value));
    };
    $('#home-detach').onclick = () => {
      setSettings(snapshot);
      setLinks([]);
      $('#home-source').focus();
    };
    $('#home-conflicts').onclick = event => {
      const btn = event.target.closest('[data-home-override]');
      if (!btn) return;
      variable({key:btn.dataset.homeOverride, value:btn.value});
      personalChange();
      variables.lastElementChild.querySelector('[name=value]').focus();
    };
    settings.onchange = personalChange;
  }

  function setLinks(names, effective) {
    links = names;
    snapshot = effective;
    for (const check of linkChecks) check.checked = links.includes(check.value);
    if (links.length) saveAs.checked = false;
    source.value = '';
    source.onchange();
    showLinks();
    showHome();
  }

  function personalChange() {
    if (managing) return;
    snapshot = null;
    showLinks();
  }

  function showLinks() {
    const shared = sources.saved.filter(p=>links.includes(p.name));
    // A disabled check is supplied solely by a profile. Preserve any explicit
    // personal checks, even when a profile also supplies the same item.
    for (const check of settings.querySelectorAll('input[type=checkbox]')) {
      if (check.checked && !check.disabled) continue;
      check.checked = check.disabled = shared.some(p=>p[check.name].includes(check.value));
    }
    const conflicts = $('#home-conflicts');
    $('#home-linked').hidden = $('#home-personal').hidden = !links.length;
    if (!links.length) {
      conflicts.replaceChildren();
      return;
    }
    $('#home-linked strong').textContent = `Linked to ${links.join(', ')}`;
    $('#home-linked-values').innerHTML = shared.map(p=>
      `<small><b>${escapeText(p.name)}</b> · ${escapeText(summary(p))}</small>`).join('');

    // Show differing proposals next to their source. Only Blood resolves them.
    const personal = Array.from(variables.querySelectorAll('[name=key]'), el=>el.value);
    conflicts.innerHTML = choices.variables.map(({key})=>{
      if (personal.includes(key)) return '';
      const values = shared.flatMap(p=>p.variables.filter(v=>v.key===key).map(v=>({name:p.name,value:v.value})));
      if (!snapshot?.conflicts?.includes(key) && values.every(v=>v.value===values[0].value)) return '';
      return `<div><strong>Choose a personal value for ${escapeText(key)}</strong>
        <div class="account-checks">${values.map(v=>`<button type="button" class="outline"
          data-home-override="${escapeText(key)}" value="${escapeText(v.value)}">${escapeText(v.name)} · ${escapeText(v.value)}</button>`).join('')}</div>
      </div>`;
    }).join('');
    const unresolved = conflicts.childElementCount > 0;
    if (unresolved) conflicts.append('You can update the draft now. Resolve conflicts before saving in Review.');
    // Never replace unsent edits with stale effective values or merge profiles here.
    if (shared.length===1 && !hasPersonal()) snapshot = shared[0];
    $('#home-detach').disabled = unresolved || !snapshot;
    $('#home-copy-hint').textContent = unresolved ? 'Resolve conflicts before making a copy.'
      : snapshot ? 'An independent copy keeps the current settings and stops following all profile updates.'
      : 'Save this user in the draft and reopen Home Manager to copy the combined settings.';
  }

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
      const label = v.key===v.label ? v.key : `${v.key} · ${v.label}`;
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
      personalChange();
      addVariable.focus();
    };
    variables.append(row);
    addVariable.disabled = variables.childElementCount >= choices.variables.length;
    if (!entry) key.focus();
  }
  addVariable.onclick = () => { variable(); personalChange(); };

  function setSettings({programs=[], packages=[], variables:entries=[]}={}) {
    $('#account-programs').innerHTML = checks('programs',programs);
    // Keep every selected package, including paths added in the Packages tab.
    const items = [...packages, ...choices.packages.filter(p=>!packages.includes(p))];
    $('#account-packages').innerHTML = checks('packages',packages,items);
    variables.replaceChildren();
    addVariable.disabled = !choices.variables.length;
    entries.forEach(variable);
  }

  function setHome(person) {
    home.checked = !!person?.home;
    setSettings({
      programs:person?.personalPrograms,
      packages:person?.personalPackages,
      variables:person?.personalVariables
    });
    setLinks(person?.links || [], person);
  }

  function selection() {
    const [kind,index] = source.value.split(':');
    return sources[kind]?.[index];
  }
  source.onchange = () => {
    $('.error').textContent = '';
    const p = selection();
    $('#home-selection').hidden = !p;
    if (!p) return;
    const canLink = !managing && source.value.startsWith('saved:') && !links.includes(p.name);
    $('#home-link').hidden = !canLink;
    $('#home-preview').textContent = summary(p) +
      (canLink ? '. Linking adds this profile to your settings. Copies stay independent.' : '. Copies stay independent.');
  };
  $('#home-link').onclick = () => {
    setLinks([...links,selection().name]);
    source.focus();
  };
  $('#home-copy').onclick = () => {
    const p = selection();
    if (!p) return;
    const apply = () => {
      setSettings(p);
      if (managing) {
        source.value = '';
        source.onchange();
      } else setLinks([]);
      source.focus();
    };
    if (links.length || hasPersonal()) confirmChange('Replace home settings?',
      `Use a copy of ${p.name} in place of the current links, programs, packages and variables. You can still cancel before saving.`,
      'Use a copy',apply);
    else apply();
  };

  function setupReuse() {
    const picker = $('#account-person'), suggestions = $('#account-suggestions');
    const modes = dialog.querySelectorAll('[data-account-source]');
    const lists = {blank:[], saved:savedPeople, copy:people};
    const login = $('#account-name'), full = $('#account-full');
    let mode;
    function identity(person) {
      login.value = person?.name || '';
      full.value = person?.full || '';
    }
    function start(person, useIdentity) {
      identity(useIdentity ? person : null);
      $('#account-role').value = 'member';
      $('#account-shell').value = person?.shell || choices.shells[0];
      for (const group of dialog.querySelectorAll('[name=groups]')) group.checked = false;
      $('#account-remember').checked = saveAs.checked = false;
      newName.value = '';
      $('#account-reuse-id').hidden = !person || mode!=='copy';
      $('#account-forget').hidden = !person || mode!=='saved';
      setHome(person);
      privilege();
    }
    function choose(kind, index='') {
      mode = kind;
      const saved = kind==='saved', list = lists[kind];
      for (const btn of modes) btn.setAttribute('aria-pressed',String(btn.dataset.accountSource===kind));
      suggestions.hidden = kind!=='blank' || !suggestions.childElementCount;
      $('#account-picker').hidden = kind==='blank';
      $('label[for=account-person]').textContent = saved?'Saved person':'Copy settings from';
      picker.replaceChildren(new Option('Choose a person…',''));
      for (const [i,p] of list.entries()) {
        picker.add(new Option([p.full,p.origin].filter(Boolean).join(' · '),i));
      }
      picker.value = index;
      picker.disabled = !list.length;
      $('#account-person-hint').textContent = !list.length
        ? saved ? 'Save a person from any user’s Account tab to reuse them here.' : 'Add a user in this folder to copy their settings.'
        : (saved ? 'Fill in the name, login, shell and optional home settings.' : 'Copy the shell, profile links and personal home settings.') +
          ' Starts as a member with no extra groups. Credentials are never copied.';
      $('#account-reuse-id').hidden = $('#account-forget').hidden = true;
      start(list[index],true);
    }
    for (const btn of modes) btn.onclick = () => {
      const kind = btn.dataset.accountSource;
      if (mode!==kind) choose(kind);
    };
    picker.onchange = () => start(lists[mode][picker.value],mode==='saved');
    $('#account-reuse-id').onclick = () => { identity(people[picker.value]); login.focus(); };
    $('#account-forget').onclick = () => {
      const person = savedPeople[picker.value];
      confirmChange(`Remove ${person.name} from saved people?`,
        'Accounts and profiles stay unchanged. This closes the form without adding a user.',
        'Remove saved person', () => send('forget-person',{value:person.name,machine:''}));
    };
    const offered = new Set(view.users.map(u=>u.name));
    for (const kind of ['copy','saved']) {
      for (const [i,p] of lists[kind].entries()) {
        if (suggestions.childElementCount>=3) break;
        if (offered.has(p.name)) continue;
        offered.add(p.name);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'outline';
        button.dataset.accountSuggest = p.name;
        button.textContent = p.origin;
        button.onclick = () => { choose(kind,i); login.focus(); };
        suggestions.append(button);
      }
    }
    if (suggestions.childElementCount) {
      const label = document.createElement('small');
      label.textContent = 'Suggested from this folder';
      suggestions.prepend(label);
    }
    choose('blank');
  }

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
    confirmChange(`Inherit ${name} from ${machine?view.name:'included configurations'}?`, `Discard the entire account override on ${machine||view.name}, including its role, groups and home settings.`,
      'Inherit account', () => send('inherit-user',{value:name}));
  if ($('#home-remove')) $('#home-remove').onclick = () =>
    confirmChange(`Remove ${editing.home.name}?`, 'Remove this unused profile from the draft. Independent copies stay unchanged.',
      'Remove profile', () => send('remove-profile',{value:editing.home.name}));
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
    const creating = managing || (home.checked && !links.length && saveAs.checked);
    const title = creating ? newName.value.trim() : '';
    if (creating && !title) {
      if (!managing) selectTab(1);
      $('.error').textContent = 'Enter a name for the shared profile.';
      newName.focus();
      return;
    }
    if (managing) {
      const update = () => send(editing?'edit-profile':'add-profile',{profile:{name:title,...details}});
      if (editing?.usedBy.length) confirmChange(`Update ${title} for all linked users?`,
        editing.usedBy.join(' / '), 'Update profile',update);
      else update();
      return;
    }
    const account = {
      name:user?.name ?? data.get('name'), full:data.get('full'), role:data.get('role'), shell:data.get('shell'),
      groups:data.getAll('groups'), home:home.checked, links:home.checked?links:[], ...details
    };
    const save = () => send(user?'edit-user':'add-user',{account,remember:data.has('remember'),saveAs:title});
    if (clearsHome()) {
      confirmChange('Disable Home Manager?', 'Clear this account’s home settings from the draft. The account, shared profiles and personal files stay intact.',
        'Disable for user',save);
    } else save();
  };
  $('#account-cancel').onclick = () => dialog.close();
  dialog.oncancel = e => { if (form.inert) e.preventDefault(); };
  dialog.onclose = () => dialog.remove();
  if (managing) setSettings(editing?.home);
  else {
    if (adding) setupReuse();
    else { setHome(user); privilege(); }
    selectTab(homeTab ? 1 : 0);
  }
  $(managing?'#home-new-name':homeTab?'#account-home':user?'#account-full':'#account-name').autofocus = true;
  app.append(dialog);
  dialog.showModal();
}
