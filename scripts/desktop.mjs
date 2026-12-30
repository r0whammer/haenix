// GTK and WebKit bindings only. The native Blood server owns the project.
import Gtk from "gi://Gtk?version=4.0";
import WebKit from "gi://WebKit?version=6.0";
import GLib from "gi://GLib";
import Gio from "gi://Gio";
import System from "system";

const [url, themeFile] = ARGV;
const app = new Gtk.Application({
  application_id: "org.haenix.Workspace", flags: Gio.ApplicationFlags.NON_UNIQUE,
});
let failed = false;
function fail() {
  failed = true;
  printerr("Haenix could not open the local workspace.");
  app.quit();
}

app.connect("activate", () => {
  // Without a font DPI, WebKitGTK scales the page by the physical size of the
  // monitor. WSLg reports 0 mm, so the page shrank to nothing on a second monitor.
  const settings = Gtk.Settings.get_default();
  if (settings.gtk_xft_dpi <= 0) settings.gtk_xft_dpi = 96 * 1024;
  const view = new WebKit.WebView({ network_session: WebKit.NetworkSession.new_ephemeral() });
  if (themeFile) {
    const manager = view.get_user_content_manager();
    manager.connect("script-message-received::haenixTheme", (_, message) => {
      if (view.get_uri() !== url || !message.is_string()) return;
      const value = message.to_string();
      if (!["system", "light", "dark"].includes(value)) return;
      try { GLib.file_set_contents(themeFile, value); }
      catch { printerr("Could not save the color theme."); }
    });
    manager.register_script_message_handler("haenixTheme", null);
  }
  const window = new Gtk.ApplicationWindow({
    application: app, title: "Haenix", default_width: 1280, default_height: 850, child: view,
  });
  view.connect("decide-policy", (_, decision, type) => {
    if (type === WebKit.PolicyDecisionType.RESPONSE) return false;
    if (type === WebKit.PolicyDecisionType.NAVIGATION_ACTION &&
        decision.get_navigation_action().get_request().get_uri() === url) return false;
    decision.ignore();
    return true;
  });
  view.connect("web-process-terminated", fail);
  view.connect("load-failed", () => { fail(); return true; });
  const initial = view.connect("load-changed", (_, event) => {
    if (event !== WebKit.LoadEvent.FINISHED) return;
    view.disconnect(initial);
    if (view.get_uri() !== url) return fail();
    const key = new TextDecoder().decode(GLib.file_get_contents("/dev/stdin")[1]);
    if (!/^[a-f0-9]{64}$/.test(key)) return fail();
    const args = {
      key: new GLib.Variant("s", key), url: new GLib.Variant("s", url),
    };
    const smoke = GLib.getenv("HAENIX_BROWSER_SMOKE");
    const atlas = smoke === "desktop-preview" && GLib.getenv("HAENIX_DISPOSABLE_PREVIEW") === "1";
    if (atlas) args.previewTheme = new GLib.Variant("s",
      GLib.getenv("HAENIX_TEST_THEME") === "light" ? "light" : "dark");
    const script = atlas ? "tests/desktop-preview.js" : smoke === "parity" ? "tests/gui.js" : null;
    const check = script ? new TextDecoder().decode(GLib.file_get_contents(script)[1]) : "true";
    view.call_async_javascript_function(`
      if (location.href !== url) return false;
      const field = document.getElementById("key");
      const wait = () => new Promise(resolve => setTimeout(resolve, 50));
      for (let i = 0; field.disabled && i < 600; i++) await wait();
      if (field.disabled || location.href !== url) return false;
      field.value = key;
      field.form.requestSubmit();
      const connected = () => !document.getElementById("workspace").hidden ||
        !document.getElementById("setup").hidden;
      for (let i = 0; !connected() && i < 600; i++) await wait();
      return connected() && await (${check});
    `, -1, new GLib.Variant("a{sv}", args), null, null, null, (_, result) => {
      try {
        if (!view.call_async_javascript_function_finish(result).to_boolean()) return fail();
        print("Haenix connected. Close the window to stop the server.");
        if (atlas) {
          // Hold the real window while the process harness compares the two sessions.
          let ticks = 0;
          GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            if (GLib.file_test(themeFile + ".release", GLib.FileTest.EXISTS)) window.close();
            else if (++ticks < 1200) return GLib.SOURCE_CONTINUE;
            else fail();
            return GLib.SOURCE_REMOVE;
          });
        }
        if (smoke === "1" || smoke === "parity") window.close();
      } catch { fail(); }
    });
  });
  view.load_uri(url);
  window.present();
});
const status = app.run([]);
System.exit(failed ? 1 : status);
