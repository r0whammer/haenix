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
const current = () => data.configs[index];
const members = c => c.parts.map(p=>p.id);
const targets = c => c.machines;
const problem = c => c.problem;
const route = c => c.destination ? { host:c.site, target:c.destination, proxy:c.proxy, missing:c.problem } : null;
const visuals = {
  essentials:['sliders','violet'], jellyfin:['play','ocean'], caddy:['globe','teal'],
  ssh:['shell','violet'], containers:['box','ocean'], maintenance:['clock','gold'], sync:['sync','teal']
};
const tile = id => `<span class="tile ${visuals[id][1]}">${icon(visuals[id][0])}</span>`;
const label='Configuration';
const title = c => escapeText(c.name);
const moduleCount = c => c.parts.length+' module'+(c.parts.length===1?'':'s');
const catalog = id => data.catalog.find(p=>p.id===id);
const part = id => current().parts.find(p=>p.id===id);
const messages = {
  invalid:"Check your entry. Use unique configuration names of up to 48 letters, numbers, spaces, dots, dashes or underscores. Machine names must be lowercase host names. A folder holds up to 32 configurations and 64 machines.",
  stale:"The draft or folder changed. Reopen the folder before saving. Your changes have not been written.",
  denied:"Saving needs write access and a fresh review.",
  unavailable:"Could not verify the file. Reopen the folder and check its contents."
};
const icons = {
  pencil:'<path d="m4 16 12-12 4 4L8 20H4zm10-10 4 4"/>',
  editor:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  matrix:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 10h18M10 3v18"/>',
  folder:'<path d="M3 6h6l2 2h10v11H3zM3 10h18"/>',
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
    <b class="clip">${title(c)}</b><small>${n} module${n===1?'':'s'}</small>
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
  return `<section class="canvas" aria-label="Module canvas">
    <div class="canvasHead between">
      <span class="row"><span class="kicker">Modules</span><span class="count">${list.length}</span></span>
      <button data-act="arrange" title="Restore automatic layout">${icon('arrange')}Auto arrange</button>
    </div>
    <div class="board">
      <svg aria-hidden="true" class="links"></svg>
      ${route(c)?.proxy && !problem(c)?'<button class="edgeLabel" data-route="caddy" title="Edit the Caddy destination" aria-label="Caddy proxies to Jellyfin, edit destination">Proxies to</button>':''}
      ${list.map(id=>card(c,id)).join('')}
      ${list.length?'':'<button class="empty" data-act="find">+ Add your first module</button>'}
      ${rootCard(c)}
    </div>
  </section>`;
}
function issue() {
  return `<div class="info problem" role="status"><strong>${icon('warning')} Caddy needs Jellyfin</strong>
    Add Jellyfin or choose a static page in Caddy.
    <button data-add="jellyfin" class="smallbtn">${icon('add')}Add Jellyfin</button></div>`;
}
function connections() {
  return data.configs.map((c,i)=>{
    const link=route(c);
    if (!link) return '';
    return `<div class="routeGroup">
      <button data-open="${i}" class="routeTitle">${title(c)}${icon('arrow')}</button>
      <div class="connection ${link.missing?'unresolved':''}">
        <button data-jump="caddy" data-i="${i}">${tile('caddy')}<span>Caddy<small>${link.host}</small></span></button>
        <div class="direction"><span>${link.proxy?'Proxies to':'Serves'}</span><i></i></div>
        ${link.proxy?`<button data-jump="${link.missing?'caddy':'jellyfin'}" data-i="${i}">${tile('jellyfin')}<span>Jellyfin<small>${link.missing?'Missing · Resolve':'Port 8096'}</small></span></button>`:'<div class="pageNode">'+icon('code')+'Static page</div>'}
      </div>
    </div>`;
  }).join('');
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
    <div class="kicker">Configurations</div>
    <div class="pages">
      ${data.configs.map((c,i)=>`<button class="item" data-open="${i}" aria-pressed="${i===index}" title="${title(c)}">
        ${icon('layers')}<span class="clip">${title(c)}</span><span class="qty">${c.problem?icon('warning'):c.machines.length}</span></button>`).join('')}
      ${named('new','New configuration')}
    </div>
    <div class="hostButtons"><div class="kicker">Machines</div>
      ${data.machines.map((m,i)=>`<button class="item" data-host="${i}" title="${escapeText(m.config||'Unassigned')}">
        ${icon('server')}<span class="clip">${m.name}</span></button>`).join('')||'<small>None registered</small>'}
      ${named('register','Add machine')}
    </div>
  </aside>`;
}
function editorHeader(c) {
  return `<header class="doc">
    <div class="between">
      <div class="heading">
        <div class="row path">Configuration ${data.dirty?'<span class="draft">Draft</span>':''}</div>
        <button class="rename" data-act="rename" title="Rename configuration">${title(c)}${icon('pencil')}</button>
        <div class="sub">${c.machines.length?'Assigned to '+c.machines.join(' · '):'No machines assigned'}</div>
      </div>
      <button class="outline" data-act="preview">${mode==='preview'?icon('editor')+'Edit':icon('preview')+'Preview'}</button>
    </div>
    <nav class="tabs" aria-label="Editor tabs">${[['settings','Settings'],['graph','Compose'],['nix','View Nix'],['assign','Assign']].map(([key,name])=>
      `<button data-tab="${key}" aria-pressed="${mode===key}">${name}${key==='graph'&&c.problem?icon('warning'):''}</button>`).join('')}
    </nav>
  </header>`;
}
function choices() {
  const available=data.catalog.filter(m=>!part(m.id)&&m.name.toLowerCase().includes(query.toLowerCase()));
  return available.map(m=>`<button data-add="${m.id}" draggable="true" class="libraryItem ${visuals[m.id][1]}"
    aria-label="Add ${m.name}">${tile(m.id)}${m.name}${icon('add')}</button>`).join('')||
    `<small>${query?'No matching modules.':'All modules are included.'}</small>`;
}
function library() {
  return `<section class="tray" aria-label="Module library">
    <div class="trayTitle"><div class="row"><h3>Module library</h3><span class="sub">Click or drag to add</span></div>
      <input class="find" type="search" aria-label="Search modules" placeholder="Search modules" value="${escapeText(query)}">
    </div><div class="modules">${choices()}</div></section>`;
}
function fieldControl(control) {
  const currentValue=shared?control.shared:control.value;
  return `<div class="field">
    <div class="between"><label for="opt-${control.key}">${control.label}</label>
      ${!shared&&control.local?`<button class="smallbtn" data-inherit="${control.key}">Inherit</button>`:''}</div>
    <select data-field="${control.key}" id="opt-${control.key}">${control.choices.map(v=>
      `<option ${currentValue===v?'selected':''}>${escapeText(v)}</option>`).join('')}</select>
    ${control.local?`<small>${shared?'Local override · '+escapeText(control.value):'Shared value · '+escapeText(control.shared)}</small>`:''}
  </div>`;
}
function inspector(c) {
  const item=part(selected);
  if (!item) return `<aside class="inspector">
    <div class="row top"><span class="tile teal">${icon('layers')}</span><h2>${title(c)}</h2></div>
    <div><h3>Included modules</h3>
    ${c.parts.map(p=>`<button data-pick="${p.id}" class="jump">${tile(p.id)}${catalog(p.id).name}${icon('arrow')}</button>`).join('')||
    '<small>Add a module from the library to get started. You can name and save this configuration before assigning any machines.</small>'}</div>
    ${c.problem?issue():''}
    <button class="outline" data-tab="assign">Assign machines ${icon('arrow')}</button>
  </aside>`;
  return `<aside class="inspector" aria-label="Module settings">
    <div class="row top">${tile(item.id)}<div><h2>${catalog(item.id).name}</h2><small>${escapeText(item.summary)}</small></div></div>
    <div class="scopeblock"><span class="kicker">Edit scope</span><div class="scope">
      <button data-scope="local" aria-pressed="${!shared}">Only here</button>
      <button data-scope="shared" aria-pressed="${shared}">Shared · ${item.sharedBy.length}</button></div>
      <small>${shared?'Used by '+escapeText(item.sharedBy.join(', '))+'. Local overrides stay in place.':'Edits apply only to '+title(c)+'.'}</small></div>
    ${item.fields.map(fieldControl).join('')}
    ${c.problem?issue():c.proxy&&['caddy','jellyfin'].includes(selected)?
      `<button class="relation" data-pick="${selected==='caddy'?'jellyfin':'caddy'}">${icon('globe')}Caddy ${icon('arrow')} Jellyfin</button>`:''}
    <button class="remove" data-act="remove">${icon('remove')}Remove module</button>
  </aside>`;
}
function settingsView(c) {
  return `<section class="details">${c.problem?issue():''}
    ${data.catalog.map(m=>`<div class="rowLine between">
      <button class="rowLink" data-pick="${m.id}" ${part(m.id)?'':'disabled'}>${tile(m.id)}
      <span>${m.name}<small>${part(m.id)?escapeText(part(m.id).summary):'Not included'}</small></span></button>
      <button role="switch" class="toggle" aria-label="${m.name}" aria-checked="${!!part(m.id)}" data-membership="${m.id}"></button>
    </div>`).join('')}
  </section>`;
}
function previewView(c) {
  return `<section class="details preview">
    <h3>Proposed settings</h3>
    <small>These are the values declared in this library. Hardware and other NixOS modules may change the result. No evaluation has run.</small>
    ${c.problem?issue():''}
    ${c.parts.map(p=>`<div class="rowLine"><button data-pick="${p.id}">${tile(p.id)}${catalog(p.id).name}</button>
      ${p.fields.map(f=>`<div class="between"><span>${f.label}</span><b>${escapeText(f.value)} · ${f.local?'Local':'Shared'}</b></div>`).join('')}</div>`).join('')||'<p>No modules included.</p>'}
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
function editorView(c) {
  const tabs={nix:sourceView,settings:settingsView,preview:previewView,assign:assignView};
  return `<div class="editor">${shelf()}<div class="document">${editorHeader(c)}
    ${mode==='graph'?`<div class="work">${canvas(c)}${inspector(c)}</div>${library()}`:tabs[mode](c)}
    </div></div>`;
}
function mapView() {
  return `<section class="overview">
    <div class="between panelTitle"><div><h2>Machine map</h2><small>Choose a configuration to compose it.</small></div>
      <button class="outline" data-view="assignments">Edit assignments ${icon('arrow')}</button></div>
    <div class="between kicker"><span>Configurations</span><span>Machines</span></div>
    <div class="map">
      <div class="mapSide">${data.configs.map((c,i)=>`
        <button data-open="${i}" class="mapNode ${i===index?'active':''}">
          ${icon('layers')}<span class="clip">${title(c)}<small>${moduleCount(c)} · ${c.machines.length} assigned</small></span>
        </button>`).join('')}</div>
      <div class="routes"><svg aria-hidden="true" class="links"></svg></div>
      <div class="mapSide">${data.machines.map((m,i)=>`<button class="mapNode ${m.config===current().name?'active':''}" data-host="${i}">
        ${icon('server')}<span>${m.name}<small>${escapeText(m.config||'Unassigned')}</small></span></button>`).join('')||named('register','Add machine')}</div>
    </div><div class="serviceMap"><h3>Service connections</h3>
      ${connections()||'<small>Add Caddy to a configuration to see its destination.</small>'}</div>
  </section>`;
}
function drawMap() {
  const svg=$('.routes svg');
  if (!svg) return;
  const box=svg.getBoundingClientRect(), w=box.width;
  const mid=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2-box.top};
  svg.innerHTML=data.machines.map((m,i)=>{
    const config=data.configs.findIndex(c=>c.name===m.config);
    if (config<0) return '';
    const y=mid($(`.map [data-open="${config}"]`)), end=mid($(`.map [data-host="${i}"]`));
    return `<path class="${config===index?'live teal':''}" d="M0 ${y} C${w*.55} ${y} ${w*.45} ${end} ${w} ${end}"/>`;
  }).join('');
}
function assignments() {
  return `<section class="overview"><h2>Assignments</h2>
    <p class="sub">Select a cell to assign or unassign a machine. Each machine can use one configuration.</p>
    ${named('register','Add machine')}
    ${data.machines.length?`<div class="matrixWrap"><div class="matrix">
      <span class="kicker">Configuration</span>
      ${data.machines.map((m,i)=>`<button data-host="${i}" class="hostName">${icon('server')}${m.name}</button>`).join('')}
      ${data.configs.map((c,j)=>`<button data-open="${j}" class="configRow"><span class="clip">${title(c)}</span><small>${moduleCount(c)}</small></button>
        ${data.machines.map((m,i)=>`<div><button class="cell ${m.config===c.name?'assigned':''}" data-assign="${i}" data-to="${j}"
          aria-label="${title(c)} for ${m.name}" aria-pressed="${m.config===c.name}">${m.config===c.name?icon('check')+'<span>Assigned</span>':icon('add')}</button></div>`).join('')}`).join('')}
      </div></div>`:''}
    <small>Assignments expose NixOS modules under machines in haenix.nix. No changes are applied to a running system.</small>
  </section>`;
}
function review() {
  return `<section class="review">
    <h2>Review changes</h2><p class="sub">${data.exists?'Update':'Create'} haenix.nix in ${escapeText(folder)}. This saves NixOS modules only.</p>
    ${data.configs.map((c,i)=>`<div class="summary">
      <div class="between"><button class="routeTitle" data-open="${i}">${title(c)}${icon('arrow')}</button>
        <span class="sub">${c.machines.join(', ')||'Unassigned'}</span></div>
        <small>${c.parts.map(p=>catalog(p.id).name).join(' · ')||'No modules'}</small>
        ${c.problem?`<button class="warn" data-jump="caddy" data-i="${i}">Caddy needs Jellyfin · Resolve ${icon('arrow')}</button>`:''}
    </div>`).join('')}
    ${data.changes.length?`<h3>What will change</h3><ul class="changes">${data.changes.map(note=>`<li>${escapeText(note)}</li>`).join('')}</ul>`:''}
    ${data.before?`<details><summary>Saved file</summary><pre>${escapeText(data.before)}</pre></details>`:''}
    <h3>Proposed file</h3><pre>${escapeText(data.source)}</pre>
    ${data.approval?`<label class="confirm"><input type="checkbox" id="trust">I trust this folder and approve saving the proposed file.</label>
      <button data-act="save" class="primary" disabled>Accept and save</button>`:
      `<p>${!data.writable?'Read only. Saving is unavailable.':data.blocked?'Resolve the missing connections before saving.':'No file changes.'}</p>`}
  </section>`;
}

