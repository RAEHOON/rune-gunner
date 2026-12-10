const out = {};
const sv = () => ev('(()=>{const k=Object.keys(localStorage)[0];const s=JSON.parse(localStorage.getItem(k));return JSON.stringify({gold:s.gold,gems:s.gems,heroes:Object.keys(s.heroes),goldBoost:s.goldBoost})})()');
const mb = () => ev('[...document.querySelectorAll("#modal [data-a]")].map(b=>b.dataset.a+":"+b.innerText.replace(/\s+/g," ").slice(0,16)+(b.disabled?"(X)":""))');
await tapSel('#modal [data-a=tab]', 0); await sleep(600); out.b = await mb();
const names = out.b.map(x => x.split(':')[0]);
const first = names.find(n => !['tab','close'].includes(n));
await tapSel('#modal [data-a="' + first + '"]', 0); await sleep(700); out.pack = await sv(); out.t1 = (await look()).toast;
const boost = names.find(n => /boost/i.test(n));
if (boost) { await tapSel('#modal [data-a="' + boost + '"]', 0); await sleep(700); out.boost = await sv(); out.t2 = (await look()).toast; }
out.b2 = await mb(); await shot('q_shop');
await tapSel('#modal [data-a=close]'); await sleep(400);
await tapSel('#stPrev'); await sleep(200); await tapSel('#stPrev'); await sleep(200); await tapSel('#stPrev'); await sleep(300);
out.st = await ev('document.querySelector("#stInfo").innerText'); await shot('q_home');
await tapSel('#btnPlay'); await sleep(900); await shot('q_start'); out.banner = (await look()).toast;
await sleep(1500); out.banner2 = (await look()).toast;
return out;
