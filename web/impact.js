// The editor badge describes current consumers. Blood separately computes
// which of those machines actually change in the reviewed draft.
function impactBadge(reach,kind,name,escapeText) {
  const row=reach.find(r=>r[kind]===name);
  if(!row)return '';
  const n=row.machines.length;
  const title=n?'Current assignments · '+row.machines.join(', '):'No assigned machines follow this setting';
  return `<button class="impactBadge" data-impact-${kind}="${escapeText(name)}" title="${escapeText(title)}">
    Affects ${n} machine${n===1?'':'s'}</button>`;
}

function composerImpact({app,data,icon,escapeText:e,initial,edit}) {
  const {changes,machines,diff,affected,added,removed}=data.impact;
  const profile=c=>['program','package','variable'].includes(c.kind);
  const views=[['map','graph','Impact map'],['machines','matrix','By machine'],['diff','code','Nix diff']];
  const matches=c=>initial?.profile ? profile(c)&&c.source===initial.profile : c.kind==='shared'&&c.key===initial?.field;
  const focus=initial?changes.findIndex(matches):-1;
  const reach=initial&&data.reach.find(row=>initial.profile?row.profile===initial.profile:row.field===initial.field);
  let overview=focus<0&&reach;
  let tab='map', choice=Math.max(0,focus), target=0;
  const change=()=>changes[choice];
  const result=()=>change()?.results[target];
  const caption=c=>({program:'Program',package:'Package',variable:'Variable',shared:'Shared',account:'Account',
    setting:'Setting',option:'Option',assignment:'Machine',system:'System'})[c.kind];
  const value=(c,r)=>{
    if(c.kind==='package'||c.kind==='program')return r.after?(r.changed?'Added':'Kept'):(r.changed?'Removed':'Absent');
    if(r.before===r.after)return r.after?'Keeps '+r.after:'Absent';
    return (r.before||'None')+' → '+(r.after||'None');
  };
  const delta=c=>value(c,{before:c.before,after:c.after,changed:c.before!==c.after});
  const hasUser=r=>r?.login&&data.targets.find(t=>t.machine===r.machine)?.users.some(u=>u.name===r.login);
  function sourceAction(c) {
    if(!c)return '';
    const label=profile(c)?'Edit profile':c.kind==='assignment'?'Edit assignment':c.kind==='account'?'Edit user':
      c.kind==='system'?'Edit packages':'Edit setting';
    if(profile(c)&&!data.profiles.some(p=>p.home.name===c.source))return '';
    if(c.kind==='shared'&&!data.configs.some(x=>x.parts.some(p=>p.id===c.module)))return '';
    return `<button class="outline" data-impact-edit>${icon('sliders')}${label}</button>`;
  }
  function detail() {
    const c=change(), r=result();
    if(!r)return '';
    const who=r.login?r.login+' on '+r.machine:r.machine;
    return `<section class="impactDetail" aria-live="polite">
      <span class="tile ${r.changed?'teal':'gold'}">${icon(r.changed?'shared':'layers')}</span>
      <div><h3>${e(who)} · ${r.changed?'Changed':'Unchanged'}</h3>
        <p class="impactReason">${e(r.reason)}</p>
        <div class="impactValues"><span>Saved <strong>${e(r.before||'None')}</strong></span>
          <span>Draft <strong>${e(r.after||'None')}</strong></span></div>
        <div class="row">${hasUser(r)?`<button class="outline" data-impact-account>Edit ${e(r.login)}${r.local?' on '+e(r.machine):' in '+e(r.config)}</button>`:''}
          <button class="impactLink" data-impact-diff>See Nix diff ${icon('arrow')}</button></div>
      </div></section>`;
  }
  function choiceButton(c,i) {
    return `<button data-impact-change="${i}" data-key="${e(c.key)}" data-source="${e(c.source)}" data-kind="${c.kind}" aria-pressed="${choice===i}">
      <span><small>${e(c.source)} · ${caption(c)}</small><strong>${e(c.label)}</strong>
        <span class="impactDelta">${e(delta(c))}</span></span>${icon('arrow')}</button>`;
  }
  function hostButton(c,r,i) {
    return `<button class="impactHost" data-result="${i}" data-impact-machine="${e(r.machine)}" data-login="${e(r.login)}"
      data-changed="${r.changed}" aria-pressed="${target===i}">
      <span class="tile ${r.changed?'teal':'gold'}">${icon('screen')}</span>
      <span><strong>${e(r.machine)}</strong><small>${r.changed?'Changed':'Unchanged'} · ${e(value(c,r))}</small></span>
      ${icon('arrow')}</button>`;
  }
  function mapView(){
    const c=change();
    if(!c)return `<p class="impactEmpty">${diff.length?'Only library content changes. See the Nix diff for the complete file.':'The draft matches the saved file.'}</p>`;
    const lanes=new Map();
    c.results.forEach((r,i)=>{
      const id=JSON.stringify([r.config,r.login]);
      if(!lanes.has(id))lanes.set(id,{config:r.config,login:r.login,hosts:[]});
      lanes.get(id).hosts.push(hostButton(c,r,i));
    });
    const people=c.kind==='account'||profile(c);
    const paths=[...lanes.values()].map(({config,login,hosts})=>`<div class="impactLane">
      <div class="impactWho"><span class="tile violet">${icon(login?'home':'layers')}</span>
        <span><strong>${e(login||config||'Unassigned')}</strong>${login?`<small>${e(config||'Unassigned')}</small>`:''}</span></div>
      <div class="impactHosts">${hosts.join('')}</div></div>`).join('');
    return `<div class="between impactSelection"><strong>${e(c.source)} · ${e(c.label)}</strong>
        <span class="sub">${c.affected} machine${c.affected===1?'':'s'} changed · Saved → Draft</span></div>
      <div class="impactCanvas">
        <div class="impactLabels kicker"><span>Changes</span><span>${people?'Accounts':'Configurations'}</span><span>Machines</span></div>
        <div class="impactGraph">
          <svg class="impactWires" aria-hidden="true"></svg>
          <div class="impactChoices" role="group" aria-label="Changes">${changes.map(choiceButton).join('')}</div>
          <div class="impactPaths">${paths||'<p class="impactEmpty">No assigned machines use this setting.</p>'}</div>
        </div>
      </div>${detail()}`;
  }
  function byMachine(){
    const rows=new Map(machines.map(m=>[m.name,[]]));
    changes.forEach((c,i)=>c.results.forEach((r,j)=>{
      rows.get(r.machine)?.push(`<button data-cell="${i}" data-result="${j}" data-changed="${r.changed}" aria-pressed="${choice===i&&target===j}">
        <span>${e([r.login,c.source,c.label].filter(Boolean).join(' · '))}</span>
        <small>${r.changed?'Changed':'Unchanged'} · ${e(value(c,r))}</small></button>`);
    }));
    return `<div class="impactByMachine">${machines.map(m=>`<div class="impactRow" data-host="${e(m.name)}">
      <div><strong>${e(m.name)}</strong><small>${e(m.config||'Unassigned')} · ${m.changed?'Changed':'Unchanged'}</small></div>
      <div>${rows.get(m.name).join('')||'<small>No settings changed.</small>'}</div></div>`).join('')||
      '<p class="impactEmpty">No machines registered. You can still review and save the library.</p>'}</div>${detail()}`;
  }
  function nixDiff(){
    return `<div class="impactDiff"><div class="between"><strong>haenix.nix · ${data.exists?'Update':'Create'}</strong>
      <span>+${added} &nbsp; −${removed}</span></div>
      ${diff.length?`<div class="impactCode" tabindex="0" role="region" aria-label="Nix diff">${diff.map(line=>
        `<span class="${line[0]==='+'?'added':line[0]==='-'?'removed':'same'}">${e(line)}</span>`).join('')}</div>`:
        '<p class="impactEmpty">No file changes.</p>'}</div>`;
  }
  function content() {
    const showingReach=overview&&tab==='map';
    return `<div class="between impactTools"><div class="tabbar" role="group" aria-label="Review view">
      ${views.map(([id,symbol,label])=>`<button data-impact-view="${id}" aria-pressed="${tab===id}">${icon(symbol)}${label}</button>`).join('')}
      </div>${tab==='map'&&!showingReach?sourceAction(change()):''}</div>
      ${showingReach?`<div class="impactReach"><strong>${e(initial.profile||initial.field)} · No pending edits here</strong>
        <p>Current assignments · ${e(overview.machines.join(', ')||'None')}</p>
        ${changes.length?'<button class="impactLink" data-impact-all>Show all changes</button>':''}</div>`:
        tab==='diff'?nixDiff():tab==='machines'?byMachine():mapView()}`;
  }
  function render() {
    return `<section class="impactReview" aria-label="Draft impact">
      <div class="impactCount"><strong>${affected} of ${machines.length} machines affected</strong>
        <small>All edits · Includes offline assignments. No evaluation or deployment.</small></div>
      <div class="impactContent">${content()}</div>
    </section>`;
  }
  function layout() {
    const graph=app.querySelector('.impactGraph');
    if(!graph)return;
    const svg=graph.querySelector('.impactWires');
    const list=graph.querySelector('.impactChoices');
    const selected=list.querySelector('[aria-pressed=true]');
    const bounds=list.getBoundingClientRect(), item=selected.getBoundingClientRect();
    if(item.top<bounds.top||item.bottom>bounds.bottom)list.scrollTop+=item.top-bounds.top-6;
    if(!svg.clientWidth)return;
    const frame=svg.getBoundingClientRect();
    const paths=[];
    function wire(start,end,changed){
      const a=start.getBoundingClientRect(), b=end.getBoundingClientRect();
      const x=a.right-frame.left, y=a.top+a.height/2-frame.top;
      const right=b.left-frame.left, bottom=b.top+b.height/2-frame.top, mid=(right+x)/2;
      paths.push(`<g data-changed="${changed}"><path d="M${x} ${y} C${mid} ${y} ${mid} ${bottom} ${right} ${bottom}"/>
        <circle cx="${x}" cy="${y}" r="2.4"/><circle cx="${right}" cy="${bottom}" r="2.4"/></g>`);
    }
    for(const lane of graph.querySelectorAll('.impactLane')){
      const who=lane.querySelector('.impactWho');
      wire(list,who,!!lane.querySelector('[data-changed=true]'));
      for(const host of lane.querySelectorAll('.impactHost'))wire(who,host,host.dataset.changed==='true');
    }
    svg.innerHTML=paths.join('');
  }
  function click(d) {
    if(d.impactEdit!==undefined||d.impactAccount!==undefined)return edit(change(),d.impactAccount!==undefined?result():null);
    let focus;
    if(d.impactAll!==undefined){
      overview=null;
      focus='[data-impact-change="0"]';
    } else if(d.impactView||d.impactDiff!==undefined){
      tab=d.impactView||'diff';
      focus=`[data-impact-view="${tab}"]`;
    } else if(d.impactChange!==undefined){
      choice=Number(d.impactChange);
      target=0;
      focus=`[data-impact-change="${choice}"]`;
    } else if(d.result!==undefined){
      if(d.cell!==undefined){overview=null;choice=Number(d.cell)}
      target=Number(d.result);
      focus=(tab==='machines'?`[data-cell="${choice}"]`:'')+`[data-result="${target}"]`;
    } else return;
    const pane=app.querySelector('.impactContent');
    pane.innerHTML=content();
    layout();
    pane.querySelector(focus)?.focus({preventScroll:true});
    if(tab==='diff')pane.querySelector('.impactCode .added,.impactCode .removed')?.scrollIntoView({block:'nearest'});
    if(d.result!==undefined)pane.querySelector('.impactDetail')?.scrollIntoView({block:'nearest'});
  }
  return {render,layout,click};
}
