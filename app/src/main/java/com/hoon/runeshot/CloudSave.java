package com.hoon.runeshot;

import android.app.Activity;

import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;

import java.nio.charset.StandardCharsets;

/**
 * 구글 플레이 게임즈 "저장된 게임"에 게임 기록을 올리고 내려받는다.
 * 로그인 화면은 따로 없다: 플레이 게임즈가 앱을 켤 때 구글 계정으로 알아서 로그인한다.
 * res/values/strings.xml 의 play_games_app_id 가 비어 있으면 아무 일도 하지 않는다(상태 "off").
 *
 * 게임에 알리는 상태: off(꺼짐) · out(로그인 안 됨) · loaded(내려받음, 내용 함께) · error(실패) · saved(올림)
 */
class CloudSave {
    interface Out {
        void state(String state, String json);
    }

    private static final String NAME = "main";
    private final Activity activity;
    private final Out out;
    private final boolean enabled;
    private boolean signedIn;
    private boolean busy;
    private String waiting;

    CloudSave(Activity activity, Out out) {
        this.activity = activity;
        this.out = out;
        this.enabled = App.cloudEnabled(activity);
    }

    /** 로그인되어 있는지 보고, 되어 있으면 저장된 기록을 내려받는다. */
    void start() {
        if (!enabled) {
            out.state("off", "");
            return;
        }
        try {
            PlayGames.getGamesSignInClient(activity).isAuthenticated().addOnCompleteListener(t -> after(t.isSuccessful() && t.getResult().isAuthenticated()));
        } catch (Exception e) {
            out.state("error", "");
        }
    }

    /** 자동 로그인이 안 됐을 때 사용자가 단추를 눌러 로그인한다. */
    void signIn() {
        if (!enabled) {
            out.state("off", "");
            return;
        }
        try {
            PlayGames.getGamesSignInClient(activity).signIn().addOnCompleteListener(t -> after(t.isSuccessful() && t.getResult().isAuthenticated()));
        } catch (Exception e) {
            out.state("error", "");
        }
    }

    private void after(boolean ok) {
        signedIn = ok;
        if (ok) load();
        else out.state("out", "");
    }

    private void load() {
        try {
            SnapshotsClient client = PlayGames.getSnapshotsClient(activity);
            client.open(NAME, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(t -> {
                try {
                    if (!t.isSuccessful() || t.getResult().isConflict()) {
                        out.state("error", "");
                        return;
                    }
                    Snapshot s = t.getResult().getData();
                    byte[] b = s.getSnapshotContents().readFully();
                    client.discardAndClose(s);
                    out.state("loaded", b == null ? "" : new String(b, StandardCharsets.UTF_8));
                } catch (Exception e) {
                    out.state("error", "");
                }
            });
        } catch (Exception e) {
            out.state("error", "");
        }
    }

    /** 기록을 올린다. 올리는 중에 또 부르면 마지막 것만 이어서 올린다. */
    void save(String json, String description) {
        if (!enabled || !signedIn || json == null || json.length() > 500_000) return;
        if (busy) {
            waiting = json;
            return;
        }
        busy = true;
        try {
            SnapshotsClient client = PlayGames.getSnapshotsClient(activity);
            client.open(NAME, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(t -> {
                try {
                    if (!t.isSuccessful() || t.getResult().isConflict()) {
                        done(false, description);
                        return;
                    }
                    Snapshot s = t.getResult().getData();
                    s.getSnapshotContents().writeBytes(json.getBytes(StandardCharsets.UTF_8));
                    client.commitAndClose(s, new SnapshotMetadataChange.Builder().setDescription(description == null ? "" : description).build())
                            .addOnCompleteListener(c -> done(c.isSuccessful(), description));
                } catch (Exception e) {
                    done(false, description);
                }
            });
        } catch (Exception e) {
            done(false, description);
        }
    }

    private void done(boolean ok, String description) {
        busy = false;
        out.state(ok ? "saved" : "error", "");
        if (waiting != null) {
            String next = waiting;
            waiting = null;
            save(next, description);
        }
    }
}
