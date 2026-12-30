import assert from "node:assert/strict";
import { readProject } from "./native.mjs";

export async function checkPeople(page, root) {
  const before = readProject(root, "atlas");
  await page.locator("#compute [data-code=ready]").waitFor();
  assert.ok(await page.locator("#compute [data-compute=evaluate]").isDisabled());
  // Resize the same connected Atlas window, including a short landscape view.
  for (const [width, height] of [[1280, 850], [960, 640], [680, 360], [320, 480], [1200, 800]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await page.locator("#name").evaluate(name => {
      const box = name.getBoundingClientRect();
      const style = getComputedStyle(name);
      const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      return name.matches(":focus-visible") && parseFloat(style.outlineWidth) >= 2 &&
        box.left >= ring && box.right + ring <= innerWidth &&
        box.top >= ring && box.bottom + ring <= innerHeight &&
        document.documentElement.scrollWidth <= innerWidth && scrollY === 0;
    }), "Atlas focus must fit at " + width + "×" + height);
    if (width >= 960) {
      assert.ok(await page.locator("#overview").evaluate(el => el.getBoundingClientRect().bottom <= innerHeight),
        "Atlas overview should fit at " + width + "×" + height);
    }
  }
  await page.locator("#toggle").click();
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.keyboard.press("Escape");
  await page.locator(".rail [data-edit=people]").press("Enter");
  const account = page.getByRole("combobox", { name: "Account", exact: true });
  await account.waitFor();
  const focused = locator => locator.evaluate(el => el === document.activeElement);
  const press = key => page.keyboard.press(key);
  assert.ok(await focused(account));
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.locator("#home").click();
  assert.ok(await focused(page.locator("#name")));
  await page.locator(".rail [data-edit=people]").click();
  assert.ok(await focused(account));
  assert.equal(await page.evaluate(() => scrollY), 0);
  assert.equal(await account.inputValue(), "mira");
  const mira = page.getByRole("region", { name: "mira", exact: true });
  const original = await mira.innerText();
  assert.match(original, /Saved · admin/);
  assert.match(original, /Default · less/);
  await press("ArrowDown");
  assert.equal(await account.inputValue(), "owen");
  assert.ok(await mira.isHidden());
  const direnv = page.getByRole("checkbox", { name: /owen.*direnv/ });
  assert.equal(await direnv.isChecked(), false);
  for (let n = 0; n < 8 && !await focused(direnv); n++) await press("Tab");
  assert.ok(await focused(direnv));
  await press("Space");
  for (let n = 0; n < 8 && !await focused(account); n++) await press("Shift+Tab");
  assert.ok(await focused(account));
  await press("ArrowUp");
  assert.equal(await mira.innerText(), original);
  assert.ok(await mira.getByRole("checkbox", { name: /git/ }).isChecked());
  assert.ok(await mira.getByRole("checkbox", { name: /direnv/ }).isChecked());
  await press("ArrowDown");
  assert.ok(await direnv.isChecked());
  await page.getByRole("button", { name: "Review changes", exact: true }).press("Enter");
  await page.getByText("Review ready. No files written.").waitFor();
  await page.getByText("Generated module digest", { exact: true }).waitFor();
  assert.match(await page.locator("#editor").innerText(), /programs\.direnv\.enable = true/);
  await page.evaluate(() => dispatchEvent(new CustomEvent("haenix-edit", {
    detail: { machine: "atlas", section: "people", path: "users.mira.programs.git" }
  })));
  assert.ok(await focused(mira.getByRole("checkbox", { name: /git/ })));
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Discard draft" }).press("Enter");
  await account.press("ArrowDown");
  assert.equal(await direnv.isChecked(), false);
  await account.selectOption("_new");
  const login = page.getByLabel("New system account login");
  const review = page.getByRole("button", { name: "Review changes", exact: true });
  await login.fill("owen");
  await account.selectOption("mira");
  await review.click();
  await page.getByText(/That login already exists/).waitFor();
  assert.ok(await focused(login));
  assert.equal(await login.getAttribute("aria-invalid"), "true");
  await login.fill("evan");
  assert.equal(await login.getAttribute("aria-invalid"), null);
  await review.click();
  await page.getByText("Review ready. No files written.").waitFor();
  assert.match(await page.locator("#editor").innerText(), /users.users."evan"/);
  assert.deepEqual(readProject(root, "atlas"), before);
}
