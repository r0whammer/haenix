// Feed the packaged WebView resources to Chromium without a listener.
// Blood checks the observed controls and the actual saved Nix bytes.
import { writeFileSync } from "node:fs";

const [, , out, driver, executablePath] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({executablePath});
const origin = "https://appassets.androidplatform.net/";
const types = {"index.html":"text/html", "app.css":"text/css", "composer.css":"text/css",
  "host.js":"text/javascript", "editor.js":"text/javascript", "editor.wasm":"application/wasm",
  "options.bin":"application/octet-stream", "packages.bin":"application/octet-stream"};
const observations = [];
try {
  for (const [width,height] of [[360,740],[1024,768]]) {
    const page = await browser.newPage({viewport:{width,height}, isMobile:true, hasTouch:true, offline:true});
    // Exercise the same assets when a WebView cannot launch local workers.
    if (width===1024) await page.addInitScript(() => { window.Worker = undefined; });
    page.setDefaultTimeout(12000);
    const seen = {width, unexpected:0, overflow:0};
    seen.workers = 0;
    page.on("worker", () => seen.workers++);
    page.on("pageerror", () => seen.unexpected++);
    await page.route("**/*", route => {
      const name = route.request().url().slice(origin.length);
      if (route.request().url() !== origin+name || route.request().method()!=="GET" || !Object.hasOwn(types,name)) {
        seen.unexpected++;
        return route.abort();
      }
      return route.fulfill({path:out+"/mobile/"+name,contentType:types[name]});
    });
    const at = selector => page.locator("#composer "+selector);
    const tap = selector => at(selector).tap();
    const fits = async () => {
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) seen.overflow++;
    };
    const saved = () => page.evaluate(() => localStorage.getItem("haenix.nix") ?? "");
    const back = () => page.evaluate(() => window.haenixBack());
    await page.goto(origin+"index.html");
    await at(".rename").waitFor();
    await fits();
    await tap(".rename");
    await at("dialog input").fill("Mobile");
    await page.keyboard.press("Enter");
    await at(".rename").filter({hasText:"Mobile"}).waitFor();
    await tap("[data-add=essentials]");
    await at("#opt-zone").selectOption("Europe/Berlin");
    await at("[data-node=essentials]").filter({hasText:"Europe/Berlin"}).waitFor();
    await page.setViewportSize({width:height,height:width});
    await fits();
    seen.rotated = await at("#opt-zone").inputValue();
    await page.setViewportSize({width:420,height:650});
    await fits();
    seen.split = await at("#opt-zone").inputValue();
    await page.setViewportSize({width,height});
    await tap("[data-tab=users]");
    await tap("[data-act=add-user]");
    await at("#account-name").fill("alice");
    await tap("#account-save");
    await tap("[data-edit-user=alice]");
    await at("#account-full").fill("Alice Mobile");
    await tap("#account-remove");
    await at("#account-confirm").waitFor();
    await back();
    seen.account = await at("dialog[open] #account-full").inputValue();
    await back();
    await tap("[data-tab=packages]");
    await at("#package-search").fill("ripgrep");
    await at("[data-package=ripgrep]").waitFor();
    seen.back = await back();
    await tap("[data-tab=settings]");
    await tap("[data-act=explore]");
    await at("#explorer-search").fill("services.printing.enable");
    await tap('[data-option="services.printing.enable"]');
    await at("#explorer-value").selectOption("true");
    await tap("#explorer-apply");
    await at(".explorer-feedback").waitFor();
    await tap("#explorer-close");
    await tap("[data-act=review]");
    await at("#trust").waitFor();
    await fits();
    seen.before = await saved();
    seen.proposed = await at(".review > pre").textContent();
    seen.disabled = await at("[data-act=save]").isDisabled();
    await tap("#trust");
    await tap("[data-act=save]");
    await at(".metaLine").filter({hasText:"Saved haenix.nix"}).waitFor();
    seen.saved = await saved();
    await page.reload();
    seen.reopened = await at("#opt-zone").inputValue();
    await tap("[data-act=preview]");
    seen.preview = await at(".preview").textContent();
    await back();
    await at("#opt-zone").selectOption("Asia/Tokyo");
    await at("[data-node=essentials]").filter({hasText:"Asia/Tokyo"}).waitFor();
    await tap("[data-act=review]");
    await at("#trust").waitFor();
    await back();
    seen.cancelled = await saved();
    await tap("[data-act=review]");
    await tap("#trust");
    await tap("[data-act=save]");
    await at(".metaLine").filter({hasText:"Saved haenix.nix"}).waitFor();
    await page.reload();
    seen.updated = await at("#opt-zone").inputValue();
    await page.evaluate(() => localStorage.setItem("haenix.nix","# user module"));
    await page.reload();
    await page.locator("#status").filter({hasText:"Could not open"}).waitFor();
    seen.unrecognized = await saved();
    observations.push(seen);
    await page.close();
  }
  // Evaluate the exact library saved in WebView storage with the desktop Nix runtime.
  writeFileSync(out+"/mobile.nix", observations[0].saved);
  writeFileSync(out+"/mobile.json", JSON.stringify(observations));
} finally { await browser.close(); }
