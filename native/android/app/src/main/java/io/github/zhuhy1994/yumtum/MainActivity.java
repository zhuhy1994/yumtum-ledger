package io.github.zhuhy1994.yumtum;

import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(KeepPlugin.class); // before the page starts
        registerPlugin(SignInPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getBridge().getWebView().setBackgroundColor(getColor(R.color.page)); // the page's own colour until it has drawn itself

        // Android stops a page's process when memory is short, or if it crashes. Unanswered, that closes the whole app in front of the
        // person; answered, the screen is made again and the ledger opens where it can. (The iOS app reloads its page by itself.)
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                webView.post(MainActivity.this::recreate);
                return true;
            }
        });
    }

    // A new text size in the phone's settings: the page's letters follow, and an open form stays open (fontScale in the manifest's
    // configChanges; without it Android starts the screen again).
    @Override
    public void onConfigurationChanged(Configuration now) {
        super.onConfigurationChanged(now);
        getBridge().getWebView().getSettings().setTextZoom(Math.round(100 * now.fontScale));
    }
}
