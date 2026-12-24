package io.github.zhuhy1994.yumtum;

import android.util.AtomicFile;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * What must outlast the page: changes waiting to save, and a half-typed expense. One small file for each.
 *
 * Why not the page's own storage: it reaches the phone up to a second late, and Android may clear it when it's short of space.
 * Why not Capacitor's Preferences: it answers before the data is on the phone (SharedPreferences.apply), and "Added" waits for this answer.
 * The folder isn't part of Android's backups or of a copy to another phone: a waiting change belongs to this phone only.
 * Restored on another, it could be sent twice. The same calls as on iOS (KeepPlugin.swift); native/shell.js is the only one to use them.
 */
@CapacitorPlugin(name = "Keep")
public class KeepPlugin extends Plugin {

    private File folder() {
        File f = new File(getContext().getNoBackupFilesDir(), "keep");
        f.mkdirs();
        return f;
    }

    private AtomicFile file(PluginCall call) {
        String key = call.getString("key", "");
        if (!key.matches("[a-z0-9-]+")) {
            call.reject("not a key: " + key);
            return null;
        }
        return new AtomicFile(new File(folder(), key));
    }

    /** Everything kept, as { values: { key: text }, unreadable: [key] }. The page asks before it starts. */
    @PluginMethod
    public void all(PluginCall call) {
        JSObject values = new JSObject();
        JSArray unreadable = new JSArray();
        File[] files = folder().listFiles((dir, name) -> name.matches("[a-z0-9-]+"));
        if (files == null) {
            call.reject("couldn't read the folder");
            return;
        }
        for (File f : files) {
            try {
                values.put(f.getName(), new String(new AtomicFile(f).readFully(), StandardCharsets.UTF_8));
            } catch (IOException e) {
                unreadable.put(f.getName()); // said, never skipped: the page must not take it for an empty list
            }
        }
        call.resolve(new JSObject().put("values", values).put("unreadable", unreadable));
    }

    /** Answers once the text is on the phone, not before. */
    @PluginMethod
    public void set(PluginCall call) {
        AtomicFile f = file(call);
        if (f == null) return;
        FileOutputStream out = null;
        try {
            out = f.startWrite();
            out.write(call.getString("value", "").getBytes(StandardCharsets.UTF_8));
            out.flush();
            out.getFD().sync();
            f.finishWrite(out);
            call.resolve();
        } catch (IOException e) {
            if (out != null) f.failWrite(out);
            call.reject("couldn't write", e);
        }
    }

    /** Moves a file that couldn't be read to another name, as it is. Never over another file. Nothing there is fine: it was moved the first time, and the answer got lost. */
    @PluginMethod
    public void aside(PluginCall call) {
        String key = call.getString("key", ""), to = call.getString("to", "");
        if (!key.matches("[a-z0-9-]+") || !to.matches("[a-z0-9-]+")) {
            call.reject("not a key: " + key + ", " + to);
            return;
        }
        File from = new File(folder(), key), there = new File(folder(), to);
        if (!from.exists() || (!there.exists() && from.renameTo(there))) call.resolve();
        else call.reject("couldn't set it aside");
    }

    @PluginMethod
    public void remove(PluginCall call) {
        AtomicFile f = file(call);
        if (f == null) return;
        f.delete();
        call.resolve();
    }
}
