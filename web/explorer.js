// DOM adapter for the pinned catalog. Blood owns search, the list of controls,
// literal validation, scope merges and every change to the composition.
function explorerSummary(view, escapeText) {
  if (!view.options.length) return '';
  return `<div class="explorer-summary">${view.options.map(({key,value})=>`
    <button data-explore-key="${escapeText(key)}">
      <code>${escapeText(key)}</code><b>${escapeText(value)}</b>
      <small>${view.localOptions.some(item=>item.key===key)?'Local':'Inherited'}</small>
    </button>`).join('')}</div>`;
}

function showExplorer({app, view, base, search, change, escapeText:esc, icon, messages}, state={}) {
  const dialog=document.createElement('dialog');
  dialog.className='dialog';
  dialog.id='explorer';
  dialog.setAttribute('aria-labelledby','explorer-title');
  const accounts=view.users.filter(user=>user.home);
  const destination=view.machine||view.name;
  const option=(value,label)=>`<option value="${esc(value)}">${esc(label)}</option>`;
  dialog.innerHTML=`<header class="between">
      <div><h2 id="explorer-title">Explore all settings</h2>
        <small>${view.machine?'Machine · ':'Configuration · '}${esc(destination)}${view.machine?' only':` · ${view.machines.length} assigned`}</small></div>
      <button class="square" id="explorer-close" aria-label="Close settings explorer">${icon('cancel')}</button>
    </header>
    <div class="explorer-toolbar">
      <div class="tabbar explorer-modes" role="group" aria-label="Browse settings">
        <button data-browse="">Search</button>
        <button data-browse="groups">Groups</button>
        <button data-browse="services">Services</button>
      </div>
      <select id="explorer-scope" aria-label="Option catalog">
        <option value="system">NixOS</option><option value="home">Home Manager</option>
      </select>
      <select id="explorer-user" aria-label="Home Manager user" hidden>
        ${accounts.map(u=>option(u.name,u.name)).join('')||option('','No managed users')}
      </select>
      <input id="explorer-search" aria-label="Search settings" type="search" placeholder="Search paths and descriptions"
        maxlength="256" autocomplete="off" autocapitalize="none" spellcheck="false" autofocus aria-controls="explorer-results">
    </div>
    <div class="row explorer-branch" hidden>
      <button id="explorer-back" class="outline">${icon('arrow')} <span></span></button>
      <code></code>
    </div>
    <div class="between explorer-info">
      <small id="explorer-status" role="status"></small>
      <small>Pinned catalog · Offline</small>
    </div>
    <div class="explorer-body">
      <div class="explorer-list">
        <div id="explorer-results" role="region" aria-label="Matching settings"></div>
        <div id="explorer-pages" class="between" hidden>
          <button class="outline" id="explorer-prev">Previous</button><small id="explorer-page"></small>
          <button class="outline" id="explorer-next">Next ${icon('arrow')}</button>
        </div>
      </div>
      <article id="explorer-detail" aria-label="Option details" tabindex="-1"></article>
    </div>
    <div class="error" role="alert" tabindex="-1"></div>
    <small class="explorer-note">Only public settings belong in Nix. No evaluation has run. Other modules can change the final value.</small>`;
  const $=selector=>dialog.querySelector(selector);
  const input=$('#explorer-search'), scope=$('#explorer-scope'), user=$('#explorer-user');
  const results=$('#explorer-results'), detail=$('#explorer-detail'), pages=$('#explorer-pages');
  const status=$('#explorer-status'), error=$('.error');
  const prev=$('#explorer-prev'), next=$('#explorer-next');
  const branch=$('.explorer-branch');
  let browse=state.browse||'', folder=state.folder;
  const valueAt=(items,key)=>items.find(item=>item.key===key)?.value;
  const isLocal=key=>valueAt(view.localOptions,key)!==undefined;
  let hits=[], cursor=0, offset=state.offset||0, generation=0, timer, pending=false;
  const meta=(name,text)=>text?`<div><dt>${name}</dt><dd>${esc(text)}</dd></div>`:'';
  function editor(hit,current) {
    const {kind,min,max,nullable,choices,hint,reason,full}=hit.control;
    if (reason) return `<div class="explorer-readonly"><b>Read only</b><p>${esc(reason)}</p></div>`;
    const isNull=nullable&&current==='null';
    let field;
    if (kind==='select') {
      field=`<select id="explorer-value" required>
        <option value="" disabled>Choose a value</option>
        ${choices.map(v=>option(v,v==='true'?'On · true':v==='false'?'Off · false':v)).join('')}</select>`;
    } else {
      const attrs=kind==='integer'?`type="number" step="1" min="${min}" max="${max}"`:
        `type="text" maxlength="${kind==='numbers'?512:63}" autocomplete="off" spellcheck="false"`;
      field=`<input id="explorer-value" ${attrs} ${kind!=='numbers'||full?'required':''} ${isNull?'disabled':''}>`;
    }
    const explanation=kind==='integer'||kind==='numbers'?`${hint} Range ${min} to ${max}.`:hint;
    return `<div class="explorer-edit">
      <div class="between"><label for="explorer-value">Value for ${esc(destination)}</label>
      ${nullable?`<label class="row"><input id="explorer-null" type="checkbox" ${isNull?'checked':''}>Set null</label>`:''}</div>
      ${field}
      ${explanation?`<small>${esc(explanation)}</small>`:''}
      <div class="explorer-actions">
        ${isLocal(hit.key)?`<button class="outline" id="explorer-inherit">${view.machine?'Inherit':'Remove setting'}</button>`:''}
        <button class="primary" id="explorer-apply">${isLocal(hit.key)?'Update draft':'Add to draft'}</button>
      </div></div>`;
  }

  function show(index,restore) {
    cursor=index;
    const hit=hits[index];
    if (!hit) return;
    const {key,name,description,typeName,defaultNix,example,source,control}=hit;
    const current=valueAt(view.options,key), local=isLocal(key);
    const parent=view.machine?valueAt(base.options,key):undefined;
    const origin=local?`Set on ${destination}`:
      current!==undefined?(view.machine?`Inherited from ${base.name}`:'Inherited from an included configuration'):'No declaration in this scope';
    const info=scope.value==='home'&&user.value?`Home Manager · ${user.value}`:scope.selectedOptions[0].textContent;
    for (const [i,button] of [...results.children].entries()) {
      button.setAttribute('aria-pressed',String(i===index));
      button.tabIndex=i===index?0:-1;
    }
    detail.innerHTML=`<small class="kicker">${esc(info)}</small>
      <h3>${esc(name)}</h3><span class="explorer-type">${esc(typeName)}</span>
      <p class="explorer-description" ${description.length>300?'tabindex="0"':''}>${esc(description||'No upstream description for this option.')}</p>
      <div class="explorer-origin">
        <span>${esc(origin)}</span>${current!==undefined?`<code>${esc(current)}</code>`:''}
        ${local&&parent!==undefined?`<small>Overrides ${esc(base.name)} · ${esc(parent)}</small>`:''}
      </div>
      ${editor(hit,current)}
      ${restore?.message?`<small class="explorer-feedback" role="status">${esc(restore.message)}</small>`:''}
      <dl>${meta('Catalog default',defaultNix||'Not documented') + meta('Example',example) + meta('Declared in',source)}</dl>`;
    const field=$('#explorer-value');
    if (field) {
      if (control.kind==='select') field.value=control.choices.includes(current??defaultNix)?current??defaultNix:'';
      else if (current!==undefined&&current!=='null') field.value=control.kind==='integer'?current:current.slice(1,-1).trim();
      else if (control.kind==='integer'&&/^-?\d+$/.test(defaultNix)) field.placeholder=defaultNix;
      if (control.nullable) $('#explorer-null').onchange=event=>{field.disabled=event.target.checked};
    }
    detail.scrollTop=restore?.detailTop||0;
    error.textContent='';
  }

  function showDirectory(restore) {
    results.innerHTML=hits.map(hit=>`<button data-group="${esc(hit.path)}">
      <span class="between"><strong>${esc(hit.title)}</strong>
        <span class="count">${hit.count.toLocaleString()} ${hit.count===1?'setting':'settings'}</span></span>
      ${hit.purpose?`<small>${esc(hit.purpose)}</small>`:''}
      <code>${esc(browse==='services'&&hit.enable||hit.path)}</code>
    </button>`).join('');
    results.scrollTop=restore?.scroll||0;
    const selected=hits.findIndex(hit=>hit.path===restore?.path);
    if (selected>=0) results.children[selected].focus({preventScroll:true});
  }

  function refresh(typing=false,restore) {
    const id=++generation;
    const directory=Boolean(browse&&!folder);
    const services=browse==='services';
    const label=services?'services':'groups';
    const prompt=folder?`Search within ${folder.path}`:!directory?'Search paths and descriptions':
      services?'Search services, tasks and paths':'Search groups and paths';
    input.placeholder=prompt;
    input.setAttribute('aria-label',directory||folder?prompt:'Search settings');
    $('#explorer-title').textContent=folder?.title||(directory?(services?'Browse services':'NixOS groups'):'Explore all settings');
    for (const item of dialog.querySelectorAll('[data-browse]')) {
      item.setAttribute('aria-pressed',String(browse===item.dataset.browse));
    }
    branch.hidden=!folder;
    if (folder) {
      $('#explorer-back span').textContent=`All ${label}`;
      $('.explorer-branch code').textContent=folder.path;
    }
    $('.explorer-body').classList.toggle('explorer-directory',directory);
    detail.hidden=directory;
    results.setAttribute('aria-label',directory?`Matching ${label}`:'Matching settings');
    clearTimeout(timer);
    hits=[];
    detail.replaceChildren();
    results.replaceChildren();
    pages.hidden=true;
    error.textContent='';
    user.hidden=scope.value!=='home';
    user.disabled=!accounts.length;
    status.textContent='Searching settings…';
    timer=setTimeout(async()=>{
      try {
        const result=await search({scope:directory?browse:scope.value,query:input.value,offset,
          module:folder?.path||'',field:user.hidden?'':user.value});
        if (id!==generation||!dialog.open) return;
        hits=result.hits;
        const amount=`${result.count.toLocaleString()} of ${result.total.toLocaleString()}`;
        const category=services?'service groups':'groups';
        status.textContent=directory?(result.count===result.total?
          `${result.total.toLocaleString()} ${category} · ${result.paths.toLocaleString()} settings`:
          `${amount} ${category}`):`${amount} settings`;
        if (!hits.length) {
          results.innerHTML=`<p>No matching ${directory?label:'settings'}. Try a shorter path or a keyword.</p>`;
          return;
        }
        pages.hidden=hits.length===result.count;
        prev.disabled=offset===0;
        next.disabled=offset+hits.length>=result.count;
        $('#explorer-page').textContent=`${offset+1}–${offset+hits.length}`;
        if (directory) return showDirectory(restore);
        results.innerHTML=hits.map(hit=>`<button data-option="${esc(hit.name)}" aria-controls="explorer-detail">
          <code>${esc(hit.name)}</code>
          <small>${valueAt(view.options,hit.key)!==undefined?(isLocal(hit.key)?'Local':'Inherited'):hit.control.reason?'Read only':esc(hit.typeName)}</small>
        </button>`).join('');
        show(Math.max(0,hits.findIndex(hit=>hit.key===restore?.key)),restore);
        results.scrollTop=restore?.scroll||0;
        if (restore?.message) ($('#explorer-value')||detail).focus({preventScroll:true});
      } catch (err) {
        if (id!==generation||!dialog.open) return;
        status.textContent='Search unavailable';
        error.textContent=err.message==='invalid'?'Try a shorter query with fewer words.':messages[err.message]||messages.catalog;
        results.innerHTML='<button id="explorer-retry" class="outline">Try again</button>';
      }
    },typing?140:0);
  }

  async function apply(inherit) {
    const field=$('#explorer-value'), hit=hits[cursor];
    if (!hit||!field||pending||!inherit&&!field.reportValidity()) return;
    const nullValue=$('#explorer-null')?.checked||false;
    const fields={field:hit.key,...(inherit?{}:{value:nullValue?'':field.value,nullValue})};
    const snapshot={scope:scope.value,user:user.value,key:hit.key,query:input.value,offset,browse,folder,
      scroll:results.scrollTop,detailTop:detail.scrollTop,message:inherit?'Setting removed from this scope.':'Draft updated. Review to save.'};
    pending=true;
    dialog.inert=true;
    error.textContent='';
    try {
      await change(inherit?'inherit-option':'set-option',fields,snapshot);
    } finally {
      pending=false;
      dialog.inert=false;
      if (dialog.open&&error.textContent) error.focus();
    }
  }

  function navigate(mode,selected,restore) {
    browse=mode;
    folder=selected;
    if (browse) scope.value='system';
    offset=restore?.offset||0;
    input.value=restore?.query||'';
    input.focus();
    refresh(false,restore);
  }
  scope.onchange=()=>{browse='';folder=undefined;offset=0;refresh()};
  user.onchange=()=>{offset=0;refresh()};
  input.oninput=()=>{offset=0;refresh(true)};
  dialog.onclick=event=>{
    event.stopPropagation();
    const button=event.target.closest('button');
    if (!button||pending||button.disabled) return;
    if (button.id==='explorer-close') return dialog.close();
    if (button.dataset.browse!==undefined) return navigate(button.dataset.browse);
    if (button.id==='explorer-back') return navigate(browse,undefined,folder);
    if (button.dataset.group) {
      const hit=hits[[...results.children].indexOf(button)];
      return navigate(browse,{path:hit.path,title:hit.title,query:input.value,offset,scroll:results.scrollTop});
    }
    if (button.id==='explorer-apply'||button.id==='explorer-inherit') return apply(button.id==='explorer-inherit');
    if (button.id==='explorer-retry') return refresh();
    if (button===prev||button===next) {
      offset+=button===prev?-20:20;
      input.focus();
      return refresh();
    }
    if (button.dataset.option) show([...results.children].indexOf(button));
  };
  dialog.onkeydown=event=>{
    if (pending||event.isComposing||event.ctrlKey||event.altKey||event.metaKey) return;
    // A search input otherwise consumes Escape to clear its text in Chromium.
    if (event.key==='Escape'&&event.target===input) {
      event.preventDefault();
      return dialog.close();
    }
    if (event.key==='/'&&!event.target.matches('input,select')) {
      event.preventDefault();
      input.focus();
      input.select();
    }
    if (!hits.length) return;
    if (browse&&!folder) {
      if (event.target===input&&event.key==='Enter') {
        event.preventDefault();
        results.firstElementChild.click();
      } else if (event.target===input&&event.key==='ArrowDown') {
        event.preventDefault();
        results.firstElementChild.focus();
      }
      return;
    }
    if (event.target!==input&&!event.target.dataset.option) return;
    if (event.key==='Enter') {
      event.preventDefault();
      ($('#explorer-value')||detail).focus();
    } else if (event.key==='ArrowDown'||event.key==='ArrowUp') {
      event.preventDefault();
      show(Math.max(0,Math.min(hits.length-1,cursor+(event.key==='ArrowDown'?1:-1))));
      const button=results.children[cursor];
      if (event.target!==input) button.focus();
      button.scrollIntoView({block:'nearest'});
    }
  };
  dialog.oncancel=event=>{if(pending)event.preventDefault()};
  dialog.onclose=()=>{clearTimeout(timer);dialog.remove()};
  if (state.key&&state.query===undefined) {
    const home=state.key.match(/^home-manager\.users\.([^.]+)\.(.+)$/);
    state={...state,scope:home?'home':'system',user:home?.[1],query:home?.[2]||state.key};
  }
  scope.value=browse?'system':state.scope||'system';
  if (state.user) user.value=state.user;
  input.value=state.query||'';
  app.append(dialog);
  dialog.showModal();
  refresh(false,state);
  return dialog;
}
