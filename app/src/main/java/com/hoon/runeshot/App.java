package com.hoon.runeshot;

import android.app.Application;
import android.content.Context;

import com.google.android.gms.games.PlayGamesSdk;

/** 앱이 켜질 때 플레이 게임즈를 준비한다(클라우드 저장용). 게임즈 ID 가 비어 있으면 건너뛴다. */
public class App extends Application {
    static boolean cloudEnabled(Context c) {
        return c.getString(R.string.play_games_app_id).trim().length() > 0;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (cloudEnabled(this)) {
            try {
                PlayGamesSdk.initialize(this);
            } catch (Exception ignored) {
            }
        }
    }
}
