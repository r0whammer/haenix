// The editor supplies the authenticated transport. Blood owns the catalog,
// public document, input choices, overlap decisions and one-use draft plan.
function showComposerSetups({app, view, search, requestChange, escapeText:esc, icon, messages, reopen}, state={}) {
  const dialog=document.createElement('dialog');
  dialog.id='setups';
  dialog.className='dialog';
  dialog.setAttribute('aria-labelledby','setup-title');
  dialog.innerHTML=`<header class="between">
    <div><h2 id="setup-title">Setups</h2><small>Local catalog · ${esc(view.name)}</small></div>
    <button id="setup-close" class="square" aria-label="Close setups">${icon('cancel')}</button>
  </header>
  <div id="setup-work">
    <div class="setup-toolbar between">
      <div class="row" role="group" aria-label="Setup source" id="setup-tabs"></div>
      <div class="row">
        <button id="setup-import" class="outline">${icon('code')} Import</button>
        <button id="setup-share" class="outline">${icon('shared')} Share a setup</button>
      </div>
    </div>
    <div id="setup-body"><p role="status">Loading setups…</p></div>
  </div>
  <div class="error" role="alert" tabindex="-1"></div>
  <small id="setup-status" role="status">Offline · Changes stay in the draft until Review and save.</small>`;
  const $=selector=>dialog.querySelector(selector);
  const body=$('#setup-body'), error=$('.error'), work=$('#setup-work');
  const sources=['Official','Personal','Community'];
  const symbols={essentials:'sliders',jellyfin:'play',caddy:'globe',ssh:'shell',containers:'box',maintenance:'clock',sync:'sync'};
  let catalog, source=state.source||'Official', active=state.release, mode, plan, saving=false;
  const component=id=>catalog.components.find(c=>c.id===id);
  const list=(title,rows,extra='')=>rows.length?`<div class="setup-group ${extra}"><h4>${title}</h4>
      <ul>${rows.map(row=>`<li>${esc(row)}</li>`).join('')}</ul></div>`:'';
  const field=(name,value,label,attrs='')=>`<label class="setup-check">
      <input type="checkbox" name="setup-${name}" value="${esc(value)}" ${attrs}><span>${esc(label)}</span></label>`;
  const previewButton=label=>`<button id="setup-preview" class="primary">${icon('preview')} ${label}</button><div id="setup-result"></div>`;
  const portable=text=>`<label for="setup-export">Exact public JSON · Haenix setup v1</label>
    <textarea id="setup-export" readonly rows="5" spellcheck="false">${esc(text)}</textarea>
    <div class="row"><button id="setup-copy" class="outline">Copy JSON</button><small>No upload</small></div>`;
  function report(message) {
    error.textContent=message;
    if(message)error.focus();
  }
  function resetPreview(){
    plan=undefined;
    report('');
    $('#setup-result')?.replaceChildren();
  }
  function screen(next) {
    resetPreview();
    mode=next;
    $('#setup-tabs').innerHTML=sources.map(s=>`<button data-setup-tab="${s}" aria-pressed="${mode==='install'&&s===source}">${s}
      <span>${catalog.items.filter(item=>item.source===s).length}</span></button>`).join('');
    $('#setup-share').setAttribute('aria-pressed',mode==='publish');
    $('#setup-import').setAttribute('aria-pressed',mode==='import');
    body.scrollTop=0;
  }
  function componentInfo(item) {
    const {modules,settings,ask,packages,options}=item.setup;
    return modules.map(id=>{
      const part=component(id);
      return `<div class="setup-group"><h4>${icon(symbols[id])} ${esc(part.name)}</h4>
        <small>${esc(catalog.effects.find(e=>e.key===id).value)}</small>
        ${part.controls.map(c=>{
          if (!ask.includes(c.key))return `<div class="setup-control"><span>${esc(c.label)}</span>
            <b>${esc(settings.find(v=>v.key===c.key).value)}</b></div>`;
          return `<label class="setup-control">${esc(c.label)}
            <select data-setup-input="${esc(c.key)}">
              ${c.choices.map(v=>`<option>${esc(v)}</option>`).join('')}
            </select></label>`;
        }).join('')}</div>`;
    }).join('')+list('System packages',packages)+list('Settings',options.map(o=>o.key+' = '+o.value));
  }
  function details(item,focus) {
    resetPreview();
    const panel=$('#setup-detail');
    if(!item){
      panel.innerHTML=`<h3>${source==='Personal'?'Create a setup':source==='Community'?'Bring in a setup':'No matches'}</h3>
        <p>${source==='Personal'?'Choose Share a setup to save a version from this configuration.':
          source==='Community'?'Choose Import and paste a shared setup. You can inspect it before adding it to your catalog.':'Try a shorter search.'}</p>`;
      return;
    }
    active=item.release;
    for(const button of $('#setup-list').children)button.setAttribute('aria-pressed',button.dataset.setupRelease===active);
    panel.innerHTML=`<small>${esc(item.source)} · v${esc(item.setup.version)} · NixOS</small>
      <h3>${esc(item.setup.name)}</h3>
      ${source==='Community'?'<p class="setup-note">Unverified community setup. Review every service, setting and package before adding it.</p>':''}
      <p>Choose local values for <b>${esc(view.name)}</b>. Existing choices stay in place.</p>
      ${componentInfo(item)}
      <details id="setup-source"><summary>Inspect setup JSON</summary>${portable(item.text)}</details>
      ${previewButton('Preview changes')}`;
    panel.scrollTop=0;
    if(focus)panel.focus();
  }
  function showCards(focus) {
    const query=$('#setup-search').value.trim().toLowerCase();
    const cards=catalog.items.filter(item=>item.source===source &&
      (item.release+' '+item.description).toLowerCase().includes(query));
    $('#setup-list').innerHTML=cards.map(item=>`<button data-setup-release="${esc(item.release)}">
      <span class="tile ${source==='Official'?'ocean':source==='Personal'?'violet':'teal'}">
        ${icon(symbols[item.setup.modules[0]]||'layers')}</span>
      <span><b>${esc(item.setup.name)}</b><small>${esc(item.description)}</small></span>
      <small>v${esc(item.setup.version)}</small>
    </button>`).join('');
    details(cards.find(item=>item.release===active)||cards[0],focus);
  }
  function browse() {
    screen('install');
    body.innerHTML=`<div id="setup-market">
       <div class="setup-picker"><input id="setup-search" type="search" aria-label="Search setups"
        placeholder="Search names, services and packages" autocomplete="off">
       <div id="setup-list" role="group" aria-label="Setup versions"></div></div>
       <article id="setup-detail" aria-label="Setup details" tabindex="-1"></article>
     </div>`;
    showCards(false);
    $('#setup-search').focus();
  }
  function share() {
    screen('publish');
    const groups=view.parts.map(p=>`<div class="setup-group">
      ${field('module',p.id,component(p.id).name)}
      <div class="setup-asks" hidden>
        <small>Check an input to let the recipient choose its value.</small>
        ${p.fields.map(c=>field('ask',c.key,c.key==='site'?'Site address · Always chosen locally':c.label+' · '+c.value,
          c.key==='site'?'checked disabled':'')).join('')}
      </div></div>`).join('');
    const optionList=catalog.options.map(o=>field('option',o.key,o.key+' = '+o.value)).join('');
    const packageList=catalog.packages.map(pkg=>field('package',pkg,pkg)).join('');
    body.innerHTML=`<article class="setup-flow">
      <h3>Share a setup</h3>
      <p>Choose what to share from <b>${esc(view.name)}</b>, including inherited settings.
      Give it a public name without private details. A saved version stays in this folder.</p>
      <div class="setup-titles">
        <label>Public name<input id="setup-name" maxlength="24" autocomplete="off" placeholder="My tools"></label>
        <label>Version<input id="setup-version" maxlength="11" value="1.0.0" autocomplete="off"></label>
      </div>
      ${groups}
      ${optionList?`<div class="setup-group"><h4>Settings</h4>${optionList}</div>`:''}
      ${packageList?`<div class="setup-group"><h4>System packages</h4>${packageList}</div>`:''}
      <small>Only selected elements are shared. Accounts, machine overrides, hardware, hostnames and credentials are excluded.
        ${catalog.omitted?esc(catalog.omitted)+' unsupported items hidden.':''}</small>
      ${groups||optionList||packageList?previewButton('Preview public contents'):
        '<p class="setup-note">Add a service, a supported setting or a system package to this configuration first.</p>'}
      </article>`;
    $('#setup-name').focus();
  }
  function paste() {
    screen('import');
    body.innerHTML=`<article class="setup-flow">
      <h3>Import a community setup</h3>
      <p>Paste the exact JSON from another Haenix user. The sender is unverified. No code runs and no configuration changes during import.</p>
      <label for="setup-paste">Shared setup JSON</label>
      <textarea id="setup-paste" rows="8" autocomplete="off" autocapitalize="none" spellcheck="false"></textarea>
      ${previewButton('Review import')}</article>`;
    $('#setup-paste').focus();
  }
  function selection() {
    const checked=name=>Array.from(dialog.querySelectorAll(`[name=setup-${name}]:checked`),el=>el.value);
    if(mode==='publish')return {mode,name:$('#setup-name').value,version:$('#setup-version').value,
      modules:checked('module'),packages:checked('package'),options:checked('option'),
      ask:Array.from(dialog.querySelectorAll('.setup-asks:not([hidden]) input:checked'),el=>el.value)};
    if(mode==='import')return {mode,text:$('#setup-paste').value};
    return {mode,release:active,answers:Array.from(dialog.querySelectorAll('[data-setup-input]'),
      el=>({key:el.dataset.setupInput,value:el.value}))};
  }
  function renderPlan(result) {
    const panel=$('#setup-result');
    if (!result.release)return report(result.issue);
    const installing=mode==='install', sharing=mode==='publish';
    plan=result;
    panel.innerHTML=`<h3 tabindex="-1">${esc(result.release)}</h3>
      ${list(installing?'Add to the draft':'Included in this version',result.added)}
      ${list('Already available',result.reused)}
      ${list('Keep current values',result.kept,'setup-note')}
      ${list('Configurations that inherit the change',result.consumers)}
      ${list('Assigned machines · overrides still apply',result.machines)}
      ${installing?'':portable(result.text)}
      ${result.issue?`<p class="setup-note">${esc(result.issue)}</p>`:''}
      ${result.approval?`<p>${installing?'Include this version as a reusable configuration. Later edits to that copy affect its consumers.':
        'Save this version in the folder catalog. You can apply it separately.'}</p>
        <button id="setup-apply" class="primary">${icon('check')}
          ${installing?'Apply to draft':sharing?'Save to Personal':'Add to Community'}</button>`:''}`;
    panel.querySelector('h3').focus();
    panel.scrollIntoView({block:'nearest'});
  }
  async function preview() {
    resetPreview();
    work.inert=true;
    $('#setup-status').textContent='Checking the selection…';
    try {
      const result=await search({setup:selection()});
      if(dialog.open){work.inert=false;renderPlan(result)}
    } catch(e){report(messages[e.message]||messages.unavailable)}
    finally {
      work.inert=false;
      $('#setup-status').textContent='Offline · Changes stay in the draft until Review and save.';
    }
  }
  async function apply() {
    if(!plan?.approval||saving)return;
    saving=true;
    let done=false;
    try {
      await requestChange('apply-setup',{approval:plan.approval},()=>{done=true;dialog.close()});
      if(done&&mode!=='install')reopen?.({source:mode==='publish'?'Personal':'Community',release:plan.release});
    } finally {saving=false}
  }
  async function copy() {
    const field=$('#setup-export');
    field.focus();
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      $('#setup-status').textContent='Setup JSON copied.';
    } catch {$('#setup-status').textContent='JSON selected. Use your device’s Copy command.'}
  }
  dialog.onclick=e=>{
    e.stopPropagation();
    const button=e.target.closest('button');
    if(!button||saving)return;
    if(button.id==='setup-close')return dialog.close();
    if(button.id==='setup-share')return share();
    if(button.id==='setup-import')return paste();
    if(button.id==='setup-preview')return preview();
    if(button.id==='setup-apply')return apply();
    if(button.id==='setup-copy')return copy();
    if(button.dataset.setupTab){source=button.dataset.setupTab;return browse()}
    if(button.dataset.setupRelease)return details(catalog.items.find(i=>i.release===button.dataset.setupRelease),true);
  };
  dialog.oninput=e=>{
    e.stopPropagation();
    if(e.target.id==='setup-search')return showCards(false);
    if(e.target.name==='setup-module')e.target.closest('.setup-group').querySelector('.setup-asks').hidden=!e.target.checked;
    resetPreview();
  };
  dialog.onchange=e=>e.stopPropagation();
  dialog.oncancel=e=>{if(saving)e.preventDefault()};
  dialog.onclose=()=>dialog.remove();
  app.append(dialog);
  work.inert=true;
  dialog.showModal();
  search({}).then(result=>{
    if(!dialog.open)return;
    catalog=result;
    work.inert=false;
    browse();
  }).catch(e=>{body.replaceChildren();report(messages[e.message]||messages.unavailable)});
  return dialog;
}
