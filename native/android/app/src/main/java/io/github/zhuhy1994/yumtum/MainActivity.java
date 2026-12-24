package io.github.zhuhy1994.yumtum;

import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/**
 * Android app: its one screen, Capacitor's page. What Capacitor doesn't do by itself is here: YumTum's own two plugins, and what Android needs
 * when it stops the page's process or the text size changes. Back is heard in native/shell.js. The same screen on iOS: CapacitorView.swift.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(KeepPlugin.class); // before the page starts
        registerPlugin(SignInPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getBridge().getWebView().setBackgroundColor(getColor(R.color.page)); // the page's own colour until it has drawn itself

        // Android stops a page's process when memory is short, or if it crashes. Unanswered, that closes the whole app in front of the
        // person; answered, the screen is made again and the page loads from the start, with what's in KeepPlugin's files: changes waiting to
        // save, and a half-typed expense. (iOS app: it reloads its page by itself.)
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                webView.post(MainActivity.this::recreate);
                return true;
            }
        });
    }

    // A new text size in the phone's settings: an open form stays open, because fontScale is in the manifest's configChanges (without it Android
    // starts the screen again). The web view only looks at the size when it's made, so it's told here.
    @Override
    public void onConfigurationChanged(Configuration now) {
        super.onConfigurationChanged(now);
        getBridge().getWebView().getSettings().setTextZoom(Math.round(100 * now.fontScale));
    }
}
