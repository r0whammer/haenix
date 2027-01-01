// DOM, SVG and authenticated transport for the Blood configuration editor.
// The worker owns module membership, values, validation, undo and publication.
const connectComposer = (() => {
const host = byId("composer");
const shadow = host.attachShadow({ mode: "open" });
const app = document.createElement("div");
app.id="library";
const sheet = document.createElement("link");
sheet.rel="stylesheet";
sheet.href="/composer.css";
shadow.append(sheet,app);
const $ = selector => app.querySelector(selector);
let data, index, selected, shared, view, mode, previousMode, previousView, positions, error, busy, folder, query;
let offline;
let machineScope='', zoom=1;
let personFocus='', peopleList=false;
let impactView;
let inspectEnabled=false, interactive=false, machineName='', machineTab='overview';
let terminal='command', launchId=0;
const launches=new Map();
window.haenixMoshResult=(id,started)=>launches.get(id)?.(started);
const readings=new Map();
const reading=name=>readings.get(name)||{state:'missing',settings:null,sample:null,history:[],pressure:'',message:''};
const levels=['Fleet','Composition','Details'];
const target = (c,name) => data.targets?.find(t=>t.machine===name && t.name===c.name);
const current = () => {
  const base=data.configs[index];
  return (base && machineScope && target(base,machineScope)) || base;
};
const members = c => c.parts.map(p=>p.id);
const targets = c => c.machine?[c.machine]:c.machines;
const problem = c => c.problem;
const visuals = {
  essentials:['sliders','violet'], jellyfin:['play','ocean'], caddy:['globe','teal'],
  ssh:['shell','violet'], containers:['box','ocean'], maintenance:['clock','gold'], sync:['sync','teal']
};
const tile = id => `<span class="tile ${visuals[id][1]}">${icon(visuals[id][0])}</span>`;
const label='Configuration';
const title = c => escapeText(c.name);
const moduleCount = c => c.parts.length+' setup'+(c.parts.length===1?'':'s');
const catalog = id => data.catalog.find(p=>p.id===id);
const part = id => current().parts.find(p=>p.id===id);
const messages = {
  storage:'This device could not save the library. Free up space and review again. Your draft is still open.',
  setup:'This setup preview expired. Preview again before applying.',
  catalog:"Could not load the pinned settings catalog. Restore the app’s offline assets.",
  option:"Check the value and the selected scope. Only the listed choices and bounded literals are accepted.",
  optionConflict:"This change conflicts with a declared setting. Remove the overlapping option in Settings first. Home Manager options need a managed user on every affected machine.",
  invalid:"Check your entry. Use unique configuration names of up to 48 letters, numbers, spaces, dots, dashes or underscores. A folder holds up to 32 configurations and 64 machines.",
  address:"Enter a hostname such as server.home.arpa, or a valid IP address. Leave out the username, port and protocol.",
  duplicateMachine:"This machine is already in this folder. Choose it in Assignments to change its configuration.",
  machineLimit:"This folder already has 64 machines.",
  tooLarge:"This change would exceed the 64 KiB limit for haenix.nix. Remove unused items or share repeated settings in a profile.",
  stale:"The draft or folder changed. Reopen the folder before saving. Your changes have not been written.",
  denied:"Saving needs write access and a fresh review.",
  unavailable:"Could not verify the file. Reopen the folder and check its contents."
};
const icons = {
  pencil:'<path d="m4 16 12-12 4 4L8 20H4zm10-10 4 4"/>',
  editor:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  matrix:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 10h18M10 3v18"/>',
  folder:'<path d="M3 6h6l2 2h10v11H3zM3 10h18"/>',
  home:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
  screen:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v4M8 21h8"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  preview:'<path d="M7 4v16l12-8z"/>',
  graph:'<circle cx="5" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="12" r="3"/><path d="M8 5h3v14H8m3-7h5"/>',
  code:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  server:'<rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/><path d="M7 7h1m-1 10h1"/>',
  sliders:'<path d="M3 6h8m4 0h6M3 12h3m4 0h11M3 18h11m4 0h3"/><circle cx="13" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  play:'<path d="m8 4 12 8-12 8z" fill="currentColor"/><path d="M4 6v12"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  shell:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  box:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M8 5l9 5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  sync:'<path d="M20 9A8 8 0 0 0 6 6l-3 3m0-6v6h6M4 15a8 8 0 0 0 14 3l3-3m0 6v-6h-6"/>',
  undo:'<path d="M4 4v6h6m-6 0a8 8 0 1 1 1 7"/>',
  redo:'<path d="M20 4v6h-6m6 0a8 8 0 1 0-1 7"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  add:'<path d="M5 12h14M12 5v14"/>',
  minus:'<path d="M5 12h14"/>',
  remove:'<path d="M5 12h14"/><circle cx="12" cy="12" r="9"/>',
  arrange:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="8.5" width="7" height="7" rx="1.5"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  shared:'<path d="M10 14a5 5 0 0 0 7 .1l3-3a5 5 0 1 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 1 0 7 7l2-2"/>',
  cancel:'<path d="m6 6 12 12M6 18 18 6"/>',
  warning:'<path d="M12 3 2 21h20zM12 9v5m0 3v.1"/>'
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const escapeText = str => String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function action(what,symbol,label,disabled=false) {
  return `<button class="square" data-act="${what}" aria-label="${label}" title="${label}" ${disabled?'disabled':''}>${icon(symbol)}</button>`;
}

function rootCard(c) {
  const n = members(c).length;
  return `<button class="node root teal" data-node="root" aria-pressed="${selected==='root'}" aria-label="Inspect ${title(c)}">
    <span class="socket"></span>
    <span class="row kicker">${icon('layers')}${label}</span>
    <b class="clip">${title(c)}</b><small>${n} setup${n===1?'':'s'}</small>
    <span class="row machines" title="${targets(c).join(', ')}">${icon('server')}<span class="clip">${targets(c).join(' · ')||'Unassigned'}</span></span>
  </button>`;
}

function card(c,id) {
  const item=part(id), m=catalog(id), bad=id==='caddy' && c.problem;
  const corner=bad?icon('warning'):item.sharedBy.length>1?icon('shared'):'';
  return `<button class="node ${visuals[id][1]}${bad?' bad':''}" data-node="${id}" aria-pressed="${selected===id}"
    title="Used by ${escapeText(item.sharedBy.join(', '))}" aria-label="Edit ${m.name}">
    ${tile(id)}<span class="clip">${m.name}<small class="clip">${escapeText(item.summary)}</small></span>
    <span class="corner">${corner}</span><span class="socket"></span>
  </button>`;
}
const compact = () => $('.canvas').clientWidth<435;
function canvas(c) {
  const list = members(c);
  return `<section class="canvas" aria-label="Setup canvas">
    <div class="canvasHead between">
      <span class="row"><span class="kicker">Setups</span><span class="count">${list.length}</span></span>
      <button data-act="arrange" title="Restore automatic layout">${icon('arrange')}Auto arrange</button>
    </div>
    <div class="board">
      <svg aria-hidden="true" class="links"></svg>
      ${c.proxy && !problem(c)?'<button class="edgeLabel" data-route="caddy" title="Edit the Caddy destination" aria-label="Caddy proxies to Jellyfin, edit destination">Proxies to</button>':''}
      ${list.map(id=>card(c,id)).join('')}
      ${list.length?'':machineScope?'<button class="empty" data-act="base">Edit configuration to add setups</button>':'<button class="empty" data-act="find">+ Add your first setup</button>'}
      ${rootCard(c)}
    </div>
  </section>`;
}
function issue() {
  return `<div class="info problem" role="status"><strong>${icon('warning')} Caddy needs Jellyfin</strong>
    Add Jellyfin to the configuration or choose a static page in Caddy.
    ${machineScope?'<button data-act="base" class="smallbtn">Edit configuration</button>':
      `<button data-add="jellyfin" class="smallbtn">${icon('add')}Add Jellyfin</button>`}</div>`;
}

function mast() {
  const pages = [['editor','Editor','editor'],['map','Map','graph'],['assignments','Assignments','matrix']];
  return `<header class="mast">
    <div class="identity row">${icon('folder')}<span class="clip">${escapeText(folder)}</span></div>
    <nav class="tabbar" aria-label="Main views">${pages.map(([key,name,glyph])=>`
      <button data-view="${key}" aria-pressed="${view===key}">${icon(glyph)}${name}</button>`).join('')}</nav>
    <div class="tools">${action('undo','undo','Undo',!data.undo)}${action('redo','redo','Redo',!data.redo)}
      <button class="primary" data-act="review">${view==='review'?'Close review'+icon('cancel'):'Review'+icon(data.blocked?'warning':'arrow')}</button>
    </div>
  </header>`;
}

function named(act,text) {
  return `<button data-act="${act}" class="item create">${icon('add')}${text}</button>`;
}
function shelf() {
  return `<aside class="shelf">
    ${offline?`<div class="mobilePicker">
      <select id="mobile-config" aria-label="Configuration">${data.configs.map((c,i)=>
        `<option value="${i}" ${i===index?'selected':''}>${title(c)}</option>`).join('')}</select>
      ${action('new','add','New configuration')}
    </div>`:''}
    <div class="kicker">Configurations</div>
    <div class="pages">
      ${data.configs.map((c,i)=>`<button class="item" data-open="${i}" aria-pressed="${view!=='machine'&&i===index}" title="${title(c)}">
        ${icon('layers')}<span class="clip">${title(c)}</span><span class="qty">${c.problem?icon('warning'):c.machines.length}</span></button>`).join('')}
      ${named('new','New configuration')}
    </div>
    <button class="item setup-market" data-act="setups" title="Browse and share setups for a configuration">${icon('box')}Marketplace</button>
    <div class="hostButtons"><div class="kicker">Machines</div>
      ${data.machines.map((m,i)=>`<button class="item" data-host="${i}" aria-pressed="${view==='machine'&&m.name===machineName}" title="${escapeText(m.name)} · ${escapeText(m.config||'Unassigned')}">
        ${icon('server')}<span class="clip">${escapeText(m.name)}</span>${machineBadge(reading(m.name))}</button>`).join('')||'<small>None registered</small>'}
      ${named('register','Add machine')}
    </div>
  </aside>`;
}
function scopePicker() {
  const base=data.configs[index];
  return `<label class="scoping"><span class="kicker">Edit scope</span>
    <select id="scope" aria-label="Edit scope">
      <option value="">Configuration · all machines</option>
      ${base.machines.map(name=>`<option value="${escapeText(name)}" ${machineScope===name?'selected':''}>
        ${escapeText(name)} only${target(base,name)?.hasOverrides?' · edited':''}</option>`).join('')}
    </select></label>`;
}
function editorHeader(c) {
  return `<header class="doc">
    <div class="between docHead">
      <div class="heading">
        <div class="row path">Configuration ${data.dirty?'<span class="draft">Draft</span>':''}</div>
        ${machineScope?`<h2 class="rename">${title(c)}</h2>`:`<button class="rename" data-act="rename" title="Rename configuration">${title(c)}${icon('pencil')}</button>`}
        <div class="sub">${machineScope?'Editing '+escapeText(machineScope)+' only':c.machines.length?'Assigned to '+c.machines.join(' · '):'No machines assigned'}</div>
      </div>
      ${scopePicker()}
      <button class="outline" data-act="preview">${mode==='preview'?icon('editor')+'Edit':icon('preview')+'Preview'}</button>
    </div>
    <nav class="tabs" aria-label="Editor tabs">${[['overview','Overview'],['graph','Compose'],['services','Services'],['network','Network'],['settings','All settings'],['users','Users'],['profiles','Home profiles'],['packages','Packages'],['nix','View Nix'],['assign','Assign']].map(([key,name])=>
      `<button data-tab="${key}" aria-pressed="${mode===key||(key==='overview'&&['storage','hardware','security','desktop','containers','system'].includes(mode))}">${name}${key==='graph'&&c.problem?icon('warning'):''}</button>`).join('')}
    </nav>
  </header>`;
}
function choices(filter=query) {
  const purpose={essentials:'Time zone and Git',jellyfin:'Media server',caddy:'Web server and reverse proxy',
    ssh:'Remote access with SSH keys',containers:'Podman or Docker',maintenance:'Optimise the Nix store',sync:'Sync files with Syncthing'};
  const term=filter.trim().toLowerCase();
  const cards=data.catalog.filter(m=>(m.name+' '+purpose[m.id]).toLowerCase().includes(term));
  return cards.map(m=>{
    const existing=part(m.id), verb=existing?'Edit':'Add';
    const source=existing&&!existing.local?'From '+existing.origins.join(' + '):existing?'Included · Edit':purpose[m.id];
    return `<button data-${existing?'pick':'add'}="${m.id}" draggable="${!existing&&view==='editor'}" class="libraryItem ${visuals[m.id][1]}"
      aria-label="${verb} ${m.name}${existing?' setup':''}">${tile(m.id)}<span>${m.name}<small>${escapeText(source)}</small></span>${icon(existing?'pencil':'add')}</button>`;
  }).join('')+(term?`<button class="libraryItem" data-find="package">${icon('box')}<span>Find package<small>Install for everyone</small></span></button>
    <button class="libraryItem" data-find="setting">${icon('sliders')}<span>Find setting<small>Individual options</small></span></button>
    <button class="libraryItem" data-find="service">${icon('globe')}<span>Find service<small>Configure a service</small></span></button>`:'');
}
function library() {
  return `<section class="tray" aria-label="Find and add">
    <div class="trayTitle"><div><h3>Find &amp; add</h3><small>Haenix setups group related settings. Combine several, once each.</small></div>
      <input class="find" type="search" aria-label="Find setups, packages or settings" placeholder="Search by task or name" value="${escapeText(query)}">
    </div><div class="modules">${choices()}</div></section>`;
}
function layerSource(name, node=false) {
  const source=data.configs.find(c=>c.name===name), text=title(source);
  const label=`Open ${text} in configuration scope`;
  return `<div class="layerSource${node?' layerNode':''}">
    <button data-open-layer="${text}" title="${label}" aria-label="${label}"
      ${node?`class="mapNode violet" data-source="layer:${text}"`:''}>
      ${icon('layers')}<span>${text}${node?`<small>${moduleCount(source)} · ${source.users.length} users · ${source.systemPackages.length} packages</small>`:''}</span>
    </button>
    ${machineScope?'':`<button data-exclude-layer="${text}" aria-label="Stop including ${text}" title="Stop including ${text}">${icon('cancel')}</button>`}
  </div>`;
}
function layerBar(c, map=false) {
  if (data.configs.length===1 || (machineScope && !c.includes.length)) return '';
  const choices=data.configs.filter(x=>x.name!==c.name&&!c.includes.includes(x.name));
  const links=map?'':c.includes.map(name=>layerSource(name)).join('');
  return `<section class="layers" aria-label="Included configurations">
    <div class="layerList">
      <span class="kicker">${machineScope?'Included by '+title(c):'Include configurations'}</span>
      ${links}
      ${machineScope?`<button class="smallbtn" data-act="base">Edit configuration ${icon('arrow')}</button>`:
        choices.length?`<div class="layerPicker">
          <select id="layer-source" aria-label="Configuration to include">
            ${choices.map(x=>`<option value="${title(x)}">${title(x)} · ${moduleCount(x)}${x.users.length?' · '+x.users.length+' users':''}</option>`).join('')}
          </select>
          <button id="include-layer" class="outline">${icon('add')}Include</button>
        </div>`:'<small>All other configurations included</small>'}
    </div>
    ${!machineScope?`<small>Includes follow changes to setups, settings, users and packages. Machine overrides stay separate.</small>`:''}
    ${c.includedBy.length?`<small>Used by ${escapeText(c.includedBy.join(' · '))}</small>`:''}
  </section>`;
}
function changeLayer(action, value) {
  if (machineScope) return;
  return requestChange(action,{value},()=>{
    positions={};
    shared=false;
    selected='root';
    if (view==='map') zoom=1;
  });
}
function fieldControl(control) {
  const currentValue=shared?control.shared:control.value;
  const layered=current().includes.length>0;
  const source=escapeText(control.origin);
  return `<div class="field">
    <div class="between"><label for="opt-${control.key}">${control.label}</label>
      ${!shared&&control.local&&!control.conflict?`<button class="smallbtn" data-inherit="${control.key}">Inherit</button>`:''}
      ${layered&&!shared&&!control.local&&!machineScope?`<button class="smallbtn" data-pin="${control.key}" title="Keep this value even if sources change">Pin here</button>`:''}</div>
    <select data-field="${control.key}" id="opt-${control.key}">${control.choices.map(v=>
      `<option ${currentValue===v?'selected':''}>${escapeText(v)}</option>`).join('')}</select>
    ${shared?`<small>Effective · ${escapeText(control.value)} from ${source}</small>`:
      control.conflict?'<small class="override">Pinned here because included values disagree. Align the sources before inheriting.</small>':
      control.local?`<small>${machineScope?'Configuration':layered?'Inherited value':'Shared value'} · ${escapeText(control.inherited)}</small>`:
      layered?`<small class="layerOrigin">From ${source}</small>`:''}
    ${shared&&!machineScope?impactBadge(data.reach,'field',control.key,escapeText):''}
  </div>`;
}
function inspector(c) {
  const item=part(selected);
  if (!item) return `<aside class="inspector">
    <div class="row top"><span class="tile teal">${icon('layers')}</span><h2>${title(c)}</h2></div>
    <div><h3>Included setups</h3>
    ${c.parts.map(p=>`<button data-pick="${p.id}" class="jump">${tile(p.id)}${catalog(p.id).name}${icon('arrow')}</button>`).join('')||
    (machineScope?'<small>Edit the configuration to add setups.</small>':'<small>Add a setup below or reuse another configuration. Create a second configuration to combine them.</small>')}</div>
    ${c.problem?issue():''}
    <button class="outline" data-tab="assign">Assign machines ${icon('arrow')}</button>
  </aside>`;
  return `<aside class="inspector" aria-label="Setup settings">
    <div class="row top">${tile(item.id)}<div><h2>${catalog(item.id).name}</h2><small>${escapeText(item.summary)}</small></div></div>
    ${c.includes.length?`<small class="layerOrigin">Setup from ${escapeText(item.origins.join(' + '))}</small>`:''}
    ${machineScope?`<div class="scopeblock"><span class="kicker">${escapeText(machineScope)} only</span>
      <small>Inherits from ${title(c)}. Changes here affect only this machine.</small></div>`:
    `<div class="scopeblock"><span class="kicker">Edit scope</span><div class="scope">
      <button data-scope="local" aria-pressed="${!shared}">${c.includedBy.length?'This config':'Only here'}</button>
      <button data-scope="shared" aria-pressed="${shared}">Shared · ${item.sharedBy.length}</button></div>
      <small>${shared?'Used by '+escapeText(item.sharedBy.join(', '))+'. Local overrides stay in place.':
        c.includedBy.length?'Also included in '+escapeText(c.includedBy.join(', '))+'.':'Edits apply only to '+title(c)+'.'}</small></div>`}
    ${item.fields.map(fieldControl).join('')}
    ${c.problem?issue():c.proxy&&['caddy','jellyfin'].includes(selected)?
      `<button class="relation" data-pick="${selected==='caddy'?'jellyfin':'caddy'}">${icon('globe')}Caddy ${icon('arrow')} Jellyfin</button>`:''}
    ${machineScope?'':item.local?`<button class="remove" data-act="remove">${icon('remove')}${item.origins.length>1?'Inherit setup':'Remove setup'}</button>`:
      `<button class="outline" data-keep="${item.id}" title="Keep the setup when you stop including its source">${icon('add')}Keep setup here</button>`}
  </aside>`;
}
function settingsView(c) {
  return `<section class="details">${c.problem?issue():''}
    <button class="explorer-launch" data-act="explore">
      <span class="tile ocean">${icon('sliders')}</span><span>Explore all settings
      <small>NixOS and Home Manager · ${c.options.length} declared here or inherited</small></span>${icon('arrow')}
    </button>
    <div class="inv-links">
      <button class="outline" data-catalog="groups">${icon('layers')}Browse option groups</button>
      <button class="outline" data-catalog="services">${icon('globe')}Browse services</button>
    </div>
    ${explorerSummary(c,escapeText)}
    <h3>Haenix setups</h3>
    ${data.catalog.map(m=>`<div class="rowLine between">
      <button class="rowLink" data-pick="${m.id}" ${part(m.id)?'':'disabled'}>${tile(m.id)}
      <span>${m.name}<small>${part(m.id)?escapeText(part(m.id).summary):'Not included'}</small></span></button>
      ${machineScope?'':part(m.id)&&!part(m.id).local?`<small>From ${escapeText(part(m.id).origins.join(' + '))}</small>`:
        `<button role="switch" class="toggle" aria-label="${m.name}" aria-checked="${!!part(m.id)}" data-membership="${m.id}"></button>`}
    </div>`).join('')}
  </section>`;
}
function openAccount(name,homeTab,editing) {
  const {choices,profiles,copies,starters,people,savedPeople}=data;
  const change=(action,fields,done)=>requestChange(action,fields,()=>{
    if(fields.account)personFocus=fields.account.name;
    done();
  });
  showComposerAccount({app,view:current(),choices,profiles,copies,starters,people,savedPeople,requestChange:change,escapeText,icon},name,homeTab,editing);
}
function catalogSearch(action) {
  const key=session;
  return async fields=>{
    const request={action,revision:data.revision,config:index,...(action==='explore'?{machine:machineScope}:{}),...fields};
    if(offline) {
      const result=await offline(request);
      if(result.error)throw new Error(result.error);
      return result;
    }
    const response=await fetch('/api/compose',{
      method:'POST', mode:'same-origin', redirect:'error', credentials:'omit',cache:'no-store',
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify(request),
      signal:AbortSignal.timeout(15000)
    });
    if(!response.ok||key!==session)throw new Error('unavailable');
    const result=await response.json();
    if(result.error)throw new Error(result.error);
    return result;
  };
}
async function browseSetups() {
  if(view==='machine'||machineScope){
    const config=view==='machine'?data.machines.find(m=>m.name===machineName)?.config:data.configs[index].name;
    if(!config)return report('Open a configuration first. Setups apply to a configuration and its assigned machines.');
    const next=data.configs.findIndex(c=>c.name===config);
    if(next<0||!await confirmChoice('Open Marketplace for '+config+'?',
        ['Setups change the shared configuration. All machines assigned to it inherit those changes.'],'Open Marketplace'))return;
    openConfig(next);
    drawEditor();
  }
  openSetups();
}
function openSetups(state) {
  showComposerSetups({app,view:data.configs[index],search:catalogSearch('setups'),requestChange,
    fileAccess:!offline,reopen:openSetups,escapeText,icon,messages},state);
}
function openExplorer(state) {
  const key=session, search=catalogSearch('explore');
  async function change(action,fields,snapshot) {
    let done=false;
    await requestChange(action,{...fields,machine:machineScope},()=>{done=true;dialog.close()});
    if(done&&key===session)openExplorer(snapshot);
  }
  const dialog=showExplorer({app,view:current(),base:data.configs[index],search,change,escapeText,icon,messages},state);
}
async function searchPackages(query,offset) {
  if(offline) {
    const result=await offline({action:'packages',query,offset});
    if(result.error||result.code)throw new Error('Search unavailable');
    return result;
  }
  const key=session;
  const response=await fetch('/api/packages',{
    method:'POST', mode:'same-origin', redirect:'error', credentials:'omit',cache:'no-store',
    headers:{Authorization:'Bearer '+key,'X-Haenix-Packages':headerJSON({query,offset})},
    signal:AbortSignal.timeout(15000)
  });
  if(!response.ok||key!==session)throw new Error('Search unavailable');
  const result=await response.json();
  if(result.code)throw new Error(result.code);
  return result;
}
function openPackages(destination,state) {
  const {profiles,choices,stars:saved,frequent}=data;
  async function change(action,fields,done) {
    if(fields.field?.startsWith('user:')) {
      const login=fields.field.slice(5);
      if(inheritsAccount(login)){
        if(!await confirmChoice('Override '+login+' on '+(machineScope||current().name)+'?', [overrideNote()], 'Override account'))return;
        fields.replaceInherited=true;
      }
    }
    let reopen;
    await requestChange(action,fields,()=>{
      reopen=picker.snapshot();
      picker.close();
      done?.();
    });
    if(reopen&&session)openPackages(reopen.target,reopen);
  }
  const picker=showComposerPackages({app,view:current(),profiles,choices,saved,frequent,requestChange:change,searchPackages,escapeText,icon},destination,state);
}
function inheritsAccount(login) {
  return !current().localUsers.includes(login) && current().inheritedUsers.includes(login);
}
function overrideNote() {
  return 'This creates a full account override on '+(machineScope||current().name)+'. Its role, groups and home settings will stop following the source, including later changes to admin access.';
}
async function changeLink(login,i) {
  const c=current(), user=c.users.find(u=>u.name===login);
  const p=data.profiles[i].home, linked=user.links.includes(p.name);
  const inherited=inheritsAccount(login);
  const note=[];
  if(inherited)note.push(overrideNote());
  if(!user.home)note.push('This enables Home Manager for '+login+'.');
  if(linked){
    const kept=p.packages.filter(item=>user.personalPackages.includes(item)||data.profiles.some(x=>
      x.home.name!==p.name&&user.links.includes(x.home.name)&&x.home.packages.includes(item)));
    const removed=p.packages.filter(item=>!kept.includes(item));
    if(removed.length)note.push('Removed from this home · '+removed.join(', '));
    if(kept.length)note.push('Kept through other sources · '+kept.join(', '));
    note.push('Other settings supplied only by this profile will also be removed.');
  }
  const verb=linked?'Unlink':'Link';
  if(note.length&&!await confirmChoice(verb+' '+p.name+(linked?' from ':' to ')+login+'?',note,verb+' profile'))return;
  return requestChange('link',{field:'user:'+login,value:p.name,machine:machineScope,replaceInherited:inherited},()=>{personFocus=login});
}
async function resolveVariable(d) {
  const inherited=inheritsAccount(d.for);
  if(inherited&&!await confirmChoice('Override '+d.for+' on '+(machineScope||current().name)+'?', [overrideNote()], 'Override account'))return;
  return requestChange('resolve-variable',{field:'user:'+d.for,module:d.resolve,value:d.value,machine:machineScope,replaceInherited:inherited});
}
function confirmChoice(title,note,label) {
  const dialog=document.createElement('dialog');
  dialog.className='dialog';
  dialog.innerHTML=`<form method="dialog"><h2>${escapeText(title)}</h2>
    ${note.map(n=>`<p>${escapeText(n)}</p>`).join('')}<div class="between"><button value="cancel" autofocus>Cancel</button>
    <button value="apply" class="primary" data-confirm-link>${escapeText(label)}</button></div></form>`;
  dialog.onclick=ev=>ev.stopPropagation();
  return new Promise(resolve=>{
    dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='apply')};
    app.append(dialog);
    dialog.showModal();
  });
}
function userRows(c) {
  return c.users.map(u=>{
    const name=escapeText(u.name);
    const origin=machineScope?(c.localUsers.includes(u.name)?(c.inheritedUsers.includes(u.name)?'Overridden':'Machine only'):'Inherited'):
      c.includes.length?'From '+u.origin:'';
    return `<div class="between rowLine userRow">
      <button class="rowLink" data-account="${name}">
        <span class="tile ocean avatar" aria-hidden="true">${name.slice(0,2).toUpperCase()}</span>
        <span>${name}${u.full?' · '+escapeText(u.full):''}
          <small>${[u.role==='admin'?'Admin (wheel)':'Member',u.shell,...u.groups,origin].filter(Boolean).map(escapeText).join(' · ')}</small></span>
      </button>
      ${u.home?`<button class="profileLink" data-home="${name}">${icon('home')}${u.links.length?'Linked · '+escapeText(u.links.join(' + ')):'Home Manager'}${icon('arrow')}</button>`:'<small>Account only</small>'}
    </div>`;
  }).join('');
}
function usersView(c) {
  return composerPeople({c,profiles:data.profiles,reach:data.reach,focus:personFocus,list:peopleList,profileMode:mode==='profiles',icon,escapeText});
}
function previewView(c) {
  return `<section class="details preview">
    ${offline?'<p class="info">Offline preview · Use the desktop app to evaluate Nix or run a VM.</p>':'<div id="deployment-preview"></div>'}
    <h3>Proposed settings</h3>
    ${explorerSummary(c,escapeText)}
    ${c.systemPackages.length?`<p>System packages · ${escapeText(c.systemPackages.join(', '))}</p>`:''}
    <small>Declared by the library. Hardware and other NixOS modules may change the result.</small>
    ${c.problem?issue():''}
    ${c.parts.map(p=>`<div class="rowLine"><button data-pick="${p.id}">${tile(p.id)}${catalog(p.id).name}</button>
      ${p.fields.map(f=>`<div class="between"><span>${f.label}</span><b>${escapeText(f.value)} · ${escapeText(f.origin)}</b></div>`).join('')}</div>`).join('')||'<p>No setups included.</p>'}
    ${c.users.length?'<h3>Users</h3>'+userRows(c):''}
  </section>`;
}
function assignView(c) {
  return `<section class="details">
    <h3>Assign ${title(c)}</h3><p class="sub">Each machine can use one configuration. Assigning it here replaces any previous assignment.</p>
    ${data.machines.map((m,i)=>`<div class="between rowLine">
      <div>${m.name}<small>${escapeText(m.config||'Unassigned')}</small></div>
      <button role="switch" class="toggle" aria-label="Assign ${m.name}" data-assign="${i}" aria-checked="${m.config===c.name}"></button>
    </div>`).join('')}
    ${named('register','Add machine')}
  </section>`;
}
function sourceView() {
  return `<section class="source"><h3>haenix.nix</h3><small>Proposed Nix library for the whole folder</small>
    <pre>${escapeText(data.source)}</pre></section>`;
}
function inventoryView(c,page=mode) {
  return renderInventory({page,view:c,targets:targets(c).map(name=>target(c,name)).filter(Boolean),
    reading,revision:data.revision,icon,escapeText,tile,issue});
}
function editorView(c) {
  const tabs={users:usersView,profiles:usersView,nix:sourceView,settings:settingsView,preview:previewView,assign:assignView};
  return `<div class="editor">${shelf()}<div class="document">${editorHeader(c)}
    ${mode==='graph'?`${layerBar(c)}<div class="work">${canvas(c)}${inspector(c)}</div>${machineScope?'':library()}`:(tabs[mode]||inventoryView)(c)}
    </div></div>`;
}
function tally(c) {
  const users=c.users||[], homes=users.filter(u=>u.home).length;
  return `${moduleCount(c)} · ${users.length} account${users.length===1?'':'s'} · ${homes} managed home${homes===1?'':'s'}`;
}
function exposure(c) {
  if (!c?.exposure) return '<small>Firewall data unavailable</small>';
  if (c.options.length) return `<span class="exposure">${c.exposure.length?'Requested · '+escapeText(c.exposure.join(' · '))+' · ':''}Check additional settings for firewall changes</span>`;
  return `<span class="exposure">${c.exposure.length?'Requested · '+escapeText(c.exposure.join(' · ')):'No firewall openings declared'}</span>`;
}
function configCard(c,i) {
  return `<button class="mapNode bundle ocean" data-config="${i}" aria-pressed="${i===index&&!machineScope}">
    <span class="tile">${icon('layers')}</span><span class="kicker">Configuration</span>
    <b>${title(c)}</b><span class="tally">${tally(c)}</span>
    ${c.includes.length?`<small>Includes ${escapeText(c.includes.join(' + '))}</small>`:''}
    ${c.problem?'<small class="warn">Caddy needs Jellyfin</small>':''}
    ${!targets(c).length?exposure(c):''}
    <span class="row">${!zoom?'Explore modules':machineScope?'Edit configuration':'Open editor'}${icon('arrow')}</span>
  </button>`;
}
function machineCards(c,i) {
  return c.machines.map(name=>{
    const t=target(c,name), active=machineScope===name;
    return `<button class="mapNode machine ocean" data-machine="${escapeText(name)}" data-group="${i}" aria-pressed="${active}">
      <span class="row"><span class="tile">${icon('server')}</span><b>${escapeText(name)}</b></span>
      ${machineBadge(reading(name))}
      ${active?'<span class="draft">Editing</span>':''}
      ${!zoom&&t?`<span>${t.parts.map(p=>catalog(p.id).name).join(' · ')||'No modules'}</span>
        <small>${tally(t)}</small>${t.destination?`<small>${escapeText(t.site)} → ${escapeText(t.destination)}</small>`:''}`:''}
      ${exposure(t)}
      ${t?.problem?'<small class="warn">Caddy needs Jellyfin</small>':''}
      ${t?.hasOverrides?'<small class="override">Machine overrides</small>':''}
    </button>`;
  }).join('')||'<button class="outline" data-view="assignments">Assign machines</button>';
}
function fleetMap() {
  const free=data.machines.filter(m=>!m.config);
  return `<div class="topology fleet"><svg aria-hidden="true" class="links"></svg>
    ${data.configs.map((c,i)=>`${configCard(c,i)}<div class="mapGroup">${machineCards(c,i)}</div>`).join('')}
    ${free.length?`<span class="kicker">Unassigned</span><div class="mapGroup">${free.map(m=>
      `<button class="mapNode" data-view="assignments">${icon('server')}${escapeText(m.name)}</button>`).join('')}</div>`:''}
  </div>`;
}
function mapModule(p) {
  const local=machineScope && p.fields.some(f=>f.local);
  return `<button class="mapNode ${visuals[p.id][1]}" data-source="${p.id}" data-jump="${p.id}" aria-pressed="${selected===p.id}">
    ${tile(p.id)}<span>${catalog(p.id).name}<small>${escapeText(p.id==='caddy'?current().site:p.summary)}</small>
    ${current().includes.length?`<small class="layerOrigin">From ${escapeText(p.origins.join(' + '))}</small>`:''}
    ${local?'<small class="override">Machine override</small>':''}</span>
  </button>`;
}
function connection(c) {
  return `<div class="connection ${c.problem?'unresolved':''}">
    ${mapModule(part('caddy'))}
    <span class="direction">${c.proxy?'Proxies to':'Serves'}</span>
    ${c.problem?'<span class="missing">Missing Jellyfin</span>':c.proxy?mapModule(part('jellyfin')):
      `<button class="mapNode" data-pick="caddy">${icon('code')}${escapeText(c.destination)}</button>`}
  </div>`;
}
function accountCards(c) {
  if (!c.users?.length) return '';
  return `<span class="kicker">Users</span>${c.users.map(u=>{
    const name=escapeText(u.name);
    return `<div class="accountBranch">
      <button class="mapNode ocean" data-source="user:${name}" data-account="${name}">
        <span class="tile avatar" aria-hidden="true">${escapeText(u.name.slice(0,2).toUpperCase())}</span>
        <span>${name}<small>${escapeText(u.role)} · ${escapeText(u.shell)}</small>
        ${c.includes.length?`<small class="layerOrigin">From ${escapeText(u.origin)}</small>`:''}
        ${c.machine&&c.localUsers.includes(u.name)?`<small class="override">${c.inheritedUsers.includes(u.name)?'Machine override':'Machine only'}</small>`:''}</span>
      </button>
      ${u.home?`<button class="homeLink violet" data-home="${name}" aria-label="Home Manager for ${name}">${icon('home')}Home Manager</button>`:
        '<span class="homeLink">Account only</span>'}
    </div>`;
  }).join('')}`;
}
function compositionMap(c) {
  const modules=c.parts.filter(p=>p.id!=='jellyfin'||!c.proxy);
  return `<div class="topology composition"><svg aria-hidden="true" class="links"></svg>
    <div class="mapGroup sources">
      ${c.includes.length?`<span class="kicker">Configurations</span>${c.includes.map(name=>layerSource(name,true)).join('')}`:''}
      <span class="kicker">Setups</span>
      ${modules.map(p=>p.id==='caddy'?connection(c):mapModule(p)).join('')||'<small>No modules included</small>'}
      ${!c.destination?'<small>Add Caddy to the configuration to show a service route.</small>':''}
      ${accountCards(c)}
    </div>
    ${configCard(c,index)}
    <div class="mapGroup targets"><span class="kicker">Machines</span>${machineCards(data.configs[index],index)}</div>
  </div>`;
}
function detailMap(c) {
  const linked=selected==='caddy'||(selected==='jellyfin'&&c.proxy);
  const others=c.parts.filter(p=>p.id!==selected&&!(linked&&c.proxy&&['caddy','jellyfin'].includes(p.id)));
  return `<div class="detailMap">
    <div class="mapGroup detailsPane">
      <button class="smallbtn" data-act="back-to-map">← ${title(c)}</button>
      <span class="kicker">${machineScope?'Editing '+escapeText(machineScope):'Configuration'}</span>
      ${linked?connection(c):part(selected)?mapModule(part(selected)):''}
      ${others.length?`<span class="kicker">Other setups</span><div class="row">
        ${others.map(p=>`<button class="outline" data-jump="${p.id}">${catalog(p.id).name}</button>`).join('')}</div>`:''}
      ${accountCards(c)}
      <span class="kicker">Applies to</span>
      <div class="row">${targets(c).map(name=>
        `<button class="outline" data-machine="${escapeText(name)}" data-group="${index}">${icon('server')}${escapeText(name)}</button>`).join('')||'<small>Unassigned</small>'}</div>
      ${exposure(c)}
    </div>${inspector(c)}
  </div>`;
}
function mapView() {
  const c=current(), base=data.configs[index];
  return `<section class="atlas" aria-label="Machine map">
    <div class="between mapHead">${!zoom?'<div><h2>Machine map</h2><small>Declared services and firewall openings</small></div>':
      `<div class="heading"><select id="config" aria-label="Configuration">${data.configs.map((item,i)=>
        `<option value="${i}" ${i===index?'selected':''}>${title(item)}</option>`).join('')}</select>
        <small>${base.machines.length?'Assigned to '+escapeText(base.machines.join(' · ')):'No machines assigned'}</small></div>
        ${scopePicker()}`}</div>
    <div class="between mapBar">
      <nav class="tabbar zoom" aria-label="Map zoom">
        ${action('zoom-out','minus','Zoom out',!zoom)}
        ${levels.map((level,i)=>`<button data-zoom="${level.toLowerCase()}" aria-pressed="${zoom===i}">${level}</button>`).join('')}
        ${action('zoom-in','add','Zoom in',zoom===2)}
      </nav>
      ${!zoom?`<button data-view="assignments">Edit assignments ${icon('arrow')}</button>`:
        `<div class="row">${machineScope?`<button data-host="${data.machines.findIndex(m=>m.name===machineScope)}">${icon('server')}Machine details</button>`:''}
          <button data-tab="network">${icon('globe')}Network map</button>
          <button data-tab="nix">${icon('code')}View Nix</button></div>`}
    </div>
    ${zoom===1?layerBar(c,true):''}
    ${[fleetMap,compositionMap,detailMap][zoom](c)}
    ${zoom?`<div class="between mapActions"><span class="kicker">Add to ${escapeText(machineScope||c.name)}</span>
      <div class="row"><button class="outline" data-act="add-user">${icon('add')}Add user</button>
        ${machineScope?'':`<button class="outline" data-act="add-module" aria-controls="map-modules" aria-expanded="false">${icon('add')}Add setup</button>`}</div></div>
      ${machineScope?'':'<div id="map-modules" hidden></div>'}`:''}
    <small class="mapNote">Firewall openings come from this draft. SSH checks do not test service reachability.</small>
  </section>`;
}
function drawMap() {
  const svg=$('.topology .links');
  if (!svg) return;
  const box=svg.getBoundingClientRect(), paths=[];
  function connect(from,to,tone,start=.5,end=.5) {
    const a=from.getBoundingClientRect(), b=to.getBoundingClientRect();
    const x=a.right-box.left, y=a.top-box.top+a.height*start;
    const u=b.left-box.left, v=b.top-box.top+b.height*end;
    const mid=(x+u)/2;
    // On narrow screens the targets sit below the configuration.
    const line=x<=u ? `M${x} ${y} C${mid} ${y} ${mid} ${v} ${u} ${v}` :
      `M${a.left-box.left+a.width/2} ${a.bottom-box.top} v12 H${u-12} V${v} H${u}`;
    paths.push(`<path class="${tone} live" d="${line}"/>`);
  }
  const sources=app.querySelectorAll('.topology [data-source]');
  for (const root of app.querySelectorAll('.topology [data-config]')) {
    const machines=app.querySelectorAll(`.topology [data-group="${root.dataset.config}"]`);
    sources.forEach((el,i)=>connect(el,root,el.dataset.openLayer?'violet':visuals[el.dataset.source]?.[1]||'ocean',.5,(i+1)/(sources.length+1)));
    machines.forEach((el,i)=>connect(root,el,machineScope&&el.dataset.machine!==machineScope?'muted':'ocean',(i+1)/(machines.length+1)));
  }
  svg.innerHTML=paths.join('');
}
function assignments() {
  return `<section class="overview"><h2>Assignments</h2>
    <p class="sub">Select a cell to assign or unassign a machine. Each machine can use one configuration.</p>
    ${named('register','Add machine')}
    ${data.machines.length?`<div class="matrixWrap"><div class="matrix">
      <span class="kicker">Configuration</span>
      ${data.machines.map((m,i)=>`<button data-host="${i}" class="hostName">${icon('server')}${escapeText(m.name)}${machineBadge(reading(m.name))}</button>`).join('')}
      ${data.configs.map((c,j)=>`<button data-open="${j}" class="configRow"><span class="clip">${title(c)}</span><small>${moduleCount(c)}</small></button>
        ${data.machines.map((m,i)=>`<div><button class="cell ${m.config===c.name?'assigned':''}" data-assign="${i}" data-to="${j}"
          aria-label="${title(c)} for ${m.name}" aria-pressed="${m.config===c.name}">${m.config===c.name?icon('check')+'<span>Assigned</span>':icon('add')}</button></div>`).join('')}`).join('')}
      </div></div>`:''}
    <small>Assignments expose NixOS modules under machines in haenix.nix. No changes are applied to a running system.</small>
  </section>`;
}
function editImpact(change,result) {
  if(change.kind==='option'){
    openConfig(data.configs.findIndex(c=>c.name===change.config),change.machine);
    mode='settings';
    drawEditor();
    return openExplorer({key:change.key});
  }
  if(result||change.kind==='account'){
    const login=result?.login||change.key;
    const machine=result?(result.local?result.machine:''):change.machine;
    const i=data.configs.findIndex(c=>c.name===(result?.config||change.config));
    if(i<0)return;
    openConfig(i,machine);
    personFocus=login;
    mode='users';
    drawEditor();
    if(current().users.some(u=>u.name===login))openAccount(login,!!result&&change.kind!=='account');
    return;
  }
  if(change.kind==='assignment'){
    view='assignments';
    return drawEditor();
  }
  if(change.kind==='system'){
    openConfig(data.configs.findIndex(c=>c.name===change.config),change.machine);
    mode='users';
    drawEditor();
    return openPackages('system');
  }
  if(change.module){
    const i=data.configs.findIndex(c=>change.config?c.name===change.config:c.parts.some(p=>p.id===change.module));
    if(i<0)return;
    openConfig(i,change.machine);
    if(!part(change.module))return drawEditor();
    focusPart(change.module);
    shared=change.kind==='shared';
    drawEditor('#opt-'+CSS.escape(change.key));
    $('.inspector')?.scrollIntoView({block:'nearest'});
    return;
  }
  const profile=data.profiles.find(p=>p.home.name===change.source);
  if(!profile)return;
  view='editor';
  mode='profiles';
  drawEditor();
  openAccount('',true,profile);
}
function openImpact(initial) {
  return requestChange('review',{},()=>{
    previousView=view;
    view='review';
    impactView=composerImpact({app,data,icon,escapeText,initial,edit:editImpact});
  });
}
function review() {
  return `<section class="review">
    <h2>Review changes</h2><p class="sub">${data.exists?'Update':'Create'} haenix.nix ${offline?'on this device. Export a copy before uninstalling.':'in '+escapeText(folder)+'. Saving updates this file only.'}</p>
    ${impactView.render()}
    ${[...data.configs,...data.targets].flatMap(c=>c.users.filter(u=>u.conflicts.length&&(!c.machine||c.localUsers.includes(u.name))).map(u=>
      `<div class="between conflict info">Choose ${escapeText(u.conflicts.join(', '))} for ${escapeText(u.name)} · ${escapeText(c.machine||c.name)}
        <button class="outline" data-conflict="${escapeText(u.name)}" data-group="${data.configs.findIndex(x=>x.name===c.name)}" data-hostname="${escapeText(c.machine)}">Resolve ${icon('arrow')}</button></div>`)).join('')}
    ${data.configs.map((c,i)=>`<div class="summary">
      <div class="between"><button class="routeTitle" data-open="${i}">${title(c)}${icon('arrow')}</button>
        <span class="sub">${c.machines.join(', ')||'Unassigned'}</span></div>
        <small>${c.parts.map(p=>catalog(p.id).name).join(' · ')||'No modules'}</small>
        ${c.includes.length?`<small>Includes ${escapeText(c.includes.join(' + '))}</small>`:''}
        <small>${tally(c)}</small>
        ${data.targets.filter(t=>t.name===c.name&&t.hasOverrides).map(t=>
          `<small>${escapeText(t.machine)} · Machine overrides · ${tally(t)}</small>
          ${t.users.filter(u=>t.localUsers.includes(u.name)).map(u=>
            `<small class="override">${escapeText(t.machine)} · ${escapeText(u.name)} · ${t.inheritedUsers.includes(u.name)?'Replaces shared account':'Machine only'} · ${u.role==='admin'?'Admin (wheel)':'Member'} · ${escapeText([u.shell,...u.groups].join(' · '))} · ${u.home?'Home Manager':'Account only'}</small>`).join('')}
          ${t.problem?`<button class="warn" data-jump="caddy" data-i="${i}" data-target="${escapeText(t.machine)}">${escapeText(t.machine)} needs Jellyfin · Resolve ${icon('arrow')}</button>`:''}`).join('')}
        ${c.problem?`<button class="warn" data-jump="caddy" data-i="${i}">Caddy needs Jellyfin · Resolve ${icon('arrow')}</button>`:''}
    </div>`).join('')}
    ${[...data.configs,...data.targets].some(c=>c.users.some(u=>u.home))?'<p class="info">Import the Home Manager NixOS module in any system that uses a managed profile. The library leaves your flake unchanged.</p>':''}
    ${data.changes.length?`<h3>What will change</h3><ul class="changes">${data.changes.map(note=>`<li>${escapeText(note)}</li>`).join('')}</ul>`:''}
    ${data.before?`<details><summary>Saved file</summary><pre>${escapeText(data.before)}</pre></details>`:''}
    <h3>Proposed file</h3><pre>${escapeText(data.source)}</pre>
    ${data.approval?`<label class="confirm"><input type="checkbox" id="trust">${offline?'Save all reviewed changes on this device.':'I trust this folder and approve saving all changes in the proposed file.'}</label>
      <button data-act="save" class="primary" disabled>Accept and save</button>`:
      `<p>${!data.writable?'Read only. Saving is unavailable.':data.blocked?'Resolve the issues above before saving.':'No file changes.'}</p>`}
  </section>`;
}

function place(el,x,y) {
  const area = $('.board');
  el.style.left = Math.round(x*(area.clientWidth-el.offsetWidth))+'px';
  el.style.top = Math.round(y*(area.clientHeight-el.offsetHeight))+'px';
}
function layout() {
  if (view==='review') return impactView?.layout();
  if (data && $('.peopleLines')) drawPeopleConnections(app,current().users,data.profiles,personFocus);
  const board = $('.board');
  if (!board) return drawMap();
  if (!board.clientWidth) return;
  const nodes = board.querySelectorAll('.node');
  const count = nodes.length-1;
  $('.canvas').style.setProperty('--height',Math.max(compact()?292:364,(compact()?94:106)*count+(compact()?62:70))+'px');
  const inset = compact()?10:18;
  nodes.forEach((el,i)=>{
    const key = el.dataset.node, manual = positions[index]?.[key];
    const pad = inset/(board.clientWidth-el.offsetWidth);
    const y = ((i+.5)*board.clientHeight/Math.max(count,1) - el.offsetHeight/2)/(board.clientHeight-el.offsetHeight);
    const normal = key==='root' ? [1-pad,.5] : [pad,y];
    place(el,...(manual||normal));
  });
  draw();
}
function draw() {
  const area = $('.board').getBoundingClientRect();
  function socket(el) {
    const box = el.querySelector('.socket').getBoundingClientRect();
    return [box.left+box.width/2-area.left,box.top+box.height/2-area.top];
  }
  const [end,mid] = socket($('.root'));
  $('.links').innerHTML = Array.from(app.querySelectorAll('.node:not(.root)')).map(el=>{
    const id = el.dataset.node, [x,y] = socket(el), d = Math.max(26,(end-x)*.54);
    const style = id==='caddy' && problem(current()) ? 'broken' : selected===id||selected==='root' ? 'live' : '';
    return `<path class="${visuals[id][1]} ${style}" d="M${x} ${y} C${x+d} ${y}, ${end-d} ${mid}, ${end} ${mid}"/>`;
  }).join('')+drawRoute(area);
}
function drawRoute(area) {
  const tag=$('.edgeLabel');
  if (!tag) return '';
  const from=$('[data-node="caddy"]').getBoundingClientRect();
  const to=$('[data-node="jellyfin"]').getBoundingClientRect();
  const vertical = Math.abs(from.top-to.top)>from.height+12;
  const dir = vertical ? Math.sign(to.top-from.top) : Math.sign(to.left-from.left)||1;
  const port = (r,d) => vertical
    ? [r.left-area.left+30,r.top-area.top+(d>0?r.height:0)]
    : [r.left-area.left+(d>0?r.width:0),r.top-area.top+r.height*.3];
  const [x,y]=port(from,dir),[a,b]=port(to,-dir), cx=(x+a)/2, cy=(y+b)/2;
  const bend = vertical?`${x} ${cy} ${a} ${cy}`:`${cx} ${y} ${cx} ${b}`;
  tag.style.left=Math.min(area.width-tag.offsetWidth-2,Math.max(2,cx+(vertical?6:-tag.offsetWidth/2)))+'px';
  tag.style.top=Math.max(0,cy-(vertical?tag.offsetHeight/2:tag.offsetHeight+1))+'px';
  return `<defs><marker id="end" markerUnits="userSpaceOnUse" viewBox="0 0 9 9" refX="8.5" refY="4.5" markerWidth="9" markerHeight="9" orient="auto">
    <polygon points="0,0 9,4.5 0,9" fill="var(--mint)"/></marker></defs>
    <circle cx="${x}" cy="${y}" r="3" fill="var(--mint)"/>
    <path class="proxy" marker-end="url(#end)" d="M${x} ${y} C${bend} ${a} ${b}"/>`;
}

let moving = null, skipClick = false;
app.onpointerdown = e=>{
  skipClick = false;
  const el = e.target.closest('[data-node]');
  if (!el || e.pointerType==='touch' || e.button!==0 || !e.isPrimary) return;
  el.setPointerCapture(e.pointerId);
  moving = {el,x:e.clientX,y:e.clientY,left:el.offsetLeft,top:el.offsetTop,pointer:e.pointerId};
};
app.onpointermove = e=>{
  if (!moving || moving.pointer!==e.pointerId) return;
  const {el,x,y,left,top} = moving;
  const dx=e.clientX-x, dy=e.clientY-y;
  if (!skipClick && Math.hypot(dx,dy)<5) return;
  skipClick = true;
  el.classList.add('dragging');
  const bound = v=>Math.min(.99,Math.max(.01,v));
  const pos = [bound((left+dx)/($('.board').clientWidth-el.offsetWidth)),
               bound((top+dy)/($('.board').clientHeight-el.offsetHeight))];
  (positions[index]??={})[el.dataset.node] = pos;
  place(el,...pos);
  draw();
};
app.onpointercancel = app.onpointerup = e=>{
  if (moving && moving.pointer===e.pointerId) {
    moving.el.classList.remove('dragging');
    moving = null;
  }
};
let dragged = null;
app.ondragstart = e=>{
  dragged = e.target.closest('.libraryItem')?.dataset.add;
  if (!dragged) return;
  e.dataTransfer.effectAllowed='copy';
  e.dataTransfer.setData('text/plain',dragged);
};
app.ondragover = e=>{
  const dest = e.target.closest('.canvas');
  if (!dragged || !dest) return;
  e.preventDefault();
  e.dataTransfer.dropEffect='copy';
  dest.classList.add('over');
};
app.ondragleave = e=>{
  const dest = e.target.closest('.canvas');
  if (dest && !dest.contains(e.relatedTarget)) dest.classList.remove('over');
};
app.ondragend = ()=>{ dragged=null; $('.canvas')?.classList.remove('over') };

function showMachine(name,tab='overview') {
  machineName=name;
  machineTab=tab;
  view='machine';
}
function renderMachine(machine) {
  const configs=data.configs.map(c=>c.name), i=configs.indexOf(machine.config);
  machinePanel({app,host:machine.name,view:i<0?null:target(data.configs[i],machine.name),
    configs,revision:data.revision,info:reading(machine.name),enabled:inspectEnabled,interactive,escapeText,icon,
    onInspect:inspectMachine, terminal, onMosh:offline?null:requestMosh,
    summary:machineView=>inventoryView(machineView,'machine'),
    onAssign(name) {
      machineTab=$('#machine-panel').dataset.tab;
      requestChange('assign',{value:machine.name,config:name?configs.indexOf(name):i});
    },
    onOpen(page) {
      if (busy||i<0) return;
      openConfig(i,machine.name);
      if (page==='map') { view='map'; zoom=1; }
      else if (page.startsWith('setup:')) focusPart(page.slice(6));
      else if (['overview','network','services'].includes(page)) mode=page;
      else { previousMode='graph'; mode='preview'; }
      drawEditor();
    }
  },machineTab);
}
const headerJSON = value => JSON.stringify(value).replace(/[^\x00-\x7f]/g,ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'));
async function requestMosh(action,settings,udp) {
  if (!session||busy) return {error:'Wait for the current request to finish.'};
  const id=++launchId, key=session;
  let timer;
  // The private pipe can acknowledge a launch before the HTTP reply arrives.
  const launched=action==='open'&&new Promise(resolve=>{
    launches.set(id,resolve);
    timer=setTimeout(()=>resolve(null),10000);
  });
  try {
    const response=await fetch('/api/mosh',{
      method:'POST',mode:'same-origin',redirect:'error',credentials:'omit',cache:'no-store',
      headers:{Authorization:'Bearer '+key,'X-Haenix-Mosh':headerJSON({action,id,host:machineName,revision:data.revision,settings,udp})},
      signal:AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error();
    const result=await response.json();
    if (launched&&!result.error) {
      const started=await launched;
      if (started===null) return {error:'Check your desktop for a terminal before trying again.'};
      if (!started) return {error:'Could not start the terminal. Check your local Mosh installation.'};
    }
    return result;
  } catch {
    return {error:'Unable to confirm the request. Check your desktop before trying again.'};
  } finally {
    clearTimeout(timer);
    launches.delete(id);
  }
}
async function inspectMachine(action,settings,tab) {
  if (!session||!inspectEnabled||busy) return;
  const key=session, name=machineName, last={...reading(name),generations:null};
  busy=true;
  error='';
  machineTab=tab||'overview';
  if (action==='connect'||action==='refresh'||action==='history') {
    readings.set(name,{...last,state:'pending',message:'',settings:settings||last.settings,pressure:''});
    drawEditor();
    for (const button of app.querySelectorAll('.mast button,.shelf button')) button.disabled=true;
  }
  try {
    const response=await fetch('/api/inspect',{
      method:'POST',mode:'same-origin',redirect:'error',credentials:'omit',cache:'no-store',
      headers:{Authorization:'Bearer '+key,'X-Haenix-Inspect':headerJSON({action,settings,host:name,revision:data.revision})},
      signal:AbortSignal.timeout(135000)
    });
    if (!response.ok) throw new Error('Inspection unavailable');
    const result=await response.json();
    if (key!==session) return;
    readings.set(name,result.error?last:result);
    error=result.error||'';
    machineTab=$('#machine-panel')?.dataset.tab||machineTab;
    if (action==='connect'&&machineTab==='ssh'&&['slow','good'].includes(result.state)) machineTab='overview';
  } catch {
    if (key!==session) return;
    readings.set(name,last);
    error='Haenix could not complete the inspection request. Check the local connection and retry.';
  } finally {
    if (key===session) {
      busy=false;
      drawEditor(action==='history'?'[data-machine-tab="history"][aria-pressed=true]':undefined);
    }
  }
}
function drawEditor(focus) {
  if (!data) return;
  if (!data.configs[index]) { index=0; machineScope=''; }
  if (machineScope && current()===data.configs[index]) machineScope='';
  if ((selected!=='root'||(view==='map'&&zoom===2)) && !part(selected)) {
    selected=current().parts[0]?.id||'root';
    shared=false;
  }
  const machine=data.machines.find(m=>m.name===machineName);
  if (view==='machine'&&!machine) view='assignments';
  const html=view==='machine'?`<div class="editor">${shelf()}<div id="machine-panel"></div></div>`:
    view==='map'?mapView():view==='assignments'?assignments():view==='review'?review():editorView(current());
  app.innerHTML=mast()+`<div role="alert" class="error">${escapeText(error)}</div>
    <div class="workbench">${html}</div>
    <footer class="metaLine">
      ${data.saved?'Saved haenix.nix':data.dirty?'Unsaved changes':data.exists?'haenix.nix':'New library · No files written'}
      ${data.writable?'':' · Read only'}<span class="space"></span>

    </footer>`;
  $('.matrix')?.style.setProperty('--machines',data.machines.length);
  if (view==='machine') renderMachine(machine);
  const preview=$('#deployment-preview');
  if (preview) renderRehearsal(preview, {key:session,revision:data.revision,config:index,
    machine:machineScope,info:reading(machineScope),escapeText,headerJSON});
  layout();
  if (offline) {
    const tabs=$('.tabs'), active=tabs?.querySelector('[aria-pressed=true]');
    if (active) tabs.scrollLeft=active.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-active.offsetWidth)/2;
  }
  const active=focus && $(focus);
  (active||$('.zoom [aria-pressed=true]'))?.focus({preventScroll:true});
}
function focusPart(id) {
  selected=id;
  shared=false;
  mode='graph';
  view='editor';
}
function chooseConfig(i,machine='') {
  machineScope=machine;
  shared=false;
  if (index!==i) {
    query='';
    index=i;
    selected=current().parts[0]?.id||'root';
  }
}
function openConfig(i,machine='') {
  chooseConfig(i,machine);
  mode='graph';
  view='editor';
}
function report(text) {
  error=text;
  const el=$('.dialog .error')||$('.error');
  if (el) {
    el.textContent=text;
    el.scrollIntoView({block:'nearest'});
  }
}
async function requestChange(action, fields={}, done=()=>{}) {
  if (busy || !session) return;
  const key=session;
  const saving=action==='save';
  const request={action,revision:data?.revision??0,config:index,...fields};
  const send=async()=>{
    if (offline) return offline(request);
    // A complete account can carry a long package list. Keep small requests
    // compatible with header-only clients, using exactly one payload channel.
    const payload=headerJSON(request), body=payload.length>4096;
    const response=await fetch('/api/compose',{
      method:'POST', mode:'same-origin', redirect:'error', credentials:'omit',cache:'no-store',
      headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{'X-Haenix-Compose':payload})},
      body:body?JSON.stringify(request):undefined,
      signal:saving?undefined:AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error('Composer unavailable');
    return response.json();
  };
  busy=true;
  app.inert=true;
  const focused=shadow.activeElement;
  const focus=focused?.id?'#'+CSS.escape(focused.id):null;
  try {
    const result=await (saving&&nativeHost?desktopSave(send):send());
    if (key!==session) return;
    if (result.error) {
      if (!data) throw new Error('Library unavailable');
      if (action==='set') {
        const control=part(selected)?.fields.find(f=>f.key===fields.field);
        const input=$('#opt-'+CSS.escape(fields.field));
        if (control&&input) input.value=shared?control.shared:control.value;
      }
      report(result.error==='layers'?result.detail:result.error==='invalid'&&(action.endsWith('-profile')||fields.saveAs)?
        'Check the profile name, user details and variables. Use a unique profile name of up to 48 letters, numbers, spaces, dots, dashes or underscores.':
        result.error==='invalid'&&action.endsWith('-user')?
        'Check for a duplicate or reserved username, unsupported full name or repeated variable.':messages[result.error]||messages.unavailable);
      if (saving) $('[data-act=save]').disabled=true;
      return;
    }
    error='';
    if (machineScope && result.configs[index]?.name!==data.configs[index]?.name) machineScope='';
    data=result;
    for (const name of readings.keys()) if (!data.machines.some(m=>m.name===name)) readings.delete(name);
    done();
    app.inert=false;
    drawEditor(focus);
    if (offline && (saving || action==='review')) window.scrollTo(0,0);
    if (offline && action==='add') $('.inspector')?.scrollIntoView({block:'nearest'});
  } catch {
    if (!data) throw new Error('Library unavailable');
    if (key===session) report(saving?'Save outcome unknown. Reopen the folder to verify.':'Unable to update the draft. Reopen the folder.');
  } finally {
    busy=false;
    app.inert=false;
  }
}
function nameDialog(action) {
  const machine=action==='register', rename=action==='rename';
  const dialog=document.createElement('dialog');
  dialog.innerHTML=`<form>
    <h2>${machine?'Add machine':rename?'Rename configuration':'New configuration'}</h2>
    ${machine?`<label>Hostname or IP address
      <input name="entry" required autocomplete="off" spellcheck="false" autocapitalize="none" placeholder="server.home.arpa" aria-describedby="address-hint"></label>
      <small id="address-hint">Use a short name, a dotted hostname or an IP address. Haenix saves it in lowercase.</small>
      <label>Configuration <span class="sub">(optional)</span>
        <select name="assignment"><option value="">Unassigned</option>
          ${data.configs.map(c=>`<option value="${title(c)}">${title(c)}</option>`).join('')}
        </select>
      </label>
      ${inspectEnabled?`<label>After adding
        <select name="access"><option value="later">Keep offline for now</option><option value="ssh">Set up SSH</option><option value="mosh">Set up Mosh</option></select>
      </label>`:''}
      <small>You can assign a configuration offline. Adding a machine won’t connect to it.</small>`:
      `<label>Configuration name<input name="entry" required maxlength="48" autocomplete="off"></label>
       <small>Choose a unique name using letters, numbers, spaces, dots, dashes or underscores.</small>`}
    <div class="error" role="alert"></div>
    <div class="between"><button type="button" data-act="cancel">Cancel</button>
      <button class="primary">${machine?'Add machine':rename?'Rename':'Create'}</button></div>
  </form>`;
  dialog.className='dialog';
  app.append(dialog);
  const input=dialog.querySelector('input');
  if (rename) input.value=current().name;
  dialog.addEventListener('close',()=>dialog.remove());
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const fields={value:input.value.trim()};
    if (machine) fields.assignment=dialog.querySelector('[name=assignment]').value;
    requestChange(action,fields,()=>{
      dialog.close();
      if (action==='new') openConfig(data.configs.length-1);
      if (machine) {
        const access=dialog.querySelector('[name=access]')?.value;
        if (access==='ssh'||access==='mosh') showMachine(fields.value.toLowerCase(),access);
        else view='assignments';
      }
    });
  };
  dialog.showModal();
  input.select();
}
function membership(id,adding) {
  if (machineScope) return;
  return requestChange(adding?'add':'remove',{module:id},()=>{
    positions[index]={};
    query='';
    shared=false;
    selected=adding?id:current().problem?'caddy':current().parts[0]?.id||'root';
    if (view==='map') zoom=2;
    if (mode!=='settings') mode='graph';
  });
}
app.ondrop=e=>{
  e.preventDefault();
  if (dragged && e.target.closest('.canvas')) {
    $('.canvas').classList.remove('over');
    membership(dragged,true);
    dragged=null;
  }
};
app.onclick=e=>{
  const b=e.target.closest('button');
  if (!b || busy || (skipClick&&e.detail)) return;
  const d=b.dataset, a=d.act;
  if(a==='setups')return browseSetups();
  if(d.inspectHost){
    showMachine(d.inspectHost,d.panel);
    return drawEditor();
  }
  if(d.find==='package')return openPackages('system',{query,filter:'all'});
  if(d.find==='service')return openExplorer({browse:'services',query:query.trim()});
  if(d.find==='setting')return openExplorer({query:query.trim()});
  if(d.catalog)return openExplorer({browse:d.catalog});
  if(d.optionQuery)return openExplorer({query:d.optionQuery});
  const routeScope=b.closest('[data-route-scope]')?.dataset.routeScope;
  if(routeScope){
    chooseConfig(index,routeScope);
    if(d.exploreKey)drawEditor();
  }
  if(b.closest('.impactReview'))return impactView.click(d);
  if(d.impactProfile||d.impactField)return openImpact({profile:d.impactProfile,field:d.impactField});
  let focus=a?`[data-act="${a}"]`:null;
  if (b.id==='include-layer') return changeLayer('include',$('#layer-source').value);
  if (d.excludeLayer) return changeLayer('exclude',d.excludeLayer);
  if (d.keep) return membership(d.keep,true);
  if (d.pin) return requestChange('set',{module:selected,field:d.pin,value:part(selected).fields.find(f=>f.key===d.pin).value});
  if (d.openLayer) {
    chooseConfig(data.configs.findIndex(c=>c.name===d.openLayer));
    selected='root';
    focus=view==='map'?'#config':'[data-node=root]';
  } else if (d.view) {
    view=d.view;
    if (view==='map') { zoom=1; shared=false; }
    focus=`.tabbar [data-view="${view}"]`;
  } else if(d.tab==='packages'||d.packages) return openPackages(d.packages||'system');
  else if(a==='explore')return openExplorer();
  else if(d.exploreKey)return openExplorer({key:d.exploreKey});
  else if(d.people){peopleList=d.people==='list';focus=`[data-people="${d.people}"]`}
  else if(d.person){personFocus=d.person;focus=`[data-person="${d.person}"]`}
  else if(d.editLinks||d.editUser)return openAccount(d.editLinks||d.editUser,!!d.editLinks);
  else if(d.link!==undefined)return changeLink(d.for,+d.link);
  else if(d.resolve)return resolveVariable(d);
  else if(a==='inherit-packages')return requestChange('inherit-packages',{machine:machineScope});
  else if(d.conflict){
    chooseConfig(+d.group,d.hostname);
    view='editor';mode='users';personFocus=d.conflict;
  } else if (d.tab) {
    view='editor';
    mode=d.tab;
    focus=`[data-tab="${mode}"]`;
  } else if (d.zoom) return magnify(levels.findIndex(level=>level.toLowerCase()===d.zoom));
  else if (a==='zoom-in'||a==='zoom-out') return magnify(zoom+(a==='zoom-in'?1:-1));
  else if (a==='back-to-map') return magnify(1);
  else if (d.config!==undefined) {
    if (zoom&&!machineScope) openConfig(+d.config);
    else { chooseConfig(+d.config); zoom=1; }
  } else if (d.machine) {
    chooseConfig(+d.group,d.machine);
    if (!zoom) zoom=1;
    focus=`[data-machine="${CSS.escape(d.machine)}"]`;
  } else if (a==='base') {
    chooseConfig(index);
    focus='#scope';
  } else if (a==='add-user') return openAccount('',false);
  else if (a==='new-profile') return openAccount('',true,null);
  else if (d.profile!==undefined) return openAccount('',true,data.profiles[+d.profile]);
  else if (d.account||d.home) return openAccount(d.account||d.home,!!d.home);
  else if (a==='add-module'&&!machineScope) {
    const tray=$('#map-modules');
    tray.hidden=!tray.hidden;
    b.setAttribute('aria-expanded',String(!tray.hidden));
    tray.innerHTML=tray.hidden?'':`<div class="modules">${choices('')}</div>`;
    return;
  } else if (view==='map'&&(d.jump||d.pick)) {
    selected=d.jump||d.pick;
    shared=false;
    zoom=2;
    focus=`[data-jump="${selected}"]`;
  } else if (d.open!==undefined) openConfig(+d.open);
  else if (d.host!==undefined) {
    showMachine(data.machines[+d.host].name);
    focus=`[data-host="${d.host}"]`;
  } else if (d.jump) {
    openConfig(+d.i,d.target);
    focusPart(d.jump);
  } else if (d.pick||d.node||d.route) {
    focusPart(d.pick||d.node||d.route);
    focus=`[data-node="${selected}"]`;
  } else if (d.add) return membership(d.add,true);
  else if (d.membership) return membership(d.membership,!part(d.membership));
  else if (d.scope&&!machineScope) { shared=d.scope==='shared'; focus=`[data-scope="${d.scope}"]`; }
  else if (d.inherit) return requestChange('inherit',{module:selected,field:d.inherit,machine:machineScope,shared:false});
  else if (d.assign!==undefined) return requestChange('assign',{value:data.machines[+d.assign].name,config:Number(d.to??index)});
  else if (a==='remove') return membership(selected,false);
  else if (a==='arrange') positions[index]={};
  else if (a==='find') return $('.find').focus();
  else if (a==='preview') {
    if (mode==='preview') mode=previousMode;
    else {previousMode=mode;mode='preview'}
  } else if (a==='review') {
    if (view==='review') view=previousView;
    else return openImpact();
  } else if (a==='save') return requestChange('save',{approval:data.approval},()=>{view='editor'});
  else if (a==='undo'||a==='redo') return requestChange(a,{},()=>{
    positions={};shared=false;
    if (view==='review') view=previousView;
  });
  else if (a==='cancel') return $('.dialog').close();
  else if ((a==='rename'&&!machineScope)||a==='new'||a==='register') return nameDialog(a);
  else return;
  drawEditor(focus);
  if (view==='map'&&(d.jump||d.pick)) $('.inspector').scrollIntoView({block:'nearest'});
};
app.onchange=e=>{
  const el=e.target;
  if (el.id==='mobile-config') {
    openConfig(+el.value);
    return drawEditor('#mobile-config');
  }
  if (el.id==='scope') {
    chooseConfig(index,el.value);
    return drawEditor('#scope');
  }
  if (el.id==='config') {
    chooseConfig(+el.value);
    zoom=1;
    return drawEditor('#config');
  }
  if (el.id==='trust') $('[data-act=save]').disabled=!el.checked;
  if (el.dataset.field) requestChange('set',{module:selected,field:el.dataset.field,value:el.value,machine:machineScope,shared:!machineScope&&shared});
};
app.oninput=e=>{
  if (!e.target.matches('.find')) return;
  query=e.target.value;
  $('.modules').innerHTML=choices();
};
function magnify(level) {
  if (view!=='map'||busy||level<0||level>=levels.length||level===zoom) return;
  zoom=level;
  drawEditor('.zoom [aria-pressed=true]');
}
// A continuous wheel or pinch gesture should advance one level at a time.
let wheelAt=-Infinity, pinch=0;
const mapGesture=e=>!busy&&view==='map'&&e.target.closest('.atlas')&&!e.target.closest('input,select,textarea');
app.addEventListener('wheel',e=>{
  if (!(e.ctrlKey||e.metaKey)||!e.deltaY||!mapGesture(e)) return;
  e.preventDefault();
  const now=performance.now();
  if (now-wheelAt<260) return;
  wheelAt=now;
  magnify(zoom+(e.deltaY<0?1:-1));
},{passive:false});
const span=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
app.addEventListener('touchstart',e=>{
  pinch=e.touches.length===2&&mapGesture(e)?span(e.touches):0;
},{passive:true});
app.addEventListener('touchmove',e=>{
  if (!pinch||e.touches.length!==2||view!=='map') return;
  e.preventDefault();
  const delta=span(e.touches)-pinch;
  if (Math.abs(delta)>42) {
    pinch=0;
    magnify(zoom+(delta>0?1:-1));
  }
},{passive:false});
app.onkeydown=e=>{
  if ($('dialog')||e.target.matches('input,select,textarea')||busy) return;
  if (view==='map'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&['+','=','-'].includes(e.key)) {
    e.preventDefault();
    return magnify(zoom+(e.key==='-'?-1:1));
  }
  if (e.key==='Escape') {
    e.preventDefault();
    if (view==='review') view=previousView;
    else if (view!=='editor') view='editor';
    else mode='graph';
    drawEditor();
  } else if ((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z') {
    e.preventDefault();
    $(e.shiftKey?'[data-act=redo]':'[data-act=undo]').click();
  }
};
byId('disconnect')?.addEventListener('click',event=>{
  if (!host.hidden && (data?.dirty||busy) && !confirm('Discard unsaved configuration changes and close this folder?')) {
    event.stopImmediatePropagation();
    event.preventDefault();
  }
},true);
window.addEventListener('haenix-disconnect',()=>{
  app.replaceChildren();
  host.hidden=true;
  data=null;
  impactView=null;
  readings.clear();
  busy=false;
  machineScope='';
});
window.addEventListener('resize',layout);
document.fonts?.ready.then(drawMap);
sheet.addEventListener('load',layout);
return async (project,localRequest=null)=>{
  // A server response can never opt into the app-private transport.
  offline=localRequest;
  if (offline) window.haenixBack=()=>{
    if (busy) return true;
    const dialog=Array.from(app.querySelectorAll('dialog[open]')).at(-1);
    if (dialog) { dialog.close(); return true; }
    if (view==='review') view=previousView;
    else if (view!=='editor') view='editor';
    else if (mode!=='graph') mode='graph';
    else return false;
    drawEditor();
    window.scrollTo(0,0);
    return true;
  };
  folder=project.project;
  inspectEnabled=!!project.inspect;
  interactive=!!project.interactive;
  terminal=project.mosh||'command';
  readings.clear();
  machineName='';
  personFocus='';peopleList=false;
  data=null;index=0;selected='';shared=false;
  machineScope='';zoom=1;wheelAt=-Infinity;pinch=0;
  view=previousView='editor';mode=previousMode='graph';
  positions={};query=error='';
  await requestChange('read');
};
})();
