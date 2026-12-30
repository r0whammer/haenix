// Drive the same Atlas library through GTK/WebKit and Chromium. Never save.
(async () => {
  const find = selector => document.querySelector(selector);
  async function until(predicate) {
    for (let i = 0; i < 200; i++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error("Workspace check timed out");
  }
  const root = find("#composer").shadowRoot;
  const part = selector => root.querySelector(selector);
  if (!part(".proxy") || find("#setup, #workspace, #editor")) return false;
  const theme = find("#theme");
  const browser = typeof window.haenixSetTheme === "function";
  if (theme.value !== (browser ? "dark" : "system")) return false;
  const choose = value => {
    theme.value = value;
    theme.dispatchEvent(new Event("change"));
    return getComputedStyle(part(".workbench")).backgroundColor;
  };
  if (choose("light") === choose("dark")) return false;
  if (browser) choose("system");
  part(".tabbar [data-view=map]").click();
  if (!part(".connection [data-jump=jellyfin]")) return false;
  part("[data-open]").click();
  part("[data-node=essentials]").click();
  const zone = part("#opt-zone");
  if (zone.value !== "UTC") return false;
  zone.value = "Europe/Berlin";
  zone.dispatchEvent(new Event("change", { bubbles: true }));
  await until(() => part(".draft"));
  part("[data-act=review]").click();
  await until(() => part(".changes"));
  return !part("#trust") && part(".changes").textContent.includes("Europe/Berlin");
})()
