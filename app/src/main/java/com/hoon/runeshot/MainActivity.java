package com.hoon.runeshot;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

/** 게임 본체(assets/game 의 HTML5)를 화면 가득 띄우는 껍데기. */
public class MainActivity extends Activity {
    private static final String HOST = "https://appassets.androidplatform.net/";
    private static final String START = HOST + "assets/game/index.html";

    private WebView web;
    private Bridge bridge;
    private boolean dead;
    private float cutTop;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(0xFF171226);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);
        setContentView(web);
        // 카메라 구멍(컷아웃) 높이를 게임에 알려 상단 상태 줄이 가리지 않게 한다
        web.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                cutTop = in.getInsets(WindowInsets.Type.displayCutout()).top / getResources().getDisplayMetrics().density;
                pushInsets();
            }
            return in;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // 저장(localStorage)
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pushInsets();
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // 메모리 부족 등으로 화면 그리는 프로세스가 죽으면 앱까지 죽지 않게 화면을 새로 만든다
                dead = true;
                if (bridge != null) bridge.destroy();
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) parent.removeView(view);
                view.destroy();
                recreate();
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // 게임 화면 밖으로는 나가지 않는다
                return !request.getUrl().toString().startsWith(HOST);
            }
        });

        bridge = new Bridge(this, web);
        web.addJavascriptInterface(bridge, "Native");
        web.loadUrl(START);
    }

    private void pushInsets() {
        if (dead || web == null) return;
        web.evaluateJavascript("window.onInsets&&window.onInsets(" + cutTop + ")", null);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        // 상태 표시줄·내비게이션 바 숨기기. 안드로이드 11(API 30)부터는 새 방식, 그 전 기기는 옛 방식
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (dead) return;
        web.evaluateJavascript("window.onAppPause&&window.onAppPause()", null);
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (dead) return;
        web.onResume();
        web.evaluateJavascript("window.onAppResume&&window.onAppResume()", null);
        bridge.refreshPurchases();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (dead) return;
        // 뒤로 가기는 게임이 먼저 처리(창 닫기·일시정지). 게임이 "exit" 를 돌려주면 앱을 내린다.
        web.evaluateJavascript("window.onBack?window.onBack():'exit'", v -> {
            if (v != null && v.contains("exit")) moveTaskToBack(true);
        });
    }

    @Override
    protected void onDestroy() {
        if (!dead) {
            bridge.destroy();
            ViewGroup parent = (ViewGroup) web.getParent();
            if (parent != null) parent.removeView(web);
            web.removeJavascriptInterface("Native");
            web.destroy();
        }
        super.onDestroy();
    }
}
