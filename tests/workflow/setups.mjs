// Browser bindings for a separate disposable folder. Assert outcomes in Blood.
  export async function setups(session,write,out=process.argv[2]){
    const {mkdirSync}=await import('node:fs');
    mkdirSync(out+'/setups');
    const seen={};
    await session('setups',['--composer','--allow-plan','--allow-write'],async page=>{
      page.setDefaultTimeout(15000);
      const at=selector=>page.locator('#composer #library:not([inert]) '+selector);
      const click=selector=>at(selector).click();
      // Bind the host picker to a disposable collection, without OS permissions.
      await page.evaluate(()=>{
        const entries=[];
        window.showDirectoryPicker=async ({mode})=>({
          name:'Test collection',
          values:async function*(){yield* entries},
          async getFileHandle(name,{create}){
            if(mode!=='readwrite'||!create)throw new Error('Read-only');
            let contents='';
            const handle={name,kind:'file',getFile:async()=>new File([contents],name),
              createWritable:async()=>({write:async bytes=>{contents=bytes},close:async()=>entries.push(handle)})};
            return handle;
          }
        });
      });
      await click('.modules [data-add=ssh]');
      await click('[data-act=setups]');
      await click('#setup-share');
      await at('#setup-name').fill('Team shell');
      await at('[name=setup-module][value=ssh]').check();
      await at('[name=setup-ask][value=port]').check();
      await click('#setup-preview');
      seen.portable=await at('#setup-export').inputValue();
      const downloaded=page.waitForEvent('download');
      await click('#setup-file');
      const localFile=await downloaded;
      await localFile.saveAs(out+'/team.haenix-setup.json');
      page.once('dialog',prompt=>prompt.accept());
      await click('#setup-publish');
      await at('#setup-status').filter({hasText:'Published'}).waitFor();
      await click('#setup-apply');
      await at('[data-setup-release="Personal Team shell v1.0.0"]').waitFor();
      await click('#setup-import');
      await click('#setup-folder');
      await click('[data-setup-file="0"]');
      await at('#setup-apply').waitFor();
      seen.published=await at('#setup-paste').inputValue();
      await at('#setup-upload').setInputFiles({name:'large.json',mimeType:'application/json',buffer:Buffer.alloc(9000)});
      await click('[data-setup-file="0"]');
      seen.sizeWarning=await at('#setups [role=alert]').innerText();
      seen.staleApply=await at('#setup-apply').count();
      await click('#setup-import');
      await at('#setup-upload').setInputFiles(out+'/team.haenix-setup.json');
      await click('[data-setup-file="0"]');
      await click('#setup-apply');
      await at('[data-setup-release="Community Team shell v1.0.0"]').waitFor();
      await click('#setup-close');
      await click('[data-act=new]');
      await at('dialog input').fill('Workstation');
      await click('dialog .primary');
      await click('[data-act=setups]');
      await click('[data-setup-tab=Community]');
      await click('[data-setup-release="Community Team shell v1.0.0"]');
      await at('[data-setup-input=port]').selectOption('2222');
      await click('#setup-preview');
      await at('#setup-apply').waitFor();
      seen.preview=await at('#setup-result').innerText();
      await click('#setup-apply');
      await click('.tabs [data-tab=services]');
      seen.installed=await at('[data-service="services.openssh"]').innerText();
      await click('[data-act=review]');
      await at('#trust').check();
      await click('[data-act=save]');
      await at('.metaLine').filter({hasText:'Saved haenix.nix'}).waitFor();
    });
    await session('setups',['--composer','--allow-plan'],async page=>{
      await page.locator('#composer [data-act=setups]').click();
      await page.locator('#composer [data-setup-tab=Community]').click();
      seen.reopened=await page.locator('#composer [data-setup-release="Community Team shell v1.0.0"]').innerText();
    });
    write('setups.json',JSON.stringify(seen));
  }
