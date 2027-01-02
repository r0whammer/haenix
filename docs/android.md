# Haenix on Android

Install the same local development APK on an ARM64 Android phone and tablet
running Android 9 or later. Blood defines the screens, forms, navigation,
drafts and review decisions. The Android host draws native SDK controls,
runs Blood on a worker through JNI and handles files and system dialogs.
Both catalogs work offline. The APK contains no JavaScript, HTML, WebAssembly,
WebView or React Native. Each device has **one independent library**.

## Upgrading from the WebView app

1. **Before installing**, review and save your work on each device. In the
   old app, tap **Export saved** and keep the resulting `haenix.nix` in Files.
2. Install the update over the old app. Keep Haenix installed. The native
   build leaves the old WebView storage alone and cannot read it directly.
3. In the empty native editor, tap **Import saved library**, select the
   exported file and review the proposed copy. If the updated catalog no
   longer supports any saved Marketplace releases, Haenix lists what the
   copy would omit. Check the diff, then choose **Save library → Continue**
   or **Cancel import**. The original stays in Files. Import accepts one
   recognized library up to 64 KiB and requires valid active settings.
   Import is unavailable if you already have a saved library or draft.
4. Keep the export as a backup. The updated catalogs can reject
   [previously supported settings](explorer.md#reopening-older-libraries).
   If that happens, keep the original and edit a copy with a compatible build.

## Windows build requirements

Use a trusted checkout on x64 Windows with Ubuntu x86-64 in WSL, Git and
flake-enabled Nix. The [build script](../scripts/android.ps1) uses the
installed Windows Android SDK in `%LOCALAPPDATA%\Android\Sdk`, platform `android-37.2`
revision 2, Build Tools 37.0.0 and JDK 17 in `jdk-17` under the SDK.
Use `-Sdk` and `-Jdk` for other locations. In Ubuntu install the Linux x86-64
[Android NDK r30](https://developer.android.com/ndk/downloads) at
`$HOME/Android/Sdk/ndk/30.0.16248370` or set `ANDROID_NDK_HOME` in the
WSL login environment. The locked flake supplies Blood 0.0.30.
See [tool and catalog notices](../THIRD_PARTY_NOTICES.md#android-development-build).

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
   **Wi-Fi update** in Haenix. Canceling the check stops the transfer and
   discards the partial APK. Check the proposed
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

On Android 17 and later, allow [local network access](https://developer.android.com/privacy-and-security/local-network-permission)
when tapping **Wi-Fi update**. If you declined, open **App info → Permissions**
and check **Nearby devices**. Offline editing needs no network access.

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
request `INTERNET`, `ACCESS_LOCAL_NETWORK` and `REQUEST_INSTALL_PACKAGES`. The updater checks
the transfer checksum, package name, signing identity and increasing version
before requesting [Android installation](https://developer.android.com/reference/android/content/pm/PackageInstaller.Session).
Both actions print the APK SHA-256 and signer fingerprint. Keep the
development keystore and Windows-protected password in the local build
directory private. Rebuilding under the same Windows account reuses that
signer. This workflow is for local builds only.

The manifest targets Android 17. For a separate offline test installation,
run `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File scripts/android.ps1 -TestCopy`.
It builds **Haenix Offline Test** (`io.github.r0whammer.haenix.test.offline`)
in `%LOCALAPPDATA%\Haenix\Android\Haenix-offline-test.apk`. It uses a
dedicated local signing key and independent storage, requests no permissions
and cannot deliver updates. The version name includes the checkout revision.
It installs alongside both Haenix and the earlier **Haenix Test** package
so neither library needs to be removed. Use export and import to copy data.
All variants run build scripts under the same Windows account. Only build
trusted local code. [Untrusted PR previews](engineering/android-review.md)
require a separately controlled build and signing environment.

1. Open **Haenix**. In **Editor**, tap the pencil beside the configuration
   name to rename it. In **Compose → Find & add**, tap **Essentials**.
   Under **Only here**, tap **Time zone** and choose a value for the draft.
2. Select **Review**. Check the changes and Nix diff. Tap **Save library**
   at the bottom and **Continue**. Reopen Haenix to check the saved setting.
3. **Export saved** sends the last saved bytes to the Android
   [document picker](https://developer.android.com/training/data-storage/shared/documents-files#create-file).
   Choose local storage to keep it offline. Copy it to an empty folder on
   the desktop to continue there. Keep secrets out of the library.

Use **Map** to open a configuration or machine and **Assignments** to
change which configuration a machine uses. On a phone, swipe the row
containing **Compose** sideways for **All settings**, **Users**, **Packages**,
**View Nix** and **Assign**. **Preview** summarizes the offline draft.
Tap a setup in the diagram to see its fields, below the diagram on a
phone or alongside it when there is space. **Shared** edits the setup
defaults. **Only here** changes the selected configuration.

The sidebar lists configurations, their machine counts and registered
machines. On a phone, tap **☰** beside **This device** to open it over
the editor. Choose an item, tap outside, tap **×** or press Back to
close it. On wide tablets the sidebar stays visible.

**Add machine** assigns the new machine to the selected configuration
in the draft. Select a machine to edit
its overrides or open **Assignments** if it has no configuration.
Choose **Configuration · all machines** in **Edit scope** to return
to the configuration. **Home profiles** and edits to a profile's packages
affect every linked account. **Assign** manages machine assignments for
the configuration and **View Nix** shows the whole library. These views
hide the machine selector. Returning to **Compose** restores the selected
machine if it is still assigned. Tabs wrap as space narrows. In split screen,
the editor switches to the phone layout when the sidebar no longer fits.

Back dismisses a dialog, returns to the previous view or backgrounds
the app. If Android recreates the editor window, Haenix keeps the draft,
selected machine and undo history in memory. It checks the saved library
before restoring them. If the file changed, Haenix opens the new version
and keeps a warning on screen until you dismiss it. If a document provider
fails during import, select the file again to retry. Save before
closing or updating. Drafts do not survive process termination.
**Uninstalling or clearing app storage removes the library.**

The app stores reviewed Nix text in a private file and compares the saved
bytes again before replacing it. The updater contacts the PC on demand
and never sends your library. You can copy and paste setup JSON. Folder
sharing, SSH, Mosh, Nix evaluation, VMs and deployment need another host.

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
The browser exercise compiles the same Blood entry point to WebAssembly
for testing only. An offline Chromium adapter replays the Blood controls at
360, 1024 and 1280 pixels. Checks cover the shared sidebar actions, unassigning
the selected machine, shared profile packages, the editor tabs, setup search,
edit scope, explicit firewall ports,
Map, Assignments, Preview, View Nix, both catalogs, user creation,
undo and redo, review, cancellation, two saves, reopening and refusal of an
unrecognized file. Blood compares all three saved files with the proposals and
with each other. Desktop Nix evaluates the first save. Blood checks its
time zone, user and printing setting. Native widget layout, Android lifecycle
and permissions require separate device checks.

### Local device checks

A temporary Android 14 Robolectric exercise used the real activity, JNI
bridge and a Linux x86-64 build of the Blood editor. With the initial render
held back, recreating the activity and returning a selected document opened
Review once without saving. Canceling or finding a newly saved library
caused zero reads of the selected document. For export, a synthetic provider
held the write until the activity was recreated. A failed write showed a
brief error message without opening a dialog on the old window.
A successful write copied the exact saved bytes. Both left the saved library
unchanged and retained the unsaved draft, selected machine, Network tab and
undo history.

Two additional checks used a disposable library and a delayed file provider.

- Hold an export open, recreate the window twice, replace the saved library
  and release the write. The export contained the original saved bytes.
  The new library opened unchanged. The warning survived another recreation
  and stopped appearing once dismissed.
- Hold an import read open, recreate twice and let the read fail. The
  provider saw one read and no writes. The editor showed one error.
  Selecting the same file again after the provider recovered opened Review.

In simulated windows at 393 and 1280 dp, the machine picker
disappeared on shared pages and returned with the original selection in
Compose. Against a slow loopback HTTPS transfer, Cancel, dismissing
the dialog and closing the updater each stopped
the request, removed the partial APK and left no prompt. Repeated taps
issued a single request and a retry reported the installed build as current.
Repeat those checks with the system picker and a slow download on a device.
The simulation used JVM networking and a synthetic file provider.

A local Robolectric check rendered the native editor with Blood screen
data at phone and tablet sizes, including a 2000-pixel-wide landscape
window at 250 dpi. It exercised the phone drawer's close button, backdrop
and Back handler. The Android emulator did not boot. The tablet layout
and system Back gesture still need a physical device check.

In the separate Pixel 4a test app on Android 13, the dark editor showed
all seven setup cards in two columns. Searching for `media` and tapping
Jellyfin opened its scope and settings. With two configurations in the
draft, tapping an empty machine slot in Map opened Assign for that
configuration. After registering a test host, Assignments marked the
correct cell and Map showed the host under the same configuration.
The test used a local draft and left the regular app untouched.

On a physical Pixel 4a running Android 13, a separate **Haenix Test** app
added Essentials, chose Europe/Berlin in the native spinner, reviewed the
diff, confirmed the save and retained the setting after a forced relaunch.
Both offline catalog screens opened. Updating the test package to the build
from `0f5f4d6` retained that setting. The signed test APK had SHA-256
`f5b208dfe48e02474a757ccb2f601a4904e1f845972bc9d9c1dd959c3970c3cb`.
The original installation was left alone.

The following transfer evidence predates the native UI migration.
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

On each physical device, record the Android version, CPU architecture and the APK
hash. Repeat the steps in airplane mode, rotate during a draft, try split
screen and Back, check the keyboard and system bars, then relaunch and
compare exported bytes with the saved file. Test cancellation, TalkBack,
large text and an update signed by the same key. Full physical device checks
and independent human review remain open.
