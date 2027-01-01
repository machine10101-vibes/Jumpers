package online.jumpers.game;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.net.Uri;
import android.provider.Settings;
import android.widget.Toast;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.view.View;
import android.webkit.*;
import java.io.*;

public final class GameActivity extends Activity {
    static final String ENTRY = "https://appassets.androidplatform.net/index.html";
    static final String DOWNLOAD = "https://machine10101-vibes.github.io/Jumpers/download/";
    private WebView game;
    private final Handler handler = new Handler(android.os.Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private boolean checking, active, waitingForPermission;
    private int apkVersion, offered;
    private String status = "checking";
    private static final String WAITING = "waitingForInstallPermission";
    private final Runnable check = new Runnable() {
        @Override public void run() { checkUpdates(); }
    };

    // Re-send on hangar entry as document.open() replaces the login document.
    // Only the Android installer can confirm a replacement. Never interrupt a run.
    private void announce() {
        if (!active || !ENTRY.equals(game.getUrl())) return;
        final int version = apkVersion;
        final boolean allowed = getPackageManager().canRequestPackageInstalls();
        final boolean automatic = version > offered && allowed;
        game.evaluateJavascript(
            "window.jumpersApkReady=" + (version > 0) + ";window.jumpersApkState={status:'" +
            status + "',version:" + version + ",allowed:" + allowed + ",automatic:" + automatic +
            "};window.dispatchEvent(new Event('jumpers-apk'));!!(window.jumpersInHangar && window.jumpersInHangar())",
            inHangar -> {
                if (active && automatic && apkVersion == version && version > offered
                        && "true".equals(inHangar)) installUpdate();
            });
    }

    private void checkUpdates() {
        if (checking || !active) return;
        handler.removeCallbacks(check);
        checking = true;
        if (apkVersion == 0) status = "checking";
        announce();
        worker.execute(() -> {
            int ready = 0;
            boolean failed = false;
            try {
                ready = ApkUpdates.check(this, () -> handler.post(() -> {
                    apkVersion = 0;
                    status = "downloading";
                    announce();
                }));
            } catch (Exception problem) {
                failed = true;
                android.util.Log.w("Jumpers", "APK update will retry", problem);
                try { ready = ApkUpdates.candidate(this, ApkUpdates.ready(this)); }
                catch (Exception invalid) { android.util.Log.w("Jumpers", "Cannot verify staged APK", invalid); }
            }
            final int available = ready;
            final boolean retry = failed;
            handler.post(() -> {
                checking = false;
                apkVersion = available;
                status = available > 0 ? "ready" : retry ? "failed" : "current";
                announce();
                if (active) handler.postDelayed(check, retry ? 60000 : 900000);
            });
        });
    }

    private void installUpdate() {
        if (!active || apkVersion == 0) return;
        if (!ApkUpdates.ready(this).isFile()) {
            apkVersion = 0;
            checkUpdates();
            return;
        }
        try {
            if (!getPackageManager().canRequestPackageInstalls()) {
                waitingForPermission = true;
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())));
                return;
            }
            offered = apkVersion;
            startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(UpdateProvider.APK, UpdateProvider.MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (RuntimeException unavailable) {
            waitingForPermission = false;
            Toast.makeText(this, "Installer unavailable. Use the Jumpers download page.", Toast.LENGTH_LONG).show();
            announce();
        }
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        state.putBoolean(WAITING, waitingForPermission);
        state.putInt("offered", offered);
        super.onSaveInstanceState(state);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) {
            waitingForPermission = state.getBoolean(WAITING);
            offered = state.getInt("offered");
        }
        game = new WebView(this);
        game.setBackgroundColor(0xff080d17);
        setContentView(game);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString() + " JumpersAndroid/" + ApkUpdates.installed(this));
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        game.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (ENTRY.equals(url)) announce();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if ("https://appassets.androidplatform.net/install-update".equals(url)
                        && request.hasGesture() && request.isForMainFrame()) {
                    installUpdate();
                    return true;
                }
                if ("https://appassets.androidplatform.net/check-update".equals(url)
                        && request.hasGesture() && request.isForMainFrame()) {
                    checkUpdates();
                    return true;
                }
                if (DOWNLOAD.equals(url) && request.hasGesture() && request.isForMainFrame()) {
                    Intent open = new Intent(Intent.ACTION_VIEW, request.getUrl());
                    try { startActivity(open); } catch(android.content.ActivityNotFoundException ignored) {}
                }
                return !ENTRY.equals(url);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (ENTRY.equals(url)) {
                    try { return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html")); }
                    catch (IOException ignored) {}
                }
                if (!request.isForMainFrame() && "https://appassets.androidplatform.net/apk-status".equals(url)) {
                    handler.post(GameActivity.this::announce);
                    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                }
                if (!request.isForMainFrame() && url.startsWith(DOWNLOAD)) return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        game.loadUrl(ENTRY);
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override protected void onPause() {
        active = false;
        handler.removeCallbacks(check);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
        active = true;
        if (waitingForPermission) {
            waitingForPermission = false;
            if (getPackageManager().canRequestPackageInstalls() && apkVersion > 0) {
                installUpdate();
                return;
            }
        }
        checkUpdates();
    }
    @Override protected void onDestroy() {
        active = false;
        handler.removeCallbacks(check);
        worker.shutdownNow();
        game.destroy();
        super.onDestroy();
    }
}
