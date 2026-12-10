'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const COIN = SPR.img('coin', 15); // 골드 그림(동전 이모지는 옛 안드로이드에 없어서 직접 그린다)
  const rnd = Math.random;
  let SIM = false; // 자동 시험(밸런스 확인)용: 화면·소리 없이 규칙만 돌린다

  // ═══════════════ 데이터 ═══════════════
  /** 룬 = 강화 종류. 룬 세 개가 멈춘 결과로 이 강화의 레벨이 오른다 */
  const SYMS = {
    dmg: { name: TR('화력'), icon: '🔥', color: '#ff8a5c', desc: TR('탄환 피해 +30%') },
    rate: { name: TR('연사'), icon: '⚡', color: '#ffe45c', desc: TR('발사 속도 +18%') },
    multi: { name: TR('다연발'), icon: '🎯', color: '#7bd88f', desc: TR('한 번에 쏘는 탄환 +1 (8발부터는 탄환이 굵어지고 피해 +15%)') },
    pierce: { name: TR('관통'), icon: '🏹', color: '#c9a8ff', desc: TR('탄환이 적을 1마리 더 뚫음') },
    blast: { name: TR('폭발'), icon: '💥', color: '#ffb347', desc: TR('맞은 자리에 범위 폭발') },
    frost: { name: TR('빙결'), icon: '❄️', color: '#7fe0ff', desc: TR('맞은 적을 느리게 만듦') },
    turret: { name: TR('수정탑'), icon: '🔮', color: '#e0b0ff', desc: TR('길목에 스스로 공격하는 마법 수정탑을 세우거나 강화') },
  };
  const ORDER = Object.keys(SYMS);
  const GAIN = { single: 2, pair: 4, triple: 10 }; // 결과별로 오르는 레벨

  const MAX_STAGE = 50; // 마지막 스테이지
  const WAVES = 20, FW = 360, LANE_W = 120, MAX_CHARGE = 3;
  // 전장 높이는 화면 길이에 맞춰 늘어난다. V = 길이에 비례한 속도 배율(내려오는 데 걸리는 시간은 같게)
  let FH = 430, WALL_Y = 400, HERO_Y = 380, V = 1;
  const laneX = l => LANE_W / 2 + l * LANE_W;
  const laneOf = x => Math.max(0, Math.min(2, Math.floor(x / LANE_W)));
  const isBossWave = n => n % 5 === 0;

  // 밸런스 수치 (자동 시험으로 맞춤)
  const B = window.__B = { hp0: 5.2, lin: 0.15, pow: 1.2, growth: 1.46, count0: 22, countN: 4.5, boss: 78, fin: 1.35, bossMin: 1, stage: 1.105, need0: 30, needN: 8.5, sp: 34, heroDmg: 4, heroRate: 5, wall: 8, pushDmg: 4, hitPad: 13, nuke: 0.35, stCount: 0, stSpeed: 0.004 };

  const KINDS = {
    grunt: { hp: 1, sp: 1, r: 11, ic: '👾', xp: 1, leak: 1 },
    fast: { hp: 0.55, sp: 1.75, r: 9, ic: '🦇', xp: 1, leak: 1 },
    tank: { hp: 3.4, sp: 0.6, r: 14, ic: '🐗', xp: 3, leak: 2 },
    swarm: { hp: 0.3, sp: 1.25, r: 7, ic: '🐜', xp: 0.5, leak: 1 },
    boss: { hp: 1, sp: 0, r: 30, ic: '👹', xp: 15, leak: 99 },
    elite: { hp: 14, sp: 0, r: 20, ic: '👿', xp: 8, leak: 5 }, // 잡으면 특성 선택
    gold: { hp: 5, sp: 0, r: 13, ic: '🌟', xp: 0, leak: 0 }, // 길을 가로질러 도망가는 보너스 별
    fire: { hp: 0.45, sp: 2.5, r: 8, ic: '', xp: 0.5, leak: 2 }, // 용암 군주가 던지는 불덩이(쏴서 떨어뜨릴 수 있다)
  };
  const WILD = 'wild', WILD_ICON = '🌟', WILD_P = 0.03; // 만능 룬: 어떤 룬과도 짝이 된다
  const symIcon = s => SPR.url(s === WILD ? 'wild' : s); // 룬 그림 주소

  const C = window.__C = { k: 10 }; // 강화 비용 배율 (플레이타임을 맞추는 값, 자동 시험으로 약 100시간)
  // 각 강화의 첫 10레벨은 싸게(초반은 빨리 풀리게), 그 뒤로 제값
  const cst = (a, b) => l => Math.round((a + b * l) * C.k * (0.25 + 0.75 * Math.min(1, l / 10)));
  window.__upCost = (id, l) => UPS.find(u => u.id === id).cost(l);
  const UPS = [
    { id: 'atk', name: TR('화력 단련'), icon: '⚔️', max: 100, cost: cst(15, 6), desc: l => TR`모든 피해 +${l * 4}%` },
    { id: 'wall', name: TR('문 보강'), icon: '🛡️', max: 20, cost: cst(20, 10), desc: l => TR`문 하나의 체력 ${B.wall + l}` },
    { id: 'crit', name: TR('치명타 확률'), icon: '🎯', max: 30, cost: cst(20, 8), desc: l => TR`치명타 확률 ${5 + l}%` },
    { id: 'critd', name: TR('치명타 피해'), icon: '💥', max: 30, cost: cst(20, 8), desc: l => TR`치명타 피해 ${200 + l * 5}%` },
    { id: 'gain', goldOnly: true, name: TR('충전 가속'), icon: '🔋', max: 30, cost: cst(20, 8), desc: l => TR`룬 게이지 충전 속도 +${l}%` },
    { id: 'boss', name: TR('거인 사냥'), icon: '🗡️', max: 30, cost: cst(20, 8), desc: l => TR`보스에게 주는 피해 +${l * 3}%` },
    { id: 'luck', goldOnly: true, name: TR('행운'), icon: '🍀', max: 10, cost: cst(25, 20), desc: l => TR`보급품·보너스 별·기사회생 확률 +${l * 10}%, 전투 골드 +${l * 2}%` },
    { id: 'charge', goldOnly: true, name: TR('시작 충전'), icon: '⚡', max: 2, cost: cst(400, 600), desc: l => TR`전투 시작 시 룬 충전 ${1 + l}회` },
    { id: 'hold', name: TR('시작 고정 횟수'), icon: '📌', max: 2, cost: cst(80, 120), desc: l => TR`전투 시작 시 고정 ${1 + l}회` },
  ];
  /** 전장(챕터): 스테이지 10개마다 규칙이 바뀐다 */
  const CH = [
    { name: TR('초원'), rule: TR('기본 전장'), bg: ['#161d31', '#1a2238'], ic: '👾', sp: 1, fast: 0, tank: 0, frost: 1, count: 1, add: 1, regen: 0, elite: false, boss: 'basic', bname: TR('뿔 대장') },
    { name: TR('동굴'), rule: TR('적이 15% 빠르고 박쥐가 많음'), bg: ['#1d1a2e', '#241f3a'], ic: '🕷️', xp: 0.87, sp: 1.15, fast: 0.2, tank: 0, frost: 1, count: 1, add: 1, regen: 0, elite: false, boss: 'queen', bname: TR('박쥐 여왕') },
    { name: TR('설원'), rule: TR('빙결 효과 절반, 튼튼한 적이 많음'), bg: ['#14252d', '#1a2e38'], ic: '⛄', sp: 1, fast: 0, tank: 0.12, frost: 0.5, count: 1, add: 1, regen: 0, elite: false, boss: 'giant', bname: TR('얼음 거인') },
    { name: TR('화산'), rule: TR('적이 더 많고 빠르며 보스가 졸개를 자주 부름'), bg: ['#2a1818', '#341e1e'], ic: '👺', xp: 0.83, sp: 1.08, fast: 0, tank: 0, frost: 1, count: 1.15, add: 0.6, regen: 0, elite: false, boss: 'lava', bname: TR('용암 군주') },
    { name: TR('심연'), rule: TR('적이 체력을 회복, 엘리트가 자주 등장'), bg: ['#1f142e', '#291a3c'], ic: '👻', xp: 0.80, sp: 1.05, fast: 0.1, tank: 0.05, frost: 1, count: 1.1, add: 0.8, regen: 0.015, elite: true, boss: 'shadow', bname: TR('그림자 군주') },
  ];
  const chOf = st => CH[Math.min(CH.length - 1, Math.floor((st - 1) / 10))];
  /** 스테이지 특징: 같은 전장 안에서도 스테이지마다 적 구성이 달라진다(5개가 돌아가며 나오고, 전장의 마지막 스테이지는 군주가 더 강하다) */
  const STMODS = [
    { name: TR('정예 출현'), desc: TR('엘리트가 자주 나와 특성을 더 많이 고름'), f: c => ({ elite: true }) },
    { name: TR('기본'), desc: '', f: c => ({}) },
    { name: TR('날쌘 적'), desc: TR('빠른 적이 많음'), f: c => ({ fast: c.fast + 0.15 }) },
    { name: TR('물량전'), desc: TR('적이 20% 많지만 체력은 12% 낮음'), f: c => ({ count: c.count * 1.2, hpK: 0.88 }) },
    { name: TR('중장갑'), desc: TR('튼튼한 적이 많고 수는 조금 적음'), f: c => ({ tank: c.tank + 0.1, count: c.count * 0.92 }) },
  ];
  const stMod = st => st < 10 && st % 5 === 0 ? STMODS[1] : st % 10 === 0 ? { name: TR('군주 강림'), desc: TR('엘리트가 자주 나오고 최종 보스 체력 +25%'), f: c => ({ elite: true, finK: 1.25 }) } : STMODS[st % 5];
  const PERKS = [
    { flag: 'holdPlus', icon: '📌', name: TR('고정 횟수 +1'), desc: TR('매 판 고정 횟수와 최대치 +1'), cost: 30000 },
    { flag: 'pickFour', icon: '🔱', name: TR('특성 4택'), desc: TR('특성을 4개 중에서 선택'), cost: 50000 },
  ];
  const PRODUCTS = [
    { id: 'remove_ads', icon: '🚫', name: TR('광고 없이 보상 받기 (영구)'), desc: TR('이어하기·골드 2배·선택지 바꾸기·광고 선물을 광고 없이 바로 받기'), price: '₩5,500', once: true },
    { id: 'starter_pack', icon: '🎒', name: TR('스타터 팩'), desc: TR('보석 1,200개 (1회 한정 · 같은 값의 꾸러미보다 200개 더)'), price: '₩3,300', once: true },
    { id: 'hold_plus', icon: '📌', name: TR('고정 횟수 +1'), desc: TR('매 판 고정 횟수와 최대치 +1 (영구). 업그레이드 화면에서 골드나 보석으로도 열 수 있어요'), price: '₩4,400', once: true },
    { id: 'pick_four', icon: '🔱', name: TR('특성 4택'), desc: TR('특성을 3개가 아닌 4개 중에서 선택 (영구). 업그레이드 화면에서 골드나 보석으로도 열 수 있어요'), price: '₩6,600', once: true },
    { id: 'gems_small', icon: '💎', name: TR('보석 주머니'), desc: TR('보석 300개'), price: '₩1,200', gems: 300 },
    { id: 'gems_medium', icon: '💎', name: TR('보석 꾸러미'), desc: TR('보석 1,000개'), price: '₩3,300', gems: 1000 },
    { id: 'gems_large', icon: '💎', name: TR('보석 금고'), desc: TR('보석 4,000개'), price: '₩11,000', gems: 4000 },
  ];

  // ═══════════════ 저장 ═══════════════
  const SAVE_KEY = 'rg_save_v1';
  function defSave() {
    return {
      gold: 0, gems: 0, dev: '', ts: 0, heroLv: {}, goldBoost: false, up: { atk: 0, wall: 0, crit: 0, critd: 0, gain: 0, boss: 0, luck: 0, charge: 0, hold: 0 }, stageMax: 1, stage: 1, best: {}, first: {}, trial: {}, dailyRun: { day: '', best: 0, got: false },
      noAds: false, starter: false, holdPlus: false, pickFour: false, daily: { day: '', login: false, boxes: 0 }, sound: true, music: true, tut: 0, runs: 0, auto: false, lastDay: 0, hero: 'apprentice', heroes: { apprentice: true },
    };
  }
  function load() {
    let d = defSave(), raw = null;
    try {
      raw = localStorage.getItem(SAVE_KEY);
      const s = JSON.parse(raw || '{}') || {};
      for (const k in d) {
        if (s[k] === undefined || s[k] === null) continue;
        if (d[k] !== null && typeof s[k] !== typeof d[k]) continue; // 종류가 다른 값(깨진 저장)은 받지 않는다
        if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) Object.assign(d[k], s[k]); else d[k] = s[k];
      }
      // 예전 저장: 플레이로 번 재화가 '보석'이었다 → 골드로 옮긴다
      if (s.gold === undefined && s.gems) { d.gold = s.gems; d.gems = 0; }
      // 예전 저장에 첫 클리어 기록이 없으면, 이미 깬 스테이지는 깬 것으로 채운다(보너스 중복·시련 잠김 방지)
      if (s.first === undefined && d.stageMax > 1) for (let st = 1; st < d.stageMax; st++) d.first[st] = 1;
    } catch (e) {
      // 저장이 깨졌으면 새로 시작하되, 원본은 따로 남겨 둔다(덮어써서 영영 잃지 않게)
      try { if (raw) localStorage.setItem(SAVE_KEY + '_broken', raw); } catch (e2) { /* 무시 */ }
      d = defSave();
    }
    // 숫자 정리: NaN·음수·소수·범위 밖 값이 들어오면 구매 검사가 뚫리거나 화면이 멈춘다
    const num = (v, min, max) => (typeof v === 'number' && isFinite(v)) ? Math.max(min, Math.min(max, Math.floor(v))) : min;
    d.gold = num(d.gold, 0, 1e12); d.gems = num(d.gems, 0, 1e9); d.runs = num(d.runs, 0, 1e9);
    d.stageMax = num(d.stageMax, 1, MAX_STAGE); d.stage = num(d.stage, 1, d.stageMax);
    UPS.forEach(u => { d.up[u.id] = num(d.up[u.id], 0, u.max); });
    return d;
  }
  /** 이 기기를 구분하는 이름(클라우드 기록이 이 기기에서 올린 것인지 알아보는 데만 쓴다) */
  const DEV = (() => { try { let d = localStorage.getItem('rg_dev'); if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('rg_dev', d); } return d; } catch (e) { return 'nodev'; } })();
  let cloudBlock = false; // 클라우드 기록으로 바꿔 끼우는 동안에는 저장하지 않는다
  function save() { if (SIM) return true; if (cloudBlock) return false; try { S.dev = DEV; S.ts = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); cloudPush(); return true; } catch (e) { return false; } }
  let S = load();

  // ═══════════════ 클라우드 저장 (구글 플레이 게임즈) ═══════════════
  // 상태: off(안 씀) · wait(확인 중) · on(계정에 저장 중) · out(로그인 안 됨) · err(내려받기 실패)
  let cloudState = 'off', cloudT = 0, cloudLast = 0, cloudAsk = null, cloudFail = false;
  const hasCloud = () => !!(window.Native && Native.cloudStart && Native.cloudSave);
  function cloudPush(now) {
    if (cloudState !== 'on' || !hasCloud()) return;
    clearTimeout(cloudT);
    const go = () => { cloudLast = Date.now(); S.dev = DEV; if (!S.ts) S.ts = Date.now(); try { Native.cloudSave(JSON.stringify(S), TR('스테이지 ') + S.stageMax); } catch (e) { /* 무시 */ } };
    if (now) go(); else cloudT = setTimeout(go, Math.max(1500, 20000 - (Date.now() - cloudLast))); // 너무 자주 올리지 않는다
  }
  function cloudSummary(c) {
    const when = c.ts ? new Date(c.ts).toLocaleString(I18N.locale, { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    return TR`스테이지 ${c.stageMax || 1} · 골드 ${fmt(c.gold || 0)} · 보석 ${fmt(c.gems || 0)} · 영웅 ${Object.keys(c.heroes || {}).length || 1}명` + (when ? TR`<br>마지막 저장: ${when}` : '');
  }
  /** 클라우드 기록을 이 기기에 덮어쓰고 게임을 다시 연다 */
  function cloudApply(c) {
    ['noAds', 'starter', 'holdPlus', 'pickFour'].forEach(k => { if (S[k]) c[k] = true; }); // 이 기기에서 확인된 영구 상품은 잃지 않는다
    try { localStorage.setItem('rg_cloud_ts', String(c.ts || 0)); c.dev = DEV; localStorage.setItem(SAVE_KEY, JSON.stringify(c)); } catch (e) { toast(TR('기기 저장 공간이 부족해 불러오지 못했어요')); return; }
    cloudBlock = true; location.reload();
  }
  function cloudMaybeAsk() {
    if (!cloudAsk || screen !== 'home' || modalOpen) return;
    const c = cloudAsk;
    modal(TR`<h2>저장된 기록이 있어요</h2><div class="help"><p>구글 계정에 저장된 기록과 이 기기의 기록이 달라요. 어느 쪽으로 이어서 할지 골라 주세요. 고르지 않은 쪽 기록은 사라져요.</p>
      <p><b>구글 계정에 저장된 기록</b><br>${cloudSummary(c)}</p><p><b>이 기기의 기록</b><br>${cloudSummary(S)}</p></div>
      <button class="big gold" data-a="cloud">계정 기록으로 이어하기</button><button class="big" data-a="local">이 기기 기록으로 이어하기</button>`, {
      cloud: () => { cloudAsk = null; closeModal(); cloudApply(c); },
      local: () => { cloudAsk = null; closeModal(); cloudState = 'on'; cloudPush(true); toast(TR('이 기기 기록을 계정에 저장했어요')); },
    }, null);
  }
  window.onCloud = function (state, json) {
    if (state === 'off') { cloudState = 'off'; return; }
    if (state === 'out') { cloudState = 'out'; refreshOpen(); return; }
    if (state === 'saved') { cloudFail = false; return; }
    if (state === 'error') { if (cloudState === 'on') cloudFail = true; else cloudState = 'err'; return; }
    if (state !== 'loaded') return;
    let c = null;
    try { c = json ? JSON.parse(json) : null; } catch (e) { c = null; }
    if (!c || typeof c !== 'object' || typeof c.stageMax !== 'number') { cloudState = 'on'; cloudPush(true); refreshOpen(); return; } // 계정에 기록이 없다 → 지금 기록을 올린다
    let adopted = '';
    try { adopted = localStorage.getItem('rg_cloud_ts') || ''; } catch (e) { /* 무시 */ }
    if (c.dev === DEV || (adopted && adopted === String(c.ts || 0))) { cloudState = 'on'; cloudPush(true); refreshOpen(); return; } // 이 기기에서 올린(또는 이미 받아 온) 기록
    const fresh = S.runs === 0 && S.stageMax === 1 && !S.gold && !S.gems; // 방금 깐 앱
    if (fresh) { cloudApply(c); return; }
    cloudAsk = c; cloudMaybeAsk();
  };
  function cloudNote() {
    if (cloudState === 'on') return TR('보석과 기록은 구글 플레이 게임즈 계정에 자동으로 저장돼요. 앱을 다시 깔거나 기기를 바꿔도 같은 계정이면 이어서 할 수 있어요.') + (cloudFail ? TR(' (지금은 인터넷이 끊겨 올리지 못했어요. 연결되면 다시 올려요.)') : '');
    if (cloudState === 'out') return TR('지금은 보석과 기록이 이 기기에만 저장돼요(앱을 지우면 사라져요). 구글 플레이 게임즈에 로그인하면 계정에 저장돼요.');
    if (cloudState === 'err' || cloudState === 'wait') return TR('구글 계정의 기록을 확인하지 못했어요. 지금은 이 기기에만 저장되고, 연결되면 계정에도 저장돼요.');
    return TR('보석과 기록은 이 기기에만 저장돼요(앱을 지우면 사라져요).');
  }

  // ═══════════════ 소리·진동 ═══════════════
  // 소리는 전부 코드로 만든다(음원 파일 없음). 사인·삼각파와 종소리, 걸러 낸 노이즈, 메아리로 마법 분위기를 낸다.
  // 효과음은 sfxBus, 음악은 musBus로 모아 80Hz 하이패스 → 컴프레서 → 전체 음량으로 나간다.
  let AC = null, master = null, sfxBus = null, musBus = null, echoIn = null, noiseBuf = null, appHidden = false;
  const VOL = 1.2, MUS_VOL = 0.9, MAX_SFX = 12; // VOL: 전체 음량, MUS_VOL: 음악만, MAX_SFX: 효과음 동시 발음 수
  const vList = [], lastSnd = {};
  function audio() {
    if (!AC) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      AC = new Ctor();
      const out = AC.createGain(); out.gain.value = VOL; out.connect(AC.destination);
      master = AC.createDynamicsCompressor();
      master.threshold.value = -12; master.knee.value = 10; master.ratio.value = 4; master.attack.value = 0.005; master.release.value = 0.15;
      master.connect(out);
      const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 80; hp.connect(master); // 안 들리는 초저음이 컴프레서를 누르지 않게
      sfxBus = AC.createGain(); sfxBus.connect(hp);
      musBus = AC.createGain(); musBus.gain.value = MUS_VOL; musBus.connect(hp);
      // 메아리: 지연 0.21초, 되먹임 0.3, 2.6kHz 위는 깎는다
      echoIn = AC.createGain();
      const dl = AC.createDelay(0.5), fb = AC.createGain(), lp = AC.createBiquadFilter();
      dl.delayTime.value = 0.21; fb.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2600;
      echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(hp);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    // 앱이 내려가 있는 동안에는 깨우지 않는다(배경에서 소리가 나지 않게)
    if (AC.state === 'suspended' && !appHidden && AC.resume) { const p = AC.resume(); if (p && p.catch) p.catch(function () {}); }
    return AC;
  }
  function audioHide() { appHidden = true; MUSIC.t = 0; if (AC && AC.state === 'running' && AC.suspend) AC.suspend(); }
  function audioShow() { appHidden = false; if (AC) audio(); }
  /** 동시 발음 수 제한: 시각 t에 울리고 있을 소리가 한도를 넘으면 새 소리를 버린다 (pr: 중요한 소리는 4개 더) */
  function claim(t, end, pr) {
    const now = AC.currentTime; let n = 0;
    for (let i = vList.length - 1; i >= 0; i--) { const e = vList[i]; if (e[1] <= now) vList.splice(i, 1); else if (e[0] <= t && e[1] > t) n++; }
    if (n >= (pr ? MAX_SFX + 4 : MAX_SFX)) return false;
    vList.push([t, end]); return true;
  }
  /** 같은 이름의 소리는 ms 안에 다시 내지 않는다 */
  function every(name, ms) { const n = performance.now(); if (n - (lastSnd[name] || 0) < ms) return false; lastSnd[name] = n; return true; }
  function autoFree(src, nodes) { src.onended = function () { for (let i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) { /* 무시 */ } } }; }
  /** 음 하나. o: { a 어택(초), to 끝 주파수, lp 저역 필터(Hz), send 메아리 양 } */
  function voice(bus, t, f, d, type, v, o) {
    const osc = AC.createOscillator(), g = AC.createGain(), a = Math.min(o.a || 0.005, d * 0.5), nodes = [g];
    osc.type = type || 'triangle'; osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    if (o.lp) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; osc.connect(fl); fl.connect(g); nodes.push(fl); } else osc.connect(g);
    g.connect(bus);
    if (o.send) { const sg = AC.createGain(); sg.gain.value = o.send; g.connect(sg); sg.connect(echoIn); nodes.push(sg); }
    osc.start(t); osc.stop(t + d + 0.03); autoFree(osc, nodes);
  }
  /** 노이즈 한 덩이: 터지는 소리·부딪는 소리의 몸통. o: { type 필터 종류, to 끝 주파수, a 어택 } */
  function nvoice(bus, t, d, v, freq, q, o) {
    const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(), a = Math.min(o.a || 0.003, d * 0.5);
    s.buffer = noiseBuf; s.loop = true;
    fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(freq, t); fl.frequency.exponentialRampToValueAtTime(Math.max(60, o.to || freq * 0.3), t + d); fl.Q.value = q || 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(bus);
    s.start(t, Math.random() * 0.5); s.stop(t + d + 0.03); autoFree(s, [fl, g]);
  }
  /** 효과음용 음. dl: 지금부터 몇 초 뒤(연속음은 setTimeout 대신 이걸로 예약), o: voice 옵션 + pr(중요한 소리) */
  function beep(f, d, type, v, slide, dl, o) {
    if (SIM || !S.sound) return;
    try {
      const A = audio(); if (!A) return;
      o = o || {}; const t = A.currentTime + (dl || 0);
      if (!claim(t, t + d, o.pr)) return;
      voice(sfxBus, t, f, d, type, v || 0.05, { a: o.a, lp: o.lp, send: o.send, to: slide ? Math.max(40, f + slide) : 0 });
    } catch (e) { /* 소리 없이 진행 */ }
  }
  function noise(d, v, freq, q, dl, o) {
    if (SIM || !S.sound) return;
    try {
      const A = audio(); if (!A) return;
      o = o || {}; const t = A.currentTime + (dl || 0);
      if (!claim(t, t + d, o.pr)) return;
      nvoice(sfxBus, t, d, v, freq, q, o);
    } catch (e) { /* 소리 없이 진행 */ }
  }
  /** 수정 종소리: 사인 + 2.76배 부분음(짧게) + 메아리 */
  function bell(f, d, v, dl, send) {
    beep(f, d, 'sine', v, 0, dl, { a: 0.003, send: send == null ? 0.35 : send });
    beep(f * 2.76, d * 0.45, 'sine', v * 0.28, 0, dl, { a: 0.002 });
  }
  /** 큰 효과음이 날 때 음악만 잠깐 줄인다 */
  function duck(depth, hold) {
    if (SIM || !AC || !musBus || !S.sound || !S.music) return;
    try { const t = AC.currentTime; musBus.gain.cancelScheduledValues(t); musBus.gain.setTargetAtTime(MUS_VOL * depth, t, 0.03); musBus.gain.setTargetAtTime(MUS_VOL, t + hold, 0.3); } catch (e) { /* 무시 */ }
  }

  // ───── 전장별 음악 설정 (CH와 같은 순서: 초원/동굴/설원/화산/심연) ─────
  // key: 으뜸음(Hz), maj: 장조 여부, A/B: 코드 진행 [으뜸음에서 반음 수, 장3화음이면 1], X: 보스전 진행
  // arps: 8분음표 8칸, 코드 구성음 번호(0 근음, 1 3음, 2 5음, 3 옥타브, 4 옥타브+3음, 5 옥타브+5음), -1은 쉼
  // pc: 타악 8칸 (k 낮은 북, o 작은 북, t 가벼운 쉭, . 쉼)
  const TH = [
    // 초원: D장조 100BPM. D–Bm–G–A, 밝고 느긋한 삼각파
    { bpm: 100, key: 146.83, maj: 1, aw: 'triangle', av: 0.03, A: [[0, 1], [9, 0], [5, 1], [7, 1]], B: [[5, 1], [7, 1], [9, 0], [7, 1]], X: [[9, 0], [5, 1], [9, 0], [4, 1]], arps: [[0, 2, 3, 2, 4, 2, 3, 2], [3, -1, 2, 3, -1, 4, 3, 2]], pc: 'k.t.o.t.', mel: 0.6 },
    // 동굴: E단조 92BPM. Em–C–Am–Bm, 드문드문한 사인 물방울 + 긴 메아리
    { bpm: 92, key: 164.81, maj: 0, aw: 'sine', av: 0.035, echo: 0.6, A: [[0, 0], [8, 1], [5, 0], [7, 0]], B: [[5, 0], [0, 0], [8, 1], [10, 1]], X: [[0, 0], [1, 1], [0, 0], [7, 1]], arps: [[0, -1, 2, -1, 3, -1, 2, -1], [3, -1, -1, 2, -1, 1, -1, -1]], pc: '....o...', mel: 0.4 },
    // 설원: F#단조 88BPM. F#m–D–A–E, 두 옥타브 위 사인 종
    { bpm: 88, key: 185.0, maj: 0, aw: 'sine', av: 0.028, ao: 4, echo: 0.5, A: [[0, 0], [8, 1], [3, 1], [10, 1]], B: [[8, 1], [10, 1], [0, 0], [0, 0]], X: [[0, 0], [8, 1], [0, 0], [7, 1]], arps: [[3, 2, 1, 2, 3, 4, 3, 2], [5, -1, 3, -1, 4, -1, 2, -1]], pc: 't...t.t.', mel: 0.5 },
    // 화산: D단조 120BPM. Dm–B♭–Gm–A / Dm–C–B♭–A, 걸러 낸 톱니파와 북
    { bpm: 120, key: 146.83, maj: 0, aw: 'sawtooth', alp: 1400, av: 0.02, A: [[0, 0], [8, 1], [5, 0], [7, 1]], B: [[0, 0], [10, 1], [8, 1], [7, 1]], X: [[0, 0], [0, 0], [1, 1], [7, 1]], arps: [[0, 0, 3, 0, 2, 0, 3, 2], [0, 3, 2, 3, 0, 3, 4, 3]], pc: 'k.tkk.t.', mel: 0.3 },
    // 심연: C단조(프리지아) 84BPM. Cm–D♭–Cm–B♭m, 빈 공간이 많고 메아리가 깊다
    { bpm: 84, key: 130.81, maj: 0, aw: 'triangle', av: 0.028, echo: 0.7, A: [[0, 0], [1, 1], [0, 0], [10, 0]], B: [[5, 0], [1, 1], [0, 0], [7, 1]], X: [[0, 0], [6, 1], [0, 0], [1, 1]], arps: [[0, -1, -1, 3, -1, 1, -1, -1], [4, -1, 3, -1, -1, -1, 1, -1]], pc: 'o.......', mel: 0.5 },
  ];
  /** 효과음이 음악과 어울리도록 지금 전장의 조성에서 음을 고른다 (b: 370~590Hz 근음). 전투 밖(R 없음)에서는 초원 조성 */
  function sKey() {
    const th = (R && TH[R.chi]) || TH[0]; let b = th.key * 4; if (b > 620) b /= 2;
    return { b: b, pent: th.maj ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10], tri: th.maj ? [0, 2, 3, 5, 7, 8, 10] : [0, 1, 3, 5, 6, 8, 10] }; // tri: 5음계 안에서 화음 구성음의 번호
  }
  function pentHz(k, i) { return k.b * Math.pow(2, (Math.floor(i / 5) * 12 + k.pent[i % 5]) / 12); }
  let killStreak = 0, lastKillT = 0;
  const sfx = {
    // 단추: 사인 480→340Hz 50ms + 2.6kHz 노이즈 20ms
    click: () => { beep(480, 0.05, 'sine', 0.06, -140); noise(0.02, 0.02, 2600, 1); },
    // 발사: 사인 1150Hz(±5% 무작위)→730Hz, 45ms. 120ms에 한 번만(귀가 피곤하지 않게 아주 작게)
    shot: () => { if (!every('shot', 120)) return; beep(1150 * (0.95 + Math.random() * 0.1), 0.045, 'sine', 0.016, -420); },
    // 타격(지금은 부르는 곳 없음): 1.8kHz 노이즈 30ms
    hit: () => { if (!every('hit', 90)) return; noise(0.03, 0.018, 1800, 1.5); },
    // 처치: 연속으로 잡을수록 전장 조성의 5음계를 한 칸씩 오른다(두 옥타브 뒤에는 한 옥타브 아래에서 다시)
    kill: () => {
      const n = performance.now(); if (n - lastKillT < 65) return;
      killStreak = n - lastKillT < 500 ? (killStreak >= 10 ? 5 : killStreak + 1) : 0; lastKillT = n;
      const k = sKey(), f = pentHz(k, killStreak);
      beep(f, 0.1, 'triangle', 0.04, 0, 0, { a: 0.003, send: 0.15 });
      noise(0.045, 0.028, 2200, 1.2);
      if (killStreak === 5 || killStreak === 10) bell(f * 2, 0.3, 0.025, 0.03);
    },
    // 폭발: 저역 노이즈 1400→120Hz 0.45초 + 사인 170→55Hz 0.3초 + 파편 3.2kHz 90ms
    boom: () => { if (!every('boom', 120)) return; noise(0.45, 0.2, 1400, 0.7, 0, { type: 'lowpass', to: 120, pr: 1 }); beep(170, 0.3, 'sine', 0.17, -115, 0, { pr: 1 }); noise(0.09, 0.04, 3200, 1.5, 0.04); duck(0.6, 0.25); },
    // 빙결: 종 2093·2794Hz + 고역 노이즈 6k→3kHz 0.16초
    frost: () => { if (!every('frost', 250)) return; bell(2093, 0.28, 0.03); bell(2794, 0.22, 0.022, 0.05); noise(0.16, 0.025, 6000, 0.9, 0, { type: 'highpass', to: 3000 }); },
    // 수정탑 발사: 사인 1760→2350Hz로 올라가는 70ms + 메아리 (마법탄은 내려가고 이건 올라가서 구분된다)
    turret: () => { if (!every('turret', 170)) return; beep(1760, 0.07, 'sine', 0.013, 590, 0, { send: 0.3 }); },
    // 각인 시작: 노이즈 350→2200Hz로 올라가는 바람 0.32초 + 사인 196→392Hz
    spin: () => { noise(0.32, 0.05, 350, 1, 0, { to: 2200, a: 0.08 }); beep(196, 0.3, 'sine', 0.035, 196, 0, { a: 0.05 }); },
    // 룬석이 도는 동안: 돌 긁는 노이즈 500~1000Hz 50ms + 삼각파 170~200Hz 30ms. 화면 주사율과 상관없이 85ms에 한 번
    carve: () => { if (!every('carve', 85)) return; noise(0.05, 0.03, 500 + Math.random() * 500, 3, 0, { to: 400 }); beep(170 + Math.random() * 30, 0.03, 'triangle', 0.018); },
    // 룬석 멈춤: 돌에 '턱' 찍히는 소리 + 종. 세 칸이 근음·3음·5음으로 화음을 쌓는다
    stop: i => { const k = sKey(); noise(0.08, 0.1, 900, 0.7, 0, { type: 'lowpass', to: 200 }); beep(165, 0.1, 'sine', 0.09, -60); bell(pentHz(k, k.tri[Math.max(0, Math.min(2, i | 0))]), 0.3, 0.045, 0.01); },
    // 마지막 룬이 뜸을 들일 때: 5음계 종 다섯 개가 120ms 간격으로 점점 커지며 올라간다
    tease: () => { const k = sKey(); for (let i = 0; i < 5; i++) bell(pentHz(k, 3 + i), 0.16, 0.018 + i * 0.005, i * 0.12, 0.2); },
    // 보스 예고(길 바꾸기): 낮은 뿔피리 두 번 (톱니파 233→220Hz, 700Hz 저역 필터)
    warn: () => { beep(233, 0.22, 'sawtooth', 0.05, -13, 0, { lp: 700, a: 0.02 }); beep(233, 0.3, 'sawtooth', 0.05, -13, 0.26, { lp: 700, a: 0.02 }); },
    // 다 다름: 종 한 음, 부드럽게
    single: () => { bell(pentHz(sKey(), 3), 0.35, 0.04); },
    // 더블: 근음+5음, 0.1초 뒤 옥타브+3음 (화음)
    pair: () => { const k = sKey(); bell(pentHz(k, k.tri[0]), 0.3, 0.05); bell(pentHz(k, k.tri[2]), 0.3, 0.04); bell(pentHz(k, k.tri[3]), 0.5, 0.05, 0.1); bell(pentHz(k, k.tri[4]), 0.5, 0.04, 0.1); },
    // 트리플: 화음 7음 상승 아르페지오(70ms 간격) + 사인 110→220Hz 솟구침 + 반짝임(2.4~5kHz 사인 8개)
    triple: () => {
      const k = sKey();
      for (let i = 0; i < 7; i++) beep(pentHz(k, k.tri[i]), 0.32, 'triangle', 0.06, 0, i * 0.07, { send: 0.4, pr: 1 });
      beep(110, 0.5, 'sine', 0.08, 110, 0, { a: 0.1, pr: 1 });
      for (let i = 0; i < 8; i++) beep(2400 + Math.random() * 2600, 0.07, 'sine', 0.014, 0, 0.45 + i * 0.07 + Math.random() * 0.04, { send: 0.5 });
      duck(0.4, 0.9);
    },
    // 충전: 사인 523 → 784Hz 두 음
    charge: () => { if (!every('charge', 150)) return; beep(523, 0.09, 'sine', 0.05); beep(784, 0.16, 'sine', 0.05, 0, 0.07, { send: 0.3 }); },
    // 안 됨: 낮은 삼각파 두 번
    deny: () => { beep(196, 0.09, 'triangle', 0.06, -40); beep(175, 0.12, 'triangle', 0.06, -40, 0.11); },
    // 문 피격: 나무 '쿵'(저역 노이즈 700→150Hz + 사인 210→80Hz) + 갈라지는 소리. 여러 마리가 한꺼번에 닿아도 180ms에 한 번
    hurt: () => { if (!every('hurt', 180)) return; noise(0.2, 0.17, 700, 0.7, 0, { type: 'lowpass', to: 150, pr: 1 }); beep(210, 0.22, 'sine', 0.15, -130, 0, { pr: 1 }); noise(0.04, 0.05, 2200, 2, 0.01); },
    // 문 파괴 직전: 392+415Hz(부딪히는 반음) 세 번. 5초에 한 번 (계속되는 긴장은 음악의 심장 박동이 맡는다)
    danger: () => { if (!every('danger', 5000)) return; for (let i = 0; i < 3; i++) { beep(392, 0.13, 'triangle', 0.05, 0, i * 0.19, { pr: 1 }); beep(415.3, 0.13, 'triangle', 0.04, 0, i * 0.19, { pr: 1 }); } },
    // 보스 등장: 뿔피리(톱니파 147+220Hz, 1.2초) + 북 두 번(사인 180→60Hz) + 밀려오는 저역 노이즈
    boss: () => {
      beep(146.8, 1.2, 'sawtooth', 0.07, -8, 0, { lp: 650, a: 0.09, pr: 1 }); beep(220, 1.2, 'sawtooth', 0.05, -12, 0, { lp: 650, a: 0.09, pr: 1 });
      beep(180, 0.3, 'sine', 0.18, -120, 0, { pr: 1 }); beep(180, 0.35, 'sine', 0.18, -120, 0.38, { pr: 1 });
      noise(0.9, 0.05, 300, 0.6, 0, { type: 'lowpass', to: 900, a: 0.4 }); duck(0.35, 1.2);
    },
    // 약점 노출: 종 1568·2093Hz + 유리 깨지는 고역 노이즈
    weak: () => { bell(1568, 0.3, 0.04); bell(2093, 0.3, 0.035, 0.06); noise(0.12, 0.04, 5000, 1, 0, { type: 'highpass', to: 2500 }); },
    // 보스 처치: 큰 폭발 0.8초 + 금관풍 3음 상승 + 반짝임
    bossDown: () => {
      const k = sKey();
      noise(0.8, 0.22, 1600, 0.6, 0, { type: 'lowpass', to: 90, pr: 1 }); beep(200, 0.6, 'sine', 0.18, -150, 0, { pr: 1 });
      [0, 2, 3].forEach((ti, i) => beep(pentHz(k, k.tri[ti]) / 2, i === 2 ? 0.7 : 0.2, 'sawtooth', 0.05, 0, 0.25 + i * 0.14, { lp: 1800, a: 0.015, send: 0.3, pr: 1 }));
      for (let i = 0; i < 6; i++) beep(2200 + Math.random() * 2400, 0.08, 'sine', 0.014, 0, 0.6 + i * 0.09, { send: 0.5 });
      duck(0.35, 1.2);
    },
    // 보급품: 사인 700→1100Hz + 종 1397Hz
    drop: () => { beep(700, 0.1, 'sine', 0.05, 400); bell(1397, 0.25, 0.03, 0.08); },
    // 재화 획득: 종 두 음(완전5도), 70ms 간격
    gem: () => { bell(1318.5, 0.25, 0.04); bell(1975.5, 0.4, 0.035, 0.07); },
    // 구매 성공: 삼각파 도·미·솔 + 종 1047Hz
    buy: () => { [523.3, 659.3, 784].forEach((f, i) => beep(f, 0.14, 'triangle', 0.05, 0, i * 0.07, { send: 0.2 })); bell(1046.5, 0.5, 0.045, 0.21); },
    // 승리: 장화음 4음 상승 → 화음 1.1초 유지 + 베이스 + 반짝임. 단조 전장에서도 장조로 끝낸다
    win: () => {
      const k = { b: sKey().b, pent: [0, 2, 4, 7, 9] }, T = [0, 2, 3, 5, 7, 8];
      [0, 1, 2, 3].forEach(i => beep(pentHz(k, T[i]), 0.2, 'triangle', 0.07, 0, i * 0.13, { send: 0.3, pr: 1 }));
      [3, 4, 5].forEach(i => beep(pentHz(k, T[i]), 1.1, 'triangle', 0.05, 0, 0.56, { a: 0.02, send: 0.4, pr: 1 }));
      beep(k.b / 2, 1.1, 'sawtooth', 0.04, 0, 0.56, { lp: 900, a: 0.03, pr: 1 });
      for (let i = 0; i < 6; i++) beep(2600 + Math.random() * 2400, 0.07, 'sine', 0.013, 0, 0.7 + i * 0.1, { send: 0.5 });
    },
    // 패배: 삼각파 솔·미·도 하강(240ms 간격) → 낮은 솔 1.1초
    lose: () => {
      [392, 329.6, 261.6].forEach((f, i) => beep(f, 0.45, 'triangle', 0.06, -8, i * 0.24, { lp: 900, a: 0.02, send: 0.3, pr: 1 }));
      beep(196, 1.1, 'triangle', 0.07, -10, 0.72, { lp: 700, a: 0.03, send: 0.3, pr: 1 }); beep(98, 1.1, 'sine', 0.08, 0, 0.72, { a: 0.05, pr: 1 });
    },
  };
  // ───── 배경 음악: 음원 파일 없이 코드로 연주한다 ─────
  // 전장마다 조성·빠르기·음색이 다르다(TH). 4마디가 한 악구, 악구 8개(A A B A × 2)가 한 바퀴이고 악구마다 악기 수가 달라진다.
  // 보스 웨이브에서는 빨라지고 코드 진행·베이스·북이 바뀐다. 문이 위험하면 심장 박동이 깔린다.
  const MUSIC = { on: false, t: 0, step: 0, id: 0, seed: 1, mel: 2, vol: -1 };
  function mrand() { MUSIC.seed = (MUSIC.seed * 16807) % 2147483647; return MUSIC.seed / 2147483647; } // 게임 난수(rnd)와 섞이지 않게 따로 쓴다
  function mnote(f, t, d, type, v, o) { voice(musBus, t, f, d, type, v, o || {}); }
  function mdrum(t, c, v) {
    if (c === 'k') mnote(165, t, 0.14, 'sine', 0.11 * v, { to: 60, a: 0.002 });        // 낮은 북: 사인 165→60Hz
    else if (c === 'o') mnote(235, t, 0.18, 'sine', 0.07 * v, { to: 120, a: 0.002 });  // 작은 북: 사인 235→120Hz
    else nvoice(musBus, t, 0.035, 0.02 * v, 6500, 1, { type: 'highpass', to: 5000 });  // 쉭: 고역 노이즈 35ms
  }
  /** 8분음표 한 칸을 예약한다. last: 최종 보스(반음 올림) */
  function musicStep(th, step, t, spb, boss, last) {
    const s = step % 8, bar = Math.floor(step / 8), ph = Math.floor(bar / 4) % 8;
    const prog = boss ? th.X : (ph % 4 === 2 ? th.B : th.A), ch = prog[bar % 4];
    const base = th.key * (last ? 1.05946 : 1), rs = ch[0] > 6 ? ch[0] - 12 : ch[0], third = ch[1] ? 4 : 3;
    const tones = [0, third, 7, 12, 12 + third, 19], hz = n => base * Math.pow(2, (rs + n) / 12);
    const hum = () => 0.85 + mrand() * 0.3, echo = th.echo || 0.35;
    // 1) 패드: 화음 3음을 한 마디 동안 (보스전에는 뺀다)
    if (!boss && s === 0) for (let i = 0; i < 3; i++) mnote(hz(tones[i] + 12), t, spb * 8, i === 1 ? 'sine' : 'triangle', 0.017, { a: spb * 1.5 });
    // 2) 베이스: 걸러 낸 톱니파(휴대폰 스피커에서도 들리게). 보스전은 8분음표로 근음·옥타브를 번갈아 달린다
    if (boss) mnote(hz(s % 2 ? 12 : 0), t, spb * 0.9, 'sawtooth', 0.045, { lp: 520, a: 0.008 });
    else if (ph !== 0) { if (s === 0) mnote(hz(0), t, spb * 3.5, 'sawtooth', 0.05, { lp: 450, a: 0.015 }); else if (s === 5) mnote(hz(mrand() < 0.5 ? 7 : 0), t, spb * 2, 'sawtooth', 0.04, { lp: 450, a: 0.015 }); }
    // 3) 아르페지오: 두 마디마다 무늬를 바꾸고, 열에 한 번쯤 쉬고, 세기를 조금씩 다르게
    if (boss || ph !== 4) {
      const pat = th.arps[(Math.floor(bar / 2) + ph) % th.arps.length], n = pat[s];
      if (n >= 0 && (s === 0 || mrand() > 0.12)) mnote(hz(tones[n]) * (th.ao || 2) * (boss && s % 4 === 2 ? 2 : 1), t, spb * 1.7, th.aw, th.av * hum() * (s % 4 === 0 ? 1.25 : 1), { a: 0.006, lp: th.alp, send: echo });
    }
    // 4) 가락: 5음계 위를 무작위로 걷는다. 일부 악구에서만
    if (!boss && (ph === 3 || ph === 6 || ph === 7) && (s === 0 || s === 3 || s === 6) && mrand() < th.mel + 0.3) {
      MUSIC.mel = Math.max(0, Math.min(9, MUSIC.mel + Math.floor(mrand() * 5) - 2));
      const pent = th.maj ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10];
      mnote(base * (base > 170 ? 2 : 4) * Math.pow(2, (Math.floor(MUSIC.mel / 5) * 12 + pent[MUSIC.mel % 5]) / 12), t, spb * 2.6, 'sine', 0.03 * hum(), { a: 0.02, send: echo + 0.1 });
    }
    // 5) 타악: 셋째 악구부터. 보스전은 처음부터 촘촘하게
    if (boss || ph >= 2) { const c = (boss ? 'k.tkk.tk' : th.pc).charAt(s); if (c !== '.') mdrum(t, c, boss ? 1.2 : 1); }
    // 6) 보스전 화음 찌르기: 마디 첫 박. 넷째 마디는 증4도로 긴장
    if (boss && s === 0) { mnote(hz(12), t, spb * 1.5, 'sawtooth', 0.022, { lp: 1500, a: 0.01 }); mnote(hz(bar % 4 === 3 ? 18 : 19), t, spb * 1.5, 'sawtooth', 0.018, { lp: 1500, a: 0.01 }); }
    // 7) 문이 위험하면 심장 박동(쿵-쿵)
    if (R && R.maxHp > 0 && R.hp <= Math.max(1, R.maxHp * 0.25) && (s === 0 || s === 1)) mdrum(t, 'o', s ? 0.9 : 1.3);
  }
  function musicTick() {
    if (!AC || SIM) return;
    try {
      const want = S.music ? MUS_VOL : 0; // 음악 켜기·끄기를 0.1초 안에 반영 (이미 예약된 음도 함께 줄어든다)
      if (want !== MUSIC.vol) { MUSIC.vol = want; musBus.gain.cancelScheduledValues(AC.currentTime); musBus.gain.setTargetAtTime(want, AC.currentTime, 0.04); }
      if (!MUSIC.on || !S.music || appHidden) return;
      if (!R || R.over || screen !== 'game') { MUSIC.t = 0; return; }
      if (AC.state !== 'running') { audio(); MUSIC.t = 0; return; } // 복귀 뒤 효과음이 없어도 스스로 깨어난다
      const now = AC.currentTime;
      if (MUSIC.t < now) MUSIC.t = now + 0.08; // 밀렸으면 건너뛴다(몰아서 재생하지 않음)
      const th = TH[R.chi] || TH[0], boss = isBossWave(R.wave), spb = 60 / (th.bpm * (boss ? 1.16 : 1)) / 2;
      let guard = 0;
      while (MUSIC.t < now + 0.35 && guard++ < 8) { musicStep(th, MUSIC.step, MUSIC.t, spb, boss, boss && R.wave >= WAVES); MUSIC.step++; MUSIC.t += spb; }
    } catch (e) { /* 음악 없이 진행 */ }
  }
  function musicStart() {
    if (SIM) return;
    audio(); MUSIC.on = true; MUSIC.t = 0; MUSIC.step = 0; MUSIC.mel = 2; MUSIC.seed = (Date.now() % 2147483646) + 1;
    if (!MUSIC.id) MUSIC.id = setInterval(musicTick, 100);
  }
  function haptic(ms) { if (!SIM && window.Native && Native.haptic) { try { Native.haptic(ms); } catch (e) { /* 무시 */ } } }

  // ═══════════════ 전투 상태 ═══════════════
  let R = null;
  const stageHp = st => Math.pow(B.stage, st - 1);
  /** 한 판의 보석 보상 (첫 클리어 보너스 제외) */
  const goldMul = () => (1 + 0.02 * S.up.luck) * (S.goldBoost ? 1.3 : 1); // 행운 업그레이드와 골드 부스터
  const gemsFor = (st, cleared, won) => Math.floor((Math.floor(cleared * 1.5 * (1 + 0.1 * (st - 1))) + (won ? 20 + 4 * st : 0)) * goldMul());
  window.__gemsFor = gemsFor;

  function newRun(stage, trial) {
    trial = trial || 0;
    R = {
      stage, wave: 0, waveEl: 0, spawnQ: [], enemies: [], bullets: [], fx: [],
      hero: { x: FW / 2, tx: FW / 2, cd: 0.2, moved: 0 }, tur: [0, 0, 0], turCd: [0, 0, 0],
      lv: {}, weights: {}, hp: 1, maxHp: 1, gate: [0, 0, 0], gateMax: B.wall + S.up.wall, bossPush: false, hurtLane: -1,
      gauge: 0, earned: 0, charges: Math.min(MAX_CHARGE, 1 + S.up.charge), spins: 0, pity: 0, pityMax: 4,
      reels: ['dmg', 'rate', 'multi'], held: [false, false, false], holds: 1 + S.up.hold + (S.holdPlus ? 1 : 0), holdMax: 3 + (S.holdPlus ? 1 : 0), holdsUsed: 0, spin: null,
      relics: [], m: { all: 1 + S.up.atk * 0.04, crit: 0.05 + S.up.crit * 0.01, critDmg: 2 + (S.up.critd || 0) * 0.05, luck: 1 + S.up.luck * 0.1, gain: 1 + S.up.gain * 0.01, boss: 1 + S.up.boss * 0.03, pairBonus: 0 },
      trial, hpMul: stageHp(stage) * (1 + 0.3 * trial), over: false, win: false, revived: false, kills: 0, time: 0, shake: 0, nextId: 1, hurtT: 0,
      picks: [], evos: [], siegeT: 5, oc: 0, saved: false, slowT: 0, freeze: 0, bonus: false, bonusT: 0, chained: false, pendingRelic: false, rerolled: false, god: false,
    };
    ORDER.forEach(s => { R.lv[s] = 0; R.weights[s] = 3; });
    R.hero.id = S.heroes[S.hero] ? S.hero : 'apprentice'; R.nukeMul = 1;
    R.need = B.need0; R.ch = chOf(stage); R.chi = CH.indexOf(R.ch);
    R.stMod = stMod(stage); R.ch = Object.assign({}, R.ch, R.stMod.f(R.ch)); // 스테이지 특징을 전장 규칙 위에 덧씌운다
    if (R.ch.hpK) R.hpMul *= R.ch.hpK;
    R.gate = [R.gateMax, R.gateMax, R.gateMax]; syncHp();
    R.wildP = WILD_P; R.daily = null;
    heroOf(R.hero.id).apply(); // 영웅의 특성 적용
    R.m.all *= 1 + 0.05 * (heroLv(R.hero.id) - 1); // 영웅 레벨: 레벨마다 피해 +5%
    for (let i = 0; i < 3; i++) if (!R.weights[R.reels[i]]) R.reels[i] = Object.keys(R.weights)[i]; // 이 영웅에게 없는 룬은 처음 화면에서도 뺀다
    startWave(1);
  }

  /** 화면 위 체력 표시와 패배 판정은 가장 약한 문을 기준으로 한다 */
  function syncHp() { R.hp = Math.min(R.gate[0], R.gate[1], R.gate[2]); R.maxHp = R.gateMax; }
  function waveHp(n) { return B.hp0 * Math.pow(1 + B.lin * (n - 1), B.pow) * Math.pow(B.growth, n - 1) * Math.pow(R.hpMul, 0.5 + 0.5 * Math.min(1, (n - 1) / 9)); } // 스테이지 배율은 웨이브가 갈수록 커진다(첫 30초에 승부가 나지 않게)

  function startWave(n) {
    R.wave = n; R.waveEl = 0;
    const boss = isBossWave(n), q = [];
    let count = Math.round((B.count0 + B.countN * n) * (1 + B.stCount * (R.stage - 1)) * R.ch.count);
    if (boss) count = Math.round(count * 0.5);
    const heavy = Math.floor(rnd() * 3); // 이번 웨이브에 적이 몰리는 길
    const span = boss ? 16 : 10;
    for (let i = 0; i < count; i++) {
      let kind = 'grunt'; const r = rnd();
      const ch = R.ch;
      if (n >= 4 && r < 0.15 + ch.tank) kind = 'tank'; else if (n >= 2 && r < 0.4 + ch.tank + ch.fast) kind = 'fast'; else if (n >= 6 && r < 0.55 + ch.tank + ch.fast) kind = 'swarm';
      const lane = rnd() < 0.45 ? heavy : Math.floor(rnd() * 3);
      const t = 0.5 + i * (span / count);
      if (kind === 'swarm') { for (let k = 0; k < 3; k++) q.push({ t: t + k * 0.12, kind, lane }); }
      else q.push({ t, kind, lane });
    }
    if ((R.ch.elite ? [3, 6, 8, 11, 13, 16, 18] : [3, 8, 13, 18]).indexOf(n) >= 0) q.push({ t: 3, kind: 'elite', lane: Math.floor(rnd() * 3) });
    if (rnd() < Math.min(0.6, 0.3 * R.m.luck)) q.push({ t: 2 + rnd() * 6, kind: 'gold', lane: 0 });
    if (boss) { q.push({ t: 1, kind: 'boss', lane: Math.floor(rnd() * 3) }); if (!SIM) { sfx.boss(); banner((n >= WAVES ? TR('최종 보스 · ') : TR('보스 · ')) + R.ch.bname); } }
    else if (!SIM && n > 1) banner(TR('웨이브 ') + n);
    q.sort((a, b) => a.t - b.t);
    R.spawnQ = q; R.bossAdd = 4; R.bossSeen = false;
    // 첫 판: 둘째 웨이브에 옆길로 보급품이 하나 떨어진다(받는 법을 자연스럽게 익히게)
    if (!SIM && R.first && n === 2) { R.picks.push({ x: laneX((laneOf(R.hero.x) + 1) % 3), y: 20, type: 'charge' }); setHint(TR('떨어지는 보급품 쪽으로 가서 받으세요')); }
  }

  function spawn(kind, lane) {
    const k = KINDS[kind], base = waveHp(R.wave), fin = R.wave >= WAVES;
    const hp = kind === 'boss' ? base * B.boss * (fin ? B.fin * (R.ch.finK || 1) : 1) * (B.bossMin + (1 - B.bossMin) * R.wave / WAVES) : base * k.hp;
    const big = kind === 'boss' || kind === 'elite';
    const e = {
      id: R.nextId++, kind, lane, hp, max: hp, r: k.r, xp: k.xp, leak: k.leak,
      spr: kind === 'boss' ? (fin ? 'final' : 'boss') + R.chi : kind === 'grunt' ? 'grunt' + R.chi : kind,
      sp: kind === 'boss' ? (fin ? 7.5 : 9) : kind === 'elite' ? 14 : B.sp * k.sp * (1 + R.wave * 0.012) * (1 + B.stSpeed * (R.stage - 1)) * R.ch.sp * (1 + 0.03 * R.trial),
      x: laneX(lane) + (big ? 0 : (rnd() - 0.5) * 70), y: -20, bx: 0, ph: rnd() * 6.28,
      slow: 0, slowT: 0, frzT: 0, flash: 0, weakT: 0, bt: 0, tx: laneX(lane),
    };
    if (kind === 'gold') { e.x = -15; e.y = WALL_Y * (0.2 + rnd() * 0.3); e.sp = 0; e.lane = 0; }
    e.bx = e.x;
    if (kind === 'boss') R.bossSeen = true;
    R.enemies.push(e);
  }

  /** 영웅: 룬이 나오는 비율과 시작 조건이 달라서 판의 성격이 바뀐다. 확률을 바꾸는 '행운아'는 팔지 않고 진행으로만 연다 */
  // 가격은 성능 순. cost = 골드 값(보석으로도 살 수 있다), gem = 보석으로만 사는 영웅, need = 그 스테이지를 깨면 열리는 영웅
  const gateAdd = n => { R.gateMax = Math.max(2, R.gateMax + n); R.gate = [R.gateMax, R.gateMax, R.gateMax]; syncHp(); };
  const HEROES = [
    { id: 'apprentice', name: TR('견습 마법사'), desc: TR('치우침 없는 기본 마법사'), cost: 0, apply: () => {} },
    { id: 'guard', name: TR('수호 마법사'), desc: TR('문 체력 +5. 처음 사기 좋은 든든한 영웅'), cost: 500, apply: () => { gateAdd(5); } },
    { id: 'pyro', name: TR('화염술사'), desc: TR('폭발 룬이 자주 나오고 필살기 피해 +50%. 빙결 룬은 드묾'), cost: 2000, apply: () => { R.weights.blast = 6; R.weights.frost = 1; R.nukeMul = 1.5; } },
    { id: 'frostm', name: TR('빙결술사'), desc: TR('빙결 2레벨로 시작하고 빙결 룬이 자주 나옴. 폭발 룬은 드묾'), cost: 3000, apply: () => { R.weights.frost = 6; R.weights.blast = 1; R.lv.frost = 2; } },
    { id: 'crystal', name: TR('수정술사'), desc: TR('길마다 수정탑 1레벨로 시작, 수정탑 룬이 자주 나옴. 마법탄 피해 -8%'), cost: 5000, apply: () => { R.weights.turret = 6; R.tur = [1, 1, 1]; R.lv.turret = 3; R.m.all *= 0.92; } },
    { id: 'sniper', name: TR('명사수'), desc: TR('룬 종류가 하나 적어 더블이 잘 나옴(다연발 없음). 치명타 +15%, 마법탄 피해 +50%, 보스 피해 +50%'), cost: 9000, apply: () => { delete R.weights.multi; R.m.crit += 0.15; R.m.all *= 1.5; R.m.boss += 0.5; } },
    { id: 'lucky', name: TR('행운아'), desc: TR('만능 룬이 5%로 나오고 셋이 다 다른 결과가 3번 이어지면 다음은 반드시 더블. 문 체력 -3'), need: 10, apply: () => { R.wildP = 0.05; R.pityMax = 3; gateAdd(-3); } },
    { id: 'archmage', name: TR('대마법사'), desc: TR('모든 피해 +25%, 치명타 피해 +50%, 문 체력 +3'), gem: 1200, apply: () => { R.m.all *= 1.25; R.m.critDmg += 0.5; gateAdd(3); } },
    { id: 'storm', name: TR('폭풍술사'), desc: TR('화력·연사 3레벨로 시작, 필살기 피해 2배, 적이 8% 느려짐'), gem: 2000, apply: () => { R.lv.dmg = 3; R.lv.rate = 3; R.nukeMul = 2; R.ch = Object.assign({}, R.ch, { sp: R.ch.sp * 0.92 }); } },
  ];
  const heroOf = id => HEROES.find(h => h.id === id) || HEROES[0];
  const HERO_LV_MAX = 10;
  const heroLv = id => Math.max(1, Math.min(HERO_LV_MAX, (S.heroLv && S.heroLv[id]) || 1));
  const heroLvCost = l => Math.round(150 * l * (1 + l * 0.6)); // l레벨에서 다음 레벨로
  /** 룬 진화: 두 룬이 모두 일정 레벨에 닿으면 합쳐져 새 능력이 생긴다 (판당 2개까지). 어떤 룬을 키울지가 곧 빌드가 된다 */
  const EVO_LV = 10, EVO_MAX = 2;
  const EVOS = [
    { id: 'meteor', a: 'dmg', b: 'blast', name: TR('유성탄'), desc: TR('폭발 범위 1.6배, 폭발 피해 2배') },
    { id: 'storm', a: 'rate', b: 'multi', name: TR('탄막 폭풍'), desc: TR('탄환 +2 (최대 10발)') },
    { id: 'icelance', a: 'pierce', b: 'frost', name: TR('얼음 창'), desc: TR('탄환이 끝까지 뚫고, 뚫린 적은 잠깐 얼어붙음') },
    { id: 'glacier', a: 'blast', b: 'frost', name: TR('빙하 파열'), desc: TR('느려진 적이 죽으면 주변으로 터짐') },
    { id: 'twin', a: 'turret', b: 'rate', name: TR('쌍둥이 수정탑'), desc: TR('수정탑 공격 속도 2배') },
    { id: 'ricochet', a: 'multi', b: 'pierce', name: TR('도탄'), desc: TR('탄환이 벽에서 한 번 튕겨 돌아옴') },
    { id: 'siege', a: 'dmg', b: 'turret', name: TR('공성 수정'), desc: TR('5초마다 가장 튼튼한 적에게 강한 한 방') },
  ];
  const evo = id => R.evos.indexOf(id) >= 0;
  function checkEvo() {
    for (const E of EVOS) {
      if (R.evos.length >= EVO_MAX) return;
      if (evo(E.id) || !(R.lv[E.a] >= EVO_LV && R.lv[E.b] >= EVO_LV)) continue;
      R.evos.push(E.id);
      if (!SIM) { banner(TR('룬 진화! ') + E.name); sfx.triple(); sfx.boom(); haptic(80); R.slowT = 1.0; R.shake = 0.4; addFx({ k: 'ring', x: R.hero.x, y: HERO_Y, r: 300, color: '#FFD23F', t: 0, life: 0.6 }); ui.chips(); setHint(E.name + ': ' + E.desc); }
    }
  }
  // ═══════════════ 강화 수치 ═══════════════
  const heroDmg = () => B.heroDmg * (1 + 0.3 * R.lv.dmg) * (1 + 0.15 * Math.max(0, R.lv.multi - 7)) * R.m.all;
  const heroRate = () => B.heroRate * (1 + 0.18 * R.lv.rate);
  const heroShots = () => Math.min(evo('storm') ? 10 : 8, 1 + R.lv.multi + (evo('storm') ? 2 : 0));
  /** 룬 레벨이 지금 실제로 무엇을 해 주는지 숫자로 보여 준다(올라도 티가 안 난다는 느낌을 없앤다) */
  function statText(s) {
    const l = R.lv[s];
    if (s === 'dmg') return TR`탄환 피해 +${30 * l}%`;
    if (s === 'rate') return TR`초당 ${heroRate().toFixed(1)}번 발사`;
    if (s === 'multi') return TR`한 번에 ${heroShots()}발` + (l > 7 ? TR` · 탄환 피해 +${15 * (l - 7)}%` : '');
    if (s === 'pierce') return (evo('icelance') ? TR('끝까지 관통') : TR`적 ${l}마리 관통`) + TR` · 피해 +${8 * l}%`;
    if (s === 'blast') return l ? TR`폭발 범위 ${20 + 4 * l} · 폭발 피해 ${30 + 12 * l}%` : TR('폭발 없음');
    if (s === 'frost') return l ? TR`둔화 ${Math.round(Math.min(0.6, 0.2 + 0.07 * l) * 100)}%` + (l > 6 ? TR` · 얼림 ${Math.round(Math.min(0.3, 0.03 * (l - 6)) * 100)}%` : '') + TR` · 피해 +${10 * l}%` : TR('둔화 없음');
    return TR`수정탑 레벨 ${R.tur.join(' · ')}`;
  }

  // ═══════════════ 전투 진행 ═══════════════
  function update(dt) {
    if (R.over) return;
    if (R.slowT > 0) R.slowT -= dt;
    const g = (R.spin || R.slowT > 0) ? 0.25 : 1, d = dt * g; // 룬이 도는 동안과 결과 직후에는 시간이 느리게 흐른다
    R.time += d; R.waveEl += d;
    if (R.hurtT > 0) R.hurtT -= dt;

    while (R.spawnQ.length && R.spawnQ[0].t <= R.waveEl) { const s = R.spawnQ.shift(); spawn(s.kind, s.lane); }

    // 룬 회전 (실제 시간으로)
    if (R.spin) {
      const sp = R.spin; sp.t += dt;
      for (let i = 0; i < 3; i++) if (!sp.done[i] && sp.t >= sp.stopAt[i]) { sp.done[i] = true; R.reels[i] = sp.res[i]; ui.reelStop(i); }
      if (sp.done[0] && sp.done[1] && sp.done[2]) { R.spin = null; resolveSpin(); }
    } else if (R.bonus) { // 보너스 강화: 잠깐 뜸을 들였다가 무료로 한 번 더 돈다
      R.bonusT -= dt; if (R.bonusT <= 0) startSpin();
    } else if (S.auto && !SIM && R.charges > 0 && R.slowT <= 0) { // 자동 강화
      R.autoT = (R.autoT || 0) + dt; if (R.autoT > 0.35) { R.autoT = 0; startSpin(); }
    }

    // 주인공 이동·발사
    const h = R.hero, mv = Math.max(-720 * dt, Math.min(720 * dt, h.tx - h.x));
    h.x += mv; h.moved += Math.abs(mv);
    h.cd -= d;
    while (h.cd <= 0) {
      h.cd += 1 / heroRate();
      // 다연발: 탄환이 늘수록 한 발의 피해는 조금 줄어든다(2발 = 1.6배). 관통 레벨은 피해도 조금 올린다
      const n = heroShots(), dmg = heroDmg() * (1 + 0.4 * (n - 1)) / n * (1 + 0.08 * R.lv.pierce);
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2);
        R.bullets.push({ x: h.x + off * 9, y: HERO_Y - 16, vx: off * 26, vy: -540 * V, dmg, pierce: evo('icelance') ? 99 : R.lv.pierce, hit: null, big: 1 + Math.min(1.2, 0.07 * Math.max(0, R.lv.multi - 7)) });
      }
      if (!SIM) sfx.shot();
    }
    // 수정탑(길목을 지키는 마법 수정)
    for (let l = 0; l < 3; l++) {
      if (!R.tur[l]) continue;
      R.turCd[l] -= d; if (R.turCd[l] > 0) continue;
      let tgt = null;
      for (const e of R.enemies) if (e.hp > 0 && e.lane === l && e.y > 0 && (!tgt || e.y > tgt.y)) tgt = e;
      if (!tgt) for (const e of R.enemies) if (e.hp > 0 && e.y > 0 && (!tgt || e.y > tgt.y)) tgt = e; // 제 길이 비면 다른 길을 돕는다
      if (!tgt) { R.turCd[l] = 0.15; continue; }
      const tcd = 0.5 / (1 + 0.18 * R.lv.rate) / (evo('twin') ? 2 : 1); // 연사 강화를 수정탑도 그대로 받는다
      R.turCd[l] = Math.max(-tcd, R.turCd[l]) + tcd; // 남은 시간을 버리지 않는다(프레임이 느려도 연사가 줄지 않게)
      const tx = l * LANE_W + 20, dx = tgt.x - tx, dy = tgt.y - (WALL_Y + 6), len = Math.hypot(dx, dy) || 1;
      R.bullets.push({ x: tx, y: WALL_Y + 6, vx: dx / len * 480 * V, vy: dy / len * 480 * V, dmg: heroDmg() * (1 + 0.4 * (heroShots() - 1)) * (1 + 0.08 * R.lv.pierce) * 0.45 * R.tur[l], pierce: R.lv.pierce, hit: null, tur: true }); // 영웅 한 번 사격의 45% x 레벨, 관통·폭발·빙결도 물려받는다
      if (!SIM) sfx.turret();
    }

    // 탄환
    for (const b of R.bullets) {
      // 빠른 탄환이 작은 적을 건너뛰지 않게 짧게 나눠서 움직인다
      const steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * d / 14));
      for (let s = 0; s < steps && !b.dead; s++) {
        b.x += b.vx * d / steps; b.y += b.vy * d / steps;
        if (evo('ricochet') && !b.bounced && !b.tur && (b.y < 0 || b.x < 0 || b.x > FW)) { b.bounced = true; if (b.y < 0) { b.vy = -b.vy; b.y = 0; } else b.vx = -b.vx; b.hit = null; } // 도탄: 벽에서 한 번 튕긴다
        if (b.y < -20 || b.y > FH + 20 || b.x < -10 || b.x > FW + 10) { b.dead = true; break; }
        for (const e of R.enemies) {
          if (e.hp <= 0 || e.gone) continue;
          const rr = e.r + (b.tur ? 5 : B.hitPad); // 탄환 판정은 넉넉하게: 조준이 스트레스가 되지 않게
          if (Math.abs(b.x - e.x) > rr || Math.abs(b.y - e.y) > rr) continue;
          if (b.hit && b.hit.indexOf(e.id) >= 0) continue;
          hitEnemy(b, e);
          if (b.pierce > 0) { b.pierce--; (b.hit || (b.hit = [])).push(e.id); } else { b.dead = true; break; }
        }
      }
    }
    if (R.bullets.length) R.bullets = R.bullets.filter(b => !b.dead);

    // 적 이동
    for (const e of R.enemies) {
      if (e.hp <= 0) continue;
      let sp = e.sp;
      if (R.ch.regen && e.kind !== 'boss' && e.hp < e.max) e.hp = Math.min(e.max, e.hp + e.max * R.ch.regen * d); // 심연: 체력 회복
      if (e.frzT > 0) { e.frzT -= d; sp = 0; }
      else if (e.slowT > 0) { e.slowT -= d; sp *= 1 - e.slow; }
      e.y += sp * V * d;
      if (e.kind === 'fast') e.x = e.bx + Math.sin(R.time * 4 + e.ph) * 16;
      else if (e.kind === 'gold') { e.x += 95 * d; e.lane = laneOf(e.x); if (e.x > FW + 20) e.gone = true; }
      else if (e.kind === 'boss') bossThink(e, d);
      if (e.flash > 0) e.flash -= dt;
      if (e.y >= WALL_Y - e.r * 0.5) { // 방벽에 닿음
        // 보스는 사라지지 않고 방벽 앞에 남는다(이어하기를 해도 보스전은 계속된다)
        // 세 갈래 길에는 문이 하나씩 있고 체력도 따로다. 어느 한 문이라도 무너지면 패배.
        const gl = laneOf(e.x); let lost = e.leak;
        if (e.kind === 'boss') {
          e.y = WALL_Y - e.r * 0.5;
          if (R.god) { e.y = WALL_Y * 0.3; lost = 0; }
          else { // 보스가 닿을 때마다 문이 크게 상하면서 보스를 밀어낸다. 문 체력이 바닥나면 무너진다
            e.y = WALL_Y * 0.3; lost = B.pushDmg;
            if (!SIM && !R.bossPush && R.gate[gl] > lost) banner(TR('문이 보스를 밀어냈다!'));
            R.bossPush = true;
          }
        } else { e.gone = true; if (R.god) lost = 0; }
        R.gate[gl] -= lost;
        // 운: 기사회생 — 판당 한 번, 문이 무너질 타격을 운 좋게 버텨 낸다
        if (R.gate[gl] <= 0 && e.kind !== 'boss' && !R.saved && rnd() < Math.min(0.6, 0.3 * R.m.luck)) lastStand(gl);
        syncHp();
        if (lost > 0) {
          R.hurtT = 0.3; R.hurtLane = gl; R.shake = Math.max(R.shake, 0.2);
          if (!SIM) { sfx.hurt(); if (R.gate[gl] > 0 && R.gate[gl] <= Math.max(1, R.gateMax * 0.25)) sfx.danger(); haptic(40); fxText(laneX(gl), WALL_Y - 12, lost >= 999 ? TR('문 파괴!') : '-' + lost, '#ff4d6d', 16); }
        }
      }
    }
    // 공성 수정(진화): 5초마다 가장 튼튼한 적에게 큰 한 방
    if (evo('siege')) {
      R.siegeT -= d;
      if (R.siegeT <= 0) {
        R.siegeT = 5; let t = null; for (const e of R.enemies) if (e.hp > 0 && !e.gone && e.y > 0 && (!t || e.hp > t.hp)) t = e;
        if (t) { damage(t, heroDmg() * 12 * (1 + 0.4 * (heroShots() - 1)), true, false); if (!SIM) { addFx({ k: 'boom', x: t.x, y: t.y, r: 34, color: 'rgba(224,176,255,.7)', t: 0, life: 0.3 }); sfx.boom(); } }
      }
    }
    // 떨어지는 보급품: 그 길에 가 있어야 줍는다
    for (const p of R.picks) {
      p.y += 90 * V * d;
      if (p.y >= HERO_Y - 12) { if (Math.abs(p.x - R.hero.x) < 34) { p.dead = true; applyPick(p.type, p.x); } else if (p.y > WALL_Y + 14) p.dead = true; }
    }
    if (R.picks.length) R.picks = R.picks.filter(p => !p.dead);
    // 보스가 살아 있는 동안 다른 길로 졸개를 계속 보낸다
    const boss = R.enemies.find(e => e.kind === 'boss' && e.hp > 0);
    if (boss) {
      R.bossAdd -= d;
      if (R.bossAdd <= 0) { R.bossAdd = 3.2 * R.ch.add; for (let k = 0; k < 2; k++) spawn(rnd() < 0.5 ? 'grunt' : 'fast', (boss.lane + 1 + Math.floor(rnd() * 2)) % 3); }
    }
    R.enemies = R.enemies.filter(e => e.hp > 0 && !e.gone);
    // 최종 보스를 잡은 프레임에 졸개가 문을 부숴도 승리로 친다
    if (R.hp <= 0 && R.wave >= WAVES && R.bossDead) { R.gate = R.gate.map(g => Math.max(1, g)); syncHp(); }
    if (R.hp <= 0) { R.hp = 0; lose(); return; }
    if (R.over) return;
    if (R.pendingRelic) { R.pendingRelic = false; offerRelics(true); if (!SIM) return; } // 엘리트 처치 보상

    // 웨이브 넘김
    if (isBossWave(R.wave)) { if (R.bossSeen && !boss) { R.spawnQ = []; endWave(); } } // 보스를 잡으면 바로 다음으로
    else if (R.spawnQ.length === 0 && (R.enemies.length === 0 || R.waveEl > 14)) endWave();
  }

  function hitEnemy(b, e) {
    const crit = rnd() < R.m.crit;
    let d = b.dmg * (crit ? R.m.critDmg : 1);
    if (R.lv.frost > 0) {
      e.slow = Math.min(0.6, 0.2 + 0.07 * R.lv.frost) * (e.kind === 'boss' ? 0.6 : 1) * R.ch.frost; e.slowT = 1.5;
      // 빙결 6레벨부터는 둔화가 한계라서, 대신 낮은 확률로 1초간 완전히 얼린다
      if (R.lv.frost > 6 && e.kind !== 'boss' && e.kind !== 'elite' && rnd() < Math.min(0.3, 0.03 * (R.lv.frost - 6))) { e.frzT = 1; if (!SIM) sfx.frost(); }
    }
    if (R.lv.blast > 0) {
      const mt = evo('meteor'), rad = (20 + 4 * R.lv.blast) * (mt ? 1.6 : 1), bd = d * (0.3 + 0.12 * R.lv.blast) * (mt ? 2 : 1), r2 = rad * rad;
      for (const o of R.enemies) {
        if (o === e || o.hp <= 0) continue;
        const dx = o.x - e.x, dy = o.y - e.y;
        if (dx * dx + dy * dy <= r2) damage(o, bd, false, true);
      }
      if (!SIM) addFx({ k: 'boom', x: e.x, y: e.y, r: rad, color: 'rgba(255,160,60,.45)', t: 0, life: 0.22 });
    }
    if (evo('icelance') && !b.tur && e.kind !== 'boss' && e.kind !== 'elite') { e.frzT = Math.max(e.frzT || 0, 0.6); if (!SIM) sfx.frost(); }
    damage(e, d * (1 + 0.08 * R.lv.blast) * (1 + 0.10 * R.lv.frost), crit, false); // 폭발·빙결도 맞은 적에게 직접 피해를 보탠다
  }
  function damage(e, amount, crit, silent) {
    if (e.hp <= 0) return;
    if (e.kind === 'boss') amount *= R.m.boss * (e.weakT > 0 ? 2 : (R.ch.boss === 'giant' ? 0.6 : 1)); // 얼음 거인은 약점이 드러날 때 말고는 단단하다
    e.hp -= amount; e.flash = 0.07;
    if (!SIM && !silent && (crit || R.fx.length < 60)) fxText(e.x + (rnd() - 0.5) * 12, e.y - e.r - (crit ? 6 : 0), (crit ? TR('치명타 ') : '') + fmt(amount), crit ? '#ff9a3c' : '#ffffff', crit ? 19 : 13);
    if (e.hp <= 0) kill(e);
  }
  function kill(e) {
    // 빙하 파열(진화): 둔화된 적이 죽으면 주변으로 터진다
    if (evo('glacier') && e.slowT > 0 && !e.gl) {
      e.gl = true;
      for (const o of R.enemies) if (o !== e && o.hp > 0 && !o.gone) { const dx = o.x - e.x, dy = o.y - e.y; if (dx * dx + dy * dy < 46 * 46) { o.gl = true; damage(o, e.max * 0.5, false, true); o.gl = false; } }
      if (!SIM) { addFx({ k: 'boom', x: e.x, y: e.y, r: 46, color: 'rgba(127,224,255,.5)', t: 0, life: 0.25 }); sfx.frost(); }
    }
    R.kills++;
    addGauge(e.xp * R.m.gain * (R.ch.xp || 1));
    if (e.kind === 'elite') R.pendingRelic = true;
    if (e.kind === 'gold') { // 보너스 별: 충전 2회
      addCharge();
      if (!SIM) { banner(TR('보너스 별! 충전 +1')); sfx.triple(); haptic(40); addFx({ k: 'ring', x: e.x, y: e.y, r: 90, color: '#ffd84a', t: 0, life: 0.4 }); }
    }
    // 운: 보급품이 떨어진다 (확률은 행운으로 오르되 최대 8%). 보스는 반드시 떨어뜨린다
    const p = e.kind === 'boss' ? 1 : e.kind === 'gold' ? 0 : Math.min(0.05, 0.011 * R.m.luck);
    if (rnd() < p) {
      const r = rnd(), type = r < 0.45 ? 'charge' : r < 0.8 ? 'bomb' : 'heart';
      if (SIM) { if (rnd() < 0.6) applyPick(type, e.x); } // 자동 시험의 봇은 열에 여섯 번쯤 줍는다고 본다
      else R.picks.push({ x: Math.max(16, Math.min(FW - 16, e.x)), y: Math.min(e.y, HERO_Y - 40), type });
    }
    if (SIM) return;
    if (e.kind === 'boss') sfx.bossDown(); else sfx.kill();
    const n = e.kind === 'boss' ? 30 : 5;
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, v = 40 + rnd() * 100;
      addFx({ k: 'p', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: e.kind === 'boss' ? '#ffd84a' : '#b9c4ff', t: 0, life: 0.4 });
    }
    if (e.kind === 'boss') { R.shake = 0.5; haptic(70); if (R.wave >= WAVES) R.bossDead = true; }
  }
  const PICK = { charge: { txt: TR('충전 +1'), color: '#7bd88f' }, bomb: { txt: TR('폭탄!'), color: '#ffb347' }, heart: { txt: TR('문 수리 +2'), color: '#ff8fa8' } };
  function applyPick(type, x) {
    const weak = R.gate.indexOf(Math.min.apply(null, R.gate)); // 가장 약한 문
    if (type === 'heart' && R.gate[weak] >= R.gateMax) type = 'charge'; // 헛된 보급품이 없게
    if (type === 'charge') addCharge();
    else if (type === 'heart') { R.gate[weak] = Math.min(R.gateMax, R.gate[weak] + 2); syncHp(); }
    else { // 폭탄: 그 길의 적 전부에게 큰 피해
      const lane = laneOf(x), d = heroDmg() * 25;
      for (const o of R.enemies) if (o.hp > 0 && !o.gone && laneOf(o.x) === lane) damage(o, o.kind === 'boss' ? d * 0.4 : Math.max(d, o.max * B.nuke), false, true);
      if (!SIM) { addFx({ k: 'lane', lane, color: 'rgba(255,160,60,.5)', t: 0, life: 0.35 }); R.shake = 0.25; sfx.boom(); }
    }
    if (!SIM) { fxText(x, HERO_Y - 30, PICK[type].txt, PICK[type].color, 14); sfx.drop(); haptic(15); }
  }
  /** 기사회생: 무너질 문이 체력 1로 버티고 문 근처의 졸개를 쓸어 낸다 */
  function lastStand(gl) {
    R.saved = true; R.gate[gl] = 1;
    for (const o of R.enemies) if (o.hp > 0 && !o.gone && o.kind !== 'boss' && o.y > WALL_Y * 0.4) damage(o, o.max * 3, true, true);
    if (!SIM) { banner(TR('기사회생!')); sfx.triple(); haptic(90); R.shake = 0.5; addFx({ k: 'ring', x: FW / 2, y: WALL_Y, r: 380, color: '#7bd88f', t: 0, life: 0.5 }); }
  }
  /** 보스: 7초마다 옆길로 옮겨 가며 2.5초간 약점을 드러낸다(이때 피해 2배) */
  /**
   * 보스: 일정 시간마다 옆길로 옮겨 가며 약점을 드러낸다(이때 피해 2배). 전장마다 버릇이 다르다.
   * - 뿔 대장(초원): 기본  - 박쥐 여왕(동굴): 자주 옮기고, 옮길 때 박쥐 떼를 부른다
   * - 얼음 거인(설원): 평소엔 단단하지만 약점이 오래 드러난다  - 용암 군주(화산): 불덩이를 던진다(쏴서 떨어뜨릴 수 있음)
   * - 그림자 군주(심연): 체력을 회복하고, 절반에서 엘리트를 부른다
   */
  function bossThink(e, d) {
    const tr = R.ch.boss, period = tr === 'queen' ? 5 : 7, weak = tr === 'giant' ? 3.6 : 2.5;
    if (e.weakT > 0) e.weakT -= d;
    e.bt += d;
    // 옮기기 1초 전에 어느 길로 갈지 미리 보여 준다(따라갈 시간을 준다)
    if (e.bt >= period - 1 && e.nl == null) { e.nl = (e.lane + 1 + Math.floor(rnd() * 2)) % 3; if (!SIM) sfx.warn(); }
    if (e.bt >= period) {
      e.bt = 0; e.weakT = weak;
      e.lane = e.nl; e.nl = null; e.tx = laneX(e.lane);
      if (tr === 'queen') for (let i = 0; i < 5; i++) spawn('fast', Math.floor(rnd() * 3));
      if (!SIM) { banner(TR('약점 노출! 피해 2배')); sfx.weak(); }
    }
    if (tr === 'lava') { // 불덩이: 보스가 있는 길로 빠르게 떨어진다
      e.ft = (e.ft || 2) - d;
      if (e.ft <= 0) { e.ft = 2.6; spawn('fire', e.lane); const f = R.enemies[R.enemies.length - 1]; f.x = e.x + (rnd() - 0.5) * 30; f.y = e.y + e.r; f.bx = f.x; }
    } else if (tr === 'shadow') {
      if (e.weakT <= 0 && e.hp < e.max) e.hp = Math.min(e.max, e.hp + e.max * 0.006 * d);
      if (!e.split && e.hp < e.max * 0.5) { e.split = true; spawn('elite', (e.lane + 1) % 3); if (!SIM) banner(TR('그림자가 갈라졌다!')); }
    }
    e.x += Math.max(-90 * d, Math.min(90 * d, e.tx - e.x));
  }
  function addGauge(v) {
    R.gauge += v;
    while (R.gauge >= R.need) {
      if (R.charges < MAX_CHARGE) addCharge();
      else if (R.oc < 3) { R.oc++; if (!SIM) sfx.charge(); } // 과충전: 충전이 가득일 때 넘친 게이지는 다음 결과를 +1 올린다
      else { R.gauge = R.need; break; }
      R.gauge -= R.need; R.earned++; R.need = B.need0 + B.needN * R.earned;
    }
  }
  function addCharge() {
    if (R.charges < MAX_CHARGE) { R.charges++; if (!SIM) { sfx.charge(); if (S.tut === 1) setHint(TR('게이지가 찼어요! [룬 강화]을 누르세요')); } }
    else addGauge(R.need * 0.5); // 가득이면 게이지로 돌려준다
  }

  function endWave() {
    const n = R.wave;
    R.holds = Math.min(R.holdMax, R.holds + 1);
    if (n >= WAVES) { R.over = true; R.win = true; if (!SIM) finishRun(); return; }
    if (isBossWave(n)) offerRelics(false); else startWave(n + 1);
  }
  function lose() { R.over = true; if (!SIM) finishRun(); }
  function revive() {
    R.over = false; R.revived = true; R.gate = R.gate.map(g => Math.max(g, Math.ceil(R.gateMax / 2))); syncHp();
    R.enemies = R.enemies.filter(e => e.kind === 'boss');
    R.enemies.forEach(e => { e.y = Math.min(e.y, WALL_Y * 0.3); }); // 보스는 뒤로 밀려날 뿐 사라지지 않는다
    addCharge();
  }

  // ═══════════════ 룬 강화 ═══════════════
  function rollSym() {
    let sum = 0; for (const t in R.weights) sum += R.weights[t];
    let r = rnd() * sum;
    for (const t in R.weights) { r -= R.weights[t]; if (r < 0) return t; }
    return Object.keys(R.weights)[0];
  }
  function startSpin() {
    if (R.spin || R.over) return false;
    const free0 = R.bonus; // 보너스 강화으로 얻은 무료 회전
    if (!free0 && R.charges <= 0) { if (!SIM) sfx.deny(); return false; } // 전장을 가리지 않게 소리로만 알린다
    if (free0) R.bonus = false; else R.charges--;
    R.spins++;
    const res = [0, 1, 2].map(i => R.held[i] ? R.reels[i] : (rnd() < R.wildP ? WILD : rollSym()));
    const forced = R.first && R.spins === 1 && !R.held.some(Boolean);
    if (forced) { res[0] = 'dmg'; res[1] = 'dmg'; if (res[2] === 'dmg' || res[2] === WILD) res[2] = 'rate'; } // 첫 판의 첫 룬 강화은 반드시 페어(성공 경험부터)
    // 불운 보정: 꽝(셋 다 다름)이 이어지면 다음엔 반드시 페어 이상.
    // 고정하지 않은 룬끼리 맞춘다(고정한 룬으로 원하는 페어를 확정하는 꼼수 방지)
    if (R.pity >= R.pityMax && matchOf(res).kind === 'single') {
      const free = [0, 1, 2].filter(i => !R.held[i]);
      if (free.length >= 2) res[free[1]] = res[free[0]];
      // 두 개를 고정했으면 이번에는 보정하지 않는다(고정으로 원하는 더블을 확정하지 못하게). 행운은 그대로 남는다
    }
    if (!free0) { const used = R.held.filter(Boolean).length; R.holds -= used; R.holdsUsed += used; }
    addGauge(0);
    if (SIM) { R.reels = res; R.held = [false, false, false]; resolveSpin(); if (R.bonus) startSpin(); return true; }
    const stopAt = [0, 0, 0]; let k = 0;
    for (let i = 0; i < 3; i++) stopAt[i] = R.held[i] ? 0 : 0.35 + 0.18 * k++;
    // 긴장 연출: 앞의 두 룬이 같으면 마지막 룬이 뜸을 들인다
    const order = [0, 1, 2].sort((x, y) => stopAt[x] - stopAt[y]), last = order[2];
    const tease = !forced && !R.held[last] && (res[order[0]] === res[order[1]] || res[order[0]] === WILD || res[order[1]] === WILD);
    if (tease) stopAt[last] += 0.65;
    R.spin = { t: 0, res, stopAt, done: [false, false, false], heldAtStart: R.held.slice(), tease, last };
    R.held = [false, false, false];
    ui.spinStart();
    return true;
  }
  /** 룬 세 개의 결과 판정. 만능 룬(WILD)은 어떤 룬과도 짝이 된다 */
  function matchOf(r) {
    const real = r.filter(s => s !== WILD), wilds = 3 - real.length;
    if (wilds === 3) return { kind: 'triple', sym: null, idx: [0, 1, 2] };
    if (wilds === 2 || (wilds === 1 && real[0] === real[1]) || (wilds === 0 && r[0] === r[1] && r[1] === r[2])) return { kind: 'triple', sym: real[0], idx: [0, 1, 2] };
    if (wilds === 1) { // 만능 룬 + 서로 다른 둘: 가운데(만능 룬이 가운데면 왼쪽) 룬과 페어
      const w = r.indexOf(WILD), o = w === 1 ? 0 : 1;
      return { kind: 'pair', sym: r[o], idx: [w, o].sort() };
    }
    if (r[0] === r[1]) return { kind: 'pair', sym: r[0], idx: [0, 1] };
    if (r[1] === r[2]) return { kind: 'pair', sym: r[1], idx: [1, 2] };
    if (r[0] === r[2]) return { kind: 'pair', sym: r[0], idx: [0, 2] };
    return { kind: 'single', sym: r[1], idx: [1] };
  }
  function resolveSpin() {
    const m = matchOf(R.reels), kind = m.kind, sym = m.sym || rollSym();
    const oc = R.oc; R.oc = 0;
    const gain = GAIN[kind] + (kind === 'pair' ? R.m.pairBonus : 0) + oc * 2;
    if (kind === 'single') R.pity++; else R.pity = 0;
    if (sym === 'turret') { for (let i = 0; i < gain; i++) { let l = laneOf(R.hero.x); for (let j = 0; j < 3; j++) if (R.tur[j] < R.tur[l]) l = j; R.tur[l]++; } }
    R.lv[sym] += gain;
    R.slowT = 0.6; // 결과를 읽고 고정할 시간을 준다
    if (kind === 'triple') { // 필살기: 화면의 모든 적에게 큰 피해(졸개는 최대 체력의 60% 이상)
      const d = heroDmg() * 30 * R.nukeMul;
      for (const e of R.enemies) if (!e.gone) damage(e, e.kind === 'boss' ? d * 0.35 : Math.max(d, e.max * B.nuke), true, true);
      R.shake = 0.6; R.freeze = 0.12;
      // 보너스 강화: 같은 룬 두 개를 붙잡은 채 무료로 한 번 더 (연쇄는 한 번까지)
      if (!R.chained) { R.chained = true; R.bonus = true; R.bonusT = 1.0; R.held = [true, true, false]; R.reels = [sym, sym, sym]; }
      else R.chained = false;
    } else R.chained = false;
    ui.spinResult(kind, sym, gain, m.idx, oc); checkEvo();
  }
  function toggleHold(i) {
    if (R.spin || R.over || R.bonus) return;
    if (R.held[i]) R.held[i] = false;
    else {
      const n = R.held.filter(Boolean).length;
      if (n >= 2) { toast(TR('고정은 한 번에 2개까지')); sfx.deny(); return; }
      if (n >= R.holds) { toast(TR('고정 횟수가 없어요 (웨이브마다 1회 충전)')); sfx.deny(); return; }
      R.held[i] = true;
    }
    sfx.click(); ui.reels();
  }

  // ═══════════════ 각인 (보스를 잡을 때마다 3개 중 1개) ═══════════════
  function relicPool() {
    const list = [], syms = Object.keys(R.weights);
    const has = id => R.relics.filter(r => r.id === id).length;
    syms.forEach(s => {
      const T = SYMS[s];
      list.push({ id: 'eg_' + s, icon: SPR.img(s, 30), name: T.name + TR(' 집중'), desc: TR`‘${T.name}’ 룬이 훨씬 자주 나옴`, w: 2, apply: () => { R.weights[s] += 3; } });
      if (syms.length > 4 && s !== 'dmg' && s !== 'multi') list.push({ id: 'sl_' + s, icon: '🚫', name: T.name + TR(' 제외'), desc: TR`‘${T.name}’ 룬을 없앰. 남은 룬끼리 더 잘 맞음`, w: 1.3, apply: () => { delete R.weights[s]; } });
      list.push({ id: 'up_' + s, icon: SPR.img(s, 30), name: T.name + TR(' 레벨업'), desc: TR`${T.name} 레벨 즉시 +6`, w: 1.5, apply: () => { R.lv[s] += 6; if (s === 'turret') for (let i = 0; i < 3; i++) R.tur[i] += 2; } });
    });
    list.push({ id: 'might', icon: '💪', name: TR('분노'), desc: TR('모든 피해 x1.3'), w: 1.5, apply: () => { R.m.all *= 1.3; } });
    list.push({ id: 'crit', icon: '🎯', name: TR('매의 눈'), desc: TR('치명타 확률 +15%'), w: 1.5, apply: () => { R.m.crit += 0.15; } });
    list.push({ id: 'critd', icon: '💥', name: TR('급소 찌르기'), desc: TR('치명타 피해 +50%'), w: 1.3, apply: () => { R.m.critDmg += 0.5; } });
    if (0.011 * R.m.luck < 0.05) list.push({ id: 'luck', icon: '🍀', name: TR('네잎클로버'), desc: TR('보급품·보너스 별·기사회생 확률 2배 (상한 있음)'), w: 1.5, apply: () => { R.m.luck *= 2; } });
    list.push({ id: 'gain', icon: '🔋', name: TR('빠른 충전'), desc: TR('룬 게이지가 30% 빨리 참'), w: 1.5, apply: () => { R.m.gain += 0.3; } });
    if (has('holdmax') < 2) list.push({ id: 'holdmax', icon: '📌', name: TR('고정 핀'), desc: TR('고정 최대 횟수 +1, 지금 가득 충전'), w: 1.3, apply: () => { R.holdMax++; R.holds = R.holdMax; } });
    list.push({ id: 'wall', icon: '🛡️', name: TR('문 재건'), desc: TR('세 문의 최대 체력 +4, 모두 회복'), w: 1.3, apply: () => { R.gateMax += 4; R.gate = [R.gateMax, R.gateMax, R.gateMax]; syncHp(); } });
    list.push({ id: 'slayer', icon: '🗡️', name: TR('거인 사냥꾼'), desc: TR('보스에게 주는 피해 +60%'), w: 1.2, apply: () => { R.m.boss += 0.6; } });
    if (R.pityMax > 2) list.push({ id: 'pity', icon: '🔮', name: TR('확정 부적'), desc: TR`더블 없이 ${R.pityMax - 1}번만 이어져도 다음은 반드시 더블 이상`, w: 1.3, apply: () => { R.pityMax--; } });
    if (!has('pairb')) list.push({ id: 'pairb', icon: '✌️', name: TR('쌍둥이 룬'), desc: TR('더블으로 오르는 레벨 +2'), w: 1.3, apply: () => { R.m.pairBonus = 2; } });
    return list;
  }
  function pickRelics(n) {
    const pool = relicPool(), out = [];
    while (out.length < n && pool.length) {
      let sum = 0; pool.forEach(r => { sum += r.w; });
      let x = rnd() * sum, i = 0;
      for (; i < pool.length - 1; i++) { x -= pool[i].w; if (x < 0) break; }
      const r = pool.splice(i, 1)[0];
      if (/^(eg|sl|up)_/.test(r.id)) { const base = r.id.slice(3); for (let j = pool.length - 1; j >= 0; j--) if (/^(eg|sl|up)_/.test(pool[j].id) && pool[j].id.slice(3) === base) pool.splice(j, 1); }
      out.push(r);
    }
    return out;
  }
  function takeRelic(r) { r.apply(); R.relics.push({ id: r.id, icon: r.icon, name: r.name }); cleanReels(); checkEvo(); }
  /** 봉인된 룬이 룬석이나 돌고 있는 결과에 남아 있으면 다시 뽑는다(봉인을 우회하지 못하게) */
  function cleanReels() {
    for (let i = 0; i < 3; i++) if (R.reels[i] !== WILD && !R.weights[R.reels[i]]) { R.reels[i] = rollSym(); R.held[i] = false; }
    if (R.spin) for (let i = 0; i < 3; i++) if (!R.spin.done[i] && R.spin.res[i] !== WILD && !R.weights[R.spin.res[i]]) R.spin.res[i] = rollSym();
  }
  /** mid = 웨이브 도중(엘리트 처치)이면 고른 뒤 전투가 그대로 이어진다 */
  function offerRelics(mid) {
    const opts = pickRelics(S.pickFour ? 4 : 3);
    if (SIM) { takeRelic(opts[Math.floor(rnd() * opts.length)]); if (!mid) startWave(R.wave + 1); return; }
    ui.relicModal(opts, mid);
  }

  // ═══════════════ 자동 시험 (밸런스 확인용) ═══════════════
  function simRun(stage, smart, god) {
    newRun(stage);
    R.god = !!god;
    let guard = 0, nextAct = 0; const peak = [];
    while (!R.over && guard++ < 200000) {
      // 가장 급한 적(방벽에 가장 가까운 적) 쪽으로 이동. 사람처럼 0.25초에 한 번만 판단
      if (R.time >= nextAct) {
        nextAct = R.time + 0.25;
        let t = null, tv = -1e9;
        for (const e of R.enemies) { const v = e.y + (e.kind === 'boss' ? 60 : 0) + (e.kind === 'tank' ? 30 : 0); if (v > tv) { tv = v; t = e; } }
        if (t) R.hero.tx = t.x;
        if (R.charges > 0) {
          if (smart && R.holds > 1) {
            const r = R.reels;
            if (r[0] === r[1]) R.held[0] = R.held[1] = true; else if (r[1] === r[2]) R.held[1] = R.held[2] = true; else if (r[0] === r[2]) R.held[0] = R.held[2] = true;
          }
          startSpin();
        }
      }
      update(1 / 30);
      const b = Math.floor((R.wave - 1) / 5), v = 1 - R.hp / R.maxHp; if (!(peak[b] >= v)) peak[b] = v;
    }
    return { win: R.win, wave: R.wave, spins: R.spins, time: Math.round(R.time), hp: R.hp, peak, lv: Object.assign({}, R.lv) };
  }
  window.__sim = function (stage, n, smart, up, god) {
    const keep = S; SIM = true; S = defSave(); if (up) Object.assign(S.up, up);
    if (up && up.hero) { S.hero = up.hero; S.heroes[up.hero] = true; delete S.up.hero; }
    let wins = 0, waves = 0, spins = 0, time = 0; const dist = {}, peak = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const r = simRun(stage, smart, god);
      r.peak.forEach((v, k) => { peak[k] += v / n; });
      if (r.win) wins++; waves += r.wave; spins += r.spins; time += r.time;
      const key = r.win ? 'win' : 'w' + (Math.floor((r.wave - 1) / 5) * 5 + 1) + '+'; dist[key] = (dist[key] || 0) + 1;
    }
    SIM = false; S = keep; R = null;
    return { winRate: wins / n, avgWave: waves / n, avgSpins: spins / n, avgTime: time / n, dist, lostHp: peak.map(v => Math.round(v * 100)) };
  };

  // ═══════════════ 화면 공통 ═══════════════
  function fmt(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e4) return Math.round(n / 1e3) + 'k';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
    return String(Math.round(n));
  }
  let selTrial = 0; // 홈에서 고른 시련 단계
  let screen = 'home', modalOpen = false, modalClosable = null, toastT = 0;
  function show(name) {
    screen = name;
    $('home').classList.toggle('hidden', name !== 'home');
    $('game').classList.toggle('hidden', name !== 'game');
    if (name === 'home') { renderHome(); setTimeout(cloudMaybeAsk, 0); }
  }
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), Math.max(1600, String(msg).length * 75)); // 긴 글은 읽을 시간을 더 준다
  }
  let bannerT = 0;
  function banner(msg) {
    const m = $('banner'); m.textContent = msg; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop');
    clearTimeout(bannerT); bannerT = setTimeout(() => { if (m.textContent === msg) m.textContent = ''; }, 1800);
  }
  function setHint(s) { if (!SIM) $('hint').textContent = s; }
  /** 창 띄우기. acts: data-a 값 → 함수. onBack: 뒤로 가기를 눌렀을 때 (없으면 닫을 수 없는 창) */
  /** key: 같은 창을 다시 그릴 때(강화 한 번 사고 목록을 새로 그리는 경우 등) 스크롤 위치를 유지하기 위한 이름 */
  let modalKey = '', modalAt = 0;
  function modal(html, acts, onBack, key) {
    const card = $('modalCard');
    const same = key && key === modalKey && modalOpen;
    const keep = same ? card.scrollTop : 0;
    if (!same) modalAt = Date.now(); // 새 창이 뜬 직후에는 잠깐 입력을 받지 않는다(두드리던 손가락이 새 창의 단추를 누르는 것 방지)
    dragging = false; dragId = null;
    card.innerHTML = html; card.scrollTop = keep; modalKey = key || '';
    $('modal').classList.remove('hidden'); modalOpen = true; modalClosable = onBack || null;
    card.querySelectorAll('[data-a]').forEach(el => {
      el.addEventListener('click', ev => {
        ev.stopPropagation();
        if (Date.now() - modalAt < 350) return;
        const f = acts[el.dataset.a]; if (!f) return;
        sfx.click();
        // 창 안에서 생긴 문제로 게임 전체가 멈추지 않게 한다
        try { f(el); } catch (e) { console.error(e); toast(TR('잠시 문제가 생겼어요. 다시 눌러 주세요')); }
      });
    });
  }
  function closeModal() { $('modal').classList.add('hidden'); modalOpen = false; modalClosable = null; modalKey = ''; lastTs = 0; }

  // ═══════════════ 광고·결제 ═══════════════
  const adCb = {};
  const adLabel = txt => (S.noAds ? '🎁 ' : TR('📺 광고 보고 ')) + txt;
  const adAt = {};
  function watchAd(tag, cb) {
    if (S.noAds) { cb(true); return; }
    // 같은 광고를 연달아 누르면 한 번만 처리(보상이 사라지지 않게). 다만 결과가 90초 넘게 안 오면 다시 누를 수 있게 한다
    if (adCb[tag] && Date.now() - (adAt[tag] || 0) < 90000) return;
    adAt[tag] = Date.now();
    if (window.Native && Native.showRewarded) { adCb[tag] = cb; Native.showRewarded(tag); }
    else { adCb[tag] = cb; toast(TR('(시험 화면) 광고를 본 것으로 처리')); setTimeout(() => { delete adCb[tag]; cb(true); }, 300); }
  }
  window.onRewarded = function (tag, ok, why) {
    const cb = adCb[tag]; delete adCb[tag];
    if (!ok && why !== 'busy') toast(why === 'noad' ? TR('지금은 광고를 불러올 수 없어요. 잠시 후 다시 해 주세요') : TR('광고를 끝까지 봐야 보상을 받아요'));
    if (cb) cb(!!ok);
  };
  let prices = {}, shopOpen = false, pricesAsked = false, buyAt = 0;
  window.onPrices = function (p) { if (!p || !Object.keys(p).length) return; const same = JSON.stringify(p) === JSON.stringify(prices); prices = p; if (shopOpen && !same) openShop(); }; // 같은 가격표로는 다시 그리지 않는다(누르던 단추가 사라지지 않게) // 빈 가격표로는 다시 그리지 않는다
  window.onPurchase = function (id) {
    const p = PRODUCTS.find(x => x.id === id);
    if (!p || !p.gems) return false;
    S.gems += p.gems;
    // 저장에 실패하면 받았다고 답하지 않는다(안드로이드가 다음 실행 때 다시 준다)
    if (!save()) { S.gems -= p.gems; toast(TR('저장 공간이 부족해 보석을 받지 못했어요. 공간을 비우고 앱을 다시 켜 주세요')); return false; }
    try { sfx.gem(); toast(TR`보석 ${p.gems.toLocaleString()}개를 받았어요`); refreshOpen(); } catch (e) { /* 지급은 끝났다 */ }
    return true;
  };
  window.onOwned = function (ids) {
    let changed = false;
    (ids || []).forEach(id => {
      if (id === 'remove_ads' && !S.noAds) { S.noAds = true; changed = true; toast(TR('이제 광고 없이 보상을 받아요')); }
      if (id === 'starter_pack' && !S.starter) { S.starter = true; S.gems += 1200; changed = true; toast(TR('스타터 팩을 받았어요')); }
      if (id === 'hold_plus' && !S.holdPlus) { S.holdPlus = true; changed = true; toast(TR('고정 횟수가 늘었어요')); }
      if (id === 'pick_four' && !S.pickFour) { S.pickFour = true; changed = true; toast(TR('이제 특성을 4개 중에서 골라요')); }
    });
    if (changed) { save(); sfx.gem(); refreshOpen(); }
  };
  const ownedProd = id => (id === 'remove_ads' && S.noAds) || (id === 'starter_pack' && S.starter) || (id === 'hold_plus' && S.holdPlus) || (id === 'pick_four' && S.pickFour);
  window.onPurchaseFailed = function (id, why) {
    buyAt = 0;
    if (why === 'canceled') return;
    if (why === 'pending') { toast(TR('결제 승인을 기다리는 중이에요. 승인되면 자동으로 지급돼요')); return; }
    toast(why === 'unavailable' ? TR('스토어 상품을 불러오지 못했어요. 인터넷 연결을 확인하고 잠시 후 다시 해 주세요') : TR('결제가 완료되지 않았어요. 다시 시도해 주세요'));
  };
  function refreshOpen() {
    buyAt = 0;
    const re = { shop: openShop, upgrade: openUpgrade, hero: openHero, daily: openDaily }[modalKey];
    if (modalOpen && re) re(); else if (screen === 'home' && !modalOpen) renderHome();
  }

  // ═══════════════ 홈 ═══════════════
  function today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  /** 날짜가 바뀌었는가. 기기 날짜를 과거로 돌린 경우는 새 날로 치지 않는다(하루 보상을 반복해서 받는 것 방지) */
  function newDay(saved) {
    const n = new Date(), num = n.getFullYear() * 10000 + (n.getMonth() + 1) * 100 + n.getDate();
    if (num < (S.lastDay || 0)) return false;
    if (saved === today()) return false;
    S.lastDay = num; return true;
  }
  function dailyState() {
    if (newDay(S.daily.day)) { S.daily = { day: today(), login: false, boxes: 0 }; save(); }
    return S.daily;
  }
  function renderHome() {
    $('homeGems').textContent = S.gems.toLocaleString(); $('homeGold').textContent = Math.floor(S.gold).toLocaleString();
    const st = S.stage, best = S.best[st] || 0;
    $('stName').textContent = st + '. ' + chOf(st).name;
    $('coinIc').innerHTML = COIN;
    $('stInfo').innerHTML = chOf(st).rule + (stMod(st).desc ? `<br><b style="color:#ffd84a">${stMod(st).name}</b>: ${stMod(st).desc}<br>` : ' · ') + TR`승리 시 ${COIN}${Math.round(gemsFor(st, WAVES, true) * (1 + 0.25 * selTrial)) + (S.first[st] ? 0 : 100 + 20 * st) + (selTrial > (S.trial[st] || 0) ? Math.round(60 * selTrial * (1 + st / 10)) : 0)}` + (best ? TR` · 최고 ${best >= WAVES ? TR('클리어') : best + TR('웨이브')}` : '');
    $('stPrev').disabled = st <= 1; $('stNext').disabled = st >= S.stageMax;
    // 시련: 깬 스테이지를 더 어렵게 다시 도전한다 (단계마다 적 체력 +30%, 골드 +25%)
    const tmax = S.first[st] ? Math.min(5, (S.trial[st] || 0) + 1) : 0; if (selTrial > tmax) selTrial = 0;
    $('trialPick').classList.toggle('hidden', !tmax);
    $('trName').textContent = selTrial ? TR`시련 ${selTrial}단계 · 적 체력 +${selTrial * 30}% · 골드 +${selTrial * 25}%` : TR`시련 0단계 (최고 ${S.trial[st] || 0}/5 돌파)`;
    $('trPrev').disabled = selTrial <= 0; $('trNext').disabled = selTrial >= tmax;
    $('btnSound').textContent = S.sound ? TR('🔊 효과음 켜짐') : TR('🔇 효과음 꺼짐');
    $('btnMusic').textContent = S.music ? TR('🎵 음악 켜짐') : TR('🎵 음악 꺼짐');
    $('btnHero').innerHTML = TR`<img src="${SPR.heroURL(S.hero)}" alt=""><span>${heroOf(S.hero).name} <span class="lv">Lv.${heroLv(S.hero)}</span><small>영웅 ${HEROES.filter(H => S.heroes[H.id]).length}/${HEROES.length}명 보유</small></span><span class="chg">영웅 교체 ▸</span>`;
    $('btnHero').classList.toggle('dot', HEROES.some(H => !S.heroes[H.id] && ((H.cost && S.gold >= H.cost) || (H.gem && S.gems >= H.gem))));
    SPR.logo($('logoArt'), S.hero);
    const d = dailyState();
    $('btnDaily').classList.toggle('dot', !d.login || d.boxes < 3);
    $('btnDailyRun').classList.toggle('dot', !dailyRunState().got);
    $('btnUpgrade').classList.toggle('dot', UPS.some(u => S.up[u.id] < u.max && S.gold >= u.cost(S.up[u.id])));
  }
  // 강화는 두 가지 재화로 살 수 있다: 골드(플레이로 버는 재화)와 보석(상점에서 사는 재화, 출석으로도 조금 받는다).
  // 어느 쪽으로 사든 결과는 똑같이 확정이다(확률 요소 없음).
  const GEM_RATE = 20; // 보석 1개 = 골드 20
  const gemCost = gold => Math.max(1, Math.ceil(gold / GEM_RATE));
  function pay(cur, gold) {
    if (cur === 'gem') { const c = gemCost(gold); if (S.gems < c) { toast(TR('보석이 부족해요. 골드로도 살 수 있어요')); sfx.deny(); return false; } S.gems -= c; return true; }
    if (S.gold < gold) { toast(TR('골드가 부족해요. 전투에서 모을 수 있어요')); sfx.deny(); return false; }
    S.gold -= gold; return true;
  }
  const goldBtn = (a, id, gold) => `<span class="buy">
      <button class="g ${S.gold >= gold ? '' : 'lack'}" data-a="${a}" data-id="${id}" data-cur="gold">${COIN} ${gold.toLocaleString()}</button></span>`;
  const buyBtns = (a, id, gold) => `<span class="buy">
      <button class="g ${S.gold >= gold ? '' : 'lack'}" data-a="${a}" data-id="${id}" data-cur="gold">${COIN} ${gold.toLocaleString()}</button>
      <button class="d ${S.gems >= gemCost(gold) ? '' : 'lack'}" data-a="${a}" data-id="${id}" data-cur="gem">💎 ${gemCost(gold).toLocaleString()}</button></span>`;
  const wallet = () => `${COIN} ${Math.floor(S.gold).toLocaleString()} · 💎 ${S.gems.toLocaleString()}`;
  function openUpgrade() {
    shopOpen = false;
    let h = TR`<h2>업그레이드</h2><div class="sub">${wallet()}<br>골드나 보석 중 편한 쪽으로 살 수 있어요. 한 번 사면 계속 유지돼요.</div>`;
    UPS.forEach(u => {
      const l = S.up[u.id], maxed = l >= u.max;
      h += `<div class="row ${maxed ? 'done' : ''}"><span class="ic">${u.icon}</span><span class="tx"><b>${u.name} Lv.${l}</b><small>${u.desc(l)}${maxed ? '' : ' → ' + u.desc(l + 1).replace(/^[^\d+]*/, '')}</small></span>${maxed ? TR('<span class="price">최대</span>') : (u.goldOnly ? goldBtn : buyBtns)('up', u.id, u.cost(l))}</div>`;
    });
    // 운을 보완하는 선택권: 확률은 바꾸지 않고 선택지만 넓힌다
    PERKS.forEach(k => {
      const own = S[k.flag];
      h += `<div class="row ${own ? 'done' : ''}"><span class="ic">${k.icon}</span><span class="tx"><b>${k.name}</b><small>${k.desc}</small></span>${own ? TR('<span class="price">보유</span>') : buyBtns('perk', k.flag, k.cost)}</div>`;
    });
    h += TR`<button class="big gray" data-a="close">닫기</button>`;
    const back = () => { closeModal(); renderHome(); };
    modal(h, {
      perk: el => {
        const k = PERKS.find(x => x.flag === el.dataset.id); if (S[k.flag]) return;
        if (!pay(el.dataset.cur, k.cost)) return;
        S[k.flag] = true; save(); sfx.buy(); openUpgrade();
      },
      up: el => {
        const u = UPS.find(x => x.id === el.dataset.id), l = S.up[u.id];
        if (l >= u.max) return;
        if (!pay(u.goldOnly ? 'gold' : el.dataset.cur, u.cost(l))) return;
        S.up[u.id]++; save(); sfx.buy(); openUpgrade();
      },
      close: back,
    }, back, 'upgrade');
  }
  function openHero() {
    shopOpen = false;
    if (S.stageMax > 10 && !S.heroes.lucky) { S.heroes.lucky = true; save(); }
    let h = TR`<h2>영웅</h2><div class="sub">${wallet()}<br>영웅마다 능력과 룬이 나오는 비율이 달라요. 레벨을 올리면 그 영웅의 피해가 레벨마다 +5%</div>`;
    HEROES.forEach(H => {
      const own = !!S.heroes[H.id], sel = S.hero === H.id, lv = heroLv(H.id);
      let right;
      if (own) {
        right = `<span class="buy"><button class="g sel" data-a="sel" data-id="${H.id}">${sel ? TR('출전 중') : TR('선택')}</button>` +
          (lv >= HERO_LV_MAX ? '' : TR`<button class="g ${S.gold >= heroLvCost(lv) ? '' : 'lack'}" data-a="lvHero" data-id="${H.id}" data-cur="gold">레벨업 ${COIN} ${heroLvCost(lv).toLocaleString()}</button><button class="d ${S.gems >= gemCost(heroLvCost(lv)) ? '' : 'lack'}" data-a="lvHero" data-id="${H.id}" data-cur="gem">레벨업 💎 ${gemCost(heroLvCost(lv)).toLocaleString()}</button>`) + '</span>';
      } else if (H.need) right = TR`<span class="price">스테이지 ${H.need} 클리어 시 획득</span>`;
      else if (H.gem) right = `<span class="buy"><button class="d ${S.gems >= H.gem ? '' : 'lack'}" data-a="buyHero" data-id="${H.id}" data-cur="gem">💎 ${H.gem.toLocaleString()}</button></span>`;
      else right = buyBtns('buyHero', H.id, H.cost);
      h += `<div class="row ${sel ? 'on' : ''}"><span class="ic"><img src="${SPR.heroURL(H.id)}" style="width:40px;height:40px" alt=""></span><span class="tx"><b>${H.name}${own ? ` <span class="lv">Lv.${lv}${lv >= HERO_LV_MAX ? TR(' (최대)') : ''}</span>` : H.gem ? TR(' <span class="lv" style="color:#7fe0ff">보석 전용</span>') : ''}</b><small>${H.desc}${own && lv > 1 ? TR` · 레벨 보너스 피해 +${(lv - 1) * 5}%` : ''}</small></span>${right}</div>`;
    });
    h += TR`<button class="big gray" data-a="close">닫기</button>`;
    const back = () => { closeModal(); renderHome(); };
    modal(h, {
      sel: el => { if (S.hero === el.dataset.id) return; S.hero = el.dataset.id; save(); sfx.gem(); openHero(); },
      lvHero: el => {
        const id = el.dataset.id, lv = heroLv(id); if (!S.heroes[id] || lv >= HERO_LV_MAX) return;
        if (!pay(el.dataset.cur, heroLvCost(lv))) return;
        S.heroLv[id] = lv + 1; save(); sfx.buy(); toast(TR`${heroOf(id).name} Lv.${lv + 1}! 피해 +${lv * 5}%`); openHero();
      },
      buyHero: el => {
        const H = heroOf(el.dataset.id); if (S.heroes[H.id] || H.need) return;
        if (H.gem) { if (S.gems < H.gem) { toast(TR('보석이 부족해요. 상점에서 살 수 있어요')); sfx.deny(); return; } S.gems -= H.gem; }
        else if (!pay(el.dataset.cur, H.cost)) return;
        S.heroes[H.id] = true; S.hero = H.id; save(); sfx.buy(); toast(TR`${H.name} 영입! 바로 출전합니다`); openHero();
      },
      close: back,
    }, back, 'hero');
  }
  // 보석으로 사는 골드: 1개에 골드 20이 기본이고 큰 꾸러미일수록 덤이 붙는다
  const GOLD_PACKS = [{ gem: 50, gold: 1000, note: TR('보석 50개로 골드 1,000') }, { gem: 200, gold: 4500, note: TR('덤 +500') }, { gem: 500, gold: 12500, note: TR('덤 +2,500') }];
  const GOLD_BOOST_GEM = 600;
  let shopTab = 'use';
  function openShop() {
    shopOpen = true;
    let h = TR`<h2>상점</h2><div class="sub">${wallet()}</div>
      <div class="tabs"><button class="${shopTab === 'use' ? 'on' : ''}" data-a="tab" data-id="use">💎 보석 쓰기</button><button class="${shopTab === 'gem' ? 'on' : ''}" data-a="tab" data-id="gem">보석 충전</button></div>`;
    if (shopTab === 'use') {
      // 보석으로 사는 것들: 골드 꾸러미, 보석 전용 특전, 보석 전용 영웅
      GOLD_PACKS.forEach((p, i) => { h += TR`<div class="row"><span class="ic">${SPR.img('coin', 30)}</span><span class="tx"><b>골드 ${p.gold.toLocaleString()}</b><small>${p.note}</small></span><span class="buy"><button class="d ${S.gems >= p.gem ? '' : 'lack'}" data-a="gold" data-id="${i}">💎 ${p.gem}</button></span></div>`; });
      h += TR`<div class="row ${S.goldBoost ? 'done' : ''}"><span class="ic">💰</span><span class="tx"><b>골드 부스터 <span class="lv" style="color:#7fe0ff">보석 전용</span></b><small>전투에서 얻는 골드 +30% (영구)</small></span><span class="buy"><button class="d ${S.goldBoost || S.gems >= GOLD_BOOST_GEM ? '' : 'lack'}" data-a="boost">${S.goldBoost ? TR('보유') : '💎 ' + GOLD_BOOST_GEM}</button></span></div>`;
      HEROES.filter(H => H.gem).forEach(H => { h += TR`<div class="row ${S.heroes[H.id] ? 'done' : ''}"><span class="ic"><img src="${SPR.heroURL(H.id)}" style="width:40px;height:40px" alt=""></span><span class="tx"><b>${H.name} <span class="lv" style="color:#7fe0ff">보석 전용 영웅</span></b><small>${H.desc}</small></span><span class="buy"><button class="d" data-a="hero">${S.heroes[H.id] ? TR('보유') : '💎 ' + H.gem.toLocaleString()}</button></span></div>`; });
      h += TR`<div class="note">보석은 여기 말고도 업그레이드와 영웅 레벨업을 바로 사는 데 쓸 수 있어요. 보석은 출석·오늘의 도전·광고 선물로도 조금씩 모여요.</div>`;
    } else {
      PRODUCTS.forEach(p => {
        const owned = ownedProd(p.id);
        h += `<div class="row ${owned ? 'done' : ''}"><span class="ic">${p.icon}</span><span class="tx"><b>${p.name}</b><small>${p.desc}</small></span><span class="buy"><button class="g" data-a="buy" data-id="${p.id}">${owned ? TR('보유') : (prices[p.id] || p.price)}</button></span></div>`;
      });
      h += TR`<div class="note">모든 스테이지는 결제 없이 클리어할 수 있어요. 무작위로 결과가 갈리는 상품은 팔지 않고, 모든 상품의 효과는 적힌 그대로예요. 룬 강화는 적을 처치해 채운 충전으로만 할 수 있고, 룬 강화 횟수와 확률을 올려 주는 업그레이드(시작 충전·충전 가속·행운)는 골드로만 살 수 있어요.<br>${cloudNote()} 미성년자는 보호자의 동의를 받고 결제해 주세요.</div>`;
      if (cloudState === 'out') h += TR`<button class="g" data-a="cloudIn" style="display:block;margin:8px auto 0">구글 계정에 저장하기</button>`;
      h += TR`<button class="link" data-a="restore" style="display:block;margin:6px auto 0">구매 복원</button>`;
    }
    h += TR`<button class="big gray" data-a="close">닫기</button>`;
    const back = () => { shopOpen = false; closeModal(); renderHome(); };
    modal(h, {
      tab: el => { shopTab = el.dataset.id; modalKey = ''; openShop(); },
      gold: el => {
        const p = GOLD_PACKS[+el.dataset.id]; if (!p) return;
        if (S.gems < p.gem) { toast(TR('보석이 부족해요. [보석 충전]에서 살 수 있어요')); sfx.deny(); return; }
        S.gems -= p.gem; S.gold += p.gold; save(); sfx.buy(); toast(TR`골드 ${p.gold.toLocaleString()}을 받았어요`); openShop();
      },
      boost: () => {
        if (S.goldBoost) { toast(TR('이미 가지고 있어요')); return; }
        if (S.gems < GOLD_BOOST_GEM) { toast(TR('보석이 부족해요. [보석 충전]에서 살 수 있어요')); sfx.deny(); return; }
        S.gems -= GOLD_BOOST_GEM; S.goldBoost = true; save(); sfx.buy(); toast(TR('이제 전투 골드를 30% 더 받아요')); openShop();
      },
      hero: () => { shopOpen = false; openHero(); },
      buy: el => {
        const id = el.dataset.id;
        if (ownedProd(id)) { toast(TR('이미 가지고 있어요')); return; }
        if (Date.now() - buyAt < 2500) return; buyAt = Date.now(); // 연달아 눌러 결제 창이 두 번 뜨지 않게
        if (window.Native && Native.buy) { toast(TR('결제 창을 여는 중…')); Native.buy(id); }
        else toast(TR('구글 플레이에서 설치한 앱에서만 구매할 수 있어요'));
      },
      cloudIn: () => { if (hasCloud() && Native.cloudSignIn) { toast(TR('구글 플레이 게임즈에 로그인하는 중…')); Native.cloudSignIn(); } },
      restore: () => { if (window.Native && Native.restore) { Native.restore(); toast(TR('구매 내역을 확인하고 있어요')); } else toast(TR('구글 플레이에서 설치한 앱에서만 쓸 수 있어요')); },
      close: back,
    }, back, 'shop');
    if (window.Native && Native.requestPrices && !Object.keys(prices).length && !pricesAsked) { pricesAsked = true; Native.requestPrices(); } // 창을 열 때마다가 아니라 한 번만 묻는다
  }
  function openDaily() {
    shopOpen = false;
    const d = dailyState();
    let h = TR`<h2>오늘의 보상</h2><div class="sub">${wallet()}<br>매일 자정에 다시 받을 수 있어요</div>`;
    h += TR`<div class="row ${d.login ? 'done' : ''}"><span class="ic">📅</span><span class="tx"><b>출석 보상</b><small>하루 한 번 보석 15개</small></span><span class="buy"><button class="d" data-a="login">${d.login ? TR('받음') : TR('받기')}</button></span></div>`;
    h += TR`<div class="row ${d.boxes >= 3 ? 'done' : ''}"><span class="ic">🎁</span><span class="tx"><b>광고 선물 (오늘 ${3 - d.boxes}번 남음)</b><small>${S.noAds ? TR('보석 10개') : TR('광고를 보고 보석 10개')}</small></span><span class="buy"><button class="d" data-a="box">${d.boxes >= 3 ? TR('내일 다시') : (S.noAds ? TR('받기') : TR('📺 보기'))}</button></span></div>`;
    h += TR`<button class="big gray" data-a="close">닫기</button>`;
    const back = () => { closeModal(); renderHome(); };
    modal(h, {
      login: () => { if (d.login) { toast(TR('오늘은 이미 받았어요')); return; } d.login = true; S.gems += 15; save(); sfx.gem(); toast(TR('보석 15개를 받았어요')); openDaily(); },
      box: () => {
        if (d.boxes >= 3) { toast(TR('오늘 상자는 다 받았어요')); return; }
        watchAd('box', ok => { if (!ok) return; const dd = dailyState(); if (dd.boxes >= 3) return; dd.boxes++; S.gems += 10; save(); sfx.gem(); toast(TR('보석 10개를 받았어요')); if (modalOpen && modalKey === 'daily') openDaily(); else if (screen === 'home' && !modalOpen) renderHome(); });
      },
      close: back,
    }, back, 'daily');
  }
  function openLang() {
    modal('<h2>🌐 Language</h2><div class="langs">' + I18N.list.map(x => '<button class="big' + (x[0] === I18N.lang ? ' gold' : '') + '" data-a="l_' + x[0] + '">' + x[1] + '</button>').join('') + '</div><button class="link" data-a="close" style="display:block;margin:10px auto 0">✕</button>',
      Object.assign({ close: closeModal }, ...I18N.list.map(x => ({ ['l_' + x[0]]: () => { if (x[0] === I18N.lang) closeModal(); else { save(); I18N.set(x[0]); } } }))), closeModal);
  }
  function openHelp(then) {
    const back = () => { closeModal(); if (then) then(); };
    modal(TR`<h2>게임 방법</h2><div class="help">
      <p>① 화면(아래 룬석 판 포함)을 <b>좌우로 끌면</b> 마법사가 움직입니다. 마법탄은 자동으로 나갑니다.</p>
      <p>② 몬스터는 <b>세 갈래 길</b>로 내려옵니다. 길마다 <b>문</b>이 있고 체력이 따로라서, 한 문이라도 무너지면 패배입니다.</p>
      <p>③ 적을 쓰러뜨리면 게이지가 차고, 가득 차면 <b>룬 강화</b> 충전이 생깁니다 (3회까지 저장, 넘치면 <b>과충전</b>으로 다음 결과가 커짐).</p>
      <p>④ 룬석 세 개에 나온 룬으로 강화됩니다. 셋 다 다르면 가운데 룬 <b>+2</b>, 두 개가 같으면 <b>더블 +4</b>, 세 개가 같으면 <b>트리플 +10과 필살기</b>(전체 공격 + 한 번 더)!</p>
      <p>⑤ 룬석을 눌러 <b>고정</b>하면 다음에도 그 룬이 그대로 남습니다. 더블이 안 나오면 <b>더블 확정</b> 칸이 차고, 다 차면 다음엔 반드시 더블 이상.</p>
      <p>⑥ 두 룬이 모두 10레벨이면 <b>룬 진화</b>! (예: 화력 + 폭발 = 유성탄) 조합은 확률표에서 볼 수 있어요.</p>
      <p>⑦ 5웨이브마다 <b>보스</b>. 옆길로 옮길 때 <b>약점</b>이 드러나 피해 2배. 문에 닿으면 문 체력을 ${B.pushDmg} 깎고 밀려난다(문 보강이 중요). 보스·엘리트를 잡으면 <b>특성</b> 선택.</p>
      <p>⑧ 떨어지는 <b>보급품</b>은 그 길로 가서 받습니다. 길을 가로지르는 <b>보너스 별</b>을 잡으면 충전 +1.</p>
      <p>⑨ 업그레이드는 <b>골드</b>(전투 보상)나 <b>보석</b>(상점·출석) 어느 쪽으로든 살 수 있습니다. 깬 스테이지는 <b>시련</b>으로 더 어렵게 다시 도전할 수 있어요.</p>
      </div><button class="link oddsLink" data-a="odds">룬 확률표 보기</button><button class="big gold" data-a="close">확인</button>`, { close: back, odds: () => openOdds(() => openHelp(then)) }, back);
  }

  // ═══════════════ 전투 화면 ═══════════════
  const reelEls = () => document.querySelectorAll('.reel');
  const ui = {
    spinStart() {
      if (SIM) return;
      sfx.spin();
      reelEls().forEach((el, i) => {
        el.classList.remove('win', 'triple', 'stop', 'held', 'dim'); el.querySelector('u').textContent = '';
        if (!R.spin.heldAtStart[i]) el.classList.add('rolling'); else el.classList.add('held');
      });
    },
    reelStop(i) {
      if (SIM) return;
      const el = reelEls()[i], was = el.classList.contains('rolling');
      el.classList.remove('rolling', 'held'); el.querySelector('.sym').src = symIcon(R.reels[i]);
      if (was) { el.classList.add('stop'); sfx.stop(i); haptic(8); }
      if (R.spin && R.spin.tease && i !== R.spin.last && R.spin.done.filter(Boolean).length === 2) sfx.tease(); // 마지막 룬이 뜸을 들인다
    },
    spinResult(kind, sym, gain, winIdx, oc) {
      if (SIM) return;
      const els = reelEls(), T = SYMS[sym];
      // 어느 룬석이 뽑혔는지 한눈에 보이게: 뽑힌 룬석은 빛나고 "+숫자"가 붙고, 나머지는 흐려진다
      els.forEach((el, i) => {
        const hit = winIdx.indexOf(i) >= 0;
        el.classList.toggle('dim', !hit && !(R.bonus && R.held[i]));
        if (hit) el.classList.add(kind === 'triple' ? 'triple' : 'win');
        el.querySelector('u').textContent = hit && i === winIdx[winIdx.length > 1 ? 1 : 0] ? '+' + gain : '';
      });
      if (oc) fxText(R.hero.x, HERO_Y - 40, TR`과충전 +${oc * 2}`, '#ffd84a', 14);
      if (kind === 'triple') { banner(R.bonus ? TR`트리플!! ${T.name} +${gain} · 필살기 + 한 번 더!` : TR`트리플!! ${T.name} +${gain} · 필살기!`); sfx.triple(); sfx.boom(); haptic(90); addFx({ k: 'ring', x: R.hero.x, y: HERO_Y, r: 420, color: T.color, t: 0, life: 0.5 }); }
      else if (kind === 'pair') { banner(TR`더블! ${T.name} +${gain}`); sfx.pair(); haptic(25); }
      else { banner(TR`${T.name} +${gain} (가운데 룬)`); sfx.single(); }
      const chip = $('chip_' + sym); if (chip) { chip.classList.remove('up'); void chip.offsetWidth; chip.classList.add('up'); }
      if (S.tut === 1) { S.tut = 2; save(); setHint(kind === 'single' ? TR('룬석 두 개가 같으면 더블! 더 크게 오릅니다') : TR('더블! 같은 룬석 두 개라 더 크게 올랐어요')); }
      else if (S.tut >= 3 || R.spins > 3) setHint(`${T.name} Lv.${R.lv[sym]} → ${statText(sym)}`);
      ui.reels(); ui.chips();
    },
    reels() {
      if (SIM) return;
      reelEls().forEach((el, i) => {
        if (!R.spin) { el.querySelector('.sym').src = symIcon(R.reels[i]); el.classList.toggle('held', R.held[i]); }
      });
    },
    chips() {
      const inEvo = s => EVOS.some(E => evo(E.id) && (E.a === s || E.b === s));
      $('chips').innerHTML = ORDER.map(s => `<div class="chip ${R.weights[s] ? '' : 'sealed'} ${inEvo(s) ? 'evo' : ''}" id="chip_${s}">${SPR.img(s, 17)}<b>${R.lv[s]}</b></div>`).join('');
    },
    relicModal(opts, mid) {
      let h = TR`<h2>특성 선택</h2><div class="sub">${mid ? TR('엘리트') : TR('보스')} 처치! 하나를 고르세요</div>`;
      opts.forEach((r, i) => { h += `<button class="pick" data-a="p" data-i="${i}"><span class="ic">${r.icon}</span><span><b>${r.name}</b><small>${r.desc}</small></span></button>`; });
      // 운 보완: 마음에 드는 각인이 없으면 판당 한 번 다시 뽑을 수 있다
      if (!R.rerolled) h += TR`<button class="big violet" data-a="re">${adLabel(TR('선택지 바꾸기'))}<small>판당 1회</small></button>`;
      h += TR`<button class="link oddsLink" data-a="odds">확률표 보기</button>`;
      modal(h, {
        p: el => {
          takeRelic(opts[+el.dataset.i]); closeModal(); sfx.charge();
          ui.reels(); ui.chips(); if (!mid) startWave(R.wave + 1);
        },
        odds: () => openOdds(() => ui.relicModal(opts, mid)),
        re: () => watchAd('reroll', ok => { if (ok && R && !R.rerolled && modalOpen && modalKey === 'relic') { R.rerolled = true; ui.relicModal(pickRelics(S.pickFour ? 4 : 3), mid); } }),
      }, null, 'relic');
    },
  };

  /** 확률표. reopen: 닫을 때 돌아갈 창(없으면 그냥 닫는다). 전투 밖에서 열면 지금 고른 영웅으로 막 시작한 판을 기준으로 보여 준다 */
  function openOdds(reopen) {
    let preview = false;
    if (!R) { const s = SIM; SIM = true; try { newRun(S.stage, 0); } finally { SIM = s; } preview = true; }
    try { oddsModal(reopen, preview); } finally { if (preview) R = null; }
  }
  function oddsModal(reopen, preview) {
    const done = reopen || closeModal;
    let sum = 0; for (const t in R.weights) sum += R.weights[t];
    let triple = 0, pair = 0, rows = '';
    const list = [];
    for (const t in R.weights) {
      const p = R.weights[t] / sum * (1 - R.wildP); list.push([t, p]);
      rows += `<tr><td>${SPR.img(t, 18)} ${SYMS[t].name} <small style="color:#98a4d6">${SYMS[t].desc}</small></td><td>${(p * 100).toFixed(1)}%</td></tr>`;
    }
    list.push([WILD, R.wildP]);
    rows += TR`<tr><td>${SPR.img('wild', 18)} 만능 룬 <small style="color:#98a4d6">어떤 룬과도 짝이 됨</small></td><td>${(R.wildP * 100).toFixed(1)}%</td></tr>`;
    // 결과 확률은 실제 판정 함수(matchOf)로 모든 경우를 세어서 구한다 → 표와 실제가 어긋날 수 없다
    for (const a of list) for (const b of list) for (const c of list) {
      const k = matchOf([a[0], b[0], c[0]]).kind, p = a[1] * b[1] * c[1];
      if (k === 'triple') triple += p; else if (k === 'pair') pair += p;
    }
    const pool = relicPool(); let rsum = 0; pool.forEach(r => { rsum += r.w; });
    const rrows = pool.map(r => `<tr><td>${r.icon} ${r.name}</td><td>${(r.w / rsum * 100).toFixed(1)}%</td></tr>`).join('');
    modal(TR`<h2>룬 확률표</h2><div class="sub">${preview ? TR`지금 고른 영웅(${heroOf(R.hero.id).name})으로 전투를 막 시작했을 때 기준이에요. 전투 중에 열면 그 판의 확률이 나와요.<br>` : ''}룬 한 칸에 각 강화가 나올 확률</div>
      <table class="oddsTable">${rows}</table>
      <table class="oddsTable" style="margin-top:12px">
      <tr><td>셋 다 다름 → 가운데 룬 +${GAIN.single}</td><td>${((1 - pair - triple) * 100).toFixed(1)}%</td></tr>
      <tr><td>더블(둘이 같음) → 그 룬 +${GAIN.pair + R.m.pairBonus}</td><td>${(pair * 100).toFixed(1)}%</td></tr>
      <tr><td>트리플(셋이 같음) → 그 룬 +${GAIN.triple}, 필살기</td><td>${(triple * 100).toFixed(1)}%</td></tr></table>
      <div class="note">고정과 더블 확정을 쓰지 않았을 때의 확률입니다. 숨은 보정은 아래가 전부입니다.<br>
      · <b>더블 확정</b>: 셋이 다 다른 결과가 ${R.pityMax}번 이어지면 다음은 반드시 더블이 됩니다(룬석 두 개를 고정한 룬 강화는 제외).${R.pity >= R.pityMax ? TR(' <b>지금 확정 칸이 가득 차 있습니다.</b>') : ''}<br>
      · <b>보너스 강화</b>: 트리플 뒤에는 그 룬 두 개를 붙잡은 채 무료로 한 번 더 돌립니다(한 번만). 이때는 반드시 더블 이상이고, 트리플이 될 확률은 만능 룬 확률 + 그 룬의 확률입니다.<br>
      · <b>과충전</b>: 충전이 가득일 때 게이지가 더 차면 다음 결과에 단계마다 +2(최대 +6)가 더해집니다.${R.oc ? TR` 지금 +${R.oc * 2}.` : ''}<br>
      · <b>만능 룬</b>: 서로 다른 두 룬과 함께 나오면 가운데 룬(만능 룬이 가운데면 왼쪽 룬)과 짝이 됩니다. 만능 룬 셋이면 룬 확률대로 하나가 정해집니다.<br>
      · <b>첫 판의 첫 룬 강화</b>는 배우기 쉽도록 화력 더블로 정해져 있습니다.<br>
      특성(룬 집중·제외)을 얻으면 확률이 바뀌고 이 표에 바로 반영됩니다. 룬 강화는 적을 처치해 얻는 충전으로만 할 수 있습니다.</div>
      <div class="sub" style="margin-top:14px">룬 진화 (두 룬이 모두 ${EVO_LV}레벨이면 합쳐짐 · 판당 ${EVO_MAX}개까지)</div>
      <table class="oddsTable">${EVOS.map(E => `<tr><td>${SPR.img(E.a, 16)}${SPR.img(E.b, 16)} <b>${E.name}</b> <small style="color:#98a4d6">${E.desc}</small></td><td>${evo(E.id) ? TR('완성') : preview ? '' : R.evos.length >= EVO_MAX ? '—' : (!R.weights[E.a] && R.lv[E.a] < EVO_LV) || (!R.weights[E.b] && R.lv[E.b] < EVO_LV) ? TR('불가') : R.lv[E.a] + ' · ' + R.lv[E.b]}</td></tr>`).join('')}</table>
      <div class="sub" style="margin-top:14px">특성 선택지 한 칸에 각 특성이 나올 확률 (지금 기준, ${S.pickFour ? 4 : 3}칸을 겹치지 않게 뽑음)</div>
      <table class="oddsTable">${rrows}</table>
      <div class="note">보급품: 적 처치 시 ${(Math.min(0.05, 0.011 * R.m.luck) * 100).toFixed(1)}% (최대 5% · 충전 45% · 폭탄 35% · 문 수리 20%, 문이 모두 온전하면 수리 대신 충전), 보스는 100%. 보너스 별: 웨이브마다 ${(Math.min(0.6, 0.3 * R.m.luck) * 100).toFixed(0)}%. 기사회생: 판당 1회 ${(Math.min(0.6, 0.3 * R.m.luck) * 100).toFixed(0)}%. 치명타: ${(R.m.crit * 100).toFixed(0)}%.</div>
      <button class="big gray" data-a="close">${reopen ? TR('돌아가기') : TR('닫기')}</button>`, { close: done }, done, 'odds');
  }
  function openPause() {
    if (modalOpen) return;
    if (!R || R.over) return;
    modal(TR`<h2>일시정지</h2><div class="sub">스테이지 ${R.stage} · 웨이브 ${R.wave}/${WAVES} · ${heroOf(R.hero.id).name} Lv.${heroLv(R.hero.id)}</div>
      <div class="statBox"><b>지금 능력치</b><br>${Object.keys(R.weights).map(s => `${SPR.img(s, 14)} ${SYMS[s].name} Lv.${R.lv[s]} — ${statText(s)}`).join('<br>')}<br>🎯 치명타 확률 <b>${Math.round(Math.min(1, R.m.crit) * 100)}%</b> · 치명타 피해 <b>${Math.round(R.m.critDmg * 100)}%</b><br>⚔️ 전체 피해 배율 <b>${Math.round(R.m.all * 100)}%</b> · 보스 피해 <b>${Math.round(R.m.boss * 100)}%</b></div>
      <button class="big gold" data-a="go">계속하기</button>
      <div class="two"><button class="big gray" data-a="snd">${S.sound ? TR('🔊 효과음 켜짐') : TR('🔇 효과음 꺼짐')}</button><button class="big gray" data-a="mus">${S.music ? TR('🎵 음악 켜짐') : TR('🎵 음악 꺼짐')}</button></div>
      <button class="big gray" data-a="help">게임 방법</button>
      <button class="big gray" data-a="quit">포기하고 나가기</button>`, {
      go: closeModal,
      snd: () => { S.sound = !S.sound; save(); openPause(); },
      mus: () => { S.music = !S.music; save(); openPause(); },
      help: () => openHelp(openPause),
      quit: el => { if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = TR('정말 포기할까요? 한 번 더 누르면 나가요'); return; } closeModal(); R.over = true; R.quit = true; R.revived = true; finishRun(); },
    }, closeModal);
  }

  function finishRun() {
    const won = R.win;
    if (!won && !R.revived) {
      sfx.lose(); haptic(120);
      modal(TR`<h2>문이 무너졌다!</h2><div class="sub">웨이브 ${R.wave}/${WAVES}</div>
        <button class="big gold" data-a="rev">${S.runs < 2 ? TR('🎁 무료로 이어하기') : adLabel(TR('이어하기'))}<small>문 절반 회복 · 졸개 정리 · 충전 +1 (판당 1회)</small></button>
        <button class="big gray" data-a="no">그만하기</button>`, {
        rev: () => { const run = R; const go = ok => { if (ok && R === run && R.over && !R.revived && modalOpen && modalKey === 'lose') { revive(); closeModal(); banner(TR('다시 일어섰다!')); } }; if (S.runs < 2) go(true); else watchAd('revive', go); }, // 처음 두 판은 광고 없이
        no: () => { R.revived = true; R.loseHeard = true; closeModal(); finishRun(); }, // 패배 소리는 방금 났으니 결과 창에서 또 내지 않는다
      }, null, 'lose');
      return;
    }
    const cleared = won ? WAVES : R.wave - 1;
    const firstBonus = won && !R.daily && !S.first[R.stage] ? 100 + 20 * R.stage : 0; // 첫 클리어 보너스
    if (firstBonus) S.first[R.stage] = 1;
    const trialBonus = won && R.trial > (S.trial[R.stage] || 0) ? Math.round(60 * R.trial * (1 + R.stage / 10)) : 0; // 시련 첫 돌파 보너스
    if (trialBonus) S.trial[R.stage] = R.trial;
    const base = Math.round(gemsFor(R.stage, cleared, won) * (1 + 0.25 * R.trial)) + firstBonus + trialBonus;
    const repeat = base - firstBonus - trialBonus; // 광고 2배는 반복 보상만(한 번뿐인 보너스는 두 배가 되지 않는다)
    S.gold += base; S.runs++;
    // 오늘의 도전: 점수 기록과 하루 한 번 보석
    let dailyNote = '';
    if (R.daily) {
      const dr = dailyRunState(), score = cleared * 100 + R.kills;
      if (!dr.got) { dr.got = true; S.gems += 15; dailyNote = TR('오늘의 도전 보상 💎 15 · '); }
      dailyNote += TR`점수 ${score.toLocaleString()}` + (score > dr.best ? TR(' (오늘 최고 기록!)') : TR` · 오늘 최고 ${dr.best.toLocaleString()}`);
      if (score > dr.best) dr.best = score;
    }
    const prevBest = S.best[R.stage] || 0;
    if (!R.daily && cleared > prevBest) S.best[R.stage] = cleared;
    let unlocked = false;
    if (won && !R.daily && S.stageMax <= R.stage && R.stage < MAX_STAGE) { S.stageMax = R.stage + 1; unlocked = true; }
    save();
    if (won) { sfx.win(); haptic(100); } else if (R.quit) sfx.click(); else if (R.loseHeard) R.loseHeard = false; else sfx.lose();
    let doubled = false;
    // 아쉬움과 다음 목표를 보여 줘 "한 판 더"로 이어지게 한다
    const bossLeft = R.enemies.find(e => e.kind === 'boss');
    const near = won ? '' : bossLeft ? TR`보스 체력이 ${Math.max(1, Math.round(bossLeft.hp / bossLeft.max * 100))}% 남아 있었어요` : (Math.ceil(R.wave / 5) * 5 - R.wave <= 0 ? TR('보스가 나오기 직전이었어요') : TR`${Math.ceil(R.wave / 5) * 5 - R.wave}웨이브만 더 버티면 보스였어요`);
    const record = !R.daily && cleared > prevBest && !won ? TR`<div class="badge">새 기록! ${prevBest ? prevBest + ' → ' : ''}${cleared}웨이브</div>` : '';
    const build = ORDER.filter(s => R.lv[s] > 0).sort((a, b) => R.lv[b] - R.lv[a]).map(s => `<span class="bl">${SPR.img(s, 18)}<b>${R.lv[s]}</b></span>`).join('') || TR('<small>강화 없음</small>');
    const draw = () => {
      let next = null; UPS.forEach(u => { const l = S.up[u.id]; if (l < u.max && (!next || u.cost(l) < next)) next = u.cost(l); });
      const upHint = next == null ? '' : S.gold >= next ? TR`<div class="badge ok">지금 살 수 있는 업그레이드가 있어요</div>` : TR`<div class="note" style="text-align:center">다음 업그레이드까지 ${COIN} ${Math.ceil(next - S.gold).toLocaleString()}</div>`;
      modal(TR`<h2>${won ? TR('승리!') : R.quit ? TR('중단') : TR('패배')}</h2><div class="sub">${R.stage}. ${R.ch.name}${R.trial ? TR` · 시련 ${R.trial}단계` : ''}${unlocked ? TR` · 스테이지 ${R.stage + 1} 해금!` : ''}${near && !R.quit ? '<br>' + near : ''}</div>
        ${record}
        ${dailyNote ? `<div class="badge">${dailyNote}</div>` : ''}
        <div class="statLine"><span>돌파한 웨이브</span><b>${cleared}/${WAVES}</b></div>
        <div class="statLine"><span>처치 · 룬 강화</span><b>${R.kills.toLocaleString()} · ${R.spins}회</b></div>
        <div class="statLine"><span>이번 판 룬</span><span class="buildLine">${build}</span></div>
        ${R.evos.length ? TR`<div class="statLine"><span>룬 진화</span><b>${R.evos.map(id => EVOS.find(E => E.id === id).name).join(' · ')}</b></div>` : ''}
        <div class="statLine"><span>획득 골드${firstBonus ? TR(' (첫 클리어 +') + firstBonus + ')' : ''}</span><b>${COIN} ${(doubled ? base + repeat : base).toLocaleString()}</b></div>
        ${upHint}
        ${!doubled && repeat > 0 && S.runs > 2 ? `<button class="big violet" data-a="dbl">${adLabel(TR('골드 2배'))}</button>` : ''}
        <button class="big gold" data-a="again">${won && unlocked ? TR('다음 스테이지') : TR('다시 도전')}</button>
        <div class="two"><button class="big gray" data-a="up">업그레이드</button><button class="big gray" data-a="home">홈으로</button></div>`, {
        dbl: () => watchAd('double', ok => { if (ok && R && !doubled && modalOpen && modalKey === 'result') { doubled = true; S.gold += repeat; save(); sfx.gem(); draw(); } }),
        again: () => { closeModal(); if (won && unlocked) S.stage = R.stage + 1; save(); if (R.daily) startDaily(); else startGame(); },
        home: () => { closeModal(); if (won && unlocked) S.stage = R.stage + 1; save(); R = null; show('home'); },
        up: () => { closeModal(); if (won && unlocked) S.stage = R.stage + 1; save(); R = null; show('home'); openUpgrade(); },
      }, null, 'result');
    };
    draw();
  }

  /** 오늘의 도전: 날마다 규칙이 하나 바뀐다. 점수는 돌파 웨이브 x100 + 처치 수 */
  const DAILY = [
    { name: TR('만능의 날'), desc: TR('만능 룬이 12%로 나옴'), apply: () => { R.wildP = 0.12; } },
    { name: TR('보급의 날'), desc: TR('보급품이 3배 자주 떨어짐'), apply: () => { R.m.luck *= 3; } },
    { name: TR('유리 문의 날'), desc: TR('문 체력 절반, 대신 충전 3회로 시작'), apply: () => { R.gateMax = Math.max(2, Math.ceil(R.gateMax / 2)); R.gate = [R.gateMax, R.gateMax, R.gateMax]; syncHp(); R.charges = 3; } },
    { name: TR('엘리트의 날'), desc: TR('엘리트가 자주 나와 특성 기회가 늘어남'), apply: () => { R.ch = Object.assign({}, R.ch, { elite: true }); } },
    { name: TR('쾌속의 날'), desc: TR('적이 20% 빠르지만 룬 게이지도 50% 빨리 참'), apply: () => { R.ch = Object.assign({}, R.ch, { sp: R.ch.sp * 1.2 }); R.m.gain *= 1.5; } },
    { name: TR('고정의 날'), desc: TR('고정 횟수가 가득 찬 채로 시작하고 최대 +1'), apply: () => { R.holdMax++; R.holds = R.holdMax; } },
  ];
  const dayNum = () => { const d = new Date(); return d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate(); };
  const dailyRule = () => DAILY[dayNum() % DAILY.length];
  function dailyRunState() { if (newDay(S.dailyRun.day)) S.dailyRun = { day: today(), best: 0, got: false }; return S.dailyRun; }
  function dailyStage() { return Math.max(1, Math.min(MAX_STAGE, S.stageMax - 1)); }
  function startDaily() {
    newRun(dailyStage(), 0); R.daily = dailyRule(); R.daily.apply();
    enterBattle(); banner(TR('오늘의 도전: ') + R.daily.name);
  }
  function openDailyRun() {
    shopOpen = false;
    const r = dailyRule(), dr = dailyRunState();
    const back = () => { closeModal(); renderHome(); };
    modal(TR`<h2>오늘의 도전</h2><div class="sub">매일 규칙이 하나 바뀝니다 · 스테이지 ${dailyStage()} 기준</div>
      <div class="row"><span class="ic">📜</span><span class="tx"><b>${r.name}</b><small>${r.desc}</small></span></div>
      <div class="statLine"><span>오늘 최고 점수</span><b>${dr.best.toLocaleString()}</b></div>
      <div class="statLine"><span>오늘의 보상</span><b>${dr.got ? TR('받음') : TR('첫 도전 시 💎 15')}</b></div>
      <div class="note">점수 = 돌파한 웨이브 × 100 + 처치 수. 골드는 평소처럼 받습니다.</div>
      <button class="big gold" data-a="go">도전</button>
      ${dr.best ? TR('<button class="big gray" data-a="share">기록 공유</button>') : ''}
      <button class="big gray" data-a="close">닫기</button>`, {
      go: () => { closeModal(); startDaily(); },
      share: () => {
        const txt = TR`룬빨 마법사 오늘의 도전 [${r.name}] ${dr.best.toLocaleString()}점! 너는 몇 점?`;
        if (window.Native && Native.share) Native.share(txt);
        else if (navigator.share) navigator.share({ text: txt }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast(TR('기록을 복사했어요. 붙여 넣어 공유하세요'))).catch(() => toast(txt));
        else toast(txt);
      },
      close: back,
    }, back, 'dailyrun');
  }
  function startGame() { newRun(S.stage, selTrial); enterBattle(); }
  /** 전투 화면으로 들어가는 공통 처리 */
  function enterBattle() {
    show('game');
    $('banner').textContent = '';
    reelEls().forEach(el => { el.classList.remove('win', 'triple', 'stop', 'held', 'rolling', 'dim'); el.querySelector('u').textContent = ''; });
    if (R.stMod && R.stMod.desc && !R.daily) toast(TR('이번 스테이지 — ') + R.stMod.name + ': ' + R.stMod.desc);
    ui.reels(); ui.chips(); hudCache = {}; musicStart();
    R.first = S.runs === 0; if (R.first) R.need = 6; // 첫 판은 첫 충전이 금방 찬다
    setHint(S.tut === 0 ? TR('화면을 좌우로 끌면 마법사가 움직여요') : '');
  }

  // ═══════════════ 그리기 ═══════════════
  const cv = $('field'), ctx = cv.getContext('2d');
  let K = 1;
  function fit() {
    if (!window.innerWidth || !window.innerHeight) return;
    const sc = Math.min(window.innerWidth / 360, window.innerHeight / 640), oldWall = WALL_Y;
    const st = $('stage');
    st.style.transform = `scale(${sc})`;
    st.style.left = Math.round((window.innerWidth - 360 * sc) / 2) + 'px';
    // 세로로 긴 화면은 배경을 끝까지 채우고 내용만 가운데에 둔다
    const H = Math.max(640, window.innerHeight / sc);
    st.style.top = '0px'; st.style.height = H + 'px'; st.style.setProperty('--off', Math.round((H - 640) / 2) + 'px');
    // 전투 화면은 화면 전체 높이를 쓴다: 위에 상태 줄, 아래에 룬 판, 그 사이가 전부 전장
    // 긴 화면은 카메라 구멍을 피해 조금 내린다. 기기가 알려 주는 안전 영역이 더 크면 그만큼 내린다
    let sat = 0; try { sat = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0) / sc; } catch (e) { /* 무시 */ }
    const topPad = Math.round(Math.max(H > 700 ? 30 : 0, insetTop / sc + 4 * (insetTop > 0), sat ? sat + 4 : 0));
    st.style.setProperty('--toastTop', (topPad + 48) + 'px');
    st.classList.toggle('short', H < 700);
    // 룬석 판: 긴 화면일수록 높게 잡아 룬석을 크게 보여 준다
    const panelH = Math.round(Math.max(204, Math.min(262, 204 + (H - 640) * 0.3))), bh = panelH >= 250 ? 60 : 52, rs = Math.min(92, panelH - 88 - bh);
    const pn = $('panel'); pn.style.setProperty('--ph', panelH + 'px'); pn.style.setProperty('--bh', bh + 'px'); pn.style.setProperty('--rs', rs + 'px');
    FH = Math.floor(H - topPad - 40 - panelH); WALL_Y = FH - 30; HERO_Y = FH - 50; V = WALL_Y / 400;
    $('hud').style.top = topPad + 'px';
    cv.style.top = topPad + 40 + 'px'; cv.style.height = FH + 'px';
    $('panel').style.top = topPad + 40 + FH + 'px';
    $('banner').style.top = topPad + 40 + Math.round(FH * 0.3) + 'px';
    K = Math.min(2.5, sc * (window.devicePixelRatio || 1)); SPR.bake(K);
    const cw = Math.round(FW * K), chh = Math.round(FH * K);
    if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
    const rc = cv.getBoundingClientRect(); cvL = rc.left; cvW = rc.width || 360;
    // 전투 중에 화면 높이가 바뀌면(분할 화면·접이식) 이미 나온 적과 탄환의 위치도 같은 비율로 옮긴다
    if (R && !R.over && oldWall > 0 && oldWall !== WALL_Y) {
      const k = WALL_Y / oldWall;
      R.enemies.forEach(e => { e.y *= k; }); R.bullets.forEach(b => { b.y *= k; b.vy *= k; }); R.picks.forEach(p => { p.y *= k; });
    }
  }
  let cvL = 0, cvW = 360, insetTop = 0, dragging = false, dragId = null, dragX = 0, dragTx = 0;
  /** 안드로이드가 카메라 구멍 높이를 알려 준다(화면 px) */
  window.onInsets = function (top) { insetTop = +top || 0; fit(); };
  window.addEventListener('resize', fit);

  // 입자·숫자는 상한을 두되, 고리·섬광 같은 중요한 연출은 그 상한에 밀려 빠지지 않게 한다
  function addFx(f) { if (R.fx.length < (f.k === 'p' ? 150 : f.k === 'txt' ? 200 : 320)) R.fx.push(f); }
  function fxText(x, y, s, color, size) { addFx({ k: 'txt', x, y: Math.max(14, y), s, color, size, t: 0, life: 0.6 }); }
  function emoji(c, s, x, y, px) { c.font = px + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y + px * 0.06); }

  function render(dt) {
    const c = ctx;
    c.setTransform(K, 0, 0, K, 0, 0); c.clearRect(0, 0, FW, FH);
    if (R.shake > 0) { R.shake -= dt; c.translate((rnd() - 0.5) * 14 * R.shake, (rnd() - 0.5) * 14 * R.shake); }

    // 세 갈래 길 (배경은 전장마다 미리 그려 둔 한 장)
    c.drawImage(SPR.field(R.chi, FW, WALL_Y, K), 0, 0, FW, WALL_Y);
    for (let l = 0; l < 3; l++) {
      // (배경은 아래에서 한 장으로 찍는다)
      // 길마다 위험도(방벽에 가까운 적)만큼 붉게
      let near = 0; for (const e of R.enemies) if (e.lane === l && e.y > near) near = e.y;
      const dz = Math.max(0, (near - WALL_Y * 0.55) / (WALL_Y * 0.45));
      if (dz > 0) { c.fillStyle = `rgba(255,77,109,${0.3 * dz * (0.7 + 0.3 * Math.sin(R.time * 10))})`; c.fillRect(l * LANE_W, WALL_Y * 0.78, LANE_W, WALL_Y * 0.22); } // 문 앞쪽만 붉게(적이 묻히지 않게)
    }
    // 문: 길마다 하나씩, 체력도 따로. 성벽 위에 체력 막대, 가운데에 아치 문
    for (let l = 0; l < 3; l++) {
      const x0 = l * LANE_W, cx = laneX(l), f = Math.max(0, R.gate[l] / R.gateMax), hurt = R.hurtT > 0 && R.hurtLane === l;
      c.fillStyle = hurt ? '#ff4d6d' : '#28304f'; c.fillRect(x0, WALL_Y, LANE_W, FH - WALL_Y);
      c.fillStyle = hurt ? '#ff8fa8' : '#3a456e'; for (let i = 0; i < 5; i++) c.fillRect(x0 + 5 + i * 23, WALL_Y - 4, 15, 7); // 성가퀴
      c.fillStyle = '#0c1020'; c.beginPath(); c.moveTo(cx - 15, FH); c.lineTo(cx - 15, WALL_Y + 16); c.arc(cx, WALL_Y + 16, 15, Math.PI, 0); c.lineTo(cx + 15, FH); c.closePath(); c.fill();
      c.strokeStyle = f > 0.5 ? '#4a5890' : f > 0.25 ? '#ffd84a' : '#ff4d6d'; c.lineWidth = 2; c.stroke();
      if (f <= 0.5) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - 6, WALL_Y + 6); c.lineTo(cx - 1, WALL_Y + 14); c.lineTo(cx - 5, WALL_Y + 22); c.stroke(); } // 금 간 문
      c.fillStyle = '#0c1020'; c.fillRect(x0 + 6, WALL_Y - 12, LANE_W - 12, 6);
      c.fillStyle = f > 0.5 ? '#5fd38a' : f > 0.25 ? '#ffd84a' : '#ff4d6d'; c.fillRect(x0 + 7, WALL_Y - 11, (LANE_W - 14) * f, 4);
      c.font = '800 11px sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#dfe6ff';
      c.fillText(Math.max(0, R.gate[l]) + '/' + R.gateMax, x0 + LANE_W - 7, WALL_Y + 18);
      if (R.tur[l]) { SPR.put(c, 'tower', x0 + 20, WALL_Y + 14, 9); c.font = '800 9px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd84a'; c.fillText('Lv' + R.tur[l], x0 + 20, WALL_Y + 26); }
      if (l) { c.fillStyle = '#141a2c'; c.fillRect(x0 - 1, WALL_Y - 4, 2, FH - WALL_Y + 4); }
    }

    // 보스가 옮겨 갈 길 예고: 그 길 위쪽이 깜빡이고 화살표가 뜬다
    for (const e of R.enemies) if (e.kind === 'boss' && e.nl != null) {
      const a = 0.25 + 0.25 * Math.sin(R.time * 22);
      c.fillStyle = 'rgba(255,210,63,' + a + ')'; c.fillRect(e.nl * LANE_W, 0, LANE_W, WALL_Y);
      c.fillStyle = '#FFD23F'; c.font = '900 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.nl > e.lane ? '▶' : '◀', (e.x + laneX(e.nl)) / 2, e.y);
    }
    // 적
    for (const e of R.enemies) {
      if (e.slowT > 0) { c.beginPath(); c.arc(e.x, e.y, e.r + 3, 0, 6.283); c.fillStyle = 'rgba(127,224,255,.3)'; c.fill(); }
      if (e.weakT > 0) { c.beginPath(); c.arc(e.x, e.y, e.r + 6 + Math.sin(R.time * 20) * 2, 0, 6.283); c.fillStyle = 'rgba(255,216,74,.45)'; c.fill(); }
      if (e.kind === 'gold') { c.beginPath(); c.arc(e.x, e.y, e.r + 5, 0, 6.283); c.fillStyle = 'rgba(255,216,74,.35)'; c.fill(); }
      if (e.frzT > 0) { c.beginPath(); c.arc(e.x, e.y, e.r + 3, 0, 6.283); c.fillStyle = 'rgba(200,240,255,.7)'; c.fill(); }
      SPR.put(c, e.spr, e.x, e.y, e.r * 1.25);
      if (e.flash > 0) { c.globalAlpha = 0.45; c.beginPath(); c.arc(e.x, e.y, e.r, 0, 6.283); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; }
      if (e.hp < e.max || e.kind === 'boss') {
        const w = e.kind === 'boss' ? 70 : 20, f = Math.max(0, e.hp / e.max);
        c.fillStyle = '#000'; c.fillRect(e.x - w / 2, e.y - e.r - 8, w, e.kind === 'boss' ? 6 : 4);
        c.fillStyle = e.kind === 'boss' ? '#ff4d6d' : '#7bd88f'; c.fillRect(e.x - w / 2, e.y - e.r - 8, w * f, e.kind === 'boss' ? 6 : 4);
      }
    }
    // 떨어지는 보급품
    for (const p of R.picks) SPR.put(c, 'pk_' + p.type, p.x, p.y, 13);
    // 탄환: 강화에 따라 색이 달라진다
    const frost = R.lv.frost > 0, blast = R.lv.blast > 0;
    // 탄환: 빛나는 마법탄. 먼저 빛 번짐을 한꺼번에 겹쳐 찍고(밝게 겹치는 방식), 그 위에 심지를 그린다
    const bcol = b => b.tur ? '#E0B0FF' : blast ? '#FFB347' : frost ? '#7FE0FF' : '#FFE9A8';
    c.globalCompositeOperation = 'lighter';
    let gn = 0; for (const b of R.bullets) { if (gn++ > 70) break; SPR.glow(c, bcol(b), b.x, b.y, b.tur ? 9 : 13); }
    c.globalCompositeOperation = 'source-over';
    for (const b of R.bullets) {
      const len = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / len, uy = b.vy / len;
      c.strokeStyle = bcol(b); c.lineWidth = b.tur ? 3 : 5 * (b.big || 1); c.lineCap = 'round';
      c.beginPath(); c.moveTo(b.x - ux * 10, b.y - uy * 10); c.lineTo(b.x, b.y); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = b.tur ? 1.2 : 2; c.beginPath(); c.moveTo(b.x - ux * 4, b.y - uy * 4); c.lineTo(b.x, b.y); c.stroke();
    }
    c.lineCap = 'butt';
    // 주인공
    const h = R.hero;
    c.fillStyle = 'rgba(255,216,74,.18)'; c.beginPath(); c.arc(h.x, HERO_Y, 20, 0, 6.283); c.fill();
    SPR.put(c, 'wizard_' + h.id, h.x, HERO_Y - 6, 15);

    // 효과
    for (const f of R.fx) {
      f.t += dt; const a = Math.max(0, 1 - f.t / f.life);
      c.globalAlpha = a;
      if (f.k === 'txt') {
        c.font = `800 ${f.size}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(f.s, f.x, f.y - f.t * 30); c.fillStyle = f.color; c.fillText(f.s, f.x, f.y - f.t * 30);
      } else if (f.k === 'p') {
        f.x += f.vx * dt; f.y += f.vy * dt; c.fillStyle = f.color; c.fillRect(f.x - 2, f.y - 2, 4, 4);
      } else if (f.k === 'ring') {
        c.beginPath(); c.arc(f.x, f.y, f.r * (0.2 + 0.8 * (f.t / f.life)), 0, 6.283); c.strokeStyle = f.color; c.lineWidth = 4; c.stroke();
      } else if (f.k === 'boom') {
        c.beginPath(); c.arc(f.x, f.y, f.r * (0.4 + 0.6 * (f.t / f.life)), 0, 6.283); c.fillStyle = f.color; c.fill();
      } else if (f.k === 'lane') {
        c.fillStyle = f.color; c.fillRect(f.lane * LANE_W, 0, LANE_W, WALL_Y);
      }
    }
    c.globalAlpha = 1;
    if (R.fx.length) R.fx = R.fx.filter(f => f.t < f.life);
  }

  let hudCache = {};
  function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  function hud() {
    setTxt('hWave', R.wave + '/' + WAVES);
    setTxt('hWaveLabel', isBossWave(R.wave) ? TR('보스전!') : TR('보스까지 ') + (5 - R.wave % 5));
    $('hWaveLabel').style.color = isBossWave(R.wave) ? '#ff4d6d' : '';
    setTxt('hHpLabel', TR`가장 약한 문 ${Math.max(0, R.hp)}/${R.maxHp}`);
    const hp = $('hHp'); hp.style.width = Math.max(0, R.hp / R.maxHp) * 100 + '%'; hp.classList.toggle('low', R.hp / R.maxHp <= 0.35);
    setTxt('hKills', String(R.kills));
    const gz = $('hGauge'), full = R.charges >= MAX_CHARGE && R.oc >= 3;
    gz.style.width = (full ? 1 : Math.min(1, R.gauge / R.need)) * 100 + '%'; gz.classList.toggle('full', full);
    const cs = $('hCharges').children; for (let i = 0; i < cs.length; i++) cs[i].classList.toggle('on', i < R.charges);
    const ocb = $('ocBadge'); ocb.classList.toggle('hidden', !R.oc); if (R.oc) setTxt('ocBadge', TR('과충전 +') + R.oc * 2);
    document.querySelector('.reels').classList.toggle('canhold', !R.spin && !R.bonus && R.holds - R.held.filter(Boolean).length > 0);
    const ok = !R.spin && R.charges > 0, sb = $('btnSpin');
    sb.classList.toggle('off', !ok); sb.classList.toggle('ready', ok);
    const heldN = R.bonus ? 0 : R.held.filter(Boolean).length; // 보너스 강화의 고정은 횟수를 쓰지 않는다
    let dots = ''; for (let i = 0; i < R.holdMax; i++) dots += i < R.holds - heldN ? '●' : '○';
    setTxt('hHold', dots);
    let pd = ''; for (let i = 0; i < R.pityMax; i++) pd += i < R.pity ? '●' : '○';
    setTxt('hPity', pd);
    if (S.tut === 0 && R.hero.moved > 150) { S.tut = 1; save(); setHint(TR('적을 처치해 게이지를 채우세요')); }
    if (S.tut === 2 && R.holds > 0 && !R.spin && R.spins >= 2 && !hudCache.holdHint) { hudCache.holdHint = 1; setHint(TR('룬석을 눌러 고정하면 다음에도 그 룬이 그대로 남아요')); }
    if (S.tut === 2 && R.holdsUsed > 0) { S.tut = 3; save(); setHint(''); }
    if (R.spin && !modalOpen) {
      const keys = Object.keys(R.weights);
      if (!(hudCache.cv = ((hudCache.cv || 0) + 1) % 5)) { // 5프레임에 한 번 무늬를 바꾸고 새기는 소리를 낸다
        document.querySelectorAll('.reel.rolling .sym').forEach(el => { el.src = SPR.url(keys[Math.floor(rnd() * keys.length)]); });
        sfx.carve();
      }
    }
  }

  // ═══════════════ 입력 ═══════════════
  // 끌기는 "상대 이동": 손가락이 움직인 만큼의 1.5배로 마법사가 움직인다.
  // 손가락 위치로 순간이동하지 않으므로 화면 어디를 잡아도 되고, 엄지를 조금만 움직여도 끝에서 끝까지 간다.
  function dragPos(ev) { return (ev.clientX - cvL) / cvW * FW; }
  function dragStart(ev) {
    if (!R || R.over || modalOpen || dragging) return; // 끌고 있는 손가락이 있으면 다른 손가락은 무시한다
    dragging = true; dragId = ev.pointerId; dragX = dragPos(ev); dragTx = R.hero.tx;
    try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }
  }
  function dragMove(ev) {
    if (!dragging || ev.pointerId !== dragId || !R || R.over || modalOpen) return;
    R.hero.tx = Math.max(22, Math.min(FW - 22, dragTx + (dragPos(ev) - dragX) * 1.5));
    // 끝에 닿은 뒤 반대로 돌릴 때 바로 반응하도록 기준점을 당겨 둔다
    dragTx = R.hero.tx; dragX = dragPos(ev);
  }
  function dragEnd(ev) { if (ev && ev.pointerId !== undefined && ev.pointerId !== dragId) return; dragging = false; dragId = null; }
  cv.addEventListener('pointerdown', dragStart);
  cv.addEventListener('pointermove', dragMove);
  cv.addEventListener('pointerup', dragEnd);
  cv.addEventListener('pointercancel', dragEnd);

  // 룬석 판 위에서도 끌면 마법사가 움직인다(엄지를 전장으로 올릴 필요가 없게). 8px 넘게 움직였을 때만 끌기로 보고, 그때는 단추가 눌리지 않게 한다.
  const panelEl = $('panel'); let pDown = false, pDragged = false, pX = 0;
  let pId = null;
  panelEl.addEventListener('pointerdown', ev => { if (pDown) return; pDown = true; pId = ev.pointerId; pDragged = false; pX = ev.clientX; });
  panelEl.addEventListener('pointermove', ev => {
    if (!pDown || ev.pointerId !== pId) return;
    if (!pDragged && Math.abs(ev.clientX - pX) > 16) { pDragged = true; dragStart(ev); }
    if (pDragged) dragMove(ev);
  });
  const pUp = ev => { if (ev.pointerId !== pId) return; pDown = false; pId = null; if (pDragged) dragEnd(ev); };
  panelEl.addEventListener('pointerup', pUp); panelEl.addEventListener('pointercancel', pUp);
  panelEl.addEventListener('click', ev => { if (pDragged) { ev.stopPropagation(); ev.preventDefault(); pDragged = false; } }, true);

  const tap = (id, f) => $(id).addEventListener('click', f);
  tap('btnSpin', () => { if (R && !modalOpen) startSpin(); });
  tap('btnPause', () => { sfx.click(); openPause(); });
  tap('btnOdds', () => { if (R && !R.over) { sfx.click(); openOdds(); } });
  // 자동 강화: 충전이 차면 알아서 새긴다(고정·모으기 전략을 쓰고 싶으면 끈다)
  const autoLabel = () => { $('btnAuto').textContent = S.auto ? TR('자동 강화 켬') : TR('자동 강화 끔'); };
  tap('btnAuto', () => { S.auto = !S.auto; save(); sfx.click(); autoLabel(); }); autoLabel();
  reelEls().forEach(el => el.addEventListener('click', () => { if (R && !modalOpen) toggleHold(+el.dataset.i); }));

  tap('btnPlay', () => { sfx.click(); startGame(); }); // 설명 창 없이 바로 전투(하면서 배운다)
  tap('btnUpgrade', () => { sfx.click(); openUpgrade(); });
  tap('btnShop', () => { sfx.click(); openShop(); });
  tap('btnDaily', () => { sfx.click(); openDaily(); });
  tap('btnDailyRun', () => { sfx.click(); openDailyRun(); });
  tap('btnHero', () => { sfx.click(); openHero(); });
  tap('btnHelp', () => { sfx.click(); openHelp(); });
  $('btnLang').textContent = '🌐 ' + I18N.list.find(x => x[0] === I18N.lang)[1];
  tap('btnLang', () => { sfx.click(); openLang(); });
  tap('btnSound', () => { S.sound = !S.sound; save(); sfx.click(); renderHome(); });
  tap('btnMusic', () => { S.music = !S.music; save(); sfx.click(); renderHome(); });
  tap('stPrev', () => { if (S.stage > 1) { S.stage--; selTrial = 0; save(); sfx.click(); renderHome(); } });
  tap('stNext', () => { if (S.stage < S.stageMax) { S.stage++; selTrial = 0; save(); sfx.click(); renderHome(); } });
  tap('trPrev', () => { if (selTrial > 0) { selTrial--; sfx.click(); renderHome(); } });
  tap('trNext', () => { selTrial++; sfx.click(); renderHome(); });

  // 안드로이드에서 부르는 것들
  window.onBack = function () {
    if (modalOpen) { if (modalClosable) modalClosable(); return 'handled'; }
    if (screen === 'game') { if (R && !R.over) openPause(); else { R = null; show('home'); } return 'handled'; }
    return 'exit';
  };
  window.onAppPause = function () { cloudPush(true); if (screen === 'game' && R && !R.over && !modalOpen) openPause(); audioHide(); };
  window.onAppResume = function () { if (hasCloud() && (cloudState === 'err' || cloudState === 'out')) Native.cloudStart(); else if (cloudFail) cloudPush(true); lastTs = 0; audioShow(); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) audioHide(); else audioShow(); }); // 보험: 안드로이드 쪽 호출이 빠져도 숨겨지면 소리를 멈춘다

  // ═══════════════ 메인 루프 ═══════════════
  let lastTs = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0; lastTs = ts;
    if (screen !== 'game' || !R || SIM) return;
    if (R.freeze > 0) R.freeze -= dt; // 트리플의 순간 정지
    else if (!modalOpen && !R.over) update(dt);
    if (!R) return;
    render(dt); hud();
  }

  if (location.hostname === 'localhost') { // PC 시험용
    window.__R = () => R;
    window.__sfx = sfx; // 소리 점검용
    window.__end = win => { R.win = !!win; R.over = true; if (win) R.wave = WAVES; else R.revived = true; finishRun(); };
  }
  I18N.dom();
  fit(); SPR.logo($('logoArt')); show('home'); requestAnimationFrame(frame);
  if (hasCloud()) { cloudState = 'wait'; Native.cloudStart(); }
  if (window.Native && Native.ready) Native.ready(); // 화면이 준비됐음을 알린다(밀린 구매·보유 내역을 이때 받는다)
})();
