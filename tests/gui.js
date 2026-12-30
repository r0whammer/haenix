// Drive the same v2 fixture through GTK/WebKit and Chromium. Never save.
(async () => {
  const find = selector => document.querySelector(selector);
  async function until(predicate) {
    for (let i = 0; i < 200; i++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error("Workspace check timed out");
  }
  if (find("#machines").value !== "homelab") return false;
  const name = find("#name");
  if (name !== document.activeElement || name.getBoundingClientRect().bottom > innerHeight) return false;
  const theme = find("#theme");
  if (theme.getBoundingClientRect().top < 0) return false;
  const browser = typeof window.haenixSetTheme === "function";
  if (theme.value !== (browser ? "dark" : "system")) return false;
  const choose = value => {
    theme.value = value;
    theme.dispatchEvent(new Event("change"));
    return getComputedStyle(find("#overview")).backgroundColor;
  };
  if (choose("light") === choose("dark")) return false;
  if (browser) choose("system");
  find("#toggle").click();
  if (find("#inspector").hidden) return false;
  find("#close").click();
  await until(() => find("#action").getAttribute("aria-controls") === "compute");
  if (find("#pending").textContent !== "0 pending workspace files" ||
      !find("#review").hidden || find("#changes li")) return false;
  find("#action").click();
  if (document.activeElement !== find("#compute")) return false;
  find("#all-options").click();
  await until(() => find("#options input[type=search]"));
  const search = find("#options input[type=search]");
  search.value = "services.openssh.enable";
  search.dispatchEvent(new Event("input"));
  await until(() => find(".opt-results code")?.textContent === search.value);
  find(".opt-results button").click();
  if (!find(".opt-detail .opt-field select")) return false;
  find(".rail [data-edit=people]").click();
  await until(() => find('#editor select[aria-label="Account"] option[value=bob]'));
  const account = find('#editor select[aria-label="Account"]');
  account.value = "bob";
  account.dispatchEvent(new Event("change"));
  const row = [...document.querySelectorAll("#editor .edit-row")]
    .find(item => item.textContent.includes("users.bob.programs.git"));
  row.querySelector("input").click();
  [...document.querySelectorAll("#editor button")].find(b => b.textContent === "Review changes").click();
  await until(() => find("#editor").innerText.includes("Review ready. No files written."));
  return find("#editor").innerText.includes("programs.git.enable = true");
})()
