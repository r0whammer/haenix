// Native WebView interop. Both hosts use a private empty folder for this run.
(async () => {
  const send = message => {
    if (window.chrome?.webview) window.chrome.webview.postMessage(message);
    else window.webkit.messageHandlers.haenix.postMessage(message);
  };
  const find = selector => document.querySelector(selector);
  const wait = async predicate => {
    for (let i = 0; i < 250; i++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    throw new Error("timeout");
  };
  try {
    if (find("#history")) {
      if (find("[data-action=import], [data-action=recent1]")) throw new Error("retired picker entry");
      if (find("[data-action=recent0]")) {
        find("#readonly").checked = true;
        find("[data-action=recent0]").click();
      } else find("[data-action=new]").click();
      return;
    }
    if (!find("#login").hidden || find("#key").value) throw new Error("manual sign-in");
    const root = find("#composer").shadowRoot;
    const part = selector => root.querySelector(selector);
    if (find("#setup, #workspace, #editor") || part("[data-act=flake]")) throw new Error("old editor");
    if (part(".metaLine")?.textContent.includes("Read only")) {
      if (!part(".proxy") || !part("[data-node=essentials]")) throw new Error("reopen library");
      part("[data-act=preview]").click();
      await wait(() => part("[data-trial=evaluate]"));
      if (!part("[data-trial=boot]").disabled || part("[data-downloads]").checked) throw new Error("preview scope");
      part("[data-act=preview]").click();
      part(".tabs [data-tab=overview]").click();
      if (!part(".inv-host") || !part(".inv-route")) throw new Error("missing configuration overview");
      part(".tabs [data-tab=services]").click();
      if (!part('[data-service="services.jellyfin"]')) throw new Error("missing declared service");
      part(".tabs [data-tab=network]").click();
      if (!part(".inv-network .inv-route")?.textContent.includes("8096")) throw new Error("missing network route");
      part("[data-act=setups]").click();
      await wait(() => part('[data-setup-release="Official Media room v1.0.0"]'));
      part("#setup-close").click();
      await wait(() => !part("#setups"));
      part(".tabs [data-tab=settings]").click();
      part("[data-act=explore]").click();
      const search = part("#explorer-search");
      search.value = "services.printing.enable";
      search.dispatchEvent(new Event("input", {bubbles:true}));
      await wait(() => part('[data-option="services.printing.enable"]'));
      part("#explorer-close").click();
      await wait(() => !part("#explorer"));
      part("[data-tab=packages]").click();
      part("[data-package-filter=selected]").click();
      await wait(() => part('[data-package-toggle="hello"][aria-pressed=true]'));
      part("#package-close").click();
      await wait(() => !part("#package-dialog"));
      part("[data-view=map]").click();
      if (!part(".connection [data-jump=jellyfin]")) throw new Error("missing map connection");
      if (!part("[data-account=alice]") || part("[data-home=alice]")) throw new Error("plain account");
      part("[data-home=dev]").click();
      if (part("#home-linked strong").textContent !== "Linked to Toolkit" || part("#account-settings").disabled ||
          !part("input[name=programs][value=git]").checked || !part("#home-linked-values").textContent.includes("PAGER=less")) {
        throw new Error("reopen linked home");
      }
      part("#account-cancel").click();
      await wait(() => !part("#account-dialog"));
      part("[data-zoom=fleet]").click();
      if (!part(".topology.fleet")) throw new Error("fleet zoom");
      if (!part('[data-machine="server.home.arpa"]')) throw new Error("missing machine assignment");
      part("[data-view=assignments]").click();
      part(".hostName[data-host]").click();
      if (!part("#machine-panel [data-state=missing]")) throw new Error("unexpected saved access");
      part("[data-machine-tab=ssh]").click();
      if (part("[data-inspect=connect]").disabled || part("[name=user]").value ||
          root.querySelectorAll("#machine-ssh [name=method] option").length !== 6) throw new Error("SSH options");
      part("[data-machine-tab=mosh]").click();
      part("#machine-mosh [name=user]").value = "reader";
      part("#machine-mosh [name=udp]").value = "60005";
      part("[data-mosh=open]").click();
      await wait(() => part(".mosh-result")?.textContent.includes("Terminal opened"));
      if (!part("#machine-panel [data-state=missing]")) throw new Error("Mosh changed inspection status");
      part("[data-machine-tab=overview]").click();
      part("[data-machine-open=preview]").click();
      if (!part(".preview")) throw new Error("machine preview");
      part("[data-act=review]").click();
      await wait(() => part("pre"));
      if (part("#trust") || part("[data-act=save]")) throw new Error("read-only approval");
      send("passed");
      return;
    }
    const add = async id => {
      part(".libraryItem[data-add=" + id + "]").click();
      await wait(() => part("[data-node=" + id + "]"));
    };
    const save = async () => {
      part("[data-act=review]").click();
      await wait(() => part("#trust"));
      if (!part("[data-act=save]").disabled) throw new Error("unreviewed save");
      part("#trust").click();
      part("[data-act=save]").click();
      if (!find("#disconnect").disabled) throw new Error("library close guard");
      window.haenixRequestClose();
      await wait(() => part(".metaLine")?.textContent.includes("Saved haenix.nix"));
    };
    await add("caddy");
    if (!part(".problem")) throw new Error("missing dependency");
    await add("jellyfin");
    if (!part(".proxy")) throw new Error("no route");
    part("[data-node=root]").click();
    if (!part(".inspector [data-pick=caddy]")) throw new Error("configuration inspector");
    part(".inspector [data-pick=caddy]").click();
    const destination = value => {
      const select = part("#opt-target");
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    destination("Static page");
    await wait(() => !part(".proxy") && !part(".problem"));
    destination("Jellyfin");
    await wait(() => part(".proxy"));
    await save();
    await add("essentials");
    part("[data-tab=users]").click();
    part("[data-act=add-user]").click();
    if (part("#account-home").checked) throw new Error("unexpected managed profile");
    part("#account-name").value = "alice";
    part("#account-save").click();
    await wait(() => part("[data-account=alice]"));
    part("[data-act=add-user]").click();
    part("#account-name").value = "dev";
    part("#account-home").click();
    part("#account-configure").click();
    part("#home-source").value = "starter:0";
    part("#home-source").dispatchEvent(new Event("change"));
    part("#home-copy").click();
    part("#home-save-as").click();
    part("#home-new-name").value = "Toolkit";
    part("#account-save").click();
    await wait(() => part("[data-home=dev]") && part("[data-profile='0']"));
    part("[data-tab=packages]").click();
    part("#package-search").value = "pkgs.hello";
    part("#package-search").dispatchEvent(new Event("input"));
    await wait(() => part('[data-package-toggle="hello"]'));
    part('[data-package-toggle="hello"]').click();
    await wait(() => part('[data-package-toggle="hello"][aria-pressed=true]'));
    part("#package-close").click();
    await wait(() => !part("#package-dialog"));
    part("[data-act=register]").click();
    part("dialog [name=entry]").value = "server.home.arpa";
    part("dialog [name=assignment]").selectedIndex = 1;
    part("dialog .primary").click();
    await wait(() => part(".cell.assigned"));
    await save();
    find("#disconnect").click();
  } catch { send("failed"); }
})();
