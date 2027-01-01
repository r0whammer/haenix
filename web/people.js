// The composer supplies resolved homes and source declarations. Views here
// only choose a focus, label those sources and draw the visible connections.
function composerPeople({c,profiles,reach,focus,list,profileMode,icon,escapeText:e}) {
  const chosen=c.users.find(u=>u.name===focus)||c.users[0];
  const tone=i=>['teal','ocean','violet','gold'][i%4];
  const count=(items,label)=>items.length+' '+label+(items.length===1?'':'s');
  const profileName=i=>e(profiles[i].home.name);
  const profileSymbol=i=>`<span class="tile ${tone(i)}">${icon(['shell','code','layers','home'][i%4])}</span>`;
  const create=`<button class="outline" data-act="new-profile">${icon('add')}New profile</button>`;
  function toggle(u,i){
    const linked=u.links.includes(profiles[i].home.name);
    const label=(linked?'Unlink ':'Link ')+profileName(i)+(linked?' from ':' to ')+e(u.name);
    return `<button class="peopleToggle ${tone(i)}" data-link="${i}" data-for="${e(u.name)}"
      aria-pressed="${linked}" aria-label="${label}" title="${label}">${icon(linked?'check':'add')}</button>`;
  }
  if(profileMode)return `<section class="details people">
    <div class="between"><h2>Home profiles</h2>${create}</div>
    <p class="sub">Profiles are shared across this folder. Edits reach all linked accounts. Use the account buttons to change links on ${e(c.machine||c.name)}.</p>
    ${profiles.map(({home:p,usedBy},i)=>`<section class="profileBox">
      <div class="between"><div class="row">${profileSymbol(i)}<h3>${e(p.name)}</h3>${impactBadge(reach,'profile',p.name,e)}</div>
        <div class="row"><button class="outline" data-packages="profile:${e(p.name)}">${icon('box')}Packages</button>
        <button class="outline" data-profile="${i}">Edit profile ${icon('arrow')}</button></div></div>
      <p>${e([...p.programs,...p.packages,...p.variables.map(x=>x.key+'='+x.value)].join(' · ')||'No settings yet')}</p>
      <div class="peopleSources"><strong>Linked accounts</strong>
        ${usedBy.map(name=>`<small>${e(name)}</small>`).join('')||'<small>None yet</small>'}</div>
      <div class="row">${c.users.map(u=>`<span class="row">${toggle(u,i)}${e(u.name)}</span>`).join('')}</div>
    </section>`).join('')||'<div class="info">Create a profile with programs, packages and variables to share between users.</div>'}
  </section>`;
  function account(u,i){
    const name=e(u.name);
    const local=c.machine?(c.localUsers.includes(u.name)?(c.inheritedUsers.includes(u.name)?'Overridden':'Machine only'):'Inherited'):
      c.includes.length?(c.localUsers.includes(u.name)?(c.inheritedUsers.includes(u.name)?'Overridden':'Local'):'From '+e(u.origin)):'';
    const identity=[u.role==='admin'?'Admin':'Member',u.home?count(u.links,'link'):'Account only',local];
    return `<div class="personNode ${chosen===u?'personActive':''}" data-person-node="${i}">
      <button data-person="${name}" class="personSelect" aria-pressed="${chosen===u}">
        <span class="tile avatar ${tone(i+2)}">${name.slice(0,2).toUpperCase()}</span>
        <span>${e(u.full||u.name)}<small>${identity.filter(Boolean).join(' · ')}</small></span>
        ${u.conflicts.length?icon('warning'):''}</button>
      <div class="peopleTools">
        <button data-account="${name}" aria-label="Edit account ${name}" title="Edit account">${icon('sliders')}</button>
        ${u.home?`<button data-home="${name}" aria-label="Home Manager for ${name}" title="Edit home settings">${icon('home')}</button>`:''}
      </div>
      ${list?`<div class="row">${u.links.map(n=>`<button class="profileChip" data-profile="${profiles.findIndex(p=>p.home.name===n)}">${icon('shared')}${e(n)}</button>`).join('')}</div>`:''}
    </div>`;
  }
  function profileNode({home,usedBy},i){
    return `<div class="personNode ${tone(i)} ${chosen?.links.includes(home.name)?'linkedNode':''}" data-profile-node="${i}">
      <div class="impactProfile"><button class="personSelect" data-profile="${i}">${profileSymbol(i)}
        <span>${e(home.name)}<small>${count(usedBy,'link')} · ${count(home.packages,'package')}</small></span></button>
        ${impactBadge(reach,'profile',home.name,e)}</div>
      ${chosen?toggle(chosen,i):''}</div>`;
  }
  function effective(u){
    if(!u.home)return `<small>Home Manager is off. System packages are available to this account.</small>`;
    const linked=profiles.filter(p=>u.links.includes(p.home.name)).map(p=>p.home);
    const rows=[...linked,{name:'Personal',packages:u.personalPackages,programs:u.personalPrograms,variables:u.personalVariables}];
    const conflicts=u.conflicts.map(key=>`<div class="info conflict" role="alert">
      <strong>${e(key)} has several values. Choose one for ${e(u.name)}.</strong>
      <div class="row">${linked.map(p=>{
        const item=p.variables.find(x=>x.key===key);
        return item?`<button class="outline" data-resolve="${e(key)}" data-for="${e(u.name)}" data-value="${e(item.value)}">${e(p.name)} · ${e(item.value)}</button>`:'';
      }).join('')}</div></div>`).join('');
    const sources=(kind,name)=>rows.filter(p=>p[kind].includes(name)).map(p=>e(p.name)).join(' + ');
    return `${conflicts}
      <div class="row">${u.links.map(n=>`<button class="profileChip" data-profile="${profiles.findIndex(p=>p.home.name===n)}">${icon('shared')}${e(n)}</button>`).join('')}
      <button class="smallbtn" data-edit-links="${e(u.name)}">${icon('add')}Manage links</button></div>
      <details class="peopleSources">
        <summary>${count(u.packages,'package')} · ${count(u.programs,'program')} · ${count(u.variables,'variable')} · Show sources</summary>
        ${['packages','programs'].map(kind=>u[kind].map(n=>`<div class="between"><code>${e(n)}</code><small>${kind==='programs'?'Program':'Package'} · ${sources(kind,n)}</small></div>`).join('')).join('')}
        ${u.variables.map(v=>`<div class="between"><code>${e(v.key)}=${e(v.value)}</code><small>${rows.flatMap(p=>p.variables.filter(x=>x.key===v.key).map(x=>e(p.name)+' · '+e(x.value))).join(' / ')}</small></div>`).join('')}
      </details>`;
  }
  return `<section class="details people">
    <div class="between"><h2>Users</h2>
      <div class="row"><div class="scope"><button data-people="map" aria-pressed="${!list}">${icon('graph')}Map</button>
      <button data-people="list" aria-pressed="${list}">${icon('matrix')}List</button></div>
      <button class="primary" data-act="add-user">${icon('add')}Add user</button></div>
    </div>
    <p class="sub">${c.machine||c.includes.length?'Editing an inherited user replaces the entire account on '+e(c.machine||c.name)+'.':
      'Assigned machines inherit these accounts. Home Manager is optional for each user.'}</p>
    <div class="peopleMap ${list?'peopleList':''}">
      <div class="peopleLabels"><span>Accounts</span><span>Home profiles</span></div>
      <div class="peopleGrid">
        ${list?'':'<svg aria-hidden="true" class="peopleLines"></svg>'}
        <div class="peopleCol">${c.users.map(account).join('')||'<small>Add an account to link home profiles.</small>'}</div>
        <div class="peopleCol">${profiles.map(profileNode).join('')||'<small>Create a profile to share programs, packages and variables.</small>'}</div>
      </div>
      <div class="between"><small>${chosen?'Select an account, then use + or ✓ to change its links.':'Profiles can be created before accounts.'}</small>${create}</div>
    </div>
    ${chosen?`<div class="peopleFocus"><div class="between">
      <h3>${e(chosen.name)} · ${e(chosen.shell)}${chosen.groups.length?' · '+e(chosen.groups.join(', ')):''}</h3>
      <div class="row"><button class="outline" data-edit-user="${e(chosen.name)}">Edit user</button>
      ${chosen.home?`<button class="outline" data-packages="user:${e(chosen.name)}">${icon('box')}Personal packages</button>`:''}
      <button data-edit-links="${e(chosen.name)}" class="outline">${icon('home')}${chosen.home?'Home settings':'Set up home'}</button></div></div>
      ${effective(chosen)}</div>`:''}
    <div class="between peopleSystem"><div><h3>System packages</h3>
      <small>${e(c.systemPackages.join(', ')||'No packages selected')} · ${c.localPackages?'Machine override':'Everyone on '+e(c.machine||c.name)}</small></div>
      <div class="row">${c.localPackages?'<button data-act="inherit-packages">Inherit packages</button>':''}
      <button class="outline" data-packages="system">${icon('box')}Browse packages</button></div></div>
    <small>Configure credentials or authorized keys separately before relying on a login.</small>
  </section>`;
}

function drawPeopleConnections(app,users,profiles,focus) {
  const svg=app.querySelector('.peopleLines');
  if(!svg)return;
  const frame=svg.getBoundingClientRect();
  const active=Math.max(0,users.findIndex(u=>u.name===focus));
  const lines=[];
  users.forEach((user,index)=>{
    const from=app.querySelector(`[data-person-node="${index}"]`).getBoundingClientRect();
    const x=from.right-frame.left,y=from.top+from.height/2-frame.top;
    for(const name of user.links){
      const i=profiles.findIndex(p=>p.home.name===name);
      const el=app.querySelector(`[data-profile-node="${i}"]`);
      if(!el)continue;
      const to=el.getBoundingClientRect(),a=to.left-frame.left,b=to.top+to.height/2-frame.top;
      const middle=(a+x)/2;
      const line=`<path d="M${x},${y} C${middle},${y} ${middle},${b} ${a},${b}" stroke="${getComputedStyle(el).getPropertyValue('--tone')}" fill="none"
        ${index===active?'stroke-width="2.5"':'stroke-width="1.6" stroke-dasharray="4 3" opacity=".48"'}/>`;
      if(index===active)lines.push(line);else lines.unshift(line);
    }
  });
  svg.innerHTML=lines.join('');
}
