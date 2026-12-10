package com.hoon.runeshot;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 게임(JS)과 안드로이드 사이의 다리.
 * JS → 안드로이드: Native.ready(), showRewarded(tag), buy(id), requestPrices(), restore(), delivered(id), share(text), haptic(ms), cloudStart(), cloudSignIn(), cloudSave(json, 설명)
 * 안드로이드 → JS: onRewarded(tag, ok, why), onPurchase(id), onOwned([ids]), onPrices({id:가격}), onPurchaseFailed(id, why), onCloud(상태, json)
 *
 * 게임 화면이 다 뜨기 전에 결제 결과가 먼저 도착할 수 있으므로, JS 가 Native.ready() 를 부르기 전의 호출은 모아 두었다가 보낸다.
 * 소모품(보석)은 구글에서 "소모" 처리된 뒤에는 되돌릴 수 없으므로, 게임이 받았다고 알려 줄 때까지 기기에 적어 둔다.
 */
public class Bridge implements PurchasesUpdatedListener {
    /** 한 번 사면 계속 유지되는 상품 */
    private static final String[] PERMANENT = {"remove_ads", "starter_pack", "hold_plus", "pick_four"};
    /** 살 때마다 소모되는 상품 */
    private static final String[] CONSUMABLE = {"gems_small", "gems_medium", "gems_large"};
    private static final String PREF = "bridge", KEY_PENDING = "pending_grants", KEY_GRANTED = "granted_tokens";

    private final Activity activity;
    private final WebView web;
    private final BillingClient billing;
    private final SharedPreferences prefs;
    private final Map<String, ProductDetails> products = new ConcurrentHashMap<>();
    /** 지금 소모 처리 중인 구매(같은 구매를 두 번 지급하지 않기 위함) */
    private final Set<String> consuming = Collections.synchronizedSet(new HashSet<>());
    /** 게임 화면이 준비되기 전에 쌓인 JS 호출 */
    private final List<String> queued = new ArrayList<>();
    private boolean ready;
    private volatile boolean connecting;
    private int retry;
    private int adRetry;
    private long adLoadedAt;
    private RewardedAd rewarded;
    private boolean loadingAd;
    private boolean showingAd;
    private volatile boolean destroyed;
    private final CloudSave cloud;

    Bridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        this.prefs = activity.getSharedPreferences(PREF, Activity.MODE_PRIVATE);

        billing = BillingClient.newBuilder(activity.getApplicationContext())
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
        connect();
        cloud = new CloudSave(activity, (state, json) -> js("window.onCloud&&window.onCloud(" + JSONObject.quote(state) + "," + JSONObject.quote(json == null ? "" : json) + ")"));

