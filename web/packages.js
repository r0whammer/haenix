// The composer owns the draft and folder shortcuts. Blood searches the catalog one page at a time.
function showComposerPackages({app, view, profiles, choices, saved, frequent, requestChange,
  searchPackages, escapeText, icon}, target, state = {}) {
  const pageSize = 24;
  const users = view.users.filter(user => user.home);
  const scope = view.machine || view.name;
  const star = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m12 2 3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1z"/></svg>';
  const search = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>';
  const filters = {suggested:'Suggested', all:'All', saved:`${star}Saved`, frequent:`${icon('clock')}Frequent`,
    selected:'Selected <span id="package-count"></span>'};
  const option = (value, label) => `<option value="${escapeText(value)}">${escapeText(label)}</option>`;
  const links = profile => `${profile.usedBy.length} link${profile.usedBy.length===1?'':'s'}`;
  const dialog = document.createElement('dialog');
  dialog.id = 'package-dialog';
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby','package-title');
  dialog.setAttribute('aria-describedby','package-scope');
  dialog.innerHTML = `<header class="between">
      <div><h2 id="package-title">Packages</h2><small id="package-scope" aria-live="polite"></small></div>
      <button id="package-close" class="square" aria-label="Close packages" title="Close packages">${icon('cancel')}</button>
    </header>
    <div class="package-destination between">
      <label class="row" for="package-target"><span id="package-symbol" class="tile"></span>
        <span><strong>Install for</strong><code id="package-path"></code></span></label>
      <select id="package-target" aria-label="Install for" aria-describedby="package-scope">
        ${option('system',`Everyone on ${scope}`)}
        ${users.length?`<optgroup label="Personal · ${escapeText(scope)}">
          ${users.map(u=>option(`user:${u.name}`,`${u.name} · personal`)).join('')}</optgroup>`:''}
        ${profiles.length?`<optgroup label="Shared home profiles">
          ${profiles.map(p=>option(`profile:${p.home.name}`,`${p.home.name} · ${links(p)}`)).join('')}</optgroup>`:''}
      </select>
    </div>
    <label class="package-search row">${search}
      <input type="search" id="package-search" aria-label="Search packages" placeholder="Search names and descriptions"
        aria-controls="package-results" aria-describedby="package-keys" aria-keyshortcuts="/"
        autocomplete="off" autocapitalize="none" spellcheck="false" autofocus>
      <kbd>/</kbd>
    </label>
    <div class="package-tools">
      <div role="group" aria-label="Package filters" class="row package-filters">
        ${Object.entries(filters).map(([key,label])=>`<button data-package-filter="${key}">${label}</button>`).join('')}
      </div>
      <div role="group" aria-label="Package layout" class="row package-layout">
        <button data-package-layout="tiles" aria-label="Tiles" title="Tiles">${icon('matrix')}<span>Tiles</span></button>
        <button data-package-layout="compact" aria-label="List" title="List">${icon('editor')}<span>List</span></button>
      </div>
      <div class="between package-meta">
        <small id="package-status" role="status" class="clip"></small>
        <small id="package-keys">↑ ↓ to browse · Enter to toggle</small>
      </div>
    </div>
    <div class="error" role="alert" tabindex="-1"></div>
    <div id="package-results" role="region" aria-label="Packages"></div>
    <div id="package-pages" hidden>
      <button id="package-prev" class="outline">Previous</button>
      <small id="package-range"></small>
      <button id="package-next" class="outline">Next ${icon('arrow')}</button>
    </div>
    <details><summary>Catalog and availability</summary>
      <small>Stars save shortcuts in this folder. Adding a package changes the draft. Catalog entries can be package sets.
      Availability, licenses and builds for this machine haven’t been checked.</small>
    </details>`;
  const $ = selector => dialog.querySelector(selector);
  const destination = $('#package-target'), input = $('#package-search'), results = $('#package-results');
  const status = $('#package-status'), error = $('.error'), pages = $('#package-pages');
  const prev = $('#package-prev'), next = $('#package-next');
  let filter = state.filter ?? 'suggested', layout = state.layout, offset = state.offset ?? 0;
  let selected, explicit, inherited, label;
  let cursor = -1, timer, generation = 0, pending, summary;

  function destinationChanged() {
    target = destination.value;
    const user = users.find(u=>`user:${u.name}`===target);
    const profile = profiles.find(p=>`profile:${p.home.name}`===target);
    const system = target==='system';
    label = system ? `everyone on ${scope}` : user ? `${user.name} on ${scope}` : `profile ${profile.home.name}`;
    $('#package-symbol').className = `tile ${system?'ocean':user?'violet':'teal'}`;
    $('#package-symbol').innerHTML = icon(system?'screen':user?'home':'layers');
    $('#package-path').textContent = system?'environment.systemPackages':'home.packages';
    const identity = `${view.machine ? `Machine · ${view.machine} · ` : ''}Configuration · ${view.name}`;
    $('#package-scope').textContent = profile ? `${profile.home.name} · Shared in this folder · ${links(profile)}`
      : `${identity} · ${user?`Personal home for ${user.name}`:'All users, including accounts without Home Manager'}`;
    if(user && !view.localUsers.includes(user.name))
      $('#package-scope').textContent+=' · Inherited account. Editing replaces the whole account here.';
    if(view.machine && system)
      $('#package-scope').textContent+=view.localPackages?' · Machine override':' · Editing replaces the inherited list here.';

    selected = [...new Set(system ? view.systemPackages : user ? user.packages : profile.home.packages)];
    explicit = new Set(user ? user.personalPackages : selected);
    inherited = new Map();
    if (system && !view.machine && view.includes.length) {
      explicit = new Set(view.ownPackages);
      for (const {key,names} of view.packageOrigins) inherited.set(key,names);
    }
    if (user) {
      const addSource = (name, source) => {
        if (!inherited.has(name)) inherited.set(name, []);
        inherited.get(name).push(source);
      };
      for (const p of profiles) {
        if (user.links.includes(p.home.name)) for (const name of new Set([...p.home.packages,...p.home.programs])) addSource(name, p.home.name);
      }
      for (const name of user.personalPrograms) addSource(name, 'Program settings');
      for (const name of view.systemPackages) addSource(name, 'System');
    }
    $('#package-count').textContent = selected.length;
  }

  // Display labels for familiar tools. Only the supplied choices determine the suggestions.
  const artwork = {
    firefox:['globe','gold','Browse the web'], neovim:['code','teal','Edit code in the terminal'],
    git:['graph','violet','Track changes in source files'], ripgrep:['search','violet','Search file contents with rg'],
    vlc:['play','gold','Play video and audio'], btop:['sliders','teal','Monitor system resources'],
    fzf:['search','ocean','Find files with fuzzy matching'], inkscape:['pencil','violet','Draw vector graphics'],
    htop:['shell','teal','Inspect running processes'], bat:['editor','gold','View files with syntax highlighting'],
    jq:['code','ocean','Filter and transform JSON'], curl:['globe','violet','Transfer data from the terminal'],
    fd:['search','teal','Find files and directories'], tmux:['shell','violet','Manage terminal sessions'],
    eza:['folder','violet','Explore directory listings'], tree:['graph','teal','List a directory tree'],
    zoxide:['shell','ocean','Jump between directories']
  };
  function card({name, description}, index) {
    const [glyph,tone,hint] = Object.hasOwn(artwork,name) ? artwork[name] : ['box','ocean',''];
    const key = escapeText(name), text = escapeText(description || hint);
    const active = explicit.has(name), favorite = saved.includes(name);
    const sources = inherited.get(name) || [];
    const supplied = !active && sources.length>0;
    const via = escapeText((active?[target==='system'?'Local':'Personal',...sources]:sources).join(' + '));
    const action = supplied ? `${key} · Already supplied by ${via}` :
      (active?'Remove ':'Add ')+key+(active?' from ':' to ')+escapeText(label);
    const save = (favorite?'Unsave ':'Save ')+key;
    return `<article data-package="${key}" aria-label="${key}" class="${active?'added':''}">
      <span class="tile ${tone}">${glyph==='search'?search:icon(glyph)}</span>
      <button data-package-star="${key}" class="square" aria-label="${save}" title="${save}" aria-pressed="${favorite}">${star}</button>
      <div class="package-info">
        <details>
          <summary aria-label="Package details for ${key}" ${text?`aria-describedby="package-desc-${index}"`:''}>
            <strong>${key}</strong>${text?`<small id="package-desc-${index}">${text}</small>`:''}</summary>
          <small>${text?'':'No description available. '}<code>pkgs.${key}</code>
            ${active?'Selected for ':supplied?'Already available to ':'Available to select for '}${escapeText(label)}</small>
        </details>
        ${sources.length?`<small class="package-sources" id="package-from-${index}">${icon('shared')}${via}</small>`:''}
      </div>
      <code class="clip" title="pkgs.${key}">pkgs.${key}</code>
      <button data-package-toggle="${key}" class="square" aria-label="${action}" title="${action}"
        ${sources.length?`aria-describedby="package-from-${index}"`:''}
        aria-pressed="${active}" ${supplied?'disabled':''}>${icon(active?'check':supplied?'shared':'add')}</button>
    </article>`;
  }

  function mark(index) {
    results.querySelector('.cursor')?.classList.remove('cursor');
    const item = results.children[index];
    cursor = item ? index : -1;
    if (item) item.classList.add('cursor');
    status.textContent = item ? item.querySelector('[data-package-toggle]').title : summary;
  }
  function showPage(hits, count, total, restore) {
    summary = filter==='all' ? `${count.toLocaleString()+(count===1?' match':' matches')} · ${total.toLocaleString()} names`
      : {suggested:'Suggestions · choose what you need', saved:'Saved in this folder',
        frequent:'Most used in this folder', selected:`Selected for ${label}`}[filter];
    status.textContent = summary;
    results.removeAttribute('aria-busy');
    const filtered = filter!=='all' && input.value.trim()!=='';
    results.innerHTML = hits.map(card).join('') || `<div class="package-empty">
      <h3>${filtered||filter==='all'?'No matching packages':'No packages here yet'}</h3>
      <small>${filtered?'Try this search across the full catalog.':
        filter==='saved'?'Use a star to save a shortcut without adding a package.':
        filter==='frequent'?'Packages you add frequently will appear here.':'Search the catalog or browse suggestions.'}</small>
      ${filtered?'<button class="outline" id="package-expand">Search all packages</button>':
        '<button class="outline" id="package-reset">Show suggestions</button>'}</div>`;
    for (const item of results.querySelectorAll('article')) {
      if (restore?.expanded?.includes(item.dataset.package)) item.querySelector('details').open = true;
    }
    pages.hidden = count<=pageSize;
    prev.disabled = offset===0;
    next.disabled = offset+pageSize>=count;
    $('#package-range').textContent = `${offset+1}–${offset+hits.length} of ${count.toLocaleString()}`;
    if (restore?.cursor>=0 && hits.length) mark(Math.min(restore.cursor,hits.length-1));
    results.scrollTop = restore?.scroll ?? 0;
    if (restore?.focus) results.querySelector(restore.focus)?.focus({preventScroll:true});
  }
  function setLayout() {
    results.className = layout || (filter==='all'?'compact':'tiles');
    for (const button of dialog.querySelectorAll('[data-package-layout]'))
      button.setAttribute('aria-pressed', String(button.dataset.packageLayout===results.className));
  }
  function refresh(restore, typing = false) {
    const request = ++generation;
    clearTimeout(timer);
    cursor = -1;
    error.textContent = '';
    input.placeholder = filter==='all'||filter==='suggested'?'Search names and descriptions':`Filter ${filter} packages by name`;
    for (const button of dialog.querySelectorAll('.package-filters button'))
      button.setAttribute('aria-pressed', String(button.dataset.packageFilter===filter));
    setLayout();
    if (filter!=='all') {
      const term=input.value.trim().toLowerCase().replace(/^pkgs\./,'');
      const names = {suggested:choices.suggestions, saved, frequent, selected}[filter]
        .filter(name=>name.toLowerCase().includes(term));
      offset = Math.min(offset, Math.max(0, Math.floor((names.length-1)/pageSize)*pageSize));
      showPage(names.slice(offset,offset+pageSize).map(name=>({name})), names.length, null, restore);
      return;
    }
    // Clear old controls immediately so Enter cannot act on the previous query during debounce.
    results.replaceChildren();
    results.setAttribute('aria-busy','true');
    status.textContent = 'Searching…';
    pages.hidden = true;
    const current = () => request===generation && dialog.open && dialog.isConnected;
    timer = setTimeout(async () => {
      if (!current()) return;
      try {
        const {hits,count,total,code} = await searchPackages(input.value.trim(),offset);
        if (code) throw new Error(code);
        if (current()) showPage(hits,count,total,restore);
      } catch (failure) {
        if (!current()) return;
        results.removeAttribute('aria-busy');
        const invalid = failure?.message==='invalid';
        status.textContent = invalid ? 'Invalid search' : 'Package search unavailable';
        results.innerHTML = invalid ? '<div class="package-empty"><h3>Try a shorter search or a different package name.</h3></div>'
          : '<div class="package-empty"><h3>Couldn’t search the catalog</h3><button id="package-retry" class="outline">Try again</button></div>';
      }
    }, typing ? 120 : 0);
  }

  // Capture focus before making the dialog inert. The composer redraws the editor on success.
  function snapshot() {
    const button = results.querySelector('button:focus');
    const attr = button?.hasAttribute('data-package-star') ? 'data-package-star' : 'data-package-toggle';
    return pending || {target, filter, layout, offset, cursor, scroll:results.scrollTop, query:input.value,
      expanded:[...results.querySelectorAll('details[open]')].map(d=>d.closest('article').dataset.package),
      start:input.selectionStart, end:input.selectionEnd, focus:button && `[${attr}="${CSS.escape(button.getAttribute(attr))}"]`};
  }
  async function change(action, value) {
    pending = snapshot();
    error.textContent = '';
    dialog.inert = true;
    status.textContent = 'Updating draft…';
    const fields = action==='star' ? {value} : {value,field:target,machine:target.startsWith('profile:')?'':view.machine};
    try {
      await requestChange(action,fields,()=>{});
    } catch {
      error.textContent = 'Couldn’t update the draft. Try again.';
    } finally {
      pending = null;
      dialog.inert = false;
      if (dialog.open && dialog.isConnected) {
        status.textContent = summary;
        if (error.textContent) error.focus();
        else input.focus();
      }
    }
  }
  destination.onchange = () => {
    destinationChanged();
    offset = 0;
    refresh();
  };
  input.oninput = () => {
    if (filter==='suggested'||filter==='all') filter = input.value.trim() ? 'all' : 'suggested';
    offset = 0;
    refresh(null,true);
  };
  dialog.onclick = event => {
    event.stopPropagation();
    const button = event.target.closest('button');
    if (!button || button.disabled || pending) return;
    const data = button.dataset;
    if (button.id==='package-close') return dialog.close();
    if (data.packageStar) return change('star',data.packageStar);
    if (data.packageToggle) return change('package',data.packageToggle);
    if (data.packageLayout) {
      layout = data.packageLayout;
      return setLayout();
    }
    if (data.packageFilter || button.id==='package-reset' || button.id==='package-expand') {
      filter = data.packageFilter || (button.id==='package-expand'?'all':'suggested');
      if (filter==='suggested') input.value = '';
      offset = 0;
    } else if (button===prev || button===next) offset += button===prev ? -pageSize : pageSize;
    if (!data.packageFilter) input.focus({preventScroll:true});
    refresh();
  };
  dialog.onkeydown = event => {
    if (pending || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key==='/' && event.target!==input) {
      event.preventDefault();
      input.focus();
      input.select();
    }
    if (event.target!==input || !results.querySelector('article')) return;
    if (event.key==='ArrowDown' || event.key==='ArrowUp') {
      event.preventDefault();
      mark(Math.max(0, Math.min(results.childElementCount-1, cursor+(event.key==='ArrowDown'?1:-1))));
      results.children[cursor].scrollIntoView({block:'nearest'});
    }
    if (event.key==='Enter') {
      event.preventDefault();
      if (event.repeat) return;
      if (cursor<0) mark(0);
      results.children[cursor].querySelector('[data-package-toggle]').click();
    }
  };
  dialog.oncancel = event => { if (pending) event.preventDefault(); };
  dialog.onclose = () => { clearTimeout(timer); dialog.remove(); };
  destination.value = target;
  destinationChanged();
  input.value = state.query ?? '';
  app.append(dialog);
  dialog.showModal();
  if (state.start!=null) input.setSelectionRange(state.start,state.end);
  refresh(state);
  return {snapshot, close:()=>dialog.close()};
}
