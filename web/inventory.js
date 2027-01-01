// DOM adapter for resolved declarations and the last explicit machine check.
// A port in a policy is never shown as a measured socket or a working route.
function renderInventory({page,view,targets,reading,revision,icon,escapeText:esc,tile,issue}) {
  const areas={
    storage:['Storage & filesystems','server','Disks, swap and monitoring',[
      ['Mounts','fileSystems'],['Swap','swapDevices'],['Compressed swap','zramSwap'],['Disk health','services.smartd.']]],
    hardware:['Hardware','sliders','Devices, firmware and power',[
      ['Devices','hardware.'],['Firmware','hardware.firmware'],['Graphics','hardware.graphics.'],['Bluetooth','hardware.bluetooth.'],['Power','powerManagement.']]],
    containers:['Containers & VMs','box','Runtimes, images and guests',[
      ['Docker','virtualisation.docker.'],['Podman','virtualisation.podman.'],['Guests','virtualisation.libvirtd.'],['NixOS containers','containers.'],['OCI','virtualisation.oci-containers.']]],
    security:['Security','shell','Authentication, privileges and certificates',[
      ['Authentication','security.pam.'],['Privileges','security.sudo.'],['Certificates','security.acme.'],['PolicyKit','security.polkit.'],['Audit','security.audit.']]],
    desktop:['Desktop','screen','Display, sessions and audio',[
      ['Desktop environments','services.desktopManager.'],['Display manager','services.displayManager.'],['X server','services.xserver.'],['Sound','services.pipewire.'],['Fonts','fonts.'],['XDG','xdg.']]],
    system:['System','clock','Boot, locale, time and updates',[
      ['Boot','boot.loader.'],['Kernel','boot.kernel'],['Time','time.'],['Language','i18n.'],['Nix','nix.'],['Updates','system.autoUpgrade.'],['systemd','systemd.']]]
  };
  const hosts=targets.map(t=>({t,r:reading(t.machine)}));
  const sample=view.machine?reading(view.machine).sample:null;
  const stale=r=>!['good','slow'].includes(r.state)||r.verifiedRevision!==revision;
  const stamp=r=>r.measuredAt?esc(new Date(r.measuredAt).toLocaleString()):'Time unknown';
  const nav=(id,text)=>`<button class="outline" data-tab="${id}">${text}${icon('arrow')}</button>`;
  const search=(name,q)=>`<button class="outline" data-option-query="${esc(q)}">${esc(name)}${icon('arrow')}</button>`;
  const browse=`<button class="primary" data-catalog="services">${icon('add')}Browse services</button>`;
  const heading=(name,sub,action='')=>`<div class="between inv-heading"><div><h2>${name}</h2><small>${sub}</small></div>${action}</div>`;
  const status=(r,service)=>{
    if(!service.unit)return '<small>No unit mapping</small>';
    const found=r.sample?.services?.find(item=>item.name===service.unit);
    const state=found?.state||'unknown';
    return `<span class="inv-status" data-observed="${esc(state)}" data-stale="${stale(r)}">${found&&stale(r)?'Last seen · ':''}${esc(state.charAt(0).toUpperCase()+state.slice(1))}</span>`;
  };
  const observed=(t,r,service)=>`<div class="inv-check">${status(r,service)}
    <small>${esc(t.machine)}${r.sample?' · '+stamp(r):' · No sample'}</small></div>`;
  function serviceButton(service,body,cls) {
    const attr=page==='machine'?`data-machine-open="setup:${service.setup}"`:
      service.setup?`data-pick="${service.setup}"`:`data-explore-key="${esc(service.key)}"`;
    return `<button class="${cls}" ${attr}>${body}</button>`;
  }
  function assertions(c,area){
    return c.options.map(({key,value},i)=>{
      const meta=c.inventory.options[i];
      if(area==='network'?!meta.network:area!==meta.section)return '';
      return `<button class="inv-option" data-explore-key="${esc(key)}"><span><code>${esc(key)}</code>
        <small>From ${esc(meta.source)}</small></span><b>${esc(value)}</b>${icon('arrow')}</button>`;
    }).join('');
  }
  function route(c,r) {
    if(!c.destination)return '';
    function endpoint(id,text) {
      const item=c.inventory.services.find(s=>s.setup===id);
      if(!item)return `<button class="inv-end missing" ${page==='machine'?'data-machine-open="setup:caddy"':'data-pick="caddy"'}>${icon('warning')}Missing Jellyfin</button>`;
      return serviceButton(item,`${tile(id)}<span><strong>${esc(item.name)}</strong><small>${esc(text)}</small>${r?status(r,item):''}</span>`,'inv-end');
    }
    return `<div class="inv-route">${endpoint('caddy',c.site)}
      <span class="inv-wire">${c.proxy?'Proxies to':'Serves'}${icon('arrow')}</span>
      ${c.proxy?endpoint('jellyfin','127.0.0.1:8096'):serviceButton(c.inventory.services.find(s=>s.setup==='caddy'),icon('code')+'Static page','inv-end')}</div>`;
  }
  function hostState(t,r){
    const g=r.generations;
    return `<div class="inv-host">
      <button data-inspect-host="${esc(t.machine)}" data-panel="overview">${icon('server')}<strong>${esc(t.machine)}</strong>${machineBadge(r)}</button>
      <span><small>Assigned</small>${esc(t.name)}${t.hasOverrides?' · Overrides':''}</span>
      <button data-inspect-host="${esc(t.machine)}" data-panel="history"><span><small>${g?'Last observed generation':'Running generation'}</small>${g?esc(g.runningMatch):'Unknown'}</span>${icon('arrow')}</button>
      <button data-inspect-host="${esc(t.machine)}" data-panel="services"><span><small>${r.sample?(stale(r)?'Previous check':'Last check'):'Observed'}</small>${r.sample?stamp(r):'Unknown'}</span>${icon('arrow')}</button>
    </div>`;
  }
  function alerts(){
    return hosts.flatMap(({t,r})=>stale(r)?[]:t.inventory.services.map(service=>{
      const entry=r.sample?.services?.find(it=>it.name===service.unit);
      if(service.state!=='Enabled'||!['stopped','failed'].includes(entry?.state))return '';
      const action=page==='machine'?'data-go="services"':`data-inspect-host="${esc(t.machine)}" data-panel="services"`;
      return `<button class="inv-alert" ${action}>${icon('warning')}
        ${esc(service.name)} · Enabled in draft, ${esc(entry.state)} on ${esc(t.machine)} at last check ${icon('arrow')}</button>`;
    })).join('');
  }
  function overview(){
    const c=view,svcs=c.inventory.services;
    const cards=[
      ['services','Services','sync',`${svcs.length} declared · ${svcs.filter(s=>s.state==='Enabled').length} enabled`],
      ['network','Network & firewall','globe',c.destination?`${c.site} → ${c.destination}`:'Routes, firewall rules and listeners'],
      ['users','Users & access','home',`Accounts · ${c.users.length}  /  Managed homes · ${c.users.filter(u=>u.home).length}`],
      ['packages','Packages','box',`${c.systemPackages.length} system packages`],
      ...Object.entries(areas).map(([key,fields])=>[key,...fields])
    ];

    return `${heading('Overview','Configuration intent and last machine observations',nav('network','Network map'))}
      ${c.problem?issue():''}${alerts()}
      ${route(c,c.machine?reading(c.machine):null)}
      <div class="inv-tiles">${cards.map(([id,name,glyph,detail])=>`
        <button class="inv-tile" data-tab="${id}"><span class="tile ocean">${icon(glyph)}</span>
          <span><strong>${name}</strong><small>${esc(detail)}</small></span>${icon('arrow')}</button>`).join('')}</div>
      <div class="between inv-heading"><h3>Assigned machines</h3>${nav('assign','Assignments')}</div>
      ${hosts.map(({t,r})=>hostState(t,r)).join('')||'<small>No machines assigned. You can keep editing offline.</small>'}
      <small>Saving updates the configuration file. A running generation alone does not confirm this draft was deployed.</small>`;
  }
  function services(){
    const rows=view.inventory.services;
    return `${heading('Services','Desired state and last SSH observation · Select a service to edit its source',browse)}
      ${view.problem?issue():''}
      <div class="inv-services">${rows.map(service=>`<div class="inv-service" data-service="${esc(service.path)}">
        ${serviceButton(service,`${service.setup?tile(service.setup):`<span class="tile ocean">${icon('sliders')}</span>`}
          <span><strong>${esc(service.name)}</strong><small>${esc(service.detail)}</small>
          <small>${esc(service.state)} · ${esc(service.source)}</small></span>${icon('arrow')}`,'inv-source')}
        <div>${hosts.map(({t,r})=>{
          const local=t.inventory.services.find(it=>it.path===service.path);
          return local?`<button class="inv-obs" data-inspect-host="${esc(t.machine)}" data-panel="services">${observed(t,r,local)}${local.state!==service.state?`<small>${esc(local.state)} here</small>`:''}</button>`:'';
        }).join('')||'<small>No machine observation</small>'}</div>
        ${search('Options',service.path+'.')}</div>`).join('')||
          '<p class="inv-empty">No services declared yet. Browse services or add a setup in Compose.</p>'}</div>
      ${assertions(view,'services')}
      <div class="inv-links">${nav('graph','Compose')}${nav('network','Network map')}${search('System units','systemd.services.')}</div>
      <small>Configured means a setting exists without an explicit enable switch. Unknown means no matching unit observation. Choose a machine in Edit scope to include machine-only declarations.</small>`;
  }
  function network(){
    const blocks=hosts.length?hosts:[{t:view,r:null}];
    return `${heading('Network map','Declared routes and rules · Listening sockets are separate observations',nav('services','Services'))}
      <div class="inv-links">${search('Firewall','networking.firewall.')}${search('Interfaces','networking.interfaces.')}${search('DNS','networking.nameservers')}${search('VPN','networking.wireguard.')}${search('All networking','networking.')}</div>
      ${blocks.map(({t,r})=>{
        const services=t.inventory.services.filter(s=>s.setup!=='caddy'&&!(s.setup==='jellyfin'&&t.proxy));
        const rules=assertions(t,'network');
        const targetName=esc(t.machine);
        const onTarget=t.machine&&!view.machine;
        const listen=r?.sample?.listeners||[];
        return `<article class="inv-network" data-network-host="${targetName}">
          <div class="between"><h3>${icon('server')}${targetName||esc(t.name)}</h3>
            ${r?`<button data-inspect-host="${targetName}" data-panel="network">${machineBadge(r)}Inspect ${icon('arrow')}</button>`:'<small>No machine assigned</small>'}</div>
          <div class="inv-plan" ${onTarget?`data-route-scope="${targetName}"`:''}>
            ${onTarget?'<small>Select a service or setting below to edit only this machine.</small>':''}
            ${route(t,r)}
            ${services.length?`<div class="inv-branches">${services.map(s=>serviceButton(s,`<span><strong>${esc(s.name)}</strong><small>${esc(s.setup?s.detail:s.state)}</small>${r?status(r,s):''}</span>`,'inv-leaf')).join('')}</div>`:''}
            ${!t.destination&&!services.length?'<small>No service routes declared.</small>':''}
            <h3>Declared firewall & network settings</h3>
            ${t.exposure.map(rule=>`<small>${esc(rule)}</small>`).join('')}
            ${rules||(!t.exposure.length?'<small>No explicit opening requested through these controls.</small>':'')}
          </div>
          ${r?`<div class="inv-sockets"><h3>Listening sockets</h3><small>${r.sample?(stale(r)?'Previous sample · ':'Last checked · ')+stamp(r)+' · '+esc(r.sample.listenersStatus||'unavailable'):'Unknown · No machine sample'}</small>
            ${listen.length?`<div class="inv-links">${listen.map(l=>`<code>${esc(l.protocol.toUpperCase())} ${esc(l.address.includes(':')?'['+l.address+']':l.address)}:${esc(l.port)}</code>`).join('')}</div>`:''}</div>`:''}
        </article>`;
      }).join('')}
      <small>Lines show configuration relationships. A firewall rule or listening socket does not prove a service is reachable.</small>`;
  }
  function detail(){
    const [name,,description,paths]=areas[page];
    const measured=sample&&page==='storage'?`${sample.rootFs||'Root filesystem'} · ${sample.usedGiB} / ${sample.totalGiB} GiB used`:
      sample&&page==='hardware'?`${sample.architecture} · ${sample.cores} cores · ${sample.totalMiB} MiB · ${sample.firmware}`:'';
    return `${nav('overview','Overview')}${heading(name,description)}
      ${measured?`<small>Last sample · ${stamp(reading(view.machine))} · ${esc(measured)}</small>`:''}
      <div class="inv-links">${paths.map(([label,prefix])=>search(label,prefix)).join('')}</div>
      ${page==='containers'||page==='system'?view.parts.filter(p=>p.id==='containers'?(page==='containers'):page==='system'&&['essentials','maintenance'].includes(p.id)).map(p=>`<button class="outline" data-pick="${p.id}">${tile(p.id)}${esc(p.summary)}${icon('arrow')}</button>`).join(''):''}
      <h3>Declared settings</h3>${assertions(view,page)||'<small>No individual settings declared in this section.</small>'}
      ${['storage','hardware'].includes(page)?hosts.map(({t})=>`<button class="outline" data-inspect-host="${esc(t.machine)}" data-panel="hardware">${icon('server')}${esc(t.machine)} · Hardware & usage ${icon('arrow')}</button>`).join(''):''}
      ${page==='security'?nav('users','Users & access'):''}`;
  }
  if(page==='machine'){
    const summary=alerts()+route(view,reading(view.machine));
    return summary?`<section class="inventory inv-summary" aria-label="Service overview">${summary}</section>`:'';
  }
  const render={overview,services,network};
  return `<section class="inventory" data-inventory="${page}">${(render[page]||detail)()}</section>`;
}
