# Haenix on Android

Install the same local development APK on a phone and tablet. The launcher
opens the configuration editor in Android System WebView. The Blood core
and the package and settings catalogs run on the device, even with the PC
asleep. Each installation has **one independent library**. The native Wi-Fi
update button contacts your PC only when tapped. It never sends your library.

## Windows build requirements

Use a trusted checkout on x64 Windows with Ubuntu x86-64 in WSL, Git and
flake-enabled Nix. The [build script](../scripts/android.ps1) uses the
installed Windows Android SDK in `%LOCALAPPDATA%\Android\Sdk`, platform 35
revision 2, Build Tools 35.0.0 and JDK 17 in `jdk-17` under the SDK.
Use `-Sdk` and `-Jdk` for other locations. See [tool and catalog notices](../THIRD_PARTY_NOTICES.md#android-development-build).

## Download over Wi-Fi

1. Connect your PC and Android device to the same trusted private network
   or connect your device through a [trusted VPN](#update-through-a-vpn).
   The PC can use Ethernet. Use a signed Windows installation of Node.js
   24.2 or newer and a network that allows devices to talk to one another.
2. In the T3 thread for the branch you want, run **Deliver Android APK over
   Wi-Fi**. The action builds and signs the current checkout, including local
   edits. Check the branch and short commit in the terminal. A `-local`
   suffix indicates uncommitted changes.
3. Leave the terminal open. On each phone or tablet, save your edits first.
   **First install or missing the Wi-Fi update button** — open the direct
   APK link in Chrome. In **Files → Downloads**, tap the APK and choose
   **Install** or **Update**. Keep the existing installation and its data.
4. **Later builds** — wait until T3 prints **Ready**, then tap
   **Wi-Fi update** in Haenix. Check the proposed
   version and choose **Update**. The first time, Android may ask whether
   Haenix can request installations. If you trust this PC and device policy
   permits it, allow Haenix as a source, return and confirm Android's prompt.
   If Android restarts Haenix, tap **Wi-Fi update** again.
5. If the PC connection fails, note the error code. On trusted Wi-Fi,
   tap **Use browser** to open the latest build without copying a link.
   Open the downloaded APK and choose **Update**. Already on that build?
   The browser confirms it. If your app lacks this button, install a recent
   Wi-Fi build once using the link from step 3.
6. Press **Ctrl+C** in the terminal when finished. Both the link and the
   update service expire after two hours. There is no background polling,
   wireless debugging or automatic installation.

If a check fails, keep the latest delivery terminal open and tap **Wi-Fi
update** again. The app retries a refused connection once during a build
change. The terminal reports a refused request, a failed secure connection,
an up-to-date app or a sent APK without printing request data. A sent APK
still needs verification and approval on the device. If nothing appears,
check the PC network address and connectivity to port 43871. For a secure
connection failure, check both device clocks and the PC certificate. Leave
certificate warnings in the browser without continuing.

On a connection failure, the dialog shows the Android version, the stage
that failed and the socket error. Haenix also creates and closes a local
TCP socket without sending traffic. A final `socket OK` means Android
allowed socket creation, which is only the first step. A final `socket EPERM`
or `socket EACCES` means Android denied even that step. The PC will see no
request. Keep Haenix installed to preserve the library.

On [GrapheneOS](https://grapheneos.org/features#network-permission-toggle),
save your edits before changing permissions. Android may restart Haenix.
Tap **App info** in the blocked network dialog or long-press the Haenix
icon and open **App info**. For in-app updates, choose **Permissions →
Network → Allow**, then return to Haenix and tap **Wi-Fi update** again.
This grants network access to Haenix in that profile. You can leave it
off and keep editing offline. Other Android versions may omit the switch.

The equivalent PowerShell command is

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File scripts/android.ps1 -Deliver
```

The [download server](../scripts/android-delivery.mjs) binds to one physical
adapter on a Windows **Private** network. The initial HTTP link serves a
snapshot of the verified APK. HTTP is unencrypted. Anyone on that subnet
with the link can download the file. Keep it private and use a trusted network.
This is for your own trusted checkout, separate from [PR distribution](engineering/android-review.md).

The [native updater](../android/Updates.java) uses [HTTPS](../android/UpdateClient.java)
on TCP port 43871. It trusts the PC address and certificate embedded at build
time. The most recent Wi-Fi build takes over this port across branches.
Older browser links still serve their original files. If the address or
certificate changes, install once from the new browser link. If the network
blocks port 43871, the direct browser link is still available.

**Use browser** launches the device browser only on request after a
connection error. It does not retry certificate, checksum or package
verification failures in the browser. The separate HTTP listener on TCP
port 43872 accepts a link for up to two minutes from the device timestamp.
It rejects timestamps earlier than the current delivery or more than five
seconds ahead of the PC. Keep both clocks synchronized. The browser
receives a direct download, without a redirect to the two-hour link.
This uses the same trusted-network assumption as the first download.
Anyone on the subnet who sees the unencrypted link can reuse it during
that window. Keep the installed app and use Android's **Update** prompt.
If the browser port is busy, the native check and first link still work.

Anyone retaining a Wi-Fi APK can request later builds from an allowed network while
delivery is running. The client proves possession using a digest of the
installed APK over TLS. The PC keeps fingerprints in the local
`wifi-<address>.builds` file. Each new build also derives a separate
browser key from its APK. Windows protects these keys with DPAPI in
`wifi-<address>.browser`. Browser links carry a time-bound HMAC of the
destination and timestamp. The server considers keys only for builds
in the registry. To revoke all previous downloads, stop delivery and remove
that address's registry and browser key file before the next build. Previously
installed copies will then need the new browser link. Protect the separate
Wi-Fi certificate store and the Android signing key. The network process
never receives the signing key.

Every device on the PC's private subnet can use the same delivery.
Use the browser link once on each new phone or tablet. Each installed
Wi-Fi build can then request updates independently.

### Update through a VPN

For a phone or tablet away from home, connect the device to a trusted
VPN that routes to the PC. Keep the PC awake. In the saved T3 delivery
action, append one of these options to the PowerShell command. Replace
the example with the address or network assigned by your VPN.

- `-VpnSubnet 192.168.50.0/24` includes all devices in that VPN subnet,
  even when a device reconnects with a different address in the same range.
- `-DeviceAddress 192.168.50.7` includes only that extra device address.

Both options keep the PC's private subnet available. The VPN subnet must
be a private IPv4 network in CIDR notation with the host bits set to zero.
An invalid range stops the action before it replaces the current delivery.
The listener still binds only to the PC's private adapter. The initial
link, browser fallback and in-app update keep their authentication checks.
No public port forwarding is needed.

Run the saved action from the desired branch. Once it prints **Ready**,
tap **Wi-Fi update** in Haenix while connected to the VPN. The same
two-hour window applies. The repository action defaults to local Wi-Fi,
so keep your VPN option in the project's saved action when reimporting.

The newest delivery sets the allowed addresses for **Wi-Fi update** and
**Use browser**. Previous direct download links keep their original files
and address limits until they expire or their terminals close.

If the PC recognizes your build but blocks your network, join its Wi-Fi or
start delivery with the VPN subnet or device address and retry **Wi-Fi update**.
Older clients may say “The PC did not return a valid APK” or, with an older
server, “The PC declined this build”. Check the latest T3 terminal for
“outside the delivery network” before downloading another copy.

If several adapters qualify, append `-Address` and the PC's private IPv4
address. To select an existing Windows Node.js installation, append
`-NodePath` and the full path to its signed `node.exe`. Check that Windows
permits incoming private-network connections for that executable. The action
does not change firewall rules. If connections are blocked, use USB.

## Build for USB

Choose **Build Android APK (WSL)** in T3 Code or run this from PowerShell.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File scripts/android.ps1
```

Transfer **only** `%LOCALAPPDATA%\Haenix\Android\Haenix.apk` to your device.
Open it from Files and follow Android's install prompts. Respect device
policy if installation is blocked.

## Check the build and try the editor

Both actions verify signing, alignment and the exact permission list.
The USB build requests no permissions and has no updater. Wi-Fi builds
request only `INTERNET` and `REQUEST_INSTALL_PACKAGES`. The updater checks
the transfer checksum, package name, signing identity and increasing version
before requesting [Android installation](https://developer.android.com/reference/android/content/pm/PackageInstaller.Session).
Both actions print the APK SHA-256 and signer fingerprint. Keep the
development keystore and Windows-protected password in the local build
directory private. Rebuilding under the same Windows account reuses that
signer. This workflow is for local builds only.

The manifest targets Android 15 and requires Android 8.0 or later. Use an
up-to-date Android System WebView with WebAssembly and CSS `light-dark()` support.

1. Open **Haenix** from the launcher. Tap the configuration name to rename it.
   Add **Essentials**, select a time zone and tap **Review**. Check the Nix
   changes, tick the confirmation and tap **Accept and save**.
2. Tap **Export saved** in the Android toolbar to create a copy through the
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
in private WebView storage. The WebView blocks network loads and has no
broad file access or native JS bridge. Local [HTTPS asset interception](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)
accepts only the bundled editor paths. Export uses a native button and a new
document chosen by the user. Opening existing documents, directory sharing,
SSH, Mosh, Nix evaluation, VMs and deployment require another host. Setup
JSON can be copied and pasted.

## Verification

Run the [standard checks](engineering/README.md#run-locally) in Ubuntu. The
unit suite checks that building and sharing remain separate manual actions.
The [D15 browser exercise](../tests/workflow/android.mjs) downloads a synthetic
APK from a loopback server. It checks the original bytes survive another
build and rejects a stale digest, missing link, unrelated file and POST.
A temporary TLS identity exercises updates for earlier, current and
unrecognized builds. The browser fallback checks cover a current build,
expired, future, invalid and revoked links, and a busy port. The network
test covers a single routed phone and two clients in an allowed VPN subnet.
It rejects adjacent networks, invalid ranges, bad links and revoked builds.
A recognized build outside the delivery network gets an empty HTTP 403 response.
An unrecognized build still gets HTTP 404. Blood checks
the terminal messages and compares all three downloads to the original bytes.
The editor checks then use offline Chromium with all requests intercepted.
They exercise touch input, keyboard submission, Back in a nested confirmation, the two catalogs,
resizing, review, two saves, reload and refusal to replace an unrecognized
file. They cover worker execution and local fallback. Blood compares both saved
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
In an isolated test on the Pixel 4a, the updater packaged in `6fd4965`
downloaded `5e771f3` over Wi-Fi. Android verified the bundled certificate,
package identity, signer and increasing version. The newer client detected
the current build. The test left the installed app unchanged.
On a Pixel 7 running GrapheneOS 17, Chrome reached the PC but `5a6cf8f`
reported `EPERM` while creating a socket. Allowing Haenix's Network
permission fixed the native check. The PC recognized the installed build
over HTTPS and returned the current-build response through a private VPN.
The desktop JVM fetched the newer signed APK with the original client's
certificate and package. A loopback check reproduced a refused connection,
verified recovery on retry and rejected a foreign certificate and bad checksum.
The browser fallback worked on the Pixel 7. With the UniFi Teleport subnet
included in delivery, the PC sent the signed `1e8fa17` APK through the
native updater and the user confirmed the update worked. The App info
shortcut still needs device testing.

On each physical device, record Android and WebView versions and the APK
hash. Repeat the steps in airplane mode, rotate during a draft, try split
screen and Back, check the keyboard and system bars, then relaunch and
compare exported bytes with the saved file. Test cancellation, TalkBack,
large text and an update signed by the same key. Full physical device checks
and independent human review remain open.