        new Thread(() -> {
            MobileAds.initialize(activity, status -> {
            });
            activity.runOnUiThread(this::loadAd);
        }).start();
    }

    /** 결제 서비스에 연결한다. 실패하면(오프라인으로 시작, 스토어 업데이트 중 등) 간격을 늘려 가며 다시 시도한다. */
    private void connect() {
        if (destroyed || connecting || billing.isReady()) return;
        connecting = true;
        try {
            billing.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(BillingResult r) {
                    connecting = false;
                    if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                        retry = 0;
                        loadProducts();
                        refreshPurchases();
                    } else scheduleRetry();
                }

                @Override
                public void onBillingServiceDisconnected() {
                    connecting = false;
                }
            });
        } catch (Exception e) {
            connecting = false;
            scheduleRetry();
        }
    }

    private void scheduleRetry() {
        if (destroyed) return;
        long d = Math.min(60_000L, 2000L << Math.min(retry++, 5));
        web.postDelayed(this::connect, d);
    }

    void destroy() {
        destroyed = true;
        rewarded = null;
        billing.endConnection();
    }

    /** 게임 쪽 함수를 부른다. 게임이 아직 준비되지 않았으면 모아 둔다. */
    private void js(String code) {
        if (destroyed) return;
        activity.runOnUiThread(() -> {
            if (destroyed) return;
            if (!ready) {
                queued.add(code);
                return;
            }
            web.evaluateJavascript(code, null);
        });
    }

    /** 게임이 화면을 다 띄우고 부른다: 밀린 호출과 아직 못 준 보석을 전달한다. */
    @JavascriptInterface
    public void ready() {
        activity.runOnUiThread(() -> {
            if (destroyed) return;
            ready = true;
            for (String code : queued) web.evaluateJavascript(code, null);
            queued.clear();
            for (String id : pending()) deliver(id);
        });
    }

    // ───────────── 아직 전달하지 못한 소모품 ─────────────

    private synchronized List<String> pending() {
        List<String> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(prefs.getString(KEY_PENDING, "[]"));
            for (int i = 0; i < a.length(); i++) out.add(a.getString(i));
        } catch (Exception ignored) {
        }
        return out;
    }

    private synchronized void savePending(List<String> list) {
        prefs.edit().putString(KEY_PENDING, new JSONArray(list).toString()).apply();
    }

    /** 게임에 지급을 알리고, 게임이 받았다고 답하면(delivered) 목록에서 지운다. */
    private void deliver(String id) {
        final String q = JSONObject.quote(id);
        activity.runOnUiThread(() -> {
            // 게임이 아직 준비되지 않았으면 여기서는 아무것도 하지 않는다: ready() 가 목록을 보고 한 번만 준다(큐에 넣으면 두 번 지급된다)
            if (destroyed || !ready) return;
            web.evaluateJavascript("if(window.onPurchase&&window.onPurchase(" + q + ")===true)Native.delivered(" + q + ");", null);
        });
    }

    /** 이 구매(토큰)를 처음 보는 것이면 지급 목록에 적고 true. 이미 적었던 구매면 false (이중 지급 방지). */
    private synchronized boolean recordGrant(String token, String id, int qty) {
        Set<String> granted = new HashSet<>(prefs.getStringSet(KEY_GRANTED, new HashSet<>()));
        if (!granted.add(token)) return false;
        List<String> l = pending();
        for (int i = 0; i < Math.max(1, qty); i++) l.add(id);
        // commit: 디스크에 쓴 것을 확인한 뒤에야 지급·소모로 넘어간다
        return prefs.edit().putStringSet(KEY_GRANTED, granted).putString(KEY_PENDING, new JSONArray(l).toString()).commit();
    }

    @JavascriptInterface
    public synchronized void delivered(String id) {
        List<String> l = pending();
        if (l.remove(id)) savePending(l);
    }

    // ───────────── 클라우드 저장 ─────────────

    /** 게임이 켜질 때 부른다: 로그인 상태를 보고 저장된 기록을 내려받아 onCloud 로 알려 준다. */
    @JavascriptInterface
    public void cloudStart() {
        activity.runOnUiThread(cloud::start);
    }

    @JavascriptInterface
    public void cloudSignIn() {
        activity.runOnUiThread(cloud::signIn);
    }

    @JavascriptInterface
    public void cloudSave(String json, String description) {
        activity.runOnUiThread(() -> cloud.save(json, description));
    }

    // ───────────── 진동·공유 ─────────────

    @JavascriptInterface
    public void haptic(int ms) {
        try {
            Vibrator v = activity.getSystemService(Vibrator.class);
            if (v != null) {
                v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(ms, 200)), VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (Exception ignored) {
        }
    }

    /** 글을 다른 앱으로 공유(안드로이드 공유 창) */
    @JavascriptInterface
    public void share(final String text) {
        activity.runOnUiThread(() -> {
            try {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                activity.startActivity(Intent.createChooser(i, null));
            } catch (Exception ignored) {
            }
        });
    }

    // ───────────── 보상형 광고 ─────────────

    private void loadAd() {
        if (loadingAd || rewarded != null || destroyed) return;
        loadingAd = true;
        RewardedAd.load(activity, activity.getString(R.string.admob_rewarded_id), new AdRequest.Builder().build(),
                new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(RewardedAd ad) {
                        loadingAd = false;
                        rewarded = ad;
                        adRetry = 0;
                        adLoadedAt = SystemClock.elapsedRealtime();
                    }

                    @Override
                    public void onAdFailedToLoad(LoadAdError e) {
                        loadingAd = false;
                        // 한 번 실패했다고 끝내지 않는다: 간격을 늘려 가며 다시 받아 둔다
                        if (!destroyed) web.postDelayed(Bridge.this::loadAd, Math.min(120_000L, 5000L << Math.min(adRetry++, 5)));
                    }
                });
    }

    /** 광고를 끝까지 보면 onRewarded(tag, true), 못 보면 onRewarded(tag, false). */
    @JavascriptInterface
    public void showRewarded(final String tag) {
        final String safeTag = JSONObject.quote(tag);
        activity.runOnUiThread(() -> {
            if (showingAd) { // 이미 광고가 떠 있으면 두 번째 요청은 거절했다고 알려 준다(말없이 버리면 그 단추가 계속 안 눌린다)
                js("window.onRewarded&&window.onRewarded(" + safeTag + ",false,\"busy\")");
                return;
            }
            // 받아 둔 지 한 시간 가까이 된 광고는 표시가 실패하므로 버리고 새로 받는다
            if (rewarded != null && SystemClock.elapsedRealtime() - adLoadedAt > 55 * 60_000L) rewarded = null;
            final RewardedAd ad = rewarded;
            if (ad == null) {
                loadAd();
                // 시험용 빌드에서는 광고가 준비되지 않았어도 본 것으로 처리해 흐름을 확인할 수 있게 한다
                js("window.onRewarded&&window.onRewarded(" + safeTag + "," + (BuildConfig.DEBUG ? "true,\"\"" : "false,\"noad\"") + ")");
                return;
            }
            rewarded = null;
            showingAd = true;
            final boolean[] earned = {false};
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    showingAd = false;
                    js("window.onRewarded&&window.onRewarded(" + safeTag + "," + earned[0] + ",\"\")");
                    loadAd();
                }

                @Override
                public void onAdFailedToShowFullScreenContent(AdError e) {
                    showingAd = false;
                    js("window.onRewarded&&window.onRewarded(" + safeTag + ",false,\"noad\")");
                    loadAd();
                }
            });
            ad.show(activity, reward -> earned[0] = true);
        });
    }

    // ───────────── 인앱 결제 ─────────────

    private void loadProducts() {
        List<QueryProductDetailsParams.Product> list = new ArrayList<>();
        for (String id : PERMANENT) list.add(product(id));
        for (String id : CONSUMABLE) list.add(product(id));
        billing.queryProductDetailsAsync(
                QueryProductDetailsParams.newBuilder().setProductList(list).build(),
                (r, result) -> {
                    if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
                    try {
                        JSONObject prices = new JSONObject();
                        for (ProductDetails d : result.getProductDetailsList()) {
                            products.put(d.getProductId(), d);
                            ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                            if (o != null) prices.put(d.getProductId(), o.getFormattedPrice());
                        }
                        // 상품이 하나도 없으면(스토어 등록 전) 게임에 알리지 않는다: 빈 가격표로 화면을 다시 그릴 이유가 없다
                        if (prices.length() > 0) js("window.onPrices&&window.onPrices(" + prices + ")");
                    } catch (Exception ignored) {
                    }
                });
    }

    private static QueryProductDetailsParams.Product product(String id) {
        return QueryProductDetailsParams.Product.newBuilder()
                .setProductId(id).setProductType(BillingClient.ProductType.INAPP).build();
    }

    /** 게임이 가격표를 다시 달라고 할 때 */
    @JavascriptInterface
    public void requestPrices() {
        if (billing.isReady()) loadProducts();
        else connect();
    }

    @JavascriptInterface
    public void buy(final String id) {
        activity.runOnUiThread(() -> {
            ProductDetails d = products.get(id);
            if (d == null || !billing.isReady()) {
                // 시험용 빌드: 스토어에 상품이 등록되기 전이라 실제 결제가 안 되므로, 흐름을 확인할 수 있게 시험 구매 창을 띄운다
                if (BuildConfig.DEBUG) {
                    debugBuy(id);
                    return;
                }
                js("window.onPurchaseFailed&&window.onPurchaseFailed(" + JSONObject.quote(id) + ",\"unavailable\")");
                if (billing.isReady()) loadProducts();
                else connect();
                return;
            }
            List<BillingFlowParams.ProductDetailsParams> p = new ArrayList<>();
            p.add(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).build());
            BillingResult br = billing.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(p).build());
            if (br.getResponseCode() != BillingClient.BillingResponseCode.OK && br.getResponseCode() != BillingClient.BillingResponseCode.USER_CANCELED) {
                js("window.onPurchaseFailed&&window.onPurchaseFailed(" + JSONObject.quote(id) + ",\"error\")");
            }
        });
    }

    /** 시험용 빌드 전용: 실제 결제 없이 구매 결과만 흉내 낸다. 정식(릴리스) 빌드에서는 호출되지 않는다. */
    private void debugBuy(final String id) {
        new android.app.AlertDialog.Builder(activity)
                .setTitle("시험 구매")
                .setMessage("아직 스토어에 상품이 등록되지 않아 실제 결제는 되지 않습니다.\n시험용으로 '" + id + "' 구매를 완료한 것처럼 처리할까요?\n(이 창은 시험용 빌드에만 나옵니다)")
                .setPositiveButton("시험 구매", (dlg, w) -> {
                    if (isConsumable(id)) js("window.onPurchase&&window.onPurchase(" + JSONObject.quote(id) + ")");
                    else js("window.onOwned&&window.onOwned(" + new JSONArray().put(id) + ")");
                })
                .setNegativeButton("취소", (dlg, w) -> js("window.onPurchaseFailed&&window.onPurchaseFailed(" + JSONObject.quote(id) + ",\"canceled\")"))
                .show();
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> purchases) {
        int code = r.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase p : purchases) handle(p);
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            refreshPurchases();
        } else {
            String why = code == BillingClient.BillingResponseCode.USER_CANCELED ? "canceled" : "error";
            js("window.onPurchaseFailed&&window.onPurchaseFailed(\"\",\"" + why + "\")");
        }
    }

    /** 결제 확인된 구매를 처리. 소모품은 소모가 끝난 뒤에만 지급한다(이중 지급 방지). */
    private void handle(final Purchase p) {
        if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            // 편의점 결제처럼 승인이 늦는 결제: 승인되면 다음 조회 때 자동으로 지급된다
            js("window.onPurchaseFailed&&window.onPurchaseFailed(\"\",\"pending\")");
            return;
        }
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) return;
        final String token = p.getPurchaseToken();
        for (final String id : p.getProducts()) {
            if (isConsumable(id)) {
                if (!consuming.add(token)) continue; // 같은 구매를 이미 처리하는 중
                // 순서: 기기에 기록 → 게임에 지급 → 구글에 소모. 소모 응답이 유실돼도 보석은 이미 적혀 있고,
                // 소모가 실패해 같은 구매가 다시 조회돼도 기록된 토큰이라 두 번 주지 않는다.
                if (recordGrant(token, id, p.getQuantity())) {
                    for (int i = 0; i < Math.max(1, p.getQuantity()); i++) deliver(id);
                }
                billing.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build(),
                        (cr, t) -> {
                            if (cr.getResponseCode() != BillingClient.BillingResponseCode.OK) consuming.remove(token); // 다음 조회 때 소모만 다시 시도
                        });
            } else {
                if (!p.isAcknowledged()) {
                    billing.acknowledgePurchase(
                            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build(),
                            ar -> {
                                // 확인이 3일 안에 안 되면 자동 환불되므로 실패하면 다시 시도한다
                                if (ar.getResponseCode() != BillingClient.BillingResponseCode.OK && !destroyed) web.postDelayed(this::refreshPurchases, 5000);
                            });
                }
                js("window.onOwned&&window.onOwned(" + new JSONArray().put(id) + ")");
            }
        }
    }

    private static boolean isConsumable(String id) {
        for (String c : CONSUMABLE) if (c.equals(id)) return true;
        return false;
    }

    /** 이미 산 영구 상품을 다시 알려 주고, 처리 못 끝낸 구매를 마저 처리한다. */
    void refreshPurchases() {
        if (destroyed) return;
        if (!billing.isReady()) {
            connect();
            return;
        }
        billing.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (r, list) -> {
                    if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
                    for (Purchase p : list) handle(p);
                });
    }

    @JavascriptInterface
    public void restore() {
        refreshPurchases();
    }
}
