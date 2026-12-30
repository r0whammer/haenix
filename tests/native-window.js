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
      if (find("[data-action=recent0]")) {
        find("#readonly").checked = true;
        find("[data-action=recent0]").click();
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
