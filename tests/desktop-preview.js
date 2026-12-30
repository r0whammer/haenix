// WebKit DOM and HTTP interop. Exercise the grants of this actual GTK session.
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
  choose(find("#theme"), previewTheme);
  find("#config [data-edit=system]").click();
  const zone = () => [...document.querySelectorAll("#editor .edit-row")]
    .find(row => row.querySelector("code")?.textContent === "time.timeZone")?.querySelector("select");
  await until(() => zone()?.value === "UTC");
  choose(zone(), "Europe/Berlin");
  button("#editor", "Review changes").click();
  await until(() => button("#edit-review", "Review files"));
  button("#edit-review", "Review files").click();
  await until(() => document.querySelectorAll("#edit-review details").length === 1);
  button("#edit-review", "Diff · machines/atlas/generated.nix").click();
  const diff = find("#edit-review details[open] pre").textContent;
  if (!/^- .*mkDefault "UTC";/m.test(diff) || !/^\+ .*mkDefault "Europe\/Berlin";/m.test(diff) ||
      button("#edit-review", "Accept and save")) return false;
  const approval = find("#edit-review code").textContent.match(/^Plan ([a-f0-9]{64})$/)?.[1];
  if (!approval) return false;
  const draft = (path, value) => JSON.stringify({ machine: "atlas", changes: [{ path, value }] });
  // Use the approval just displayed, so a stale plan cannot mask a write grant.
  for (const [route, payload, expected] of [
    ["review", { action: "save", request: draft("time.timeZone", "Europe/Berlin"), approval }, "denied"],
    ["review", { action: "review", request: draft("users.owen.role", "admin"), approval: "" }, "invalid"],
    ["options", { action: "expression", source: "true" }, "denied"],
    ["compute", { machine: "atlas", action: "evaluate" }, "denied"],
    ["compute", { machine: "atlas", action: "build" }, "denied"],
    ["switch", { machine: "atlas", action: "approve", digest: approval }, "denied"],
  ]) {
    const headers = { Authorization: "Bearer " + key };
    const data = JSON.stringify(payload);
    if (route === "options") headers["Content-Type"] = "application/json";
    else headers["X-Haenix-" + route] = data;
    const reply = await fetch("/api/" + route, { method: "POST", headers, redirect: "error",
      body: route === "options" ? data : undefined });
    if (!reply.ok || (await reply.json()).code !== expected) return false;
  }
  button("#edit-review", "Cancel review").click();
  if (find("#edit-review details") || zone().value !== "Europe/Berlin") return false;
  const confirm = window.confirm;
  window.confirm = () => true;
  try { button("#editor", "Discard draft").click(); }
  finally { window.confirm = confirm; }
  return zone().value === "UTC" && find("#edit-review").hidden;
})()
