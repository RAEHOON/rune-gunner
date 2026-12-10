// 시험용(빌드에 넣지 않음): 화면마다 글자가 넘치는 곳을 찾는다
window.__chk = async function () {
  const W = z => new Promise(r => setTimeout(r, z)), st = document.querySelector('#stage').getBoundingClientRect(), out = {};
  const scan = () => { const bad = []; document.querySelectorAll('#stage *').forEach(e => { if (!e.offsetParent || !e.clientWidth || e.children.length > 3) return; const t = (e.innerText || '').trim(); if (!t) return; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); const clip = cs.overflow !== 'visible' || cs.textOverflow === 'ellipsis'; if ((e.scrollWidth > e.clientWidth + 2 && (clip || e.tagName === 'BUTTON')) || r.right > st.right + 2 || r.left < st.left - 2) bad.push((e.id || e.className || e.tagName) + '|' + t.replace(/\s+/g, ' ').slice(0, 28) + '|' + e.scrollWidth + '>' + e.clientWidth); }); return [...new Set(bad)].slice(0, 12); };
  const put = (k, v) => { if (v.length) out[k] = v; };
  put('home', scan());
  for (const b of ['btnUpgrade', 'btnHero', 'btnShop', 'btnDaily', 'btnDailyRun', 'btnHelp']) {
    document.querySelector('#' + b).click(); await W(450); put(b, scan());
    if (b === 'btnShop') { const t = document.querySelectorAll('#modalCard [data-a=tab]')[1]; if (t) { t.click(); await W(450); put('shop2', scan()); } }
    const c = document.querySelector('#modalCard [data-a=close]'); if (c) c.click(); await W(450);
    if (!document.querySelector('#modal').classList.contains('hidden')) { out[b + '_stuck'] = 1; window.onBack && window.onBack(); await W(300); }
  }
  document.querySelector('#btnPlay').click(); await W(5000); put('battle', scan());
  document.querySelector('#btnPause').click(); await W(500); put('pause', scan());
  out.hud = [...document.querySelectorAll('.hudCell,.pips,#btnSpin .lbl,#btnAuto,#btnOdds,#hint')].map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' / ');
  return out;
};
