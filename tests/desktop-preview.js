// WebKit DOM interop for the disposable Atlas exercise. The Blood tests check permissions.
(async () => {
  const find = selector => document.querySelector(selector);
  const button = (area, label) => [...document.querySelectorAll(area + " button")]
    .find(el => el.textContent === label && !el.disabled && !el.hidden);
  const until = async test => {
    for (let i = 0; i < 200; i++) {
      if (test()) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error("Desktop interaction timed out");
  };
  const choose = (field, value) => {
    field.value = value;
    field.dispatchEvent(new Event("change"));
  };
  if (!window.webkit?.messageHandlers?.haenixTheme || find("#machines").value !== "atlas" ||
      !find("#all-options").hidden || !find("#browse-options").hidden ||
      find("#theme").value !== "system") return false;
  choose(find("#theme"), "dark");
  find("#config [data-edit=system]").click();
  const zone = () => [...document.querySelectorAll("#editor .edit-row")]
    .find(row => row.querySelector("code")?.textContent === "time.timeZone")?.querySelector("select");
  await until(() => zone()?.value === "UTC");
  choose(zone(), "Europe/Berlin");
  button("#editor", "Review changes").click();
  await until(() => button("#edit-review", "Review files"));
  button("#edit-review", "Review files").click();
  await until(() => document.querySelectorAll("#edit-review details").length === 3);
  button("#edit-review", "Diff · machines/atlas/generated.nix").click();
  const diff = find("#edit-review details[open] pre").textContent;
  if (!/^- .*mkDefault "UTC";/m.test(diff) || !/^\+ .*mkDefault "Europe\/Berlin";/m.test(diff) ||
      button("#edit-review", "Accept and save")) return false;
  button("#edit-review", "Cancel review").click();
  if (find("#edit-review details") || zone().value !== "Europe/Berlin") return false;
  const confirm = window.confirm;
  window.confirm = () => true;
  try { button("#editor", "Discard draft").click(); }
  finally { window.confirm = confirm; }
  return zone().value === "UTC" && find("#edit-review").hidden;
})()
