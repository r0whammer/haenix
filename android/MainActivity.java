package io.github.r0whammer.haenix.local;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONTokener;
import org.json.JSONException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int EXPORT = 1;
    private WebView editor;
    private Button export;
    private byte[] pending;
    private Updates updates;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) pending = state.getByteArray("export");
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(getColor(R.color.ink));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = new TextView(this);
        title.setText("Haenix");
        title.setTextSize(16);
        title.setTextColor(0xffdeedcb);
        int inset = Math.round(16 * getResources().getDisplayMetrics().density);
        title.setPadding(inset, 0, 0, 0);
        bar.setMinimumHeight(3 * inset);
        export = new Button(this, null, android.R.attr.borderlessButtonStyle);
        export.setText("Export saved");
        export.setAllCaps(false);
        export.setTextColor(0xffdeedcb);
        export.setEnabled(pending == null);
        export.setOnClickListener(v -> exportSaved());
        bar.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        if (getPackageManager().checkPermission("android.permission.INTERNET", getPackageName())
                == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            updates = new Updates(this);
            Button update = new Button(this, null, android.R.attr.borderlessButtonStyle);
            update.setText("Wi-Fi update");
            update.setAllCaps(false);
            update.setTextColor(0xffdeedcb);
            update.setOnClickListener(v -> updates.check());
            bar.addView(update);
        }
        bar.addView(export);
        root.addView(bar);
        setContentView(root);
        editor = new WebView(this);
        editor.setSaveEnabled(false);
        WebSettings settings = editor.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setGeolocationEnabled(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        CookieManager.getInstance().setAcceptCookie(false);
        editor.setDownloadListener((url, agent, disposition, mime, size) -> {});
        editor.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if ("GET".equals(request.getMethod()) && url.startsWith(ORIGIN)) {
                    String name = url.substring(ORIGIN.length());
                    String type = mime(name);
                    if (type != null && (!request.isForMainFrame() || name.equals("index.html"))) {
                        try {
                            return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                                200, "OK", Collections.singletonMap("Cache-Control", "no-store"), getAssets().open(name));
                        } catch (IOException missing) { /* Return a local error below. */ }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                root.removeView(view);
                view.destroy();
                editor = null;
                export.setEnabled(false);
                Button retry = new Button(MainActivity.this);
                retry.setText("Editor stopped. Reopen the last saved library");
                retry.setOnClickListener(v -> recreate());
                root.addView(retry);
                return true;
            }
        });
        root.addView(editor, new LinearLayout.LayoutParams(-1, 0, 1));
        editor.loadUrl(ORIGIN + "index.html");
        if (state != null) notice("Reopening the last saved library. Unsaved changes were lost.");
    }

    @Override protected void onDestroy() {
        if (updates != null) updates.close();
        super.onDestroy();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        // Only the already saved, bounded document can follow the picker
        // through Activity recreation. Never persist undo or approval state.
        if (pending != null) state.putByteArray("export", pending);
    }

    private static String mime(String name) {
        switch (name) {
            case "index.html": return "text/html";
            case "app.css": case "composer.css": return "text/css";
            case "host.js": case "editor.js": return "text/javascript";
            case "editor.wasm": return "application/wasm";
            case "packages.bin": case "options.bin": return "application/octet-stream";
            default: return null;
        }
    }

    private void notice(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    // Only a tap in native chrome can create a document. The WebView receives
    // neither the destination URI nor access to the Android content resolver.
    private void exportSaved() {
        export.setEnabled(false);
        editor.evaluateJavascript("localStorage.getItem('haenix.nix')", json -> {
            try {
                Object value = new JSONTokener(json == null ? "null" : json).nextValue();
                byte[] snapshot = value instanceof String ? ((String) value).getBytes(StandardCharsets.UTF_8) : null;
                if (snapshot == null) {
                    notice("Choose Review and save your library before exporting.");
                } else if (snapshot.length > 65536) {
                    notice("The saved library exceeds the 64 KiB export limit.");
                } else {
                    pending = snapshot;
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
                        .putExtra(Intent.EXTRA_TITLE, "haenix.nix"), EXPORT);
                    return;
                }
            } catch (JSONException | ActivityNotFoundException error) {
                notice("Could not start export.");
            }
            pending = null;
            export.setEnabled(true);
        });
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == Updates.SOURCE && updates != null) { updates.resumeInstall(); return; }
        if (code != EXPORT) return;
        byte[] bytes = pending;
        pending = null;
        export.setEnabled(editor != null);
        if (result != RESULT_OK) return;
        Uri uri = data == null ? null : data.getData();
        if (bytes == null || uri == null || !"content".equals(uri.getScheme())) {
            notice("Export interrupted. Try exporting the saved library again.");
            return;
        }
        new Thread(() -> {
            try (OutputStream stream = getContentResolver().openOutputStream(uri, "w")) {
                if (stream == null) throw new IOException();
                stream.write(bytes);
            } catch (IOException | SecurityException error) {
                runOnUiThread(() -> notice("Export failed. Check the destination and try again."));
                return;
            }
            runOnUiThread(() -> notice("Saved library exported."));
        }).start();
    }

    @Override public void onBackPressed() {
        if (editor == null) { finish(); return; }
        editor.evaluateJavascript("window.haenixBack?.()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }
}
