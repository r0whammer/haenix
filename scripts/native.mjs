// GTK, file chooser and WebKit bindings. The page never supplies a path.
import Gtk from "gi://Gtk?version=4.0";
import WebKit from "gi://WebKit?version=6.0";
import Gio from "gi://Gio";
import GLib from "gi://GLib";
import System from "system";

const [bundle, smoke] = ARGV;
const terminal = GLib.getenv("WAYLAND_DISPLAY") ? [GLib.getenv("HAENIX_FOOT"), "--hold", "--"] :
  GLib.getenv("DISPLAY") ? [GLib.getenv("HAENIX_XTERM"), "-hold", "-e"] : null;
const mosh = GLib.getenv("HAENIX_MOSH_CLIENT");
const canLaunch = terminal && terminal[0] && mosh &&
  [terminal[0], mosh].every(path => GLib.file_test(path, GLib.FileTest.IS_EXECUTABLE));
const read = path => new TextDecoder().decode(GLib.file_get_contents(path)[1]);
const welcome = read("web/welcome.html")
  .replace("@APP_CSS@", () => read("web/app.css")).replace("@MARK@", () => read("web/mark.svg"));
const state = GLib.get_user_state_dir() + "/haenix";
const config = GLib.get_user_config_dir() + "/haenix";
GLib.mkdir_with_parents(state, 0o700);
GLib.mkdir_with_parents(config, 0o700);
let recent = [], theme = "system", accessMode = "read";
try {
  const paths = JSON.parse(read(state + "/recent.json"));
  if (Array.isArray(paths)) recent = paths.filter(p => typeof p === "string" && p.startsWith("/")).slice(0, 5);
} catch { /* First launch or an unreadable preference. */ }
try {
  const value = read(config + "/theme");
  if (["dark", "light"].includes(value)) theme = value;
} catch { /* Follow the system theme. */ }
const app = new Gtk.Application({
  application_id: "org.haenix.Desktop", flags: Gio.ApplicationFlags.NON_UNIQUE,
});
let child, url, key, folder, timer, busy = false, failed = !!smoke;
const unavailable = "Could not open this folder. Choose a readable folder with a saved haenix.nix configuration library.";
function stop() {
  if (timer) GLib.source_remove(timer);
  timer = 0;
  const proc = child;
  child = url = key = folder = null;
  if (proc) proc.force_exit();
}
app.connect("shutdown", stop);
app.connect("activate", () => {
  const settings = Gtk.Settings.get_default();
  if (settings.gtk_xft_dpi <= 0) settings.gtk_xft_dpi = 96 * 1024;
  const view = new WebKit.WebView({ network_session: WebKit.NetworkSession.new_ephemeral() });
  const win = new Gtk.ApplicationWindow({
    application: app, title: "Haenix", default_width: 1240, default_height: 840, child: view,
  });
  let error = "", closing = false;
  function save(path, value) {
    try { GLib.file_set_contents(path, value); }
    catch { printerr("Could not save Haenix preferences."); }
  }
  function home(message = "") {
    stop();
    closing = false;
    busy = false;
    if (message && smoke) { printerr(message); app.quit(); return; }
    error = message;
    view.load_html(welcome, "about:blank");
  }
  function run(script) {
    view.evaluate_javascript(script + "\n;void 0", -1, null, null, null, (v, result) => {
      try { v.evaluate_javascript_finish(result); }
      catch { if (smoke) { printerr("WebKit could not run a desktop check."); app.quit(); } }
    });
  }
  function showRecent() {
    run("showRecent(" + [recent, theme, error].map(v => JSON.stringify(v)).join(",") + ")");
    error = "";
  }
  // Terminal arguments come only from the Blood worker's private output.
  function readTerminalRequests(proc, input) {
    input.read_line_async(GLib.PRIORITY_DEFAULT, null, (stream, result) => {
      if (child !== proc) return;
      let line;
      try { [line] = stream.read_line_finish_utf8(result); } catch { return; }
      if (line == null) return;
      readTerminalRequests(proc, input);
      if (!line.startsWith("mosh:")) return;
      const {id, args} = JSON.parse(line.slice(5));
      let started = false;
      if (smoke) {
        started = args.at(-1)==="reader@server.home.arpa" && args.includes("--port=60005");
      } else if (canLaunch) {
        try {
          const launcher = new Gio.SubprocessLauncher({
            flags:Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE
          });
          launcher.set_cwd(GLib.get_home_dir());
          launcher.spawnv([...terminal, mosh, ...args]);
          started = true;
        } catch { /* The page reports launch failures without exposing process output. */ }
      }
      run("window.haenixMoshResult(" + JSON.stringify(id) + "," + started + ")");
    });
  }
  win.connect("close-request", () => {
    if (!url || busy) return false;
    if (closing) return true;
    closing = true;
    run("haenixRequestClose()");
    return true;
  });
  function resumeFolder() {
    if (!recent.length) return home();
    busy = true;
    let access = "read";
    try { if (read(state + "/last-edit") === recent[0]) access = "edit"; } catch { /* Older history. */ }
    try { open("recent", access, recent[0], true); } catch { home(unavailable); }
  }
  function open(action, access, path, resuming = false) {
    accessMode = access;
    folder = path;
    const random = Gio.File.new_for_path("/dev/urandom").read(null);
    const bytes = random.read_bytes(32, null).get_data();
    random.close(null);
    if (bytes.length !== 32) return home(unavailable);
    key = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    const launcher = new Gio.SubprocessLauncher({
      flags:Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE
    });
    launcher.setenv("HAENIX_MOSH", smoke || canLaunch ? "linux" : "linux-missing", true);
    const proc = child = launcher.spawnv([bundle + "/server", folder, bundle + "/assets", "--desktop", action, access]);
    proc.get_stdin_pipe().write_all(bytes, null);
    proc.get_stdin_pipe().close(null);
    timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 30, () => {
      timer = 0;
      home(unavailable);
      return GLib.SOURCE_REMOVE;
    });
    const input = new Gio.DataInputStream({ base_stream: proc.get_stdout_pipe() });
    input.read_line_async(GLib.PRIORITY_DEFAULT, null, (stream, result) => {
      if (child !== proc) return;
      try {
        const [address] = stream.read_line_finish_utf8(result);
        if (action === "recent" && address === "unsupported") {
          stop();
          recent = recent.filter(item => item !== path);
          save(state + "/recent.json", JSON.stringify(recent));
          return resuming ? resumeFolder() : home(unavailable);
        }
        if (!/^http:\/\/127\.0\.0\.1:[0-9]{1,5}\/$/.test(address)) {
          return home(action === "new" ? "Choose an empty folder for your configurations." : unavailable);
        }
        proc.wait_async(null, () => { if (child === proc) home(unavailable); });
        url = address;
        readTerminalRequests(proc, input);
        view.load_uri(url);
      } catch { home(unavailable); }
    });
  }
  view.connect("decide-policy", (_, decision, type) => {
    if (type === WebKit.PolicyDecisionType.RESPONSE) return false;
    if (type === WebKit.PolicyDecisionType.NAVIGATION_ACTION &&
        decision.get_navigation_action().get_request().get_uri() === (url ?? "about:blank") &&
        (!url || key)) return false;
    decision.ignore();
    return true;
  });
  view.connect("web-process-terminated", () => { failed = true; app.quit(); });
  const manager = view.get_user_content_manager();
  manager.connect("script-message-received::haenix", (_, value) => {
    if (!value.is_string() || view.get_uri() !== (url ?? "about:blank")) return;
    const message = value.to_string();
    try {
      if (!url) {
        if (busy) return;
        if (message === "home") {
          showRecent();
          if (smoke) run(read("tests/native-window.js"));
          return;
        }
        const match = /^(new|open|clear|recent[0-4]):(read|edit)$/.exec(message);
        if (!match) return;
        const [, action, access] = match;
        if (action === "clear") {
          recent = [];
          save(state + "/last-edit", "");
          save(state + "/recent.json", "[]");
          return showRecent();
        }
        busy = true;
        if (action.startsWith("recent")) {
          const path = recent[Number(action[6])];
          if (!path || (smoke && path !== smoke)) return home(unavailable);
          return open("recent", access, path);
        }
        if (smoke) return open(action, access, smoke);
        const dialog = new Gtk.FileDialog({
          title: action === "new" ? "Choose an empty folder" : "Choose a Haenix configuration folder",
        });
        dialog.select_folder(win, null, (picker, result) => {
          let path;
          try { path = picker.select_folder_finish(result).get_path(); }
          catch { busy = false; showRecent(); return; }
          try { if (path) open(action, access, path); else home(unavailable); }
          catch { home(unavailable); }
        });
      } else if (message === "ready" && key) {
        run("haenixOpen('" + key + "','" + theme + "')");
        key = null;
      } else if (message === "opened" && busy) {
        if (timer) GLib.source_remove(timer);
        timer = 0;
        busy = false;
        recent = [folder, ...recent.filter(p => p !== folder)].slice(0, 5);
        save(state + "/last-edit", accessMode === "edit" ? folder : "");
        save(state + "/recent.json", JSON.stringify(recent));
        if (smoke) run(read("tests/native-window.js"));
      } else if (message === "close" && closing) app.quit();
      else if (message === "stay") closing = false;
      else if (message === "close") home();
      else if (message === "failed") home(unavailable);
      else if (smoke && message === "passed") { failed = false; app.quit(); }
      else if (["dark", "light", "system"].includes(message)) {
        theme = message;
        save(config + "/theme", theme);
      }
    } catch { home(unavailable); }
  });
  manager.register_script_message_handler("haenix", null);
  if (smoke) home();
  else resumeFolder();
  win.present();
});
const result = app.run([]);
System.exit(failed ? 1 : result);
