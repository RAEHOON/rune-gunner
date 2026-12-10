const out = {};
const sv = () => ev('(()=>{const k=Object.keys(localStorage)[0];const s=JSON.parse(localStorage.getItem(k));return JSON.stringify({gold:s.gold,gems:s.gems,heroes:s.heroes,hero:s.hero,heroLv:s.heroLv,goldBoost:s.goldBoost})})()');
const btn = async (a, re, nth) => { const i = await ev('(()=>{const els=[...document.querySelectorAll("#modal [data-a=\\"' + a + '\\"]")];const m=els.map((b,i)=>[b,i]).filter(x=>' + re + '.test(x[0].innerText));return m.length>' + (nth||0) + '?m[' + (nth||0) + '][1]:-1})()'); if (i < 0) return 'no btn ' + a + re; return tapSel('#modal [data-a="' + a + '"]', i); };
await tapSel('[data-a=quit]'); await sleep(1500);
let l = await look(); if (l.modal) { out.resultModal = l.modal.slice(0, 200); out.resultBtns = l.btns.slice(-4); }
out.s0 = await sv();
return out;
