package ru.chemfit.study;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.Set;
import java.util.HashSet;
import java.util.Arrays;

public class MainActivity extends Activity {
    private static final String HOST = "chemfit.local";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int BG = Color.rgb(251,250,252);
    private static final Set<String> ASSETS = new HashSet<>(Arrays.asList(
        "index.html", "reactions-808.js", "reaction-policy.js", "reactions-trainer.js",
        "reactions-2026-v2-part1.js", "reactions-2026-v2-part2.js",
        "reactions-2026-v2-part3.js", "reactions-2026-v2-part4.js", "standalone.js"));
    private WebView web;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, wi) -> {
                android.graphics.Insets bars = wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets keyboard = wi.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard.bottom));
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        web.setBackgroundColor(BG);
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
            getWindow().getInsetsController().setSystemBarsAppearance(
                android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
        }
        root.requestApplyInsets();
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        WebView.setWebContentsDebuggingEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPort() == -1) {
                    String path = u.getPath();
                    String name = path == null ? "" : path.replaceFirst("^/", "");
                    if (ASSETS.contains(name)) {
                        try {
                            InputStream in = getAssets().open("web/" + name);
                            return new WebResourceResponse(name.endsWith(".js") ? "application/javascript" : "text/html", "UTF-8", in);
                        } catch (Exception ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost()) && "https".equals(u.getScheme())) {
                    return !"/index.html".equals(u.getPath());
                }
                if (req.isForMainFrame() && ("https".equals(u.getScheme()) || "http".equals(u.getScheme()))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,u)); }
                    catch(ActivityNotFoundException e){ Toast.makeText(MainActivity.this,"Нет приложения для открытия ссылки",Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.loadUrl(HOME);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.CFAndroidBack ? CFAndroidBack() : false", value -> {
            if (!"true".equals(value)) new AlertDialog.Builder(this)
                .setMessage("Выйти из ChemFit?").setNegativeButton("Остаться",null)
                .setPositiveButton("Выйти",(d,w)->finish()).show();
        });
    }
    @Override protected void onDestroy(){
        if(web!=null){web.destroy();}
        super.onDestroy();
    }
}
