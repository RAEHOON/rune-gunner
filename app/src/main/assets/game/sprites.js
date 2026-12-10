'use strict';
/**
 * 그림 모음. 이모지는 기기(삼성·구글 등)마다 모양이 달라서, 게임 속 캐릭터와 룬은 전부 여기서 도형으로 직접 그린다.
 * - 종류마다 실루엣이 달라 작게 봐도 구별된다(졸개=뿔 달린 원, 박쥐=톱니 날개, 멧돼지=엄니 달린 사각 …)
 * - 색은 몇 개만 쓴다: 적=분홍 계열, 아군=청록, 보상=금색, 위험=빨강
 * 한 번 그려 둔 그림(캐시)을 찍어 내므로 매 프레임 비용이 작다.
 */
const SPR = (function () {
  const P = {
    bg0: '#0E1220', bg1: '#161C30', out: '#05070E', eye: '#E8ECFF', text: '#E8ECFF',
    enemy: '#FF6BD6', ally: '#4FE3FF', gold: '#FFD23F', danger: '#FF4040', violet: '#C9A8FF',
    // 전장별 졸개 색 (초원·동굴·설원·화산·심연)
    grunt: ['#FF6BD6', '#C58BFF', '#8FD8FF', '#FF8A5C', '#B48CFF'],
  };
  const TAU = Math.PI * 2;
  // 영웅별 로브·모자 색
  const HERO_COL = { apprentice: ['#4FE3FF', '#3B55D6'], guard: ['#9FB4FF', '#3A4A8A'], frostm: ['#BFF2FF', '#2F7FA8'], archmage: ['#FF9BE0', '#8A2F7A'], storm: ['#FFF27A', '#6A4FD0'], pyro: ['#FF8A5C', '#B5341F'], crystal: ['#E0B0FF', '#6A3FB5'], sniper: ['#7BD88F', '#2F6B45'], lucky: ['#FFD23F', '#8A6A12'] };

  function body(c, r, fill, lw) { c.fillStyle = fill; c.fill(); c.lineWidth = r * (lw || 0.2); c.lineJoin = 'round'; c.strokeStyle = P.out; c.stroke(); }
  function eye(c, x, y, s) {
    c.fillStyle = P.eye; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    c.fillStyle = P.out; c.beginPath(); c.arc(x, y + s * 0.2, s * 0.48, 0, TAU); c.fill();
  }
  function rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function star(c, n, R, r, rot) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    c.closePath();
  }

  // ───────── 캐릭터 (원점 중심, 크기 단위 r) ─────────
  const D = {
    grunt(c, r, col) { // 뿔 둘 달린 둥근 몸 + 외눈
      c.beginPath(); c.moveTo(-0.8 * r, -0.5 * r); c.lineTo(-0.55 * r, -1.35 * r); c.lineTo(-0.2 * r, -0.9 * r);
      c.lineTo(0.2 * r, -0.9 * r); c.lineTo(0.55 * r, -1.35 * r); c.lineTo(0.8 * r, -0.5 * r);
      c.arc(0, 0, r, -0.55, Math.PI + 0.55); c.closePath(); body(c, r, col);
      eye(c, 0, 0.05 * r, 0.4 * r);
    },
    fast(c, r, col) { // 박쥐: 톱니 날개
      c.beginPath(); c.moveTo(0, -0.55 * r); c.lineTo(1.6 * r, -0.7 * r); c.lineTo(1.15 * r, 0.1 * r); c.lineTo(0.85 * r, -0.1 * r);
      c.lineTo(0.55 * r, 0.45 * r); c.lineTo(0, 0.7 * r); c.lineTo(-0.55 * r, 0.45 * r); c.lineTo(-0.85 * r, -0.1 * r);
      c.lineTo(-1.15 * r, 0.1 * r); c.lineTo(-1.6 * r, -0.7 * r); c.closePath(); body(c, r, col);
      eye(c, -0.25 * r, 0, 0.17 * r); eye(c, 0.25 * r, 0, 0.17 * r);
    },
    tank(c, r, col) { // 멧돼지: 네모 몸 + 엄니
      rrect(c, -0.95 * r, -0.85 * r, 1.9 * r, 1.7 * r, 0.32 * r); body(c, r, col);
      c.beginPath(); c.moveTo(-0.65 * r, 0.8 * r); c.lineTo(-0.42 * r, 1.35 * r); c.lineTo(-0.2 * r, 0.8 * r);
      c.moveTo(0.2 * r, 0.8 * r); c.lineTo(0.42 * r, 1.35 * r); c.lineTo(0.65 * r, 0.8 * r); body(c, r, P.eye, 0.14);
      c.fillStyle = P.out; c.fillRect(-0.55 * r, -0.32 * r, 1.1 * r, 0.24 * r);
      c.fillStyle = P.eye; c.fillRect(-0.4 * r, -0.28 * r, 0.22 * r, 0.14 * r); c.fillRect(0.18 * r, -0.28 * r, 0.22 * r, 0.14 * r);
    },
    swarm(c, r, col) { // 개미: 세로로 붙은 원 셋
      c.lineWidth = r * 0.16; c.strokeStyle = P.out; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-0.2 * r, 0.75 * r); c.lineTo(-0.6 * r, 1.25 * r); c.moveTo(0.2 * r, 0.75 * r); c.lineTo(0.6 * r, 1.25 * r); c.stroke();
      for (const y of [-0.75, 0, 0.72]) { c.beginPath(); c.arc(0, y * r, (y ? 0.5 : 0.58) * r, 0, TAU); body(c, r, col, 0.22); }
    },
    elite(c, r, col) { // 가시 돋친 육각형 + 세로 눈
      c.beginPath();
      for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6, q = i % 2 ? r * 0.92 : r * 1.4; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
      c.closePath(); body(c, r, col, 0.16);
      c.fillStyle = P.eye; c.beginPath(); c.ellipse(0, 0, 0.28 * r, 0.5 * r, 0, 0, TAU); c.fill();
      c.fillStyle = P.out; c.beginPath(); c.ellipse(0, 0.05 * r, 0.1 * r, 0.34 * r, 0, 0, TAU); c.fill();
    },
    boss(c, r, col, fin) { // 굽은 뿔 + 눈 셋 + 톱니 입
      c.beginPath(); c.moveTo(-0.55 * r, -0.7 * r); c.quadraticCurveTo(-1.5 * r, -1.0 * r, -1.25 * r, -1.75 * r); c.quadraticCurveTo(-0.9 * r, -1.2 * r, -0.2 * r, -0.95 * r);
      c.closePath(); body(c, r, P.eye, 0.12);
      c.beginPath(); c.moveTo(0.55 * r, -0.7 * r); c.quadraticCurveTo(1.5 * r, -1.0 * r, 1.25 * r, -1.75 * r); c.quadraticCurveTo(0.9 * r, -1.2 * r, 0.2 * r, -0.95 * r);
      c.closePath(); body(c, r, P.eye, 0.12);
      c.beginPath(); c.moveTo(-0.75 * r, -0.95 * r); c.lineTo(0.75 * r, -0.95 * r); c.lineTo(1.1 * r, 0.9 * r); c.lineTo(-1.1 * r, 0.9 * r); c.closePath();
      c.fillStyle = col; c.fill(); c.lineWidth = r * 0.14; c.lineJoin = 'round'; c.strokeStyle = fin ? P.gold : P.out; c.stroke();
      eye(c, -0.42 * r, -0.35 * r, 0.2 * r); eye(c, 0.42 * r, -0.35 * r, 0.2 * r); eye(c, 0, -0.62 * r, 0.16 * r);
      c.beginPath(); c.moveTo(-0.65 * r, 0.3 * r);
      for (let i = 0; i <= 6; i++) c.lineTo((-0.65 + i * 1.3 / 6) * r, (i % 2 ? 0.62 : 0.3) * r);
      c.closePath(); c.fillStyle = P.out; c.fill();
      if (fin) { // 최종 보스: 왕관 가시
        c.beginPath(); for (let i = 0; i < 5; i++) { const x = (-0.5 + i * 0.25) * r; c.moveTo(x - 0.1 * r, -0.95 * r); c.lineTo(x, -1.35 * r); c.lineTo(x + 0.1 * r, -0.95 * r); }
        c.fillStyle = P.gold; c.fill();
      }
    },
    fire(c, r) { // 불덩이
      c.save(); c.scale(r / 9, r / 9); RUNE.dmg(c, '#FF7A3D'); c.restore();
    },
    gold(c, r) { // 행운의 별
      star(c, 5, r * 1.25, r * 0.55, -Math.PI / 2); body(c, r, P.gold, 0.16);
      eye(c, -0.25 * r, 0.05 * r, 0.14 * r); eye(c, 0.25 * r, 0.05 * r, 0.14 * r);
    },
    wizard(c, r, robe, hat) { // 로브 + 뾰족 모자 + 지팡이 (영웅마다 색이 다르다)
      robe = robe || P.ally; hat = hat || '#3B55D6';
      c.lineWidth = r * 0.16; c.strokeStyle = P.out; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0.95 * r, -0.9 * r); c.lineTo(0.95 * r, 0.9 * r); c.stroke();
      c.beginPath(); c.arc(0.95 * r, -1.0 * r, 0.2 * r, 0, TAU); body(c, r, P.gold, 0.1);
      c.beginPath(); c.moveTo(-0.75 * r, 0.95 * r); c.lineTo(-0.5 * r, -0.1 * r); c.lineTo(0.5 * r, -0.1 * r); c.lineTo(0.75 * r, 0.95 * r); c.closePath(); body(c, r, robe, 0.16);
      c.beginPath(); c.arc(0, -0.25 * r, 0.48 * r, 0, TAU); body(c, r, '#FFE2C2', 0.14);
      c.fillStyle = P.out; c.beginPath(); c.arc(-0.17 * r, -0.2 * r, 0.07 * r, 0, TAU); c.arc(0.17 * r, -0.2 * r, 0.07 * r, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(0, -0.6 * r, 0.9 * r, 0.22 * r, 0, 0, TAU); body(c, r, hat, 0.14);
      c.beginPath(); c.moveTo(-0.5 * r, -0.62 * r); c.quadraticCurveTo(-0.1 * r, -1.2 * r, 0.25 * r, -1.75 * r); c.quadraticCurveTo(0.35 * r, -1.1 * r, 0.5 * r, -0.62 * r); c.closePath(); body(c, r, hat, 0.14);
      c.save(); c.translate(0.05 * r, -0.98 * r); star(c, 4, 0.2 * r, 0.08 * r, 0); c.fillStyle = P.gold; c.fill(); c.restore();
    },
    tower(c, r) { // 수정탑: 받침 위의 수정
      rrect(c, -0.7 * r, 0.55 * r, 1.4 * r, 0.4 * r, 0.12 * r); body(c, r, '#3D4A7A', 0.14);
      c.beginPath(); c.moveTo(0, -1.25 * r); c.lineTo(0.6 * r, -0.2 * r); c.lineTo(0, 0.6 * r); c.lineTo(-0.6 * r, -0.2 * r); c.closePath(); body(c, r, P.violet, 0.16);
      c.beginPath(); c.moveTo(0, -1.25 * r); c.lineTo(0.18 * r, -0.2 * r); c.lineTo(0, 0.6 * r); c.closePath(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill();
    },
    pk_charge(c, r) { ring(c, r, '#7BD88F'); c.save(); c.scale(r / 14, r / 14); RUNE.rate(c, '#7BD88F'); c.restore(); },
    pk_bomb(c, r) {
      ring(c, r, '#FFB347'); c.beginPath(); c.arc(-0.05 * r, 0.12 * r, 0.42 * r, 0, TAU); body(c, r, '#2B2B33', 0.12);
      c.lineWidth = r * 0.12; c.strokeStyle = '#FFB347'; c.lineCap = 'round'; c.beginPath(); c.moveTo(0.2 * r, -0.22 * r); c.lineTo(0.42 * r, -0.5 * r); c.stroke();
      c.save(); c.translate(0.46 * r, -0.56 * r); star(c, 4, 0.2 * r, 0.07 * r, 0.4); c.fillStyle = P.gold; c.fill(); c.restore();
    },
    pk_heart(c, r) { // 문 수리: 방패
      ring(c, r, '#FF8FA8'); c.beginPath(); c.moveTo(-0.42 * r, -0.4 * r); c.lineTo(0.42 * r, -0.4 * r); c.lineTo(0.42 * r, 0.05 * r);
      c.quadraticCurveTo(0.35 * r, 0.42 * r, 0, 0.55 * r); c.quadraticCurveTo(-0.35 * r, 0.42 * r, -0.42 * r, 0.05 * r); c.closePath(); body(c, r, '#FF8FA8', 0.12);
    },
  };
  function ring(c, r, col) {
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = 'rgba(14,18,32,.85)'; c.fill(); c.lineWidth = r * 0.14; c.strokeStyle = col; c.stroke();
  }

  // ───────── 룬 아이콘 (24 격자, 원점 중심 → -12..12) ─────────
  const RUNE = {
    dmg(c, col) { // 불꽃
      c.beginPath(); c.moveTo(0, -10); c.bezierCurveTo(1, -5, 8, -2, 7, 4); c.bezierCurveTo(6.5, 8.5, 3, 10.5, 0, 10.5);
      c.bezierCurveTo(-3, 10.5, -6.5, 8.5, -7, 4); c.bezierCurveTo(-7.4, 0.5, -4, -1.5, -3.5, -5); c.bezierCurveTo(-1.5, -4, -0.5, -7, 0, -10); c.closePath();
      c.fillStyle = col; c.fill();
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(3, 3, 3.2, 8, 0, 8.5); c.bezierCurveTo(-3.2, 8, -3, 3.5, 0, 0); c.fillStyle = '#FFF1B8'; c.fill();
    },
    rate(c, col) { // 번개
      c.beginPath(); c.moveTo(2, -11); c.lineTo(-6.5, 1.5); c.lineTo(-0.5, 1.5); c.lineTo(-3, 11); c.lineTo(6.5, -2.5); c.lineTo(0.5, -2.5); c.closePath(); c.fillStyle = col; c.fill();
    },
    multi(c, col) { // 위로 퍼지는 화살 셋
      c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col;
      for (const a of [-0.5, 0, 0.5]) {
        c.save(); c.translate(0, 9); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -17); c.moveTo(-3.6, -13); c.lineTo(0, -18); c.lineTo(3.6, -13); c.stroke(); c.restore();
      }
    },
    pierce(c, col) { // 막대를 뚫는 화살
      c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col;
      c.beginPath(); c.moveTo(0, 10.5); c.lineTo(0, -9.5); c.moveTo(-4.5, -5); c.lineTo(0, -10.5); c.lineTo(4.5, -5); c.stroke();
      c.lineWidth = 3.4; c.strokeStyle = '#E8ECFF'; c.beginPath(); c.moveTo(-9, 2.5); c.lineTo(-2.8, 2.5); c.moveTo(2.8, 2.5); c.lineTo(9, 2.5); c.stroke();
    },
    blast(c, col) { // 터지는 별
      star(c, 8, 11, 5, 0); c.fillStyle = col; c.fill();
      c.beginPath(); c.arc(0, 0, 3.2, 0, TAU); c.fillStyle = '#FFF1B8'; c.fill();
    },
    frost(c, col) { // 눈결정
      c.lineWidth = 2.3; c.lineCap = 'round'; c.strokeStyle = col;
      for (let i = 0; i < 3; i++) {
        c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, -10.5); c.lineTo(0, 10.5);
        c.moveTo(-3, -7.5); c.lineTo(0, -4.8); c.lineTo(3, -7.5); c.moveTo(-3, 7.5); c.lineTo(0, 4.8); c.lineTo(3, 7.5); c.stroke(); c.restore();
      }
    },
    turret(c, col) { // 수정탑
      c.beginPath(); c.moveTo(0, -11); c.lineTo(6, -1.5); c.lineTo(0, 6); c.lineTo(-6, -1.5); c.closePath(); c.fillStyle = col; c.fill();
      c.beginPath(); c.moveTo(0, -11); c.lineTo(1.8, -1.5); c.lineTo(0, 6); c.closePath(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fill();
      c.lineWidth = 2.6; c.lineCap = 'round'; c.strokeStyle = col; c.beginPath(); c.moveTo(-7, 10); c.lineTo(7, 10); c.stroke();
    },
    coin(c) { // 골드
      c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fillStyle = P.gold; c.fill(); c.lineWidth = 2; c.strokeStyle = "#8A6A12"; c.stroke();
      c.beginPath(); c.arc(0, 0, 6.5, 0, TAU); c.strokeStyle = "#FFF1B8"; c.lineWidth = 1.6; c.stroke();
    },
    wild(c) { // 황금 룬
      c.lineWidth = 1.8; c.strokeStyle = P.gold; c.beginPath(); c.arc(0, 0, 10.5, 0, TAU); c.stroke();
      star(c, 4, 9, 3, -Math.PI / 2); c.fillStyle = P.gold; c.fill();
      c.beginPath(); c.arc(0, 0, 1.8, 0, TAU); c.fillStyle = '#FFF7D6'; c.fill();
    },
  };
  const RUNE_COL = { dmg: '#FF8A5C', rate: '#FFE45C', multi: '#7BD88F', pierce: '#C9A8FF', blast: '#FFB347', frost: '#7FE0FF', turret: '#E0B0FF', wild: P.gold };

  // ───────── 캐시 ─────────
  const R0 = 24; // 캐시에 그려 두는 기준 크기
  let cache = {}, cacheK = 0;
  function bakeOne(key, fn, a, b) {
    const pad = R0 * 2.1, s = Math.ceil(pad * 2 * cacheK), o = document.createElement('canvas');
    o.width = o.height = s; const g = o.getContext('2d'); g.setTransform(cacheK, 0, 0, cacheK, s / 2, s / 2);
    fn(g, R0, a, b); cache[key] = { o, h: pad };
  }
  /** 화면 배율(K)이 바뀔 때마다 다시 굽는다 */
  function bake(K) {
    K = Math.max(1, Math.min(3, K || 1)); if (K === cacheK) return; cacheK = K; cache = {};
    P.grunt.forEach((col, i) => bakeOne('grunt' + i, D.grunt, col));
    bakeOne('fast', D.fast, '#FF9BD9'); bakeOne('tank', D.tank, '#E0559F'); bakeOne('swarm', D.swarm, '#FF85E1');
    bakeOne('elite', D.elite, '#FF4F9A');
    ['#FF3D7F', '#B45CFF', '#5CC8FF', '#FF7A3D', '#8A5CFF'].forEach((col, i) => { bakeOne('boss' + i, D.boss, col, false); bakeOne('final' + i, D.boss, col, true); });
    bakeOne('fire', D.fire);
    bakeOne('gold', D.gold); bakeOne('tower', D.tower);
    for (const id in HERO_COL) bakeOne('wizard_' + id, D.wizard, HERO_COL[id][0], HERO_COL[id][1]);
    bakeOne('pk_charge', D.pk_charge); bakeOne('pk_bomb', D.pk_bomb); bakeOne('pk_heart', D.pk_heart);
  }
  /** 캐시에 있는 그림을 (x, y)에 반지름 r 크기로 찍는다 */
  function put(c, key, x, y, r) {
    const p = cache[key]; if (!p) return;
    const h = p.h * r / R0; c.drawImage(p.o, x - h, y - h, h * 2, h * 2);
  }

  // ───────── 전장 배경 (전장마다 색과 무늬가 다르다) ─────────
  const FIELD = [
    { a: '#101A22', b: '#16242C', deco: 'grass', col: '#2C4A3A' },   // 초원
    { a: '#15121F', b: '#1D1830', deco: 'stone', col: '#3A3358' },   // 동굴
    { a: '#10202A', b: '#183040', deco: 'snow', col: '#5A8AA0' },    // 설원
    { a: '#1E1212', b: '#2A1818', deco: 'ember', col: '#7A3A20' },   // 화산
    { a: '#150F24', b: '#1F1634', deco: 'star', col: '#5A4A90' },    // 심연
  ];
  let fieldCache = {};
  function field(ch, w, h, K) {
    const key = ch + '_' + w + '_' + h + '_' + K; if (fieldCache[key]) return fieldCache[key];
    fieldCache = {}; // 한 번에 한 장만 들고 있는다
    const F = FIELD[ch] || FIELD[0], o = document.createElement('canvas'); o.width = Math.round(w * K); o.height = Math.round(h * K);
    const g = o.getContext('2d'); g.scale(K, K);
    let seed = 1234 + ch * 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const lw = w / 3;
    for (let l = 0; l < 3; l++) {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, l % 2 ? F.a : F.b); gr.addColorStop(1, l % 2 ? F.b : F.a);
      g.fillStyle = gr; g.fillRect(l * lw, 0, lw, h);
    }
    // 길 무늬
    g.fillStyle = F.col; g.strokeStyle = F.col; g.lineWidth = 1.5; g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w, y = rnd() * h, s = 1 + rnd() * 2.5; g.globalAlpha = 0.25 + rnd() * 0.4;
      if (F.deco === 'grass') { g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 1.5, y - 5 * s * 0.6); g.moveTo(x, y); g.lineTo(x, y - 7 * s * 0.6); g.moveTo(x + 3, y); g.lineTo(x + 1.5, y - 5 * s * 0.6); g.stroke(); }
      else if (F.deco === 'stone') { g.beginPath(); g.ellipse(x, y, 4 * s, 2.4 * s, rnd() * 3, 0, TAU); g.fill(); }
      else if (F.deco === 'snow') { g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); }
      else if (F.deco === 'ember') { g.beginPath(); g.moveTo(x, y - 3 * s); g.lineTo(x + 2 * s, y + 2 * s); g.lineTo(x - 2 * s, y + 2 * s); g.closePath(); g.fill(); }
      else { g.save(); g.translate(x, y); star(g, 4, 2.2 * s, 0.8 * s, 0); g.fill(); g.restore(); }
    }
    g.globalAlpha = 1;
    // 길 사이의 낮은 돌담
    for (let l = 1; l < 3; l++) {
      g.fillStyle = 'rgba(5,7,14,.55)'; g.fillRect(l * lw - 3, 0, 6, h);
      g.fillStyle = 'rgba(255,255,255,.07)';
      for (let y = 6; y < h; y += 22) g.fillRect(l * lw - 2, y, 4, 12);
    }
    return (fieldCache[key] = o);
  }
  // 빛 번짐: 색마다 한 장 구워 두고 'lighter' 로 겹쳐 찍는다
  const glows = {};
  function glow(c, col, x, y, r) {
    let o = glows[col];
    if (!o) {
      o = glows[col] = document.createElement('canvas'); o.width = o.height = 64;
      const g = o.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      const ha = a => 'rgba(' + parseInt(col.slice(1, 3), 16) + ',' + parseInt(col.slice(3, 5), 16) + ',' + parseInt(col.slice(5, 7), 16) + ',' + a + ')'; // 옛 WebView 도 알아듣는 색 표기
      gr.addColorStop(0, col); gr.addColorStop(0.35, ha(0.53)); gr.addColorStop(1, ha(0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    c.drawImage(o, x - r, y - r, r * 2, r * 2);
  }

  // 룬 그림을 <img>에 쓸 수 있는 주소로 (한 번만 만든다)
  const urls = {};
  function url(sym) {
    if (urls[sym]) return urls[sym];
    const s = 96, o = document.createElement('canvas'); o.width = o.height = s;
    const g = o.getContext('2d'); g.translate(s / 2, s / 2); g.scale(s / 28, s / 28);
    (RUNE[sym] || RUNE.wild)(g, RUNE_COL[sym] || P.gold);
    return (urls[sym] = o.toDataURL());
  }
  /** 글 사이에 넣는 룬 그림 태그 */
  function img(sym, px) { return `<img class="ri" src="${url(sym)}" style="width:${px || 20}px;height:${px || 20}px" alt="">`; }

  /** 홈 화면 로고 그림: 룬석 셋과 마법사 */
  function logo(cv, hero) {
    // 앱 아이콘과 같은 그림: 마법사가 든 지팡이 끝에서 별이 터진다. (룬석 셋을 나란히 그리면 도박 기계처럼 보여서 쓰지 않는다)
    const g = cv.getContext('2d'), k = cv.width / 264, w = 264;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0);
    const poly = (pts, col) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); g.closePath(); g.fillStyle = col; g.fill(); };
    const col = HERO_COL[hero] || HERO_COL.apprentice;
    g.save(); g.translate(w / 2 - 40, 8); g.scale(0.46, 0.46);
    const gl = g.createRadialGradient(178, 78, 0, 178, 78, 120); gl.addColorStop(0, 'rgba(255,216,74,.5)'); gl.addColorStop(1, 'rgba(255,216,74,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(178, 78, 120, 0, TAU); g.fill();
    poly([62, 178, 78, 194, 150, 122, 134, 106], '#F2ECFF');
    poly([30, 210, 46, 226, 78, 194, 62, 178], '#8B6CF0');
    poly([178, 18, 194, 62, 238, 78, 194, 94, 178, 138, 162, 94, 118, 78, 162, 62], P.gold);
    poly([178, 52, 185, 71, 204, 78, 185, 85, 178, 104, 171, 85, 152, 78, 171, 71], '#FFF7D6');
    poly([78, 58, 84, 76, 102, 82, 84, 88, 78, 106, 72, 88, 54, 82, 72, 76], '#7FE0FF');
    poly([206, 152, 211, 167, 226, 172, 211, 177, 206, 192, 201, 177, 186, 172, 201, 167], P.gold);
    g.restore();
    g.save(); g.translate(w / 2 - 44, 104); D.wizard(g, 19, col[0], col[1]); g.restore();
  }

  const heroUrls = {};
  /** 영웅 얼굴 그림 주소 */
  function heroURL(id) {
    if (heroUrls[id]) return heroUrls[id];
    const o = document.createElement('canvas'); o.width = o.height = 96; const g = o.getContext('2d'); g.translate(46, 62);
    const col = HERO_COL[id] || HERO_COL.apprentice; D.wizard(g, 24, col[0], col[1]);
    return (heroUrls[id] = o.toDataURL());
  }
  return { P, D, RUNE, RUNE_COL, bake, put, url, img, logo, field, glow, heroURL };
})();
