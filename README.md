# 룬빨 마법사 (Runeshot)

세 갈래 길로 내려오는 몬스터를 막는 세로형 안드로이드 게임. 적을 쓰러뜨려 채운 충전으로 룬석 세 개에 강화를 새긴다.

## 폴더

| 위치 | 내용 |
|---|---|
| `app/src/main/assets/game/` | 게임 본체 (HTML5). `index.html`, `style.css`, `game.js`(규칙·화면), `sprites.js`(그림) |
| `app/src/main/java/com/hoon/runeshot/` | 안드로이드 껍데기. `MainActivity`(WebView), `Bridge`(광고·결제) |
| `app/src/main/res/` | 앱 이름, 아이콘, 애드몹 ID(지금은 구글 시험용) |
| `docs/` | 연구 보고서, 스토어 문구 초안, 개인정보처리방침 초안 |
| `tools/serve.ps1` | PC 브라우저에서 바로 돌려 보기 위한 작은 웹 서버 (http://localhost:8766) |

폴더 이름 `rune-gunner`는 옛 이름이다. 앱 이름은 "룬빨 마법사", 패키지는 `com.hoon.runeshot`.

## 빌드

```powershell
$env:JAVA_HOME="C:\Users\han\android-dev\jdk\jdk-21.0.13+9"; .\gradlew.bat :app:assembleDebug
```

결과물: `app/build/outputs/apk/debug/app-debug.apk` (패키지 `com.hoon.runeshot.debug`).
스토어 제출용은 `:app:bundleRelease`. 출시용 서명 키(`keystore.properties`)가 없으면 디버그 키로 서명되므로 그대로는 올릴 수 없다.

## 고칠 때 알아 둘 것

- **밸런스 수치**는 `game.js`의 `B` 한 줄, 강화 비용 배율은 `C.k`.
- **자동 시험**: PC 브라우저 콘솔에서 `__sim(스테이지, 판수, true, {atk:.., hero:'pyro'}, 무적여부)`.
- **그림**은 전부 `sprites.js`에서 도형으로 그린다. 이모지는 기기마다 달라 보여서 캐릭터·룬에는 쓰지 않는다.
- **소리와 음악**도 코드로 만든다(음원 파일 없음).
- **시험용 빌드**에서는 스토어 상품이 없어도 "시험 구매" 창으로 결제 흐름을 확인할 수 있고, 광고가 준비되지 않아도 본 것으로 처리된다. 정식 빌드에는 없는 동작이다.

## 지켜야 할 원칙

- 룬 각인은 플레이로만 충전된다. 돈이나 보석으로 팔지 않는다.
- 보석(과금 재화)으로 사는 것은 결과가 정해진 강화·영웅·선택권뿐이다. 확률을 올려 주는 상품은 팔지 않는다.
- 도박 기계처럼 보이는 그림과 단어(슬롯, 잭팟, 베팅, 777, 레버, 코인 쏟아짐)를 쓰지 않는다.
- 게임 안 "확률표"는 실제 판정 코드(`matchOf`)로 계산해서 보여 준다. 표와 실제가 어긋나면 안 된다.

## 출시 전에 할 일

- 애드몹 앱 ID·광고 단위 ID를 본인 것으로 교체 (`res/values/strings.xml`)
- 플레이 콘솔에 인앱 상품 7개 등록: `remove_ads`, `starter_pack`, `hold_plus`, `pick_four`, `gems_small`, `gems_medium`, `gems_large`
- 출시용 서명 키 만들기
- 비공개 테스트: 테스터 12명, 14일
- 사업자등록·통신판매업 신고 (인앱 상품 판매에 필요)
- 개인정보처리방침 게시, 데이터 보안 양식 작성
- 상표 조회(KIPRIS): "룬빨", "RUNESHOT"
