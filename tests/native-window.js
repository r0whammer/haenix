// Native WebView interop. Both hosts use a private empty folder for this run.
(async () => {
  const send = message => {
    if (window.chrome?.webview) window.chrome.webview.postMessage(message);
    else window.webkit.messageHandlers.haenix.postMessage(message);
  };
  const find = selector => document.querySelector(selector);
  const zone = () => [...document.querySelectorAll("#editor .edit-row")].find(
    row => row.textContent.includes("time.timeZone"))?.querySelector("select");
  const button = (where, label) => [...document.querySelectorAll(where + " button")]
    .find(item => item.textContent === label && !item.disabled);
  const wait = async predicate => {
    for (let i = 0; i < 250; i++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    throw new Error("timeout");
  };
  try {
    if (find("#history")) {
      if (find("[data-action=recent1]")) {
        find("#readonly").checked = true;
        // Reopen the library first and then the machine project. Each open
        // promotes its folder to the top of the list.
        find("[data-action=recent1]").click();
      } else find("[data-action=new]").click();
      return;
    }
    if (!find("#login").hidden || find("#key").value) throw new Error("manual sign-in");
    if (find("#machines").value === "atlas") {
      if (!find("#scope").textContent.includes("Read only")) throw new Error("scope");
      find("#config [data-edit=system]").click();
      await wait(() => zone()?.selectedOptions[0]?.textContent === "Europe/Berlin");
      send("passed");
      return;
    }
    const root = find("#composer").shadowRoot;
    const part = selector => root.querySelector(selector);
    if (find("#project").textContent.toLowerCase().endsWith("library")) {
      if (part(".metaLine")?.textContent.includes("Read only")) {
        if (!part(".proxy") || !part("[data-node=essentials]")) throw new Error("reopen library");
        part("[data-view=map]").click();
        if (!part(".connection [data-jump=jellyfin]")) throw new Error("missing map connection");
        part("[data-act=review]").click();
        await wait(() => part("pre"));
        if (part("#trust") || part("[data-act=save]")) throw new Error("read-only approval");
        find("#disconnect").click();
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
      await save();
      find("#disconnect").click();
      return;
    }
    part("[data-act=flake]").click();
    const next = () => find("#setup .primary");
    await wait(() => next()?.textContent === "New workspace");
    next().click();
    find("#setup-machine").value = "atlas";
    next().click();
    next().click();
    await wait(() => next().textContent === "Save workspace");
    if (!next().disabled) throw new Error("approval");
    find("#setup-trust").click();
    next().click();
    if (!find("#disconnect").disabled) throw new Error("setup close guard");
    window.haenixRequestClose();
    await wait(() => find("#machines").value === "atlas" && find("#setup").hidden);
    find("#config [data-edit=system]").click();
    await wait(() => zone()?.selectedOptions[0]?.textContent === "UTC");
    zone().selectedIndex = [...zone().options].findIndex(item => item.textContent === "Europe/Berlin");
    zone().dispatchEvent(new Event("change"));
    button("#editor", "Review changes").click();
    await wait(() => button("#edit-review", "Review files"));
    button("#edit-review", "Review files").click();
    await wait(() => button("#edit-review", "Accept and save"));
    if (!find("#edit-review pre").textContent.includes("Europe/Berlin")) throw new Error("diff");
    let saved = false;
    window.addEventListener("haenix-saved", () => { saved = true; }, { once: true });
    button("#edit-review", "Accept and save").click();
    if (!find("#disconnect").disabled) throw new Error("edit close guard");
    window.haenixRequestClose();
    await wait(() => saved);
    if (find("#disconnect").disabled) throw new Error("close unavailable");
    find("#disconnect").click();
  } catch { send("failed"); }
})();
