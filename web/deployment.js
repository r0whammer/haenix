// Isolated draft preview. Status never launches an evaluation or a build.
// Keep the cancellation handle when navigation replaces the preview panel.
let runningRehearsal;
async function stopRehearsal() {
  const job=runningRehearsal;
  if (!job) return true;
  try {
    const result=await job.abort();
    if (!result || !['cancelled','stale','denied'].includes(result.code)) return false;
    if (runningRehearsal===job) runningRehearsal=null;
    return true;
  } catch { return false; }
}
function renderRehearsal(slot,{key,revision,config,machine,info,escapeText:esc,headerJSON}) {
  let state={}, pending=false, downloads=false, timer;
  const active=()=>slot.isConnected && key===session;
  const steps=[
    ['evaluate','Evaluate','Resolve NixOS and Home Manager with the packaged pins.'],
    ['build','Build system','Realize the preview system in the local Nix store.'],
    ['boot','Boot VM','Start the isolated guest and check its services.']
  ];
  const label={ready:'Ready',running:'In progress',evaluated:'Evaluated',built:'System built',passed:'VM verified',
    cancelled:'Cancelled',failed:'Failed',timeout:'Timed out',unavailable:'Unavailable',busy:'Preview in use',
    denied:'Unavailable',stale:'Draft changed',unknown:'Status unknown'};
  function row(title,text) {
    return `<div><dt>${title}</dt><dd>${esc(String(text))}</dd></div>`;
  }
  function result(r) {
    const changes=r.compared?`+${r.added}  −${r.removed} since last save`:'No saved comparison';
    const files=(items,sign)=>items.map(p=>`<code>${sign} /etc/${esc(p)}</code>`).join('');
    const ports=(p,proto)=>p.length?p.join(', ')+' '+proto+(p.length===32?' (first 32)':''):'';
    return `<section class="trialReport">
      <h4>Evaluated guest</h4>
      <dl>${row('System packages',r.packages)}
        ${row('/etc entries',r.etc+' · '+changes)}
        ${row('Mount points',r.mounts.join(', ')||'None')}
        ${row('Global firewall',r.firewall?[ports(r.tcp,'TCP'),ports(r.udp,'UDP')].filter(Boolean).join(' · ')||'No individual ports open':'Disabled')}
        ${row(state.booted?'Verified units':'Boot checks',['multi-user.target',...r.units].join(', '))}</dl>
      ${r.compared&&(r.added||r.removed)?`<details><summary>Changed /etc paths · up to eight per side</summary>
        ${files(r.newFiles,'+')+files(r.oldFiles,'−')}<small>Names only. Changes to file contents are excluded.</small></details>`:''}
      <details><summary>Nix store paths</summary><code>${esc(r.drv)}</code>${state.built?`<code>${esc(state.built)}</code>`:''}</details>
    </section>`;
  }
  function show() {
    const {code,report,built,stage,wsl,enabled,blocked,booted}=state;
    const running=code==='running', done=[!!report,!!built,booted];
    const runtime=wsl?'WSL Ubuntu':'local Nix';
    const message={
      stale:'Reopen Preview for the latest draft.',denied:'This window does not have preview access.',
      busy:'Another preview is running. Return to that configuration to check progress or cancel.',
      unavailable:'Check that '+runtime+' is available and the Haenix assets are installed.',
      unknown:'The connection was interrupted. Check status before trying again.',
      failed:'Check the declared options and local Nix runtime. '+(state.downloads?'':'Required sources or packages may be missing offline. ')+(stage==='boot'?'VM checks also need a compatible virtualization host.':''),
      timeout:'This step exceeded its time limit.',cancelled:'Stopped. Completed steps remain available.'
    }[code] || (blocked?'Resolve configuration issues before evaluating.':!enabled?'Start with preview access to run Nix. You can still review the declarations below.':'');
    const sample=info.sample;
    slot.dataset.code=code;
    slot.innerHTML=`<div class="between"><h3>Deployment preview</h3>
        <span class="trialState" role="status">${label[code]||'Unavailable'}</span></div>
      <p>${esc(machine||state.name||'Draft')} · x86_64-linux guest · 2 cores · 2 GiB</p>
      <small>Uses disposable disks and no network adapter. The guest replaces physical hardware. Nothing is sent to a machine.</small>
      ${sample?`<small>Last machine sample · ${esc(sample.architecture)} · ${sample.cores} cores · ${sample.totalMiB} MiB · ${sample.totalGiB} GiB root</small>`:''}
      ${enabled?`<div class="trialSteps">${steps.map(([action,title,detail],i)=>`<div>
          <span class="trialIndex ${done[i]?'complete':''}">${done[i]?'✓':i+1}</span>
          <div><b>${title}</b><small>${detail}</small></div>
          <button type="button" class="${done[i]?'outline':'primary'}" data-trial="${running&&stage===action?'cancel':action}"
            ${blocked||running&&stage!==action||i&&!done[i-1]?'disabled':''}>${running&&stage===action?'Cancel':done[i]?'Run again':title}</button>
        </div>`).join('')}</div>
        <label><input type="checkbox" data-downloads ${downloads?'checked':''} ${running?'disabled':''}> Use online Nix caches</label>
        <small>${wsl?'Each step runs in WSL Ubuntu. ':'Uses local Nix. '}Offline mode prefers local inputs. Fixed-output builds can still fetch sources. Builds can use several GiB. Editing the draft cancels a running step.</small>`:''}
      ${message?`<p class="trialHint">${esc(message)}</p>`:''}
      ${['busy','unknown','unavailable','denied'].includes(code)?'<button type="button" class="outline" data-trial="status">Check status</button>':''}
      ${report?result(report):''}`;
  }
  async function post(action,snapshot,serial) {
    const response=await fetch('/api/rehearse',{method:'POST',mode:'same-origin',redirect:'error',
      credentials:'omit',cache:'no-store',keepalive:action==='cancel',signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+key,'X-Haenix-Rehearse':headerJSON({
        revision,config,machine,action,snapshot,serial,downloads
      })}});
    if (!response.ok) throw new Error('Preview unavailable');
    return response.json();
  }
  async function send(action) {
    if (pending || !active()) return;
    pending=true;
    clearTimeout(timer);
    try {
      const launch=steps.some(([id])=>id===action);
      const request=post(action,state.snapshot||'',state.serial||0);
      if (launch) {
        const {snapshot,serial}=state;
        runningRehearsal={snapshot,abort:async()=>{
          await request.catch(()=>{});
          return post('cancel',snapshot,serial+1);
        }};
      }
      const next=await request;
      if (key===session && next.code==='running') {
        runningRehearsal={snapshot:next.snapshot,abort:()=>post('cancel',next.snapshot,next.serial)};
      } else if (runningRehearsal?.snapshot===next.snapshot && next.snapshot) runningRehearsal=null;
      if (!active()) return;
      if (next.code==='running') downloads=next.downloads;
      if (state.code!==next.code||state.serial!==next.serial) { state=next; show(); }
      if (next.code==='running') timer=setTimeout(()=>send('status'),850);
    } catch {
      if (active()) { state={code:'unknown'}; show(); }
    } finally { pending=false; }
  }
  slot.onclick=e=>{
    e.stopPropagation();
    const button=e.target.closest('[data-trial]');
    if (button) send(button.dataset.trial);
  };
  slot.onchange=e=>{
    e.stopPropagation();
    if (e.target.matches('[data-downloads]')) downloads=e.target.checked;
  };
  slot.innerHTML='<h3>Deployment preview</h3><small>Checking preview status…</small>';
  send('status');
}
