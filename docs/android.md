# Haenix on Android

Install the same local development APK on a phone and tablet. The launcher
opens the configuration editor in Android System WebView. The Blood core
and the package and settings catalogs run on the device, even with the PC
asleep. Each installation has **one independent library**. There is no sync,
account or server connection.

## Build and install

Use a trusted checkout on x64 Windows with Ubuntu x86-64 in WSL, Git and
flake-enabled Nix. The [build script](../scripts/android.ps1) uses the
installed Windows Android SDK in `%LOCALAPPDATA%\Android\Sdk`, platform 35
revision 2, Build Tools 35.0.0 and JDK 17 in `jdk-17` under the SDK.
Use `-Sdk` and `-Jdk` for other locations. See [tool and catalog notices](../THIRD_PARTY_NOTICES.md#android-development-build).

Choose **Build Android APK (WSL)** in T3 Code or run this from PowerShell.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File scripts/android.ps1
```

The script verifies signing, alignment and the absence of requested
permissions. It prints the APK SHA-256 and signer fingerprint. Keep the
development keystore and Windows-protected password in the local build
directory private. Rebuilding under the same Windows account reuses that
signer. This workflow is for local builds only.

1. Transfer **only** `%LOCALAPPDATA%\Haenix\Android\Haenix.apk` to each device,
   for example by USB. The manifest targets Android 15 and requires Android
   8.0 or later. Use an up-to-date Android System WebView with WebAssembly
   and CSS `light-dark()` support.
2. Open the APK from Files, check that it is your build and follow Android's
   install prompts. Respect device policy if installation is blocked.
3. Open **Haenix** from the launcher. Tap the configuration name to rename it.
   Add **Essentials**, select a time zone and tap **Review**. Check the Nix
   changes, tick the confirmation and tap **Accept and save**.
4. Tap **Export saved** in the Android toolbar to create a copy through the
   [system picker](https://developer.android.com/training/data-storage/shared/documents-files#create-file).
   This exports the last save, excluding subsequent edits. Choose local
   storage to keep it offline. Transfer the file to an empty desktop folder
   to continue editing there.

Swipe the editor tabs sideways on a narrow screen. Back dismisses a dialog,
leaves a secondary view or backgrounds the editor. Save before closing.
Rotation and split-screen resizing keep the live editor. Android can
terminate background processes, discarding unsaved work. **Uninstalling or
clearing app storage removes the library. Export a copy first.**

Keep secrets out of the configuration. The app stores the reviewed Nix text
in private WebView storage. It has no broad file access, no network permission
and no native JS bridge. Local [HTTPS asset interception](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)
accepts only the bundled editor paths. Export uses a native button and a new
document chosen by the user. Opening existing documents, directory sharing,
SSH, Mosh, Nix evaluation, VMs and deployment require another host. Setup
JSON can be copied and pasted.

## Verification

Run the [standard checks](engineering/README.md#run-locally) in Ubuntu.
The [D15 browser exercise](../tests/workflow/android.mjs) uses Chromium
with all traffic intercepted and no backend. It exercises touch input,
keyboard submission, Back in a nested confirmation, the two catalogs,
resizing, review, two saves, reload and refusal to replace an unrecognized
file. It covers worker execution and local fallback. Blood compares both saved
files with the proposals and with each other. The desktop Nix runtime evaluates
the first save as a NixOS module. Blood checks the resulting time zone, user
account and printing setting. This is separate from the [PR review pilot](engineering/android-review.md).

### Local device checks

The signed development APK from `f366e00` installed on a physical Pixel 4a
running Android 13. The offline editor opened in landscape and displayed
the native export button. This was a launch check only. Both Chromium runs
used assets extracted from that APK. They matched a clean build byte for byte.
The Android 15 tablet emulator timed out before installation. Tablet startup
in WebView and export through the Android document picker remain unverified.

On each physical device, record Android and WebView versions and the APK
hash. Repeat the steps in airplane mode, rotate during a draft, try split
screen and Back, check the keyboard and system bars, then relaunch and
compare exported bytes with the saved file. Test cancellation, TalkBack,
large text and an update signed by the same key. Full physical device checks
and independent human review remain open.
