package online.jumpers.game;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Only the first-party release channel can supply a candidate. Android checks its signer too. */
final class ApkUpdates {
    private static final int LIMIT = 32 * 1024 * 1024;
    @SuppressWarnings("deprecation")
    static int installed(Context context) {
        try { return context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionCode; }
        catch (PackageManager.NameNotFoundException impossible) { throw new IllegalStateException(impossible); }
    }

    static File ready(Context context) {
        return new File(context.getNoBackupFilesDir(), "Jumpers.apk");
    }

    private static void fetch(String path, OutputStream out, int limit) throws IOException {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(GameActivity.DOWNLOAD + path).openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setRequestProperty("Cache-Control", "no-cache");
            connection.setRequestProperty("Accept-Encoding", "identity");
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(15000);
            if (connection.getResponseCode() != 200) throw new IOException("Download unavailable");
            try (InputStream input = connection.getInputStream()) {
                byte[] buffer = new byte[16384];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    limit -= count;
                    if (limit < 0) throw new IOException("Unexpected response length");
                    out.write(buffer, 0, count);
                }
            }
        } finally {
            connection.disconnect();
        }
    }

    // Jumpers uses one permanent signing certificate, including on API 26 and 27.
    @SuppressWarnings("deprecation")
    static int candidate(Context context, File file) throws Exception {
        if (!file.isFile() || file.length() > LIMIT) return 0;
        PackageManager pm = context.getPackageManager();
        PackageInfo app = pm.getPackageInfo(context.getPackageName(), PackageManager.GET_SIGNATURES);
        PackageInfo next = pm.getPackageArchiveInfo(file.getPath(), PackageManager.GET_SIGNATURES);
        if (next == null || !app.packageName.equals(next.packageName) || next.versionCode <= app.versionCode
                || app.signatures == null || app.signatures.length != 1
                || !Arrays.equals(app.signatures, next.signatures)) return 0;
        return next.versionCode;
    }

    private static String digest(File file) throws Exception {
        MessageDigest hash = MessageDigest.getInstance("SHA-256");
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[16384];
            int count;
            while ((count = input.read(buffer)) != -1) hash.update(buffer, 0, count);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : hash.digest()) hex.append(String.format("%02x", b & 255));
        return hex.toString();
    }

    static synchronized int check(Context context, Runnable downloading) throws Exception {
        File saved = ready(context);
        int current = installed(context);
        int cached = candidate(context, saved);
        if (cached == 0 && saved.exists()) saved.delete();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        fetch("android.json?check=" + System.currentTimeMillis(), bytes, 4096);
        JSONObject release = new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8));
        int version = release.getInt("versionCode");
        if (version <= Math.max(current, cached)) return cached;
        int length = release.getInt("bytes");
        if (length <= 0 || length > LIMIT) throw new IOException("Invalid size");
        downloading.run();
        File partial = File.createTempFile("jumpers-", ".apk", saved.getParentFile());
        try {
            try (FileOutputStream output = new FileOutputStream(partial)) {
                fetch("Jumpers.apk?v=" + version, output, length);
            }
            if (partial.length() != length || !digest(partial).equals(release.getString("sha256"))
                    || candidate(context, partial) != version)
                throw new IOException("APK verification failed");
            if (!partial.renameTo(saved)) throw new IOException("Update could not be saved");
            return version;
        } finally {
            partial.delete();
        }
    }
}
