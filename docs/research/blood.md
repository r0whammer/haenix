# Blood feasibility record

Reviewed [upstream 0dcae5e](https://github.com/anomalyco/blood/tree/0dcae5ee85d9eefcf4204f1474747be670412dad) and tested the [v0.0.23 Linux x86-64 release](https://github.com/anomalyco/blood/releases/tag/v0.0.23). The release tag resolved to f3fc22cb0beab5bef698feaf274a7d472deb61af. Development HEAD and the binary release differ. Treat the checked-in experiments as the compatibility gate.

## Verified on Ubuntu WSL

Run `nix develop -c bash tests/check.sh`. Initial downloads require network access. The archive SHA-256 matched the release SHA256SUMS.txt entry. This is an integrity check against the same publisher. The shell pins the SDK and Nixpkgs, with Clang and LLD 23.1.7. It assumes the host's x86-64 Linux glibc loader and a working Nix installation. Upstream lists glibc 2.27+, Haswell/Zen or newer and Clang 16+ for Linux x86-64. Windows native support is experimental.

| Experiment | Result and limit |
| --- | --- |
| Root package check and native build | Help, aliases, version and bad input work as a real process. Tests check stream separation, exact version, exit 2 and rejection of extra arguments without echoing input. No parser dependency. |
| [Process test](../../src/nix_tests.blood) | Blood runs Nix with separate argv entries and a ten-second timeout. The offline expression evaluates to 42. This exercises spawning, status and captured stdout. It does not test large output, termination behavior or deployment. |
| [Freestanding module](../../examples/wasm/probe.blood) | A Blood test checks the valid service port range. Compile the exported function as a cdylib for wasm32-unknown-unknown. Node instantiates it with zero imports and verifies six values, including a negative JS input converted to an unsigned Wasm argument. No WASI required. |
| Browser readiness | Numeric ABI proven in V8. No DOM binding, string transfer, event loop, layout, browser compatibility or shared UI build tested. Next test a bounded UTF-8 buffer, pointer validation, lifetime and repeated events in a real browser. |

## Integration findings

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
