package io.github.r0whammer.haenix.local;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.AtomicFile;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.*;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class MainActivity extends Activity {
    private static final int EXPORT = 1, IMPORT = 3, NETWORK = 4, LIMIT = 65536;
    private static final String LAN = "android.permission.ACCESS_LOCAL_NETWORK";
    // Serialize reads and compare-before-write across activity recreation.
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor(
        task -> new Thread(null, task, "Haenix editor", 8 * 1024 * 1024));
    private static native int render(ByteBuffer saved, ByteBuffer state, ByteBuffer event,
        ByteBuffer packages, ByteBuffer options, ByteBuffer output);

    // Only WORKER updates the session. Retain the completed Blood frame, never
    // an Activity, a View or a multi-megabyte draft in the saved-state Bundle.
    private static final class EditorSession {
        JSONObject frame;
        byte[] baseline;
        boolean imported;
    }

    private EditorSession session;
    private AtomicFile library;
    private ByteBuffer packages, options, output;
    private NativeScreen screen;
    private Updates updates;
    private String back = "";
    private boolean canImport;
    private Uri pendingImport;
    private byte[] pending;
    boolean busy;

    @Override protected void onCreate(Bundle previous) {
        super.onCreate(previous);
        session = (EditorSession) getLastNonConfigurationInstance();
        if (session == null) session = new EditorSession();
        library = new AtomicFile(new File(getFilesDir(), "haenix.nix"));
        if (previous != null) {
            pending = previous.getByteArray("export");
            pendingImport = previous.getParcelable("import");
        }
        if (Updates.isWifiBuild(this)) updates = new Updates(this);
        screen = new NativeScreen(this, updates != null);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        run("", null);
    }

    @Override public Object onRetainNonConfigurationInstance() { return session; }

    private void goBack() {
        if (screen.closeSidebar()) return;
        if (busy) return;
        if (back.isEmpty()) moveTaskToBack(true);
        else submit(back, new JSONArray());
    }

    @Override public void onBackPressed() { goBack(); }

    @Override protected void onDestroy() {
        if (updates != null) updates.close();
        super.onDestroy();
    }

    private static byte[] read(InputStream input, int limit) throws IOException {
        if (input == null) throw new IOException();
        try (InputStream stream = input) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int size;
            while ((size = stream.read(chunk)) != -1) {
                if (bytes.size() + size > limit) throw new IOException();
                bytes.write(chunk, 0, size);
            }
            return bytes.toByteArray();
        }
    }

    private byte[] saved() throws IOException {
        File file = library.getBaseFile();
        if (!file.exists() && !new File(file.getPath() + ".bak").exists()) return new byte[0];
        byte[] bytes = read(library.openRead(), LIMIT);
        if (bytes.length == 0) throw new IOException();
        return bytes;
    }

    private void persist(byte[] expected, byte[] next) throws IOException {
        if (next.length == 0 || next.length > LIMIT || !Arrays.equals(expected, saved())) throw new IOException();
        FileOutputStream transaction = library.startWrite();
        try {
            transaction.write(next);
            transaction.getFD().sync();
            library.finishWrite(transaction);
        } catch (IOException e) {
            library.failWrite(transaction);
            throw e;
        }
        if (!Arrays.equals(next, saved())) throw new IOException();
    }

    private static ByteBuffer direct(byte[] data) {
        // Give empty slices a non-null address too.
        ByteBuffer buffer = ByteBuffer.allocateDirect(Math.max(1, data.length));
        buffer.put(data);
        buffer.flip();
        return buffer.slice();
    }

    void submit(String event, JSONArray values) {
        // A delayed callback from the old window cannot edit the retained session.
        if (busy || isFinishing() || isDestroyed()) return;
        try { run(new JSONObject().put("event", event).put("values", values).toString(), null); }
        catch (JSONException e) { screen.failure("Could not read this action."); }
    }

    // Android may deliver the picker result before the recreated editor's first frame.
    // Only the newly loaded library can tell us whether importing is still safe.
    private void importWhenReady() {
        if (busy || pendingImport == null) return;
        if (!canImport) {
            pendingImport = null;
            screen.failure("Import requires an empty library with no draft. Your file is unchanged.");
            return;
        }
        run("import", pendingImport);
    }

    private void run(String event, Uri source) {
        if (busy) return;
        busy = true;
        screen.busy(true);
        WORKER.execute(() -> {
            try {
                byte[] baseline = saved();
                boolean restoring = event.isEmpty() && session.frame != null;
                if (restoring && Arrays.equals(session.baseline, baseline)) {
                    // Repaint only. Never replay the event, write or document read.
                    display(session.frame, session.imported, false);
                    return;
                }
                String previous = source == null && !event.isEmpty() && session.frame != null
                    ? session.frame.getString("state") : "";
                if (output == null) {
                    System.loadLibrary("haenix");
                    packages = direct(read(getAssets().open("packages.bin"), 4194304));
                    options = direct(read(getAssets().open("options.bin"), 4194304));
                    output = ByteBuffer.allocateDirect(16777216);
                }
                byte[] input = baseline;
                if (source != null) {
                    if (input.length != 0) throw new IOException();
                    input = read(getContentResolver().openInputStream(source), LIMIT);
                    if (input.length == 0) throw new IOException();
                }
                output.clear();
                int length = render(direct(input), direct(previous.getBytes(UTF_8)), direct(event.getBytes(UTF_8)),
                    packages, options, output);
                if (length <= 0) throw new IOException();
                output.limit(length);
                JSONObject frame = new JSONObject(UTF_8.decode(output).toString());
                if (frame.has("error")) { fail(frame.getString("error")); return; }
                String write = frame.getString("write");
                frame.remove("write");
                if (!write.isEmpty()) {
                    if (source != null) throw new IOException();
                    baseline = write.getBytes(UTF_8);
                    persist(input, baseline);
                }
                session.baseline = baseline;
                session.imported = source != null;
                session.frame = frame;
                display(frame, session.imported, restoring);
            } catch (Exception | LinkageError e) {
                fail(source != null ? "Choose a saved Haenix library up to 64 KiB." :
                    "Could not complete the editor action. Check storage and reopen your saved library.");
            }
        });
    }

    private void display(JSONObject frame, boolean imported, boolean changed) {
        runOnUiThread(() -> {
            if (isDestroyed()) return;
            back = frame.optString("back");
            canImport = frame.optBoolean("canImport");
            if (imported || changed) pendingImport = null;
            busy = false;
            screen.busy(false);
            screen.show(frame);
            if (changed) screen.failure("The saved library changed. Haenix reopened it without restoring the previous session.");
            else importWhenReady();
        });
    }

    private void fail(String message) {
        runOnUiThread(() -> {
            if (isDestroyed()) return;
            pendingImport = null;
            busy = false;
            screen.busy(false);
            screen.failure(message);
        });
    }

    void files() {
        if (busy) return;
        String[] actions = canImport ? new String[]{"Export saved", "Notices", "Import saved library"}
            : new String[]{"Export saved", "Notices"};
        new AlertDialog.Builder(this).setTitle("On this device").setItems(actions, (d, which) -> {
            if (which == 0) export();
            else if (which == 2) pick();
            else {
                try {
                    String notices = new String(read(getAssets().open("notices.txt"), 4194304), UTF_8);
                    new AlertDialog.Builder(this).setTitle("Notices").setMessage(notices).setPositiveButton("Close", null).show();
                } catch (IOException e) { screen.failure("Could not open notices."); }
            }
        }).show();
    }

    void pick() {
        if (busy || !canImport) return;
        try {
            startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*"), IMPORT);
        } catch (ActivityNotFoundException e) { screen.failure("Could not open the file picker."); }
    }

    void export() {
        if (busy || pending != null) return;
        busy = true;
        WORKER.execute(() -> {
            try {
                byte[] snapshot = saved();
                if (snapshot.length == 0) { fail("Review and save your library before exporting."); return; }
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    busy = false;
                    pending = snapshot;
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
                            .putExtra(Intent.EXTRA_TITLE, "haenix.nix"), EXPORT);
                    } catch (ActivityNotFoundException e) { pending = null; screen.failure("Could not start export."); }
                });
            } catch (IOException e) { fail("Could not open your saved library."); }
        });
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (pending != null) state.putByteArray("export", pending);
        if (pendingImport != null) state.putParcelable("import", pendingImport);
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == Updates.SOURCE && updates != null) { updates.resumeInstall(); return; }
        if (code != EXPORT && code != IMPORT) return;
        byte[] bytes = pending;
        if (code == EXPORT) pending = null;
        if (result != RESULT_OK) return;
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme())) { screen.failure("Select a document in Files."); return; }
        if (code == IMPORT) {
            pendingImport = uri;
            importWhenReady();
            return;
        }
        if (bytes == null) { screen.failure("Export interrupted. Try again."); return; }
        WORKER.execute(() -> {
            try (OutputStream stream = getContentResolver().openOutputStream(uri, "wt")) {
                if (stream == null) throw new IOException();
                stream.write(bytes);
            } catch (IOException | SecurityException e) {
                runOnUiThread(() -> {
                    String error = "Export failed. Check the destination and try again.";
                    // A slow document provider can finish after this window has gone away.
                    if (isFinishing() || isDestroyed()) {
                        Toast.makeText(getApplicationContext(), error, Toast.LENGTH_LONG).show();
                    } else screen.failure(error);
                });
                return;
            }
            runOnUiThread(() -> Toast.makeText(getApplicationContext(), "Saved library exported", Toast.LENGTH_SHORT).show());
        });
    }

    void update() {
        if (updates == null || busy) return;
        if (Build.VERSION.SDK_INT >= 37 && checkSelfPermission(LAN) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{LAN}, NETWORK);
        } else updates.check();
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != NETWORK || updates == null) return;
        if (checkSelfPermission(LAN) == PackageManager.PERMISSION_GRANTED) updates.check();
        else new AlertDialog.Builder(this).setTitle("Local network access needed")
            .setMessage("To reach your PC, allow Nearby devices in App info → Permissions. On GrapheneOS, also allow Network.")
            .setPositiveButton("OK", null).show();
    }
}
