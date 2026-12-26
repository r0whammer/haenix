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
  find("#toggle").click();
  if (find("#inspector").hidden) return false;
  find("#close").click();
  find("#action").click();
  await until(() => !find("#review").hidden && document.querySelectorAll("#changes li").length === 4);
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
