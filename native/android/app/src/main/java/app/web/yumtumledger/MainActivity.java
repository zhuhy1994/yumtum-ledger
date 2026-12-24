package app.web.yumtumledger;

import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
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
}
