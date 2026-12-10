// 전투 진행: 인자 없이 계속 이어서 돌릴 수 있다(이미 전투 중이면 그대로 이어감)
const log = []; const t0 = Date.now(); const T = () => ((Date.now() - t0) / 1000).toFixed(0);
if (await ev(`!!document.querySelector("#modalCard [data-a=again]") && getComputedStyle(document.getElementById("modal")).display !== "none"`)) { await shot("result_lose"); log.push("again: " + JSON.stringify(await tapSel(`#modalCard [data-a="again"]`))); await sleep(1200); }
const inGame = await ev('getComputedStyle(document.getElementById("game")).display !== "none"');
if (!inGame) { log.push('play: ' + JSON.stringify(await tapSel('#btnPlay'))); await sleep(1500); }
await ev('window.__fps = []; window.__lt = 0; window.__fpsOn || (window.__fpsOn = 1, function f(t){ if (window.__lt) window.__fps.push(t - window.__lt); window.__lt = t; if (window.__fps.length > 4000) window.__fps.shift(); requestAnimationFrame(f); })(performance.now()); 1');
const st = () => ev(`(() => { const g = id => { const e = document.getElementById(id); return e ? e.innerText.split(String.fromCharCode(10)).join(' ') : null; }; const m = document.getElementById('modal'); const mo = m && getComputedStyle(m).display !== 'none'; return { wave: g('hWave'), hp: g('hHp'), kills: g('hKills'), ch: g('hCharges'), hold: g('hHold'), pity: g('hPity'), oc: g('ocBadge'), hint: g('hint'), spinDis: document.getElementById('btnSpin').disabled, spinTx: g('btnSpin'), banner: g('banner'), toast: g('toast'), modal: mo ? document.getElementById('modalCard').innerText.slice(0, 400) : null, acts: mo ? [...document.querySelectorAll('#modalCard [data-a]')].map(b => b.dataset.a + (b.dataset.i !== undefined ? '/' + b.dataset.i : '') + ':' + b.innerText.split(String.fromCharCode(10)).join(' ').slice(0,30)) : null, home: getComputedStyle(document.getElementById('home')).display !== 'none' }; })()`);
const fr = await ev('(() => { const r = document.getElementById("field").getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; })()');
log.push('field ' + JSON.stringify(fr));
await drag(fr.l + fr.w * 0.3, fr.t + fr.h * 0.8, fr.l + fr.w * 0.3 + 400, fr.t + fr.h * 0.8, 150); let lane = 2, shots = Date.now() % 100000, lastModal = '', n = 0, lastSpin = 0;
while (Date.now() - t0 < (globalThis.DUR || 270000)) {
  const s = await st(); n++;
  if (typeof s !== 'object') { log.push(T() + ' ST ERR ' + s); break; }
  if (s.home) { log.push(T() + ' back at home'); break; }
  if (s.modal) {
    const key = s.modal.slice(0, 30);
    if (key !== lastModal) { log.push(T() + ' MODAL: ' + s.modal.replace(/\n/g, ' / ').slice(0, 260) + ' ACTS ' + JSON.stringify(s.acts)); await shot('b_modal' + (shots++)); lastModal = key; }
    if (s.acts.some(a => /^(rev|home|again|dbl|next|share)/.test(a))) { log.push(T() + ' END MODAL reached'); break; }
    // 각인 선택 등: 첫 번째 선택지를 누른다
    const pick = s.acts.find(a => !/^(close|odds|re)[:\/]/.test(a)) || s.acts.find(a => /^close/.test(a));
    if (pick) { const a = pick.split(':')[0].split('/'); const sel = '#modalCard [data-a="' + a[0] + '"]' + (a[1] !== undefined ? '[data-i="' + a[1] + '"]' : ''); await sleep(450); const r = await tapSel(sel); log.push(T() + ' pick ' + pick + ' hit=' + r.hit); await sleep(500); }
    continue;
  }
  lastModal = '';
  if (!s.spinDis && Date.now() - lastSpin > 1500) { const r = await tapSel('#btnSpin'); lastSpin = Date.now(); log.push(T() + ' spin (' + s.spinTx + ', ch ' + s.ch + ') hit=' + r.hit + ' w' + s.wave + ' hp ' + s.hp); }
  if (n % 5 === 0) { const nl = [2, 1, 0, 1][(n / 5) % 4]; const dx = (nl - lane) * fr.w / 3; lane = nl; await drag(fr.l + fr.w / 2, fr.t + fr.h * 0.8, fr.l + fr.w / 2 + dx, fr.t + fr.h * 0.8, 100); }
  if (n === 6 || n === 40) { await shot('b_play' + n); log.push(T() + ' state ' + JSON.stringify(s)); }
  if (s.banner && s.banner !== log._b) { log._b = s.banner; log.push(T() + ' banner: ' + s.banner); }
  if (s.toast && s.toast !== log._t) { log._t = s.toast; log.push(T() + ' toast: ' + s.toast); }
  await sleep(450);
}
const f = await ev('(() => { const a = window.__fps.slice().sort((x,y)=>x-y); return a.length ? { n: a.length, med: a[a.length>>1].toFixed(1), p95: a[Math.floor(a.length*0.95)].toFixed(1), max: a[a.length-1].toFixed(0) } : null; })()');
return { log, frameMs: f, last: await st() };
