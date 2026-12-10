const out = {};
const sv = () => ev('(()=>{const k=Object.keys(localStorage)[0];const s=JSON.parse(localStorage.getItem(k));return JSON.stringify({gold:s.gold,gems:s.gems,heroes:s.heroes,hero:s.hero,heroLv:s.heroLv,goldBoost:s.goldBoost})})()');
const L = await look();
out.start = L.btns.slice(-6);
if (L.modal) { const q = await ev('[...document.querySelectorAll("#modal button,[data-a]")].filter(b=>/나가기/.test(b.innerText)).map(b=>b.dataset.a)[0]'); out.quitA = q; await tapSel('[data-a="' + q + '"]'); await sleep(1200); const l2 = await look(); out.afterQuit = { modal: l2.modal, btns: l2.btns.slice(-5) }; }
return out;
