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
    private boolean checking, active, apkReady;
    private final Runnable check = new Runnable() {
        @Override public void run() { checkUpdates(); }
    };

    // Signal the hangar without exposing a Java bridge to the WebView.
    private void announce() {
        if (active && apkReady) game.evaluateJavascript(
            "window.jumpersApkReady=true;window.dispatchEvent(new Event('jumpers-apk'))", null);
    }

    private void checkUpdates() {
        if (checking || !active) return;
        checking = true;
        worker.execute(new Runnable() { @Override public void run() {
            boolean ready = false;
            boolean failed = false;
            try {
                ready = ApkUpdates.candidate(GameActivity.this, ApkUpdates.ready(GameActivity.this)) > 0;
                ready = ApkUpdates.check(GameActivity.this);
            } catch (Exception ignored) { failed = true; }
            final boolean available = ready;
            final int delay = failed ? 60000 : 900000;
            handler.post(new Runnable() { @Override public void run() {
                checking = false;
                apkReady = available;
                announce();
                if (active) handler.postDelayed(check, delay);
            }});
        }});
    }

    private void installUpdate() {
        if (!active || !apkReady) return;
        if (!ApkUpdates.ready(this).isFile()) {
            Toast.makeText(this, "Checking for the update again…", Toast.LENGTH_SHORT).show();
            handler.removeCallbacks(check);
            checkUpdates();
            return;
        }
        try {
            if (!getPackageManager().canRequestPackageInstalls()) {
                Toast.makeText(this, "Allow Jumpers, then tap Install again.", Toast.LENGTH_LONG).show();
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())));
                return;
            }
            startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(UpdateProvider.APK, UpdateProvider.MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (RuntimeException unavailable) {
            Toast.makeText(this, "Android could not open the installer.", Toast.LENGTH_LONG).show();
        }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        game.setBackgroundColor(0xff080d17);
        setContentView(game);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString() + " JumpersAndroid/5");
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
