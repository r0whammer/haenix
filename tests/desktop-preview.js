// WebKit DOM and HTTP interop for the disposable read-only library.
(async () => {
  const root = document.getElementById("composer").shadowRoot;
  const find = selector => root.querySelector(selector);
  const theme = document.getElementById("theme");
  if (!window.webkit?.messageHandlers?.haenixTheme || theme.value !== "system" || !find(".proxy")) return false;
  const until = async test => {
    for (let i = 0; i < 200; i++) {
      if (test()) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error("Desktop interaction timed out");
  };
  const choose = (field, value) => {
    field.value = value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
  };
  choose(theme, previewTheme);
  find("[data-node=essentials]").click();
  if (find("#opt-zone").value !== "UTC") return false;
  choose(find("#opt-zone"), "Europe/Berlin");
  await until(() => find(".draft"));
  find("[data-act=review]").click();
  await until(() => find(".changes"));
  if (find("#trust") || !find(".changes").textContent.includes("Europe/Berlin")) return false;
  for (const route of ["setup", "review", "options", "compute", "switch", "recovery"]) {
    const headers = { Authorization: "Bearer " + key };
    if (route === "options") headers["Content-Type"] = "application/json";
    else headers["X-Haenix-" + route] = '{"action":"read"}';
    const reply = await fetch("/api/" + route, { method: "POST", headers, redirect: "error",
      body: route === "options" ? "{}" : undefined });
    if (reply.status !== 403) return false;
  }
  const denied = await fetch("/api/compose", { method:"POST", headers: {
    Authorization:"Bearer " + key, "X-Haenix-Compose": JSON.stringify({ action:"save", revision:1 })
  }});
  if ((await denied.json()).error !== "denied") return false;
  find("[data-act=undo]").click();
  await until(() => find("#opt-zone")?.value === "UTC");
  return !find(".draft");
})()
