# Reviewing Haenix PRs from Android

The [local Android editor](../android.md) is a separate development build
for a trusted checkout. It runs the current composer and saves real data.
Keep its package, signing key and storage separate from the proposed
review-only APK. Never use that build script to sign untrusted candidates.

[E3 proposal and tickets](https://github.com/r0whammer/haenix/issues/76) ·
Research baseline [`0c21ede`](https://github.com/r0whammer/haenix/commit/0c21ede590c74dbc2eb41c8e328bc1f71d64ac04) · 29 December 2026

The goal is to send a prompt, try the change and report a reproducible
finding from either an Android phone or a tablet, away from the workstation.
T3 and GitHub already have Android clients. The disposable desktop lab and
installable **Haenix Preview** app below are proposed work.

| Task | Where it runs | What a successful test demonstrates |
| --- | --- | --- |
| Prompt and follow up | T3 Android client connected to an awake host | The right agent received the task and the reviewer can resume or stop it. |
| Try Desktop remotely | GTK 4 and WebKitGTK in a disposable Ubuntu guest | The desktop host, UI and native Blood backend work together for this edit. |
| Try the installed app | Android System WebView on the phone or tablet | The candidate UI runs locally with real touch, keyboard, window and lifecycle behavior. The first version replays synthetic backend responses. |

## Start with prompting

1. On a trusted host, review [T3 remote access](https://t3.codes/docs/remote-access)
   and which environments the account can reach. Prefer a dedicated review
   environment. For T3 Connect use **Settings → Sharing & access**, require
   approval for new devices and approve each device individually. Keep the
   host awake. Install [T3 Code for Android](https://t3.codes/docs/install)
   on both devices. Test revocation before relying on remote access.
2. Open **Pull requests** or [all open Haenix PRs](https://github.com/r0whammer/haenix/pulls).
   [Requested reviews](https://github.com/r0whammer/haenix/pulls?q=is%3Apr+is%3Aopen+review-requested%3A%40me)
   can miss your own drafts and [already reviewed work](https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests#search-by-pull-request-review-status-and-reviewer).
   Check the repository, author and destination branch. A stacked PR can
   target another feature branch. Use the linked conversation or a separate
   review thread with no writer responsibilities.
3. Select [Supervised](https://t3.codes/docs/permission-modes) and start with
   the prompt below. A connected client can control the host. A prompt or
   permission mode cannot isolate untrusted code. Keep pairing codes, host
   access and private links out of briefs and PRs.

> Review PR #NUMBER without editing, executing the candidate or posting.
> Refresh GitHub. Show the issue, actual base branch and SHA, head SHA,
> checks and what revision each tested. Identify the riskiest changed
> behavior and give me a two-minute test for Desktop and the installed
> Android app. Say which steps are unavailable. Wait for my observations.

Use [T3's PR views](https://t3.codes/docs/source-control) for context and
[GitHub Mobile](https://docs.github.com/en/get-started/using-github/github-mobile)
or GitHub.com to inspect all changed files and submit feedback. If the host
sleeps, GitHub remains a separate way to review code. Treat cached results
as historical. After a dropped connection check the thread or submitted
review before retrying.

## Keep both tests on the same change

The trusted coordinator records the repository, PR, issue, author, draft
state, target branch, **base and head SHAs**, UTC observation time, risk and
the check links with their actual tested revisions. Use full SHAs in the
record. The [quality workflow](../../.github/workflows/quality.yml) uses the
[default PR merge checkout](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#how-the-merge-branch-affects-your-workflow).
A passing run may cover a synthetic merge. Record missing evidence as unknown.

Build the guest and APK from the same pinned head with the same Atlas
scenario version. Display the PR and short SHA outside candidate-controlled
content, with the full build identity available for comparison. Refresh the
base and head before issuing either preview, after reconnect and before and
after submitting a review. If either moved, stop the guest, mark both results
historical and repeat on the new pair. An installed offline app cannot learn
that a build was withdrawn. Compare its identity online before accepting.

Once the pilot is available, request the pinned build in T3. Give the
reviewer a short status for each surface (preparing, ready, unavailable or
superseded) and a non-secret build ID. Use that ID to select the guest in
the authenticated lab and the matching APK in the private tester channel.
Keep permission to start a guest or distribute a build with the trusted
operator. A prompt, comment or PR label alone cannot authorize either.

## Two-minute exercise once each preview is open

1. Confirm the build and select **Atlas → System**. Change the time zone
   from `UTC` to `Europe/Berlin`. Choose **Review changes**, then
   **Review files**.
2. Inspect the file review and expand `machines/atlas/generated.nix`.
   Confirm the old and new defaults and compare the plan digest for identical
   inputs. Cancel review, discard the draft and reopen. Expect UTC, no
   enabled save and no changed source.
3. Try an edit outside the recorded scenario. Expect an explicit unsupported
   result on Android. Check the live desktop result separately. For a PR
   changing another workflow, add a matching scenario or mark that behavior
   untested. The Atlas smoke test alone cannot accept an unrelated change.
4. Start another draft and return to the same T3 thread. On a tablet try
   split screen. On a phone switch apps and check that the draft survived
   ordinary backgrounding. Discard it when done.

> On PR #NUMBER at HEAD, I used [remote GTK / installed Android] on
> [phone / tablet]. After these steps I expected … and observed … .
> Check whether the other surface reproduces it. Explain the smallest fix
> and regression test. Stop if the PR changed. Do not push or submit a review.

Record skipped checks and the decision needed. [GitHub review submission](https://github.blog/changelog/2024-04-09-introducing-enhanced-code-review-on-github-mobile/)
is a separate human action. On [your own PR](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)
leave a comment and seek an independent reviewer. For another author's work
comment, request changes or approve only as permitted by the [review policy](README.md#review-decisions).
Defer when the diff, revision, checks or required independent evidence are
incomplete. Keep merges manual.

## Remote desktop design

[Try Atlas](../../scripts/preview.sh) launches a browser. The existing
[desktop review shortcut](../../scripts/review.sh) persists edits and grants
writes and custom Nix. Use [the disposable desktop preview](../graphical.md#disposable-desktop-preview)
at the pinned commit for a guided review. It seeds
[Atlas](../../tests/fixtures/combined.json) with private preferences and
opens the [GTK launcher](../../scripts/gui.sh). Keep
the [loopback listener and key](../transport.md#limits-and-verification)
inside that guest. Never forward the Haenix port.

Pilot the [noVNC](https://github.com/novnc/noVNC#features) touch viewer in
Android Chrome through an authenticated, reviewer-only HTTPS/WebSocket
gateway to one [QEMU display socket](https://www.qemu.org/docs/master/system/vnc-security.html).
Only pixels and input cross this boundary. Keep authorization outside the
guest, check the origin and bind the session to one reviewer and build.
Disable clipboard, file transfer, management console access and public VNC.
[T3's mobile browser](https://t3.codes/docs/browser) streams host Chromium.
Opening the web workspace there would miss GTK and WebKit behavior.

Use a disposable x86-64 Ubuntu guest on a dedicated [hardware-virtualized
host](https://www.qemu.org/docs/master/system/security.html) with an
unprivileged hypervisor, no personal mounts, host secrets or production
network access. Stage pinned inputs before running candidate code. Refuse
the session without isolation. The research WSL environment had no accessible
`/dev/kvm`. A suitable lab host and an independently reviewed access gateway
are prerequisites. Leave the developer's Windows desktop private.

On interruption allow a bounded reconnect to the same session. On expiry,
revocation, stop or supersession terminate active viewers, destroy the guest
and confirm process, socket and storage cleanup. A disconnected viewer
alone gives no teardown evidence.

## Installed Android design

**Feasibility.** On Ubuntu x86-64 at the baseline above, the locked
[web build](../../scripts/web-build.sh) produced five UI assets totaling
159,315 bytes. The 3,597-byte `app.wasm` had zero imports. The existing
retired 360 CSS pixel editor test passed with synthetic
responses in headless Chromium. These sizes exclude the Android shell,
catalog and native server. Android WebView and physical devices remain
unverified.

1. **Export a bounded scenario.** Keep the PR's actual HTML, CSS, icon,
   JS interop and Blood/Wasm UI. The [web package](../../web/package.blood)
   has no native capabilities. [Composition requests](../../web/composer.js) still
   need a backend. Generate versioned discovery, editor, preview and
   review-only replies with native Blood on Ubuntu. Compare them to the
   [browser test](../../tests/web.mjs). Select responses in Blood
   for exact typed requests, including the initial and discarded states.
   Reject unrecorded input. Keep preview mode out of normal sessions.
2. **Package locally.** A separately trusted Android shell owns WebView,
   lifecycle, build identity and reset. Use [WebViewAssetLoader](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)
   with a local HTTPS origin, root-relative paths and `application/wasm`.
   Test streaming compilation and handle unavailable features visibly.
   Permit only packaged resources. Deny network access, file and content
   URLs, external navigation, downloads, backup and [native JS bridges](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges).
   Omit the Internet permission. No tokens, server, external project, Nix
   runtime or saves. Reset profile data between builds.
3. **Deliver one APK per candidate.** Embed assets at build time to avoid
   [downloading executable updates](https://developer.android.com/privacy-and-security/risks/dynamic-code-loading).
   Isolate candidate builds from packaging and signing. Accept only bounded,
   validated assets after independent review. Never take the shell, manifest,
   build scripts or signing policy from a PR. Record shell revision, asset
   hashes, scenario, package version, artifact hash and signer. Use a
   preview-only identity and increasing version codes. [Verify signatures](https://developer.android.com/tools/apksigner)
   before making a build available.
4. **Install away from the PC.** Test a restricted tester list with
   [Play internal app sharing](https://support.google.com/googleplay/android-developer/answer/9844679?hl=en)
   if authorized. Play re-signs uploads, so verify the delivered certificate
   separately from the upload. If unavailable, qualify authenticated private
   APK delivery with a stable preview signer under the device's
   [installation rules](https://developer.android.com/developer-verification).
   Choose one channel per installation. Test update, link withdrawal and
   uninstall. Never ask testers to disable protections.

Keep Android code limited to platform interop, JS to browser interop, and
application logic and tests in Blood. Pin and review toolchain paths,
revisions, licenses and notices before reuse. Record compiler problems in
the [Blood research log](../research/blood.md). Revisit the [foundation
decision](../decisions/0001-foundation.md) before distributing binaries or
opening a network service. Access and signing need independent human review.

## Delivery and acceptance

Start the first three tickets independently. GitHub tracks the dependencies
and current status under [#76](https://github.com/r0whammer/haenix/issues/76).

| Ticket | Deliverable | Requires |
| --- | --- | --- |
| [#77](https://github.com/r0whammer/haenix/issues/77) | Supervised Android prompts and revision handoff | Existing T3 host |
| [#78](https://github.com/r0whammer/haenix/issues/78) | Disposable plan-only GTK session | Graphical Ubuntu |
| [#80](https://github.com/r0whammer/haenix/issues/80) | Offline Atlas responses and candidate assets | Locked Ubuntu build |
| [#79](https://github.com/r0whammer/haenix/issues/79) | Private desktop control and revocation | #77, #78 |
| [#81](https://github.com/r0whammer/haenix/issues/81) | Installable Android host | #80 |
| [#82](https://github.com/r0whammer/haenix/issues/82) | Trusted over-the-air install and update | #77, #81 |
| [#83](https://github.com/r0whammer/haenix/issues/83) | Independent physical-device trial | #79, #82 |

Record six separate outcomes, one per task in the opening table on **each**
physical device. Include Android, client, WebView and guest versions, build
identity, available window dimensions, timings, observed behavior, refusals,
cleanup and skipped checks. Keep credentials, private links and raw logs out
of evidence. Report failures of the display viewer separately from app bugs.

- **Phone** — portrait and short landscape, soft keyboard, system bars,
  Back, large fonts, scrolling a long diff and switching to T3.
- **Tablet** — portrait, landscape, split with T3, repeated resize, hardware
  keyboard, focus order and pointer input.
- **Both** — test offline launch, interrupted prompts, two APK revisions,
  a changed PR base or head, revocation and process death. Preserve a draft
  during resize. After process loss explain the reset. Check TalkBack and
  [48 dp touch targets](https://developer.android.com/guide/topics/ui/accessibility/apps)
  on device. A remote pixel stream has separate accessibility limitations.

Use [Android window classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes)
to cover available widths below 600 dp, 600–839 dp and 840 dp or more.
Measure the actual WebView viewport separately. The [CSS layout suite](../layout.md)
and emulators help find regressions before the physical trial. Keep
[briefings](https://github.com/r0whammer/haenix/issues/50),
[responsive UI](https://github.com/r0whammer/haenix/issues/40) and
[forge publication](https://github.com/r0whammer/haenix/issues/66) in
their existing tracks.
