// Win32 host interop only. Blood owns workspace inspection, permissions and writes.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class Window : Form {
    readonly string bundle = AppDomain.CurrentDomain.BaseDirectory;
    readonly string state = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Haenix");
    readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    readonly List<string> recent = new List<string>();
    readonly Timer timeout = new Timer { Interval = 30000 };
    Process server;
    string url, path, key, error = "", theme = "system", accessMode = "read";
    bool busy, loadingHome, closing;
    const string unavailable = "Could not open this folder. Choose a readable folder with a saved haenix.nix configuration library.";

    [STAThread]
    static void Main() {
        Application.EnableVisualStyles();
        Application.Run(new Window());
    }

    Window() {
        Text = "Haenix";
        Width = 1240;
        Height = 840;
        StartPosition = FormStartPosition.CenterScreen;
#if SMOKE
        state = Path.Combine(Path.GetTempPath(), "haenix-test-" + Guid.NewGuid().ToString("N"));
        Opacity = 0;
        ShowInTaskbar = false;
        Environment.ExitCode = 1;
        var watchdog = new Timer { Interval = 90000 };
        watchdog.Tick += (s, e) => { watchdog.Stop(); Close(); };
        watchdog.Start();
#endif
        Controls.Add(view);
        Shown += Start;
        FormClosing += async (s, e) => {
            if (server == null || busy || e.CloseReason != CloseReason.UserClosing) {
                Stop();
                return;
            }
            e.Cancel = true;
            if (closing) return;
            closing = true;
            try { await view.ExecuteScriptAsync("haenixRequestClose()"); }
            catch (InvalidOperationException) { Stop(); Close(); }
        };
        timeout.Tick += (s, e) => Home(unavailable);
    }

    async void Start(object sender, EventArgs args) {
        try {
            Directory.CreateDirectory(state);
            var history = Path.Combine(state, "recent.txt");
#if SMOKE
            // Exercise startup with a saved folder and access preference in the
            // private test profile. GTK covers the first-run picker.
            var sample = Directory.CreateDirectory(Path.Combine(state, "Library")).FullName;
            var retired = Directory.CreateDirectory(Path.Combine(state, "Retired")).FullName;
            File.WriteAllText(Path.Combine(retired, "flake.nix"), "{}");
            File.WriteAllLines(history, new[] { retired, sample });
            File.WriteAllText(Path.Combine(state, "last-edit.txt"), sample);
#endif
            if (File.Exists(history)) recent.AddRange(File.ReadLines(history).Take(5));
            var pref = Path.Combine(state, "theme");
            if (File.Exists(pref)) {
                var value = File.ReadAllText(pref);
                if (value == "dark" || value == "light") theme = value;
            }
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(state, "WebView2"));
            var options = env.CreateCoreWebView2ControllerOptions();
            options.IsInPrivateModeEnabled = true;
            await view.EnsureCoreWebView2Async(env, options);
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.NewWindowRequested += (s, e) => e.Handled = true;
            core.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;
            core.NavigationStarting += (s, e) => {
                // NavigateToString starts as a data navigation, then commits
                // as about:blank. Only admit the one initiated by Home().
                if (loadingHome && !e.IsRedirected && !e.IsUserInitiated &&
                    (e.Uri.StartsWith("data:text/html") || e.Uri == "about:blank")) {
                    loadingHome = false;
                    return;
                }
                if (url == null || e.Uri != url || e.IsRedirected || key == null) e.Cancel = true;
            };
            core.WebMessageReceived += Message;
            await ResumeFolder();
        } catch {
#if !SMOKE
            MessageBox.Show("Haenix needs the Microsoft Edge WebView2 Runtime and a writable local app data folder.", "Haenix");
#endif
            Environment.ExitCode = 1;
            Close();
        }
    }

    async Task ResumeFolder() {
        if (recent.Count == 0) { Home(""); return; }
        try {
            busy = true;
            path = recent[0];
            var last = Path.Combine(state, "last-edit.txt");
            var access = File.Exists(last) && File.ReadAllText(last) == path ? "edit" : "read";
            await OpenFolder("recent", access, true);
        } catch { Home(unavailable); }
    }

    void Stop() {
        timeout.Stop();
        var child = server;
        server = null;
        url = path = key = null;
        if (child == null) return;
        try { if (!child.HasExited) child.Kill(); }
        catch (InvalidOperationException) {}
        finally { child.Dispose(); }
    }

    // Mintty supplies the POSIX terminal Mosh needs. Use one complete
    // installation for the script, Perl, SSH and the Mosh client.
    static string MoshBin() {
        string drive = Path.GetPathRoot(Environment.SystemDirectory);
        string[] bins = { Environment.GetEnvironmentVariable("HAENIX_MOSH_BIN"),
                          Path.Combine(drive, @"msys64\usr\bin"), Path.Combine(drive, @"cygwin64\bin") };
        string[] tools = { "mintty.exe", "perl.exe", "mosh", "mosh-client.exe", "ssh.exe" };
        return bins.FirstOrDefault(dir => !String.IsNullOrEmpty(dir) && Regex.IsMatch(dir, @"\A[A-Za-z]:\\") &&
                                          tools.All(name => File.Exists(Path.Combine(dir, name))));
    }

    sealed class TerminalRequest {
        public uint id { get; set; }
        public string[] args { get; set; }
    }

    // Read only the worker's private output pipe. Never accept terminal
    // arguments from WebView messages. Blood has already validated each word.
    async void ReadTerminalRequests(Process child, string bin) {
        try {
            while (server == child) {
                string line = await child.StandardOutput.ReadLineAsync();
                if (server != child || line == null) return;
                if (!line.StartsWith("mosh:", StringComparison.Ordinal)) continue;
                var request = json.Deserialize<TerminalRequest>(line.Substring(5));
                bool started = false;
                try {
                    var args = request.args;
                    if ((args.Length == 3 || args.Length == 4) &&
                        args[0].StartsWith("--ssh=ssh ", StringComparison.Ordinal) && args[args.Length - 2] == "--" &&
                        args.All(a => Regex.IsMatch(a, @"\A[a-zA-Z0-9 @:=~_./-]+\z"))) {
#if SMOKE
                        // Exercise the pipe and acknowledgement without a real login.
                        started = args.Last() == "reader@server.home.arpa" && args.Contains("--port=60005");
#else
                        var info = new ProcessStartInfo(Path.Combine(bin, "mintty.exe")) {
                            UseShellExecute = false, WorkingDirectory = bin,
                            Arguments = "-h error -e /usr/bin/mosh " +
                                String.Join(" ", args.Select(a => "\"" + a + "\""))
                        };
                        info.EnvironmentVariables["PATH"] = bin + ";" + Environment.GetEnvironmentVariable("PATH");
                        info.EnvironmentVariables["LANG"] = "C.UTF-8";
                        if (File.Exists(Path.Combine(bin, "msys-2.0.dll"))) info.EnvironmentVariables["MSYSTEM"] = "MSYS";
                        using (var terminal = Process.Start(info)) { started = terminal != null; }
#endif
                    }
                } catch (System.ComponentModel.Win32Exception) { }
                catch (IOException) { }
                if (server == child) await view.ExecuteScriptAsync("window.haenixMoshResult(" +
                    json.Serialize(request.id) + "," + json.Serialize(started) + ")");
            }
        } catch (ObjectDisposedException) { }
        catch (InvalidOperationException) { }
        catch (IOException) { }
    }

    void Home(string problem) {
        Stop();
        closing = false;
        busy = false;
        error = problem;
        loadingHome = true;
        view.NavigateToString(File.ReadAllText(Path.Combine(bundle, "welcome.html")));
    }

    void Remember() {
        try {
            File.WriteAllText(Path.Combine(state, "last-edit.txt"), recent.Count > 0 && accessMode == "edit" ? recent[0] : "");
            File.WriteAllLines(Path.Combine(state, "recent.txt"), recent);
        }
        catch (IOException) {}
        catch (UnauthorizedAccessException) {}
    }

    async Task ShowRecent() {
        await view.ExecuteScriptAsync("showRecent(" + json.Serialize(recent) + "," + json.Serialize(theme) + "," + json.Serialize(error) + ")");
        error = "";
    }

    async void Message(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
        if (e.Source != (url ?? "about:blank") || e.Source != view.CoreWebView2.Source) return;
        try {
            string message = e.TryGetWebMessageAsString();
#if SMOKE
            if (message == "passed" || message == "failed" || error != "") {
                Environment.ExitCode = message == "passed" && error == "" ? 0 : 1;
                Stop();
                Close();
                return;
            }
#endif
            if (url == null) {
                if (busy) return;
                if (message == "home") {
                    await ShowRecent();
#if SMOKE
                    await view.ExecuteScriptAsync(File.ReadAllText(Path.Combine(bundle, "native-window.js")));
#endif
                    return;
                }
                var choice = Regex.Match(message, @"\A(new|open|recent[0-4]|clear):(read|edit)\z");
                if (!choice.Success) return;
                busy = true;
                string action = choice.Groups[1].Value;
                if (action == "clear") {
                    recent.Clear();
                    Remember();
                } else if (action.StartsWith("recent")) {
                    int index = action[6] - '0';
                    if (index < recent.Count) path = recent[index];
                    action = "recent";
                } else {
#if SMOKE
                    path = Directory.CreateDirectory(Path.Combine(state, "Test workspace")).FullName;
#else
                    // Return from WebMessageReceived before entering the modal
                    // folder chooser. WebView2 forbids nested message loops.
                    await Task.Yield();
                    if (IsDisposed) return;
                    using (var picker = new FolderBrowserDialog()) {
                        picker.Description = action == "new" ? "Choose or create an empty folder" : "Choose a Haenix configuration folder";
                        picker.ShowNewFolderButton = action == "new";
                        if (picker.ShowDialog(this) == DialogResult.OK) path = picker.SelectedPath;
                    }
#endif
                }
                if (path == null) {
                    busy = false;
                    await ShowRecent();
                    return;
                }
                await OpenFolder(action, choice.Groups[2].Value);
            } else if (message == "close" && closing) { Stop(); Close(); }
            else if (message == "stay") closing = false;
            else if (message == "close") Home("");
            else if (message == "failed") Home(unavailable);
            else if (message == "ready" && key != null && !server.HasExited) {
                var handoff = "haenixOpen('" + key + "','" + theme + "')";
                key = null;
                await view.ExecuteScriptAsync(handoff);
            } else if (message == "opened" && busy) {
                timeout.Stop();
                busy = false;
                recent.RemoveAll(item => String.Equals(item, path, StringComparison.OrdinalIgnoreCase));
                recent.Insert(0, path);
                if (recent.Count > 5) recent.RemoveAt(5);
                Remember();
#if SMOKE
                await view.ExecuteScriptAsync(File.ReadAllText(Path.Combine(bundle, "native-window.js")));
#endif
            } else if (message == "dark" || message == "light" || message == "system") {
                theme = message;
                try { File.WriteAllText(Path.Combine(state, "theme"), theme); }
                catch (IOException) {}
                catch (UnauthorizedAccessException) {}
            }
        } catch {
            if (!IsDisposed) Home(unavailable);
        }
    }

    async Task OpenFolder(string action, string access, bool resuming = false) {
        accessMode = access;
        // Never interpret a folder name as a command. Exclude UNC, device,
        // relative and root paths before starting the worker.
        if (!Regex.IsMatch(path, @"\A[A-Za-z]:\\[^""\r\n]+\z") || Path.GetFullPath(path) != path || path.EndsWith(@"\")) {
            Home("Choose a folder on a local drive.");
            return;
        }
        // A mapped network share also has a drive letter. Recheck recent folders too.
        var drive = new DriveInfo(Path.GetPathRoot(path)).DriveType;
        if (drive != DriveType.Fixed && drive != DriveType.Removable) {
            Home("Choose a folder on a local drive.");
            return;
        }
        var info = new ProcessStartInfo(Path.Combine(bundle, "haenix-core.exe")) {
            WorkingDirectory = bundle, CreateNoWindow = true, UseShellExecute = false,
            RedirectStandardInput = true, RedirectStandardOutput = true,
            Arguments = "\"" + path + "\" assets --desktop " + action + " " + access
        };
        if (String.IsNullOrEmpty(info.EnvironmentVariables["SSH_ASKPASS"])) {
            var helper = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                                      @"Git\mingw64\bin\git-askpass.exe");
            if (File.Exists(helper)) info.EnvironmentVariables["SSH_ASKPASS"] = helper;
        }
        string bin = MoshBin();
#if SMOKE
        info.EnvironmentVariables["HAENIX_MOSH"] = "msys2";
#else
        info.EnvironmentVariables["HAENIX_MOSH"] = bin == null ? "windows-missing" :
            File.Exists(Path.Combine(bin, "msys-2.0.dll")) ? "msys2" : "cygwin";
#endif
        var child = server = Process.Start(info);
        timeout.Start();
        var bytes = new byte[32];
        using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(bytes);
        key = BitConverter.ToString(bytes).Replace("-", "").ToLowerInvariant();
        child.StandardInput.BaseStream.Write(bytes, 0, bytes.Length);
        child.StandardInput.Close();
        var address = await child.StandardOutput.ReadLineAsync();
        if (server != child) return;
        if (action == "recent" && address == "unsupported") {
            recent.RemoveAll(item => String.Equals(item, path, StringComparison.OrdinalIgnoreCase));
            Stop();
            // Forget only obsolete picker entries. Never transfer edit access.
            try { File.WriteAllLines(Path.Combine(state, "recent.txt"), recent); }
            catch (IOException) {}
            catch (UnauthorizedAccessException) {}
            if (resuming) await ResumeFolder();
            else Home(unavailable);
            return;
        }
        if (address == null || !Regex.IsMatch(address, @"\Ahttp://127\.0\.0\.1:[0-9]{1,5}/\z")) {
            Home(action == "new" ? "Choose an empty folder for your configurations." : unavailable);
            return;
        }
        child.SynchronizingObject = this;
        child.Exited += (s, e) => { if (server == child) Home(unavailable); };
        child.EnableRaisingEvents = true;
        url = address;
        ReadTerminalRequests(child, bin);
        view.CoreWebView2.Navigate(url);
    }
}
