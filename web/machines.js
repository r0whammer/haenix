// Render only the session observations and capabilities supplied by the host.
function machineBadge(info) {
  // Only fixed labels and glyphs enter the HTML used inside shelf and map buttons.
  const states = {
    missing: ['SSH not set up','M14 12a5 5 0 1 0-2-2L3 19v3h4v-3h3v-3l4-4ZM17 7h.1'],
    disconnected: ['Disconnected','M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0zM12 18v4'],
    pending: ['Checking…','M21 12a9 9 0 1 1-9-9'],
    good: ['SSH verified'],
    slow: ['Slow check'],
    offline: ['Offline','M3 3l18 18M3 8a14 14 0 0 1 1.5-1M9 5a14 14 0 0 1 12 3M6 12q1.5-1.5 3-1.8M15 10q1.5.5 3 2M9 16q3-2 6 0m-3 4h.1'],
    invalid: ['Auth rejected','M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3'],
    blocked: ['Host key blocked','M12 2 4 5v6q0 7 8 11 8-4 8-11V5l-8-3Zm0 6v5m0 3v.1'],
    failed: ['Check failed','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9l6 6m0-6-6 6']
  };
  const state = Object.hasOwn(states,info?.state) ? info.state : 'missing';
  const [label,path] = states[state];
  const glyph = d => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const bars = '<span class="machine-signal" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  const warnings = {cpu:'High CPU usage',memory:'High memory usage',disk:'Root filesystem almost full'};
  const warning = Object.hasOwn(warnings,info?.pressure) ? warnings[info.pressure] : '';
  return `<span class="machine-badge" data-state="${state}">${path?glyph(path):bars}${label}${warning?
    `<span class="machine-warning" role="img" aria-label="${warning}" title="${warning}">${glyph('M12 3 2 21h20zM12 9v5m0 3v.1')}</span>`:''}</span>`;
}