function place(el,x,y) {
  const area = $('.board');
  el.style.left = Math.round(x*(area.clientWidth-el.offsetWidth))+'px';
  el.style.top = Math.round(y*(area.clientHeight-el.offsetHeight))+'px';
}
function layout() {
  const board = $('.board');
  if (!board) return drawMap();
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
  if (!el || e.button!==0 || !e.isPrimary) return;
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

function drawEditor(focus) {
  if (!data) return;
  if (!current()) index=0;
  if (selected!=='root' && !part(selected)) { selected=current().parts[0]?.id||'root'; shared=false; }
  const html=view==='map'?mapView():view==='assignments'?assignments():view==='review'?review():editorView(current());
  app.innerHTML=mast()+`<div role="alert" class="error">${escapeText(error)}</div>
    <div class="workbench">${html}</div>
    <footer class="metaLine">
      ${data.saved?'Saved haenix.nix':data.dirty?'Unsaved changes':data.exists?'haenix.nix':'New library · No files written'}
      ${data.writable?'':' · Read only'}<span class="space"></span>
      ${!data.exists&&!data.dirty?'<button data-act="flake">Create a machine flake instead</button>':''}
    </footer>`;
  $('.matrix')?.style.setProperty('--machines',data.machines.length);
  layout();
  if (focus) $(focus)?.focus({preventScroll:true});
}
function focusPart(id) {
  selected=id;
  shared=false;
  mode='graph';
  view='editor';
}
function openConfig(i) {
  if (index!==i) {
    query='';
    index=i;
    focusPart(current().parts[0]?.id||'root');
  }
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
    const response=await fetch('/api/compose',{
      method:'POST', mode:'same-origin', redirect:'error', credentials:'omit',cache:'no-store',
      headers:{Authorization:'Bearer '+key,'X-Haenix-Compose':JSON.stringify(request)},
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
      report(messages[result.error]||messages.unavailable);
      if (saving) $('[data-act=save]').disabled=true;
      return;
    }
    error='';
    data=result;
    done();
    app.inert=false;
    drawEditor(focus);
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
    <label>${machine?'Host name':'Configuration name'}<input name="entry" required maxlength="${machine?63:48}" autocomplete="off"></label>
    <small>${machine?'Start with a lowercase letter. Use lowercase letters, digits and internal hyphens. This adds a name without connecting to the machine.':'Choose a unique name using letters, numbers, spaces, dots, dashes or underscores.'}</small>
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
    requestChange(action,{value:input.value.trim()},()=>{
      dialog.close();
      if (action==='new') openConfig(data.configs.length-1);
      if (machine) view='assignments';
    });
  };
  dialog.showModal();
  input.select();
}
function membership(id,adding) {
  return requestChange(adding?'add':'remove',{module:id},()=>{
    positions[index]={};
    query='';
    shared=false;
    selected=adding?id:current().problem?'caddy':current().parts[0]?.id||'root';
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
  let focus=a?`[data-act="${a}"]`:null;
  if (d.view) {
    view=d.view;
    focus=`.tabbar [data-view="${view}"]`;
  } else if (d.tab) {
    mode=d.tab;
    focus=`[data-tab="${mode}"]`;
  } else if (d.open!==undefined) openConfig(+d.open);
  else if (d.host!==undefined) {
    const m=data.machines[+d.host], i=data.configs.findIndex(c=>c.name===m.config);
    if (i<0) view='assignments';
    else {openConfig(i);mode='preview';previousMode='graph'}
  } else if (d.jump) {
    openConfig(+d.i);
    focusPart(d.jump);
  } else if (d.pick||d.node||d.route) {
    focusPart(d.pick||d.node||d.route);
    focus=`[data-node="${selected}"]`;
  } else if (d.add) return membership(d.add,true);
  else if (d.membership) return membership(d.membership,!part(d.membership));
  else if (d.scope) { shared=d.scope==='shared'; focus=`[data-scope="${d.scope}"]`; }
  else if (d.inherit) return requestChange('inherit',{module:selected,field:d.inherit});
  else if (d.assign!==undefined) return requestChange('assign',{value:data.machines[+d.assign].name,config:Number(d.to??index)});
  else if (a==='remove') return membership(selected,false);
  else if (a==='arrange') positions[index]={};
  else if (a==='find') return $('.find').focus();
  else if (a==='preview') {
    if (mode==='preview') mode=previousMode;
    else {previousMode=mode;mode='preview'}
  } else if (a==='review') {
    if (view==='review') view=previousView;
    else return requestChange('review',{},()=>{previousView=view;view='review'});
  } else if (a==='save') return requestChange('save',{approval:data.approval},()=>{view='editor'});
  else if (a==='undo'||a==='redo') return requestChange(a,{},()=>{
    positions={};shared=false;
    if (view==='review') view=previousView;
  });
  else if (a==='cancel') return $('.dialog').close();
  else if (a==='rename'||a==='new'||a==='register') return nameDialog(a);
  else if (a==='flake') {
    host.hidden=true;
    byId('start-setup').click();
    return;
  } else return;
  drawEditor(focus);
};
app.onchange=e=>{
  const el=e.target;
  if (el.id==='trust') $('[data-act=save]').disabled=!el.checked;
  if (el.dataset.field) requestChange('set',{module:selected,field:el.dataset.field,value:el.value,shared});
};
app.oninput=e=>{
  if (!e.target.matches('.find')) return;
  query=e.target.value;
  $('.modules').innerHTML=choices();
};
app.onkeydown=e=>{
  if ($('dialog')||e.target.matches('input,select')||busy) return;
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
byId('disconnect').addEventListener('click',event=>{
  if (!host.hidden && (data?.dirty||busy) && !confirm('Discard unsaved configuration changes and close this folder?')) {
    event.stopImmediatePropagation();
    event.preventDefault();
  }
},true);
window.addEventListener('haenix-disconnect',()=>{
  app.replaceChildren();
  host.hidden=true;
  data=null;
});
window.addEventListener('resize',layout);
sheet.addEventListener('load',layout);
return async project=>{
  folder=project.project;
  data=null;index=0;selected='';shared=false;
  view=previousView='editor';mode=previousMode='graph';
  positions={};query=error='';
  await requestChange('read');
};
})();
