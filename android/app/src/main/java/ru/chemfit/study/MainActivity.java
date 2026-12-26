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
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.HashSet;
import java.util.Arrays;

public class MainActivity extends Activity {
    private static final String HOST = "chemfit.local";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int OPEN_PROGRESS = 100, SAVE_PROGRESS = 101;
    private static final int BG = Color.rgb(251,250,252);
    private static final Set<String> ASSETS = new HashSet<>(Arrays.asList(
        "index.html", "reactions-808.js", "reaction-policy.js", "reactions-trainer.js",
        "reactions-2026-v2-part1.js", "reactions-2026-v2-part2.js",
        "reactions-2026-v2-part3.js", "reactions-2026-v2-part4.js", "standalone.js"));
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private String pendingExport;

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
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        WebView.setWebContentsDebuggingEnabled(false);
        web.addJavascriptInterface(new BackupBridge(), "ChemFitAndroid");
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
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                try { startActivityForResult(i,OPEN_PROGRESS); }
                catch (ActivityNotFoundException e) { fileCallback.onReceiveValue(null); fileCallback=null; }
                return true;
            }
        });
        web.loadUrl(HOME);
    }

    private class BackupBridge {
        @JavascriptInterface public void saveProgress(String json) {
            if (json == null || json.length() > 12_000_000) return;
            try {
                JSONObject data = new JSONObject(json);
                if (!"chemfit-progress-v1".equals(data.optString("format"))) return;
            } catch (Exception e) { return; }
            runOnUiThread(() -> {
                if (pendingExport != null || isFinishing()) return;
                pendingExport=json;
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE,"ChemFit_progress.json");
                try { startActivityForResult(i,SAVE_PROGRESS); }
                catch(ActivityNotFoundException e){pendingExport=null; Toast.makeText(MainActivity.this,"Не удалось открыть сохранение файла",Toast.LENGTH_LONG).show();}
            });
        }
    }

    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request==OPEN_PROGRESS && fileCallback!=null){
            Uri uri=result==RESULT_OK && data!=null?data.getData():null;
            fileCallback.onReceiveValue(uri==null?null:new Uri[]{uri});fileCallback=null;
        } else if(request==SAVE_PROGRESS) {
            String json=pendingExport;pendingExport=null;
            if(result!=RESULT_OK || data==null || data.getData()==null || json==null) return;
            try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
                if(out==null) throw new IllegalStateException("No output stream");
                out.write(json.getBytes(StandardCharsets.UTF_8));
                Toast.makeText(this,"Статистика сохранена",Toast.LENGTH_SHORT).show();
            } catch(Exception e){Toast.makeText(this,"Не удалось сохранить статистику",Toast.LENGTH_LONG).show();}
        }
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.CFAndroidBack ? CFAndroidBack() : false", value -> {
            if (!"true".equals(value)) new AlertDialog.Builder(this)
                .setMessage("Выйти из ChemFit?").setNegativeButton("Остаться",null)
                .setPositiveButton("Выйти",(d,w)->finish()).show();
        });
    }
    @Override protected void onDestroy(){
        if(fileCallback!=null){fileCallback.onReceiveValue(null);fileCallback=null;}
        if(web!=null){web.removeJavascriptInterface("ChemFitAndroid");web.destroy();}
        super.onDestroy();
    }
}
