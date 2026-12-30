package online.jumpers.game;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.FileNotFoundException;

/** A one-file, read-only grant for the Android package installer. */
public final class UpdateProvider extends ContentProvider {
    static final Uri APK = Uri.parse("content://online.jumpers.game.updates/Jumpers.apk");
    static final String MIME = "application/vnd.android.package-archive";
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return APK.equals(uri) ? MIME : null; }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!APK.equals(uri) || !"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(ApkUpdates.ready(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri, String[] fields, String selection, String[] args, String order) {
        if (!APK.equals(uri)) return null;
        String[] columns = fields == null ? new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : fields;
        MatrixCursor result = new MatrixCursor(columns);
        MatrixCursor.RowBuilder row = result.newRow();
        for (String column : columns) {
            if (OpenableColumns.DISPLAY_NAME.equals(column)) row.add("Jumpers.apk");
            else if (OpenableColumns.SIZE.equals(column)) row.add(ApkUpdates.ready(getContext()).length());
            else row.add(null);
        }
        return result;
    }
    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
}
