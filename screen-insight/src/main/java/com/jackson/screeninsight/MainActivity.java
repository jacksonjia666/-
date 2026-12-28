package com.jackson.screeninsight;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public class MainActivity extends Activity {
    private WebView web;
    private boolean ready,active;
    private int revision;
    private String destination;
    private int period;
    private boolean focusNight;
    private final Handler handler=new Handler(Looper.getMainLooper());

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        if(this instanceof ReportActivity) readRoute(getIntent());
        FrameLayout root=new FrameLayout(this);
        web=new WebView(this);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        root.setOnApplyWindowInsetsListener((view,insets)->{
            view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        root.requestApplyInsets();
        tint();
        WebSettings options=web.getSettings();
        options.setJavaScriptEnabled(true);
        options.setAllowFileAccess(false);
        options.setAllowContentAccess(false);
        options.setBlockNetworkLoads(true);
        options.setJavaScriptCanOpenWindowsAutomatically(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){ return true; }
            @Override public void onPageFinished(WebView w,String url){ready=true;refresh();}
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Controls(),"Device");
        try {
            String html=asset("index.html").replace("/*STYLE*/",asset("ui.css"))
                    .replace("/*MODEL*/",asset("model.js")).replace("/*APP*/",asset("app.js"));
            web.loadDataWithBaseURL("https://insight.invalid/",html,"text/html","UTF-8",null);
        } catch(IOException ex) { message("界面文件缺失，请重新安装。"); }
    }
    private String asset(String name) throws IOException {
        try(InputStream in=getAssets().open(name); ByteArrayOutputStream buf=new ByteArrayOutputStream()) {
            byte[] chunk=new byte[8192]; int count;
            while((count=in.read(chunk))!=-1) buf.write(chunk,0,count);
            return buf.toString(StandardCharsets.UTF_8.name());
        }
    }
    private void tint() {
        String mode=ReportScheduler.prefs(this).getString("theme","system");
        boolean dark="dark".equals(mode) || ("system".equals(mode) &&
            (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES);
        int color=Color.parseColor(dark?"#101B19":"#F5F6F1");
        web.setBackgroundColor(color);
        ((View)web.getParent()).setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        getWindow().getDecorView().setSystemUiVisibility(dark?0:
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }
    private void readRoute(Intent intent) {
        destination=intent.getStringExtra("end");
        period=intent.getIntExtra("span",1);
        focusNight=intent.getBooleanExtra("night",false);
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if(this instanceof ReportActivity) { setIntent(intent); readRoute(intent); refresh(); }
    }
    @Override protected void onResume() {
        super.onResume(); active=true; refresh();
    }
    @Override protected void onPause() {
        active=false; revision++; super.onPause();
    }
    @Override public void onBackPressed() {
        if(!ready) {finish();return;}
        web.evaluateJavascript("window.back && window.back()",handled->{if(!"true".equals(handled)) finish();});
    }
    @Override public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        web.removeJavascriptInterface("Device");
        ((ViewGroup)web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
    private void refresh() {
        if(!ready||!active)return;
        int current=++revision;
        final String route=destination;
        final int span=period;
        final boolean night=focusNight;
        ReportScheduler.worker.execute(()->{
            try {
                ReportScheduler.restore(this);
                JSONObject data=UsageAnalyzer.snapshot(this,true);
                data.put("dark",(getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES);
                if(route!=null && data.optBoolean("allowed")) data.put("end",route).put("span",span).put("focusNight",night);
                String payload=JSONObject.quote(data.toString()).replace("\u2028","\\u2028").replace("\u2029","\\u2029");
                handler.post(()->{
                    if(!active||revision!=current)return;
                    if(data.has("end")) destination=null;
                    web.evaluateJavascript("window.receive(JSON.parse("+payload+"))",null);
                });
            } catch(Exception ex) {
                handler.post(()->{ if(active&&revision==current) web.evaluateJavascript("window.failed()",null); });
            }
        });
    }
    private void message(String msg) {Toast.makeText(this,msg,Toast.LENGTH_SHORT).show();}
    private void permissions(String kind) {
        try {
            if("usage".equals(kind)) {
                startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
            } else if("notice".equals(kind)) {
                if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED
                    && !ReportScheduler.prefs(this).getBoolean("asked",false)) {
                    ReportScheduler.prefs(this).edit().putBoolean("asked",true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},11);
                } else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
            }
        } catch(ActivityNotFoundException | SecurityException e) {
            try { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
            catch(Exception ignored) { message("请在系统设置中搜索“使用情况访问”。"); }
        }
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants) {
        super.onRequestPermissionsResult(code,permissions,grants);
        refresh();
    }
    public final class Controls {
        @JavascriptInterface public void reload(){ handler.post(MainActivity.this::refresh); }
        @JavascriptInterface public void permission(String which){ handler.post(()->permissions(which)); }
        @JavascriptInterface public void save(String key,String value){
            handler.post(()->{
                try {
                    ReportScheduler.save(MainActivity.this,key,value);
                    if("theme".equals(key))tint();
                    if("history".equals(key)||"quiet".equals(key)) refresh();
                } catch(RuntimeException e) { message("未能保存，请重试"); refresh(); }
            });
        }
        @JavascriptInterface public void categorize(String pkg,int value){
            if(pkg==null || pkg.length()>255 || !pkg.matches("[a-zA-Z0-9_.]+"))return;
            SharedPreferences.Editor edit=getSharedPreferences("categories",0).edit();
            if(value==99)edit.remove(pkg);
            else if(value>=-1 && value<=4)edit.putInt(pkg,value);
            edit.apply();
            handler.post(MainActivity.this::refresh);
        }
        @JavascriptInterface public void erase(){
            handler.post(()->new AlertDialog.Builder(MainActivity.this).setTitle("清除本机归档？")
                .setMessage("将关闭后续归档并永久删除已保存的每日记录。系统保留的近期数据仍能查看，目标和分类不会改变。")
                .setNegativeButton("取消",null).setPositiveButton("清除并关闭",(dialog,which)->{
                    ReportScheduler.save(MainActivity.this,"history","false");
                    ReportScheduler.worker.execute(()->{
                        UsageAnalyzer.clear(MainActivity.this);
                        handler.post(()->{message("本机归档已清除");refresh();});
                    });
                }).show());
        }
    }
}
