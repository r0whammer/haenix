# Blood feasibility record

Reviewed [upstream 0dcae5e](https://github.com/anomalyco/blood/tree/0dcae5ee85d9eefcf4204f1474747be670412dad) and tested the [v0.0.23 Linux x86-64 release](https://github.com/anomalyco/blood/releases/tag/v0.0.23). The release tag resolved to f3fc22cb0beab5bef698feaf274a7d472deb61af. Development HEAD and the binary release differ. Treat the checked-in experiments as the compatibility gate.

## Native Android on Blood 0.0.30

The [0.0.30 release](https://github.com/anomalyco/blood/releases/tag/v0.0.30)
at `c28f09053cb2fdabfd3bd6ee6aa8222ad3614309` (Linux compiler `b47e811c`,
store `0a10e4f8`) can compile the composer for Android ARM64.
[Blood Native's standalone project](https://github.com/erkamyaman/blood-native/tree/a646914a31dc358779a226ef25539e18e63555cb/standalone)
demonstrates the split between Blood and native widgets. We inspected the
standalone README, Android build and bridge and implemented a small adapter
for the existing Haenix activity. We use no Expo dependency or upstream
source files. The mobile package declares no system capabilities. Blood
uses a fresh MemFs per call and receives only the prior state, library,
chosen event, two catalogs and a distinct writable buffer.

To reproduce in Ubuntu x86-64 with the [Android toolchain](../android.md#windows-build-requirements),
run `out=$(mktemp -d)` and then
`nix develop -c bash scripts/android-assets.sh "$out/assets"`.
The script compiles with `--emit staticlib --target android-arm64` and a
generated C header. NDK Clang links the JNI entry point into
`$out/lib/arm64-v8a/libhaenix.so`. The five inputs and output are direct
buffers owned by the Android worker for the duration of a call. A zero
result fails the action before any write. The complete root package
runs the unit suite because some host tests need system capabilities.
Running `blood check` on the restricted Android manifest with every source
copied in also checks those unrelated tests and reports missing capabilities.
Build only the exported Android entry point and keep the manifest restricted.

The browser test uses `--browser-test` to compile the same entry point
separately. The old `--export-memory` linker flag is unnecessary on 0.0.30.
See [device evidence](../android.md#local-device-checks) for actual ARM64 testing.

## Historical Android WebView check

On Ubuntu x86-64, Blood 0.0.23 (304e45c1, store ce5d0f30) lists Android
outside its native static library targets in `blood guide ffi`. The locked
Wasm toolchain supports the full configuration editor. Run
`nix develop -c bash scripts/android-assets.sh /tmp/new-haenix-assets --browser-test`
with a fresh output path. The [export](../../android/editor.blood) takes
five byte slices and one disjoint output slice. The caller refreshes
memory views after allocations, calls the module constructors once and
frees the per-request buffers. The module imports no host functions.

In the locked Chromium harness the same `std.sys.MemFs` adapter exercised
first creation, subsequent replacement, both pinned gzip catalogs and
reopening a saved library. Run `nix develop -c bash tests/workflow/check.sh`
from a Linux filesystem. On a Windows-mounted source tree a nested
`nix build .#playwright` can report a Git input `narHash` mismatch. A fresh
Ubuntu clone of the same commit avoids differences in filesystem modes.

## Windows desktop host

On Windows x64, `./scripts/native.cmd -BuildOnly` built the native backend,
web Wasm module and WinForms host with [Blood 0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30)
(29ac5249, store 0a10e4f8), MSVC 14.44, Windows SDK 10.0.26100.0,
LLVM 23.1.7 and WebView2 SDK 1.0.4443.33. The web package's two Blood tests
passed. Node instantiated the module with zero imports and exercised `view`
and `label_byte`. Adding `-SmokeTest` compiled the test host. Neither build
launched a window.

As of 2027-01-02, [LLVM 23.1.8](https://github.com/llvm/llvm-project/releases/tag/llvmorg-23.1.8)
had no Windows x64 assets. For 23.1.7, `tar.exe -tf` on the Windows x64
`.tar.zst` failed with “Frame requires too much memory for decoding” in
bsdtar 3.8.9. The [build script](../../scripts/native.ps1) reads the
`.tar.xz` archive directly and extracts just Clang and the two LLD tools.
The versioned tool directory avoids reusing an older checkout's linkers.

Earlier probes used [Blood 0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23)
(5451f8f8, store ce5d0f30) and LLVM 22.1.8. The old transport needs a POSIX
0600 file. The native host sends a fresh random key down the child’s private
stdin pipe.

A small probe of `Fs.resolve` on the temp directory returned a drive path
with backslashes. `std.path.file_name` returned that entire path, and
`Fs.open(root, .ReadNonBlockNoFollow)` failed before the directory lock.
Use the Windows path flavor for the display name. On Windows guard new
writes with exclusive journal creation and lock the regular journal during
publication and recovery. Keep the POSIX directory lock elsewhere.
The Windows Forms adapter binds the installed WebView2 runtime and folder
picker. Workspace inspection, authorization, review and writes stay in Blood.

Using `blood build haenix.transport.desktop` with a separate entry point
failed with `[solve] unsupported generics` on 0.0.23, even after
`blood check` passed. Use the existing `haenix.transport.main` entry and
its dedicated `--desktop` mode. The native smoke test exercises this path.

## Verified on Ubuntu WSL

Run `nix develop -c bash tests/check.sh`. Initial downloads require network access. The archive SHA-256 matched the release SHA256SUMS.txt entry. This is an integrity check against the same publisher. The shell pins the SDK and Nixpkgs, with Clang and LLD 23.1.7. It assumes the host's x86-64 Linux glibc loader and a working Nix installation. Upstream lists glibc 2.27+, Haswell/Zen or newer and Clang 16+ for Linux x86-64. Windows native support is experimental.

| Experiment | Result and limit |
| --- | --- |
| Root package check and native build | Help, aliases, version and bad input work as a real process. Tests check stream separation, exact version, exit 2 and rejection of extra arguments without echoing input. No parser dependency. |
| [Process tests](../../src/nix_tests.blood) | Blood evaluates an offline Nix expression in a specified directory and decodes the answer and directory name into a typed struct. Failure probes cover missing executable, timeout, disabled limits, stream overflow, nonzero status and malformed JSON. |
| [Freestanding module](../../examples/wasm/probe.blood) | A Blood test checks the valid service port range. Compile the exported function as a cdylib for wasm32-unknown-unknown. Node instantiates it with zero imports and verifies six values, including a negative JS input converted to an unsigned Wasm argument. No WASI required. |
| Browser readiness | The [workspace](../web.md) uses freestanding Wasm with a scalar byte interface and JavaScript DOM bindings. Chromium tests exercise bounded UTF-8, 1,000 events and session handling. Other browsers remain unverified. |

## Integration findings

M2 uses [run_bytes in the pinned SDK](https://github.com/anomalyco/blood/blob/v0.0.23/std/sys/process/spawn.blood#L65-L125). The cap applies separately to stdout and stderr during capture. Zero selects the SDK's 128 MiB default and zero timeout disables the deadline, so Haenix rejects both. On Linux a timeout can arrive as an IoError with kind TimedOut. Overflow may arrive as a truncated result with a killed child. Check these before interpreting the exit code or decoding stdout. A two-byte test rejects a third byte even when the prefix is valid JSON.

The native test command sets BLOOD_NO_VERDICT_CACHE=1 and uses --show-output. The shell checks combined test output for a synthetic child marker before displaying it. This checks observable diagnostics and test output. It does not make successful JSON, environment variables or argv safe for secrets.

1. A Nix derivation with autoPatchelfHook produced a runnable compiler reporting fingerprint 1b505c10 instead of the archive's 304e45c1. Both reported store vintage ce5d0f30. Checking source failed with “the K2 sysroot manifest does not match this compiler”. [The compiler validates the image](https://github.com/anomalyco/blood/blob/0dcae5ee85d9eefcf4204f1474747be670412dad/compiler/drive/std_sysroot/model.blood#L208-L220). Keep the SDK intact with dontFixup and symlink the executable. A version-only smoke test missed this issue.
2. Automatic Linux compiler selection failed to link native tests with missing Scrt1.o and libc. Set BLOOD_CC to the absolute Nix Clang wrapper. See [driver discovery](https://github.com/anomalyco/blood/blob/0dcae5ee85d9eefcf4204f1474747be670412dad/compiler/drive_core/toolchain/linux_clang.blood).
3. That wrapper injects -fzero-call-used-regs=used-gpr, rejected for Wasm. Override BLOOD_CC only for the Wasm build with the underlying Clang and set BLOOD_WASM_LD explicitly. Keep the native wrapper for tests. See [targets](https://github.com/anomalyco/blood/blob/v0.0.23/docs/targets.md) and the [upstream Wasm benchmark](https://github.com/anomalyco/blood/tree/0dcae5ee85d9eefcf4204f1474747be670412dad/bench/wasm).
4. Concurrent builds in the same package can fail with “source was superseded by a newer owner”. Serialize them. WSL accesses to Windows-mounted files and PATH entries also caused long waits. A checkout under the Linux home directory avoids much of that overhead.

These are observed integration constraints. No independent compiler defect has been isolated. For regressions, capture host, compiler fingerprint, store vintage, flags, smallest source and expected versus actual output before filing upstream.

## Source review and decisions

- [Language guide](https://github.com/anomalyco/blood/tree/v0.0.23/docs/guide) and [standard services](https://github.com/anomalyco/blood/blob/v0.0.23/std/sys.blood). Functions declare services and typed failures. Use pure functions for planning and explicit providers for effects. Command supports cwd, environment, stream selection and timeout. run_status preserves nonzero exits as data. Keep shell interpolation out of calls. Before handling real projects, test quotas, cancellation, path handling, partial results and diagnostics. Review std.json with representative Nix output.
- [Packages](https://github.com/anomalyco/blood/blob/v0.0.23/docs/guide/packages.md). package.blood pins the toolchain and limits capabilities. Both current packages use only the SDK. For dependencies, inspect direct and transitive grants, run blood pkg lock, commit package.lock and test frozen resolution. The Blood source type follows the compiler tag. Use a workspace when sharing local packages becomes necessary.
- [Testing](https://github.com/anomalyco/blood/blob/v0.0.23/docs/guide/testing.md). The runner can reuse passing results. Check executed and cached counts when diagnosing host changes. Host-service tests belong in *_tests.blood. Investigate MemFs and captured Stdio providers for failure injection and seeded tests for renderer invariants.
- [HTTP](https://github.com/anomalyco/blood/tree/0dcae5ee85d9eefcf4204f1474747be670412dad/pkg/http) has client and server code, routing and SSE. [MCP](https://github.com/anomalyco/blood/tree/0dcae5ee85d9eefcf4204f1474747be670412dad/pkg/mcp) declares no capabilities and depends on jsonrpc. It is a protocol core and still needs transport, policy and resource limits. [Terminal](https://github.com/anomalyco/blood/tree/0dcae5ee85d9eefcf4204f1474747be670412dad/pkg/terminal) includes a frame encoder and host-specific FFI. These are candidates from source inspection. None is integrated or tested here.
- [Upstream warning](https://github.com/anomalyco/blood/blob/0dcae5ee85d9eefcf4204f1474747be670412dad/README.md) identifies ownership gaps, unaudited TLS and cryptography, and pre-1.0 compatibility risk. Do not implement a credential system or expose an unaudited network listener on this evidence. Keep OpenSSH and Nix as process boundaries and defer transport selection.

### Web package discovery

With 0.0.23, naming the namespace source `workspace.blood` beside `package.blood` made `blood test` reject the first word `namespace` at 1:1. Blood treats that filename as workspace metadata. Keep the web package source in `web/hub.blood`. The native source under `src/workspace.blood` is below the package root and works.

### Inspector harness entry point

On Ubuntu x86-64 with Blood 0.0.23 (304e45c1), the temporary package
in the former `tests/inspector.sh` harness failed with
`[solve] unsupported generics` when built with `blood build haenix.editor.fixture`
and a `fixture` entry declaring Fs, Process and Stdio. Using
`haenix.editor.main` with the CLI's Env, Stdio, Process and Fs signature
built and ran the same fixture. The cause has not been isolated.

The same diagnostic recurred on Ubuntu x86-64 with Blood 0.0.23 for
`blood build haenix.pilot.authority` despite a passing `blood check` and
the same four capabilities. Moving the entry to `haenix.authority.main`
in its own namespace allowed the reservation rehearsal to build and run.
