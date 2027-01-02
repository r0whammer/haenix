package io.github.r0whammer.haenix.local;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.system.ErrnoException;
import android.system.Os;
import android.system.OsConstants;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import javax.net.ssl.SSLException;

public final class Updates {
    static final int SOURCE = 2;
    // A new activity or a quick retry must wait for the previous transfer's cleanup.
    private static final ExecutorService DOWNLOADS = Executors.newSingleThreadExecutor(
        task -> new Thread(task, "Haenix update"));
    private final Activity activity;
    private File waiting;
    private AlertDialog dialog;
    private UpdateClient active;
    private Future<?> transfer;

    Updates(Activity owner) { activity = owner; }

    // A per-app Network switch can block a Wi-Fi build. Keep the button
    // available for recovery, but never show it on the offline build.
    static boolean isWifiBuild(Context context) {
        try {
            String[] permissions = context.getPackageManager()
                .getPackageInfo(context.getPackageName(), PackageManager.GET_PERMISSIONS).requestedPermissions;
            return permissions != null && Arrays.asList(permissions).contains("android.permission.INTERNET");
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    void check() {
        if (active != null || waiting != null || (dialog != null && dialog.isShowing())) return;
        UpdateClient client = new UpdateClient();
        AlertDialog progress = new AlertDialog.Builder(activity).setTitle("Wi-Fi update")
            .setMessage("Checking your PC for a newer build…")
            .setNegativeButton("Cancel", null).show();
        dialog = progress;
        active = client;
        progress.setOnDismissListener(d -> cancel(client));
        transfer = DOWNLOADS.submit(() -> {
            try {
                File file = File.createTempFile("haenix-", ".apk", activity.getCacheDir());
                download(client, file, progress);
            } catch (Exception e) {
                if (Thread.currentThread().isInterrupted()) return;
                String socket = e instanceof UpdateClient.Unreachable ? checkSocket() : null;
                activity.runOnUiThread(() -> {
                    if (finish(client, progress)) showFailure(e, socket);
                });
            }
        });
    }

    private void cancel(UpdateClient client) {
        if (active != client) return;
        active = null;
        client.cancel();
        transfer.cancel(true);
        transfer = null;
    }

    // Only the current request can replace the progress dialog or offer an APK.
    private boolean finish(UpdateClient client, AlertDialog progress) {
        if (active != client) return false;
        active = null;
        transfer = null;
        if (activity.isDestroyed() || !progress.isShowing()) return false;
        progress.dismiss();
        return true;
    }

    // Test the app's own ability to create a TCP socket. No bind, connect
    // or traffic. A shell or browser test runs under a different Android UID.
    static String checkSocket() {
        try {
            Os.close(Os.socket(OsConstants.AF_INET6, OsConstants.SOCK_STREAM, 0));
            return "OK";
        } catch (ErrnoException e) {
            String name = OsConstants.errnoName(e.errno);
            return name == null ? "errno " + e.errno : name;
        } catch (SecurityException e) {
            return "denied";
        }
    }

    private void showFailure(Exception error, String socket) {
        if (error instanceof UpdateClient.InvalidResponse) {
            message("Update rejected", error.getMessage());
        } else if (error instanceof SSLException) {
            message("Secure connection failed", "Check the date and time on both devices. If the PC certificate changed, install once from the new T3 browser link.");
        } else if (error instanceof UpdateClient.Unreachable) {
            offerBrowser((UpdateClient.Unreachable) error, socket);
        } else if (error instanceof SocketTimeoutException || error instanceof SocketException) {
            message("Download interrupted", "The connection closed during the transfer. Tap Wi-Fi update to try again.");
        } else if (error instanceof SecurityException) {
            message("Access blocked", "Check that Haenix can use your local network in Android settings.");
        } else {
            message("Update check failed", "Could not read or verify the APK. Check available storage and retry.\n\n" + error.getClass().getSimpleName());
        }
    }

    private void offerBrowser(UpdateClient.Unreachable failure, String socket) {
        Throwable cause = failure.getCause();
        String code = failure.socketCode();
        for (Throwable t = cause; t != null; t = t.getCause()) {
            if (t instanceof SSLException || t instanceof java.security.cert.CertificateException) {
                message("Secure connection failed", "Could not verify the PC. Check its certificate and both device clocks.");
                return;
            }
            if (t instanceof ErrnoException) {
                String name = OsConstants.errnoName(((ErrnoException) t).errno);
                if (name != null) code = name;
            }
        }
        String reason;
        switch (code) {
            case "EPERM": case "EACCES": reason = "Android blocked the connection."; break;
            case "ENETUNREACH": case "EHOSTUNREACH": reason = "Android could not find a route to the PC."; break;
            case "ECONNREFUSED": case "ConnectException": reason = "The PC refused the connection."; break;
            case "ETIMEDOUT": case "SocketTimeoutException": reason = "The PC took too long to respond."; break;
            default: reason = "Haenix could not connect to the PC.";
        }
        boolean blocked = "EPERM".equals(socket) || "EACCES".equals(socket) || "denied".equals(socket);
        if (blocked) {
            reason = "Save your edits before changing permissions. Android may restart Haenix.\n\nOpen App info → Permissions. If Network is listed, allow it and tap Wi-Fi update again.";
        } else if ("EMFILE".equals(socket) || "ENFILE".equals(socket)) {
            reason = "Android ran out of open files. Save your edits and restart Haenix.";
        }
        String detail = "Android " + Build.VERSION.RELEASE + " · " + failure.stage + " " + code;
        if (!"socket".equals(failure.stage) || !code.equals(socket)) detail += " · socket " + socket;
        AlertDialog.Builder prompt = new AlertDialog.Builder(activity)
            .setTitle(blocked ? "Network access blocked" : "PC connection failed")
            .setMessage(reason + "\n\n" + detail + "\n\nOn trusted Wi-Fi, you can download the APK in your browser over unencrypted HTTP. Open it and choose Update.")
            .setNegativeButton("Cancel", null);
        DialogInterface.OnClickListener browser = (d, i) -> {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(failure.browserUrl()))
                    .addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (Exception e) {
                message("Browser unavailable", "Open the download link from the latest T3 delivery.");
            }
        };
        if (blocked) {
            prompt.setNeutralButton("Use browser", browser);
            prompt.setPositiveButton("App info", (d, i) -> {
                try {
                    activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + activity.getPackageName())));
                } catch (RuntimeException e) {
                    message("App info unavailable", "Long-press the Haenix icon and open App info, then Permissions.");
                }
            });
        } else {
            prompt.setPositiveButton("Use browser", browser);
        }
        dialog = prompt.show();
    }

    private void download(UpdateClient client, File file, AlertDialog progress) throws Exception {
        boolean keep = false;
        try {
            boolean downloaded;
            try (InputStream host = activity.getAssets().open("update.host");
                 InputStream cert = activity.getAssets().open("update.cer")) {
                byte[] address = new byte[16];
                int size = host.read(address);
                downloaded = client.fetch(new String(address, 0, size, StandardCharsets.US_ASCII), cert,
                    new File(activity.getApplicationInfo().sourceDir), file);
            }
            if (Thread.currentThread().isInterrupted()) return;
            PackageManager pm = activity.getPackageManager();
            int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
            PackageInfo current = pm.getPackageInfo(activity.getPackageName(), flags);
            PackageInfo next = downloaded ? pm.getPackageArchiveInfo(file.getPath(), flags) : null;
            if (downloaded && (next == null || !current.packageName.equals(next.packageName) ||
                    !Arrays.equals(signers(current), signers(next)))) {
                throw new UpdateClient.InvalidResponse("The package or signing key does not match this installation.");
            }
            keep = true;
            activity.runOnUiThread(() -> {
                if (!finish(client, progress)) { file.delete(); return; }
                if (next == null || version(next) <= version(current)) {
                    file.delete();
                    message("No newer build", "Installed version " + current.versionName);
                    return;
                }
                waiting = file;
                dialog = new AlertDialog.Builder(activity).setTitle("Update Haenix?")
                    .setMessage("Installed  " + current.versionName + "\nAvailable  " + next.versionName
                        + "\n\nYour saved library stays on this device. Save any unsaved edits before updating.")
                    .setNegativeButton("Later", (d, i) -> discard())
                    .setOnCancelListener(d -> discard())
                    .setPositiveButton("Update", (d, i) -> requestInstall()).show();
            });
        } finally {
            if (!keep) file.delete();
        }
    }

    private static Signature[] signers(PackageInfo app) {
        return Build.VERSION.SDK_INT >= 28 ? app.signingInfo.getApkContentsSigners() : app.signatures;
    }

    private static long version(PackageInfo app) {
        return Build.VERSION.SDK_INT >= 28 ? app.getLongVersionCode() : app.versionCode;
    }

    private void requestInstall() {
        if (activity.getPackageManager().canRequestPackageInstalls()) { resumeInstall(); return; }
        try {
            activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + activity.getPackageName())), SOURCE);
        } catch (RuntimeException e) {
            discard();
            message("Installation unavailable", "This device does not allow Haenix to request updates.");
        }
    }

    void resumeInstall() {
        if (waiting == null) {
            message("Check again", "Android reopened Haenix. Tap Wi-Fi update to check the build again.");
            return;
        }
        if (!activity.getPackageManager().canRequestPackageInstalls()) {
            discard();
            message("Update cancelled", "Android did not allow this installation.");
            return;
        }
        File file = waiting;
        waiting = null;
        new Thread(() -> {
            try {
                install(file);
            } catch (Exception e) {
                activity.runOnUiThread(() -> {
                    if (!activity.isDestroyed()) message("Update failed", "Could not start Android’s installer.");
                });
            } finally { file.delete(); }
        }, "Haenix installer").start();
    }

    private void install(File file) throws Exception {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
            new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(activity.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        }
        int id = installer.createSession(params);
        boolean submitted = false;
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream input = new FileInputStream(file);
                 OutputStream output = session.openWrite("base.apk", 0, file.length())) {
                byte[] buffer = new byte[32768];
                for (int count; (count = input.read(buffer)) != -1;) output.write(buffer, 0, count);
                session.fsync(output);
            }
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
            PendingIntent result = PendingIntent.getBroadcast(activity, id, new Intent(activity, Status.class), flags);
            session.commit(result.getIntentSender());
            submitted = true;
        } finally {
            if (!submitted) installer.abandonSession(id);
        }
    }

    public static final class Status extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent result) {
            int status = result.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_SUCCESS) return;
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent prompt = result.getParcelableExtra(Intent.EXTRA_INTENT);
                if (prompt != null) {
                    try { context.startActivity(prompt.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return; }
                    catch (RuntimeException ignored) { /* Report cancellation below. */ }
                }
            }
            Toast.makeText(context, "Haenix was not updated.", Toast.LENGTH_LONG).show();
        }
    }

    private void message(String title, String body) {
        dialog = new AlertDialog.Builder(activity).setTitle(title).setMessage(body).setPositiveButton("OK", null).show();
    }

    private void discard() {
        if (waiting != null) waiting.delete();
        waiting = null;
    }

    void close() {
        if (active != null) cancel(active);
        if (dialog != null) dialog.dismiss();
        discard();
    }
}