function machinePanel({app, host, view, configs, info, revision, enabled, interactive, terminal, escapeText, icon, onInspect, onMosh, onAssign, onOpen, summary}, initialTab) {
  const panel = app.querySelector('#machine-panel');
  const {state='missing', message, sample, settings, pressure, history=[], measuredAt, durationMs} = info || {};
  const checked = state==='good' || state==='slow', pending = state==='pending';
  const esc = escapeText;
  const tabs = {overview:'Overview',processes:'Processes',services:'Services',network:'Network',
    hardware:'Hardware',history:'History',ssh:'SSH',mosh:'Mosh'};
  if (!onMosh) delete tabs.mosh;
  const symbols = {
    cpu:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
    memory:'M2 6h20v11H2zM5 10h2v3H5zm6 0h2v3h-2zm6 0h2v3h-2zM5 17v2m4-2v2m6-2v2m4-2v2',
    disk:'M2 14 5 5h14l3 9v6H2zM2 14h20M6 17h.2M10 17h.2',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5l-8-3Zm-3 10 2 2 4-4',
    next:'m9 6 6 6-6 6'
  };
  const glyph = key => `<svg aria-hidden="true" viewBox="0 0 24 24" class="machine-glyph"><path d="${symbols[key]}"/></svg>`;
  const note = text => `<div class="machine-note">${glyph('shield')}<span>${text}</span></div>`;
  const link = (tab,label) => `<button type="button" class="machine-link" data-go="${tab}">${label}${glyph('next')}</button>`;
  const stamp = measuredAt ? `<time class="machine-stamp">${esc(new Date(measuredAt).toLocaleString())}</time>` : '';
  const refresh = settings && enabled ? `<button type="button" class="machine-link" data-inspect="refresh"
    ${pending?'disabled':''}>Refresh${icon('sync')}</button>` : '';
  const heading = title => `<div class="between machine-heading">
    <div class="row"><h3>${title}</h3>${stamp}</div>${refresh}</div>`;
  const stale = sample && !checked ? `<div class="info machine-stale">Last successful sample · These readings may be out of date.</div>` : '';
  const cores = () => `${esc(sample.cores)} ${sample.cores===1?'core':'cores'}`;
  const memory = () => sample.totalMiB>=1024 ?
    `${(sample.usedMiB/1024).toFixed(1)} / ${(sample.totalMiB/1024).toFixed(1)} GiB` :
    `${esc(sample.usedMiB)} / ${esc(sample.totalMiB)} MiB`;
  const storage = () => `${esc(sample.usedGiB)} / ${esc(sample.totalGiB)} GiB`;

  function notice(tab) {
    const fallback = {
      missing:'Connect once to read system details. You can assign a configuration offline.',
      pending:'Waiting for SSH sign-in and a read-only sample.',
      disconnected:'Connect again to take a new sample. Your settings are available for this session.',
      slow:'The last inspection succeeded but took longer than usual.',
      offline:'No reply from the machine. Check the address, network and SSH port.',
      invalid:'Check the SSH user and sign-in method before trying again.',
      blocked:'Verify the host key independently and check your OpenSSH known_hosts file.',
      failed:'The inspection did not finish. Check your SSH settings before trying again.'
    };
    const text = enabled ? message || fallback[state] : 'This launcher has SSH inspection disabled. You can still assign and preview configurations.';
    if (!text) return '';
    const setup = enabled && !pending && !checked && tab!=='ssh';
    return `<div class="machine-callout" role="status">
      ${icon(!enabled?'screen':pending||checked?'clock':'warning')}<span>${esc(text)}</span>
      ${setup?`<button type="button" class="primary" data-go="ssh">${settings?'SSH settings':'Set up SSH'}${glyph('next')}</button>`:''}
    </div>`;
  }

  function connection() {
    const reached = checked || state==='invalid' || state==='blocked';
    const auth = {invalid:'Rejected',blocked:'Blocked',missing:'Not set up',pending:'Pending'};
    const duration = pending ? 'Pending' : durationMs>0 || (checked && durationMs===0) ? `${esc(durationMs)} ms` : 'Unavailable';
    return `<div class="machine-stack compact">
      <div class="machine-connection">
        <div><small>Reachability</small><b>${reached?'Reachable':state==='offline'?'No reply':pending?'Checking…':'Unknown'}</b></div>
        <div><small>Authentication</small><b>${checked?'Verified':esc(auth[state]||'Not checked')}</b></div>
        <div><small>Duration</small><b>${duration}</b></div>
      </div>
      <small>Inspection time includes SSH sign-in and sampling. The connection closes after each check.</small>
    </div>`;
  }

  // A single observation has a level, but no trend yet.
  function meter(value) {
    return `<svg class="machine-meter" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
      <rect width="${Math.min(100,Number(value))}" height="1" fill="currentColor"/></svg>`;
  }
  function chart(key) {
    if (history.length<2) return meter(sample[key]);
    const points = history.map((s,i) =>
      `${(120*i/(history.length-1)).toFixed(2)},${(37-s[key]*.34).toFixed(2)}`).join(' ');
    return `<svg class="machine-chart" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="trend-${key}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".28"/>
        <stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
      <polygon points="0,40 ${points} 120,40" fill="url(#trend-${key})"/>
      <polyline points="${points}" stroke="currentColor" stroke-width="1.7" vector-effect="non-scaling-stroke" fill="none"/>
    </svg>`;
  }
  function metrics() {
    const rows = [
      ['cpu','CPU',cores(),'High CPU usage'],
      ['memory','Memory',memory(),'High memory usage'],
      ['disk','Storage',storage(),'Root filesystem almost full']
    ];
    const hot = rows.find(([key]) => key===pressure);
    return `<section class="machine-stack compact">
      ${heading('Resource usage')}${stale}
      <div class="machine-metrics">${rows.map(([key,label,detail]) => `
        <button type="button" class="outline ${pressure===key?'attention':''}" data-metric="${key}"
          title="${key==='disk'?'View root filesystem':'View processes by '+label}">
          <span class="row">${glyph(key)}${label}</span><strong>${esc(sample[key])}%</strong>
          <small>${detail}</small>${chart(key)}
        </button>`).join('')}</div>
      ${history.length>1?`<small>${history.length} samples · Oldest to newest, one point per inspection</small>`:''}
      ${hot?`<div class="machine-callout machine-pressure">${icon('warning')}
        <span><b>${hot[3]}</b><small>${esc(sample[hot[0]])}% of ${hot[0]==='disk'?'root storage':hot[1]} in use at the last sample.</small></span>
        <button type="button" class="outline" data-drill="${hot[0]}">${hot[0]==='disk'?'View storage':'View processes'}${icon('arrow')}</button>
      </div>`:''}
    </section>`;
  }
  function overview() {
    const assignment = view?.name || '';
    return `${sample?metrics():`<div class="between"><div class="row">${glyph('cpu')}<small>Resource usage appears after the first successful inspection.</small></div>${refresh}</div>`}
      ${view?summary(view):''}
      <section class="machine-section machine-stack compact">
        <div class="between"><h3>${checked?'Last SSH check':'Connection'}</h3>
          <div class="row">${link('ssh','SSH settings')}${onMosh?link('mosh','Mosh terminal'):''}</div></div>${connection()}
      </section>
      <section class="machine-section machine-stack compact">
        <label class="field"><span>Configuration <span class="sub">· Optional</span></span>
          <select name="config" ${pending?'disabled':''}>${['',...configs].map(name =>
            `<option value="${esc(name)}" ${name===assignment?'selected':''}>${esc(name||'Unassigned')}</option>`).join('')}</select>
        </label>
        ${view?`<div class="machine-wires">
          <div><div class="row">${icon('layers')}<b>${esc(assignment)}</b></div>
            <small>${view.parts.length} module${view.parts.length===1?'':'s'} · ${view.users.length} user${view.users.length===1?'':'s'}</small></div>
          <span></span>
          <div><div class="row">${icon('server')}<b>${esc(host)}</b></div><small>${view.hasOverrides?'Machine overrides':'Configuration assigned'}</small></div>
        </div>
        <div class="machine-stack compact"><small>Changes stay in the draft until saved.</small>
          <div class="row">
            <button class="outline" type="button" data-machine-open="overview" ${pending?'disabled':''}>${icon('editor')}Configuration overview</button>
            <button class="outline" type="button" data-machine-open="services" ${pending?'disabled':''}>Service settings</button>
            <button class="outline" type="button" data-machine-open="network" ${pending?'disabled':''}>${icon('globe')}Network map</button>
          </div>
          <div class="row"><button class="outline" type="button" data-machine-open="map" ${pending?'disabled':''}>${icon('graph')}Map</button>
          <button class="outline" type="button" data-machine-open="preview" ${pending?'disabled':''}>${icon('preview')}Preview</button></div>
        </div>`:`<small>${configs.length?'Choose a configuration to preview its settings here.':'Create a configuration in the editor to assign it here.'}</small>`}
      </section>
      <div class="machine-section between">
        <div><b>Hardware</b><small>${sample?`${esc(sample.architecture)} · ${cores()} · ${esc(sample.totalMiB)} MiB`:'No hardware snapshot'}</small></div>
        ${link('hardware','View details')}
      </div>`;
  }

  function observations({title,source,status,rows,columns,placeholder,render,description}) {
    const header = heading(title)+stale;
    if (!sample) return `${header}<small>Unknown until the first successful SSH check.</small>`;
    if (!status || status==='unavailable') {
      return `${header}<small>Unknown. This sample has no readings from ${source}.</small>`;
    }
    const partial = status==='partial' ?
      '<div class="info machine-partial">Partial sample · Some entries could not be included.</div>' : '';
    return `${header}${partial}${note(description)}
      ${rows.length?`<div class="machine-stack compact">
        <label class="machine-search">${glyph('search')}
          <input type="search" name="sample-filter" aria-label="Filter ${title.toLowerCase()}" placeholder="${placeholder}" spellcheck="false">
        </label>
        <small role="status" id="sample-count">${rows.length} of ${rows.length} sampled entries</small>
        <table class="machine-observations" aria-label="${title}">
          <thead><tr>${columns.map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(render).join('')}</tbody>
        </table>
      </div>`:`<small>No entries reported by ${source} in this sample.</small>`}`;
  }

  function services() {
    return observations({
      title:'System services', source:'systemd', status:sample?.servicesStatus, rows:sample?.services,
      columns:['Unit','State'], placeholder:'Unit name or state',
      description:'Up to 128 loaded systemd services. A missing unit has unknown state. Running alone does not confirm service health.',
      render:unit=>`<tr><th scope="row"><code>${esc(unit.name)}.service</code></th>
        <td data-unit-state="${esc(unit.state)}">${esc(unit.state)}</td></tr>`
    });
  }

  function network() {
    return observations({
      title:'Local listeners', source:'ss', status:sample?.listenersStatus, rows:sample?.listeners,
      columns:['Local address','Protocol','Port'], placeholder:'Address, protocol or port',
      description:'Up to 64 TCP listeners and unconnected UDP sockets. Local bindings alone cannot confirm firewall access or reachability from another machine.',
      render:socket=>`<tr><th scope="row"><code>${esc(socket.address)}</code></th>
        <td>${esc(socket.protocol.toUpperCase())}</td><td>${esc(socket.port)}</td></tr>`
    });
  }

  function hardware() {
    if (!sample) return `${heading('No hardware snapshot')}<small>A successful inspection reports the platform, firmware, memory and root filesystem.</small>`;
    const uptime = sample.uptimeSec;
    const elapsed = uptime>=86400 ? `${Math.floor(uptime/86400)} d ${Math.floor(uptime/3600)%24} h` :
      uptime>=3600 ? `${Math.floor(uptime/3600)} h ${Math.floor(uptime/60)%60} min` :
      uptime>=60 ? `${Math.floor(uptime/60)} min` : `${esc(uptime)} s`;
    const rows = [
      ['System',sample.system],['Kernel',sample.kernel],['Architecture',sample.architecture],
      ['Processor',cores()],['Memory used',memory()],['Firmware',sample.firmware],['Uptime',elapsed]
    ];
    return `${heading('Hardware snapshot')}${stale}
      <table class="machine-facts"><tbody>${rows.map(([label,value]) =>
        `<tr><th scope="row">${label}</th><td>${esc(value || 'Unknown')}</td></tr>`).join('')}</tbody></table>
      <section class="machine-stack compact">
        <div class="between"><b>Root filesystem · ${esc(sample.rootFs || 'Unknown')}</b><small>${storage()} used</small></div>
        ${meter(sample.disk)}<small>${esc(sample.disk)}% used on /</small>
      </section>
      ${note('Read-only observations. Inspecting this machine leaves its disks and your configuration unchanged.')}`;
  }

  function generationDiff(snapshot,row) {
    const target = (title,system) => `<div><small>${title}</small><b>${esc(system.label||'Unknown')}</b>
      <code>${esc(system.path||'Store path unavailable')}</code></div>`;
    return `<b>${esc(row.comparison)}</b><div class="generation-paths">
      ${target('Running system',snapshot.running)}${target('Generation '+esc(row.number),row.system)}
    </div>`;
  }

  function generationHistory() {
    const ready = enabled && checked && info.verifiedRevision===revision;
    const snapshot = ready && info.generations;
    const time = ms => ms ? `<time datetime="${new Date(ms).toISOString()}">${esc(new Date(ms).toLocaleString())}</time>` : 'Unknown';
    const title = `<div class="between machine-heading">
      <div class="row"><h3>Generation history</h3>
        ${snapshot?`<span class="machine-stamp">${time(snapshot.measuredAt)}</span>`:''}</div>
      <button type="button" class="outline" data-inspect="history" ${ready?'':'disabled'}>${icon('sync')}Refresh history</button>
    </div>`;
    const readOnly = note('Read only. Refresh runs a separate SSH check. Comparing generations leaves the machine, saved configuration and application data unchanged.');
    if (!snapshot) {
      const hint = pending ? 'Waiting for the SSH check…' : ready ?
        'Refresh history to see the running NixOS system, selected profile and previous generations.' :
        checked ? 'The draft changed. Refresh the SSH check before reading history.' :
        'A successful SSH check is required to read history.';
      return `${title}<div class="between"><small role="status">${hint}</small>${!ready&&!pending?refresh:''}</div>${readOnly}`;
    }
    const {running,runningMatch,profile,selected,health,entries} = snapshot;
    return `${title}
      <section id="machine-history" class="machine-stack compact" aria-label="System observations">
        <div class="machine-connection">
          <div><small>Running system</small><b>${esc(runningMatch)}</b><small>${esc(running.label||'Unknown')}</small></div>
          <div><small>Selected profile</small><b>${esc(selected)}</b><small>${esc(profile.label||'Unknown')}</small></div>
          <div><small>System health</small><b data-health="${esc(health)}">${esc(health)}</b><small>systemd · Current host</small></div>
        </div>
        <details><summary>Selected profile · ${esc(snapshot.comparison)}</summary>
          <div class="generation-paths">
            <div><small>/run/current-system</small><code>${esc(running.path||'Unknown')}</code></div>
            <div><small>/nix/var/nix/profiles/system</small><code>${esc(profile.path||'Unknown')}</code></div>
          </div>
        </details>
        <small>Health describes this system now. Previous generations have no recorded health checks here.</small>
      </section>
      ${entries.length?`<section class="machine-stack compact machine-section">
        <label class="field">Compare with the running system
          <select id="generation-compare">${entries.map(row=>`<option value="${esc(row.number)}">Generation ${esc(row.number)} · ${esc(row.system.label||'Unavailable')}</option>`).join('')}</select>
        </label>
        <div id="generation-diff" class="machine-stack compact" role="status" aria-atomic="true">${generationDiff(snapshot,entries[0])}</div>
      </section>
      <section class="machine-section machine-stack compact">
        <h3>System generations</h3>
        <table class="generation-list" aria-label="System generations, highest number first">
          <thead><tr><th scope="col">Generation</th><th scope="col">System label</th><th scope="col">Link modified</th></tr></thead>
          <tbody>${entries.map(row=>`<tr data-generation="${esc(row.number)}">
            <th scope="row"><b>${esc(row.number)}</b><small>${esc(row.status)}</small></th>
            <td>${esc(row.system.label||'Unavailable')}</td><td>${time(row.modifiedAt)}</td>
          </tr>`).join('')}</tbody>
        </table>
        <small>Link times can differ from activation times. Missing or unreadable targets appear as unavailable.</small>
      </section>`:`<div class="info" role="status">No numbered system profiles were readable. Check that this is a NixOS machine and the SSH user can read its profiles.</div>`}
      ${readOnly}`;
  }

  const columns = {name:'Process',pid:'PID',user:'UID',cpu:'CPU',rss:'Memory'};
  let sort = 'cpu', descending = true, filter = '', expanded = null;
  function processes() {
    if (!sample) return `${heading('No process sample')}<small>Check this machine over SSH to read process activity.</small>`;
    if (!sample.processAccess) return `${heading('Processes unavailable')}${stale}
      <div class="info problem">The SSH account could not read the process list. Check its permissions on this machine.</div>
      <div>${link('ssh','SSH settings')}</div>`;
    return `${heading('Processes')}${stale}
      <label class="machine-search">${glyph('search')}
        <input name="filter" type="search" aria-label="Filter processes" placeholder="Process, PID, UID or state" value="${esc(filter)}" spellcheck="false">
      </label>
      <div class="machine-stack compact">
        <div class="machine-scroll"><table class="machine-processes" aria-label="Process sample">
          <thead><tr>${Object.entries(columns).map(([key,label]) =>
            `<th scope="col"><button type="button" data-sort="${key}">${label}</button></th>`).join('')}</tr></thead>
          <tbody></tbody>
        </table></div>
        <div class="between"><small role="status" id="machine-count"></small>
          <button type="button" class="machine-link" data-clear>Clear filter</button>
        </div>
      </div>
      ${note('Up to 64 processes from a limited scan. CPU is the share of total capacity over about 250 ms. Memory is resident size. Select a process for details.')}`;
  }

  function processRows() {
    const query = filter.trim().toLowerCase();
    const rows = sample.processes.filter(p =>
      [p.name,p.pid,p.user,p.state].some(s => String(s).toLowerCase().includes(query)));
    const key = {cpu:'cpuTenths',rss:'rssKiB'}[sort] || sort;
    rows.sort((a,b) => (descending?-1:1) * (key==='name'?a.name.localeCompare(b.name):a[key]-b[key]));
    for (const button of card.querySelectorAll('[data-sort]')) {
      button.parentElement.setAttribute('aria-sort',button.dataset.sort===sort?descending?'descending':'ascending':'none');
    }
    $('.machine-processes tbody').innerHTML = rows.map(p => {
      const pid = esc(p.pid), open = pid===expanded;
      const cpu = p.cpuTenths/10, mib = p.rssKiB/1024;
      const size = mib>=1024 ? `${(mib/1024).toFixed(1)} GiB` : mib>=1 ? `${mib.toFixed(1)} MiB` : `${esc(p.rssKiB)} KiB`;
      return `<tr>
        <td><button type="button" data-pid="${pid}" aria-expanded="${open}">${glyph('next')}${esc(p.name)}</button></td>
        <td>${pid}</td><td>${esc(p.user)}</td>
        <td class="machine-bar">${meter(cpu)}${cpu.toFixed(1)}%</td>
        <td class="machine-bar">${sample.totalMiB?meter(100*mib/sample.totalMiB):''}${size}</td>
      </tr>${open?`<tr class="machine-detail"><td colspan="5"><b>${esc(p.name)}</b> · ${esc(p.state)}
        <small>PID ${pid} · Effective UID ${esc(p.user)} · ${esc(p.rssKiB)} KiB resident</small></td></tr>`:''}`;
    }).join('') || `<tr><td class="machine-empty" colspan="5">${filter?'No matching processes':'No processes in this sample'}</td></tr>`;
    $('#machine-count').textContent = `${rows.length} of ${sample.processes.length} sampled processes`;
    $('[data-clear]').hidden = !filter;
  }

  const methods = {
    agent:['SSH agent','OpenSSH asks your SSH agent for identities. Unlock the agent before connecting.'],
    key:['Private key','Choose a local private key by filename. Never paste the key itself.'],
    password:['Password','Enter your password only in the host’s SSH prompt.'],
    cert:['OpenSSH certificate','Enter the filenames of the certificate and its matching private key.'],
    fido:['YubiKey / FIDO2 security key','Use the local key handle file. Touch the device when prompted. Enter any PIN only in the security key prompt.'],
    mfa:['Keyboard-interactive / MFA','Answer challenges only in the host’s SSH prompt.']
  };
  const needsPrompt = method => !interactive && (method==='password' || method==='mfa');
  const defaults = {user:'',port:'22',method:'agent',key:'',certificate:'',jump:'',timeout:'10',alive:'30'};
  const terminalMethods = {auto:['Automatic','Let OpenSSH in the terminal choose a sign-in method.'],...methods};
  const canLaunch = ['linux','msys2','cygwin'].includes(terminal);
  const terminalHint = {
    linux:'The terminal uses your Linux SSH keys and known_hosts.',
    msys2:'Mintty uses MSYS2 SSH keys, agent and known_hosts. These can differ from Windows OpenSSH.',
    cygwin:'Mintty uses Cygwin SSH keys, agent and known_hosts. These can differ from Windows OpenSSH.',
    'windows-missing':'Install Mosh with pacman -S mosh in MSYS2 or add it to Cygwin. Reopen the folder to detect Mintty.',
    'linux-missing':'No graphical terminal is available. Show the command to run it in a terminal with Mosh installed.',
    command:'This launcher can prepare a command. Run it in a terminal with Mosh installed.'
  };
  function accessFields(isMosh) {
    const initial = {...defaults,method:isMosh?'auto':'agent',...settings};
    const field = (name,label,placeholder='',numeric=false) => `<label class="field">
      <span>${label}</span><input name="${name}" value="${esc(initial[name])}" placeholder="${placeholder}"
        ${numeric?'inputmode="numeric"':''} ${name==='jump'?'':'required'} spellcheck="false" autocapitalize="none"></label>`;
    return `<fieldset class="machine-stack" ${pending || (!isMosh&&!enabled)?'disabled':''}>
        <div class="machine-pair">${field('user','SSH user')}${field('port','SSH port','',true)}</div>
        <div class="machine-stack compact">
          <label class="field">Sign in with
            <select name="method">${Object.entries(isMosh?terminalMethods:methods).map(([key,[label]]) =>
              `<option value="${key}" ${key===initial.method?'selected':''} ${!isMosh&&needsPrompt(key)?'disabled':''}>${label}</option>`).join('')}</select>
          </label>
          <small id="machine-method" role="status"></small>
          ${interactive||isMosh?'':'<small>This launcher cannot show credential prompts. Password and MFA are unavailable.</small>'}
        </div>
        <fieldset class="machine-stack compact" id="machine-files">
          ${field('key','Key filename','id_ed25519')}${field('certificate','Certificate filename','id_ed25519-cert.pub')}
          <small>Use only filenames under <code>~/.ssh</code> with up to 128 letters, digits, dots, hyphens or underscores. Start with a letter or digit.</small>
        </fieldset>
        ${isMosh?`<label class="field">UDP port or range <span class="sub">· Optional</span>
          <input name="udp" placeholder="Automatic · 60000–61000" maxlength="11" spellcheck="false">
          <small>Use a port like 60005 or a range like 60001:60010. Your firewall must allow direct UDP traffic.</small>
        </label>`:''}
        <details class="machine-section">
          <summary>Advanced SSH options</summary>
          <div class="machine-stack">
            ${isMosh?'':field('jump','Jump host · Optional hostname or IP address','Direct connection')}
            <div class="machine-pair">
              ${field('timeout','Timeout (s) · 1–60','',true)}${field('alive','Keepalive (s) · 0–600','',true)}
            </div>
            <small>Set keepalive to 0 to turn it off.</small>
          </div>
        </details>
      </fieldset>`;
  }
  function ssh() {
    return `<form id="machine-ssh" class="machine-stack" autocomplete="off">
      <div class="between"><h3>SSH access</h3>
        ${settings && (checked || pending)?`<button type="button" data-inspect="disconnect" title="Mark this machine disconnected for this session" ${pending?'disabled':''}>Disconnect</button>`:''}
      </div>
      ${connection()}${accessFields(false)}
      ${note('OpenSSH strictly checks the host key against your known_hosts file. Verify unknown or changed keys independently before connecting. Settings last only for this session.')}
      <div class="between machine-section">
        ${settings?`<button type="button" data-inspect="forget" ${pending?'disabled':''}>Forget SSH settings</button>`:'<small>One read-only inspection</small>'}
        <button type="submit" class="primary" data-inspect="connect">${pending?'Checking…':'Connect'}${icon('arrow')}</button>
      </div>
    </form>`;
  }
  function mosh() {
    return `<form id="machine-mosh" class="machine-stack" autocomplete="off">
      <div class="machine-stack compact">
        <div class="row">${icon('shell')}<h3>Mosh terminal</h3></div>
        <span>Open an interactive shell on <b>${esc(host)}</b> that can stay connected as you change networks.</span>
        <small>Mosh signs in over SSH, then switches to UDP. The machine needs <code>mosh-server</code>. Resource checks still use SSH.</small>
      </div>
      ${settings?.jump?'<div class="machine-stale">Your SSH settings use a jump host. Mosh connects directly to this address.</div>':''}
      ${accessFields(true)}
      ${note(esc(terminalHint[terminal]||terminalHint.command)+' Verify the host key in that environment before connecting. Enter credentials only in the terminal.')}
      <div class="between machine-section">
        <button type="submit" class="outline" data-mosh="preview" ${pending?'disabled':''}>${icon('code')}Show command</button>
        ${canLaunch?`<button type="submit" class="primary" data-mosh="open" ${pending?'disabled':''}>Open Mosh terminal${icon('arrow')}</button>`:''}
      </div>
      <div class="mosh-result" role="status"></div>
      <div class="mosh-command" hidden>
        <label>Shell command<textarea readonly rows="4" spellcheck="false"></textarea></label>
        <button type="button" class="outline" data-copy-mosh>Copy command</button>
      </div>
    </form>`;
  }
  function updateMethod() {
    const method = $('[name=method]').value;
    const files = $('#machine-files'), key = $('[name=key]'), cert = $('[name=certificate]');
    files.disabled = files.hidden = !['key','cert','fido'].includes(method);
    cert.disabled = cert.parentElement.hidden = method!=='cert';
    key.previousElementSibling.textContent = method==='fido'?'Key handle filename':'Key filename';
    key.placeholder = method==='fido'?'id_ed25519_sk':'id_ed25519';
    $('#machine-method').textContent = terminalMethods[method][1];
    if ($('#machine-ssh')) $('[data-inspect=connect]').disabled = pending || !enabled || needsPrompt(method);
  }

  panel.innerHTML = `<article class="machine-card" data-state="${esc(state)}" aria-labelledby="machine-name">
    <header class="machine-banner row">
      <span class="tile ${checked?'teal':'ocean'}">${icon('server')}</span>
      <div><h2 id="machine-name">${esc(host)}</h2>
        <small>${esc(view?.name||'Unassigned')}${sample?.system?' · '+esc(sample.system):''}</small>
      </div>
      <span role="status">${machineBadge(info)}</span>
    </header>
    <nav class="machine-tabs" aria-label="Machine details">${Object.entries(tabs).map(([key,label]) =>
      `<button type="button" data-machine-tab="${key}" aria-controls="machine-page">${label}</button>`).join('')}</nav>
    <div id="machine-page"></div>
  </article>`;
  const card = panel.firstElementChild, $ = selector => card.querySelector(selector);
  const pages = {overview,processes,services,network,hardware,history:generationHistory,ssh,mosh};
  const buttons = [...card.querySelectorAll('[data-machine-tab]')];
  // Keep the two unsent forms separate while moving between tabs.
  const accessPages = new Map();
  function show(tab, focus=false) {
    panel.dataset.tab = tab;
    for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.machineTab===tab));
    const slot = $('#machine-page');
    if (accessPages.has(tab)) slot.replaceChildren(accessPages.get(tab));
    else {
      slot.innerHTML = `<div class="machine-stack">${tab==='mosh'?'':notice(tab)}${pages[tab]()}</div>`;
      if (tab==='ssh'||tab==='mosh') {
        accessPages.set(tab,slot.firstElementChild);
        updateMethod();
      }
      if (tab==='processes' && sample?.processAccess) processRows();
    }
    if (focus) $('.machine-tabs [aria-pressed=true]').focus();
  }

  // Isolate the panel from the editor's delegated form, drag and navigation handlers.
  for (const event of ['click','input','change','keydown','submit','pointerdown','dragstart','drop']) {
    card.addEventListener(event,e => e.stopPropagation());
  }
  card.onkeydown = e => {
    const i = buttons.indexOf(e.target);
    if (i===-1) return;
    const n = buttons.length;
    const target = {ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
    if (target===undefined) return;
    e.preventDefault();
    show(buttons[target].dataset.machineTab,true);
  };
  card.onchange = e => {
    if (e.target.name==='config') onAssign(e.target.value);
    if (e.target.name==='method') updateMethod();
    if (e.target.id==='generation-compare') {
      const row = info.generations.entries[e.target.selectedIndex];
      $('#generation-diff').innerHTML = generationDiff(info.generations,row);
    }
  };
  card.oninput = e => {
    if (e.target.form?.id==='machine-mosh') {
      $('.mosh-command').hidden=true;
      $('.mosh-result').textContent='';
    }
    if (e.target.name==='sample-filter') {
      const rows = $('.machine-observations tbody').rows;
      const query = e.target.value.trim().toLowerCase();
      let shown = 0;
      for (const row of rows) {
        row.hidden = !row.textContent.toLowerCase().includes(query);
        if (!row.hidden) shown++;
      }
      $('#sample-count').textContent = shown ? `${shown} of ${rows.length} sampled entries` : 'No matching entries';
      return;
    }
    if (e.target.name!=='filter') return;
    filter = e.target.value;
    processRows();
  };
  card.onsubmit = async e => {
    e.preventDefault();
    if (e.target.id==='machine-mosh') {
      const form=e.target, action=e.submitter?.dataset.mosh||'preview';
      if (pending||form.inert) return;
      const {udp,...fields}=Object.fromEntries(new FormData(form));
      const status=form.querySelector('.mosh-result'), command=form.querySelector('.mosh-command');
      command.hidden=true;
      status.textContent=action==='open'?'Opening terminal…':'Preparing command…';
      form.inert=true;
      try {
        const result=await onMosh(action,{key:'',certificate:'',jump:'',...fields},udp);
        if (result.error) { status.textContent=result.error; return; }
        if (action==='open') {
          status.textContent='Terminal opened. Check the terminal for sign-in and connection status.';
        } else {
          command.querySelector('textarea').value=result.command;
          command.hidden=false;
          status.textContent='Command ready. No connection was made.';
        }
      } finally { form.inert=false; }
      return;
    }
    if ($('[data-inspect=connect]').disabled) return;
    const values = Object.fromEntries(new FormData(e.target));
    onInspect('connect',{key:'',certificate:'',...values},panel.dataset.tab);
  };
  card.onclick = async e => {
    const button = e.target.closest('button');
    if (!button || button.disabled || button.type==='submit') return;
    const d = button.dataset;
    if (d.copyMosh!==undefined) {
      const box=$('.mosh-command textarea'), status=$('.mosh-result');
      try { await navigator.clipboard.writeText(box.value); status.textContent='Command copied.'; }
      catch { box.select(); status.textContent='Command selected. Press Ctrl+C to copy.'; }
    }
    else if (d.machineTab || d.go) show(d.machineTab || d.go,true);
    else if (d.machineOpen) onOpen(d.machineOpen);
    else if (d.inspect) onInspect(d.inspect,undefined,panel.dataset.tab);
    else if (d.metric || d.drill) {
      const metric = d.metric || d.drill;
      if (metric==='disk') return show('hardware',true);
      sort = metric==='memory'?'rss':'cpu';
      descending = true;
      filter = '';
      expanded = null;
      show('processes',true);
    } else if (d.clear!==undefined) {
      filter = $('[name=filter]').value = '';
      processRows();
      $('[name=filter]').focus();
    } else if (d.sort) {
      descending = sort===d.sort ? !descending : d.sort==='rss' || d.sort==='cpu';
      sort = d.sort;
      processRows();
    } else if (d.pid) {
      expanded = expanded===d.pid ? null : d.pid;
      processRows();
      $(`[data-pid="${CSS.escape(d.pid)}"]`).focus({preventScroll:true});
    }
  };
  show(Object.hasOwn(tabs,initialTab)?initialTab:'overview');
}
