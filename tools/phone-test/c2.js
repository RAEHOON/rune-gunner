const out = {};
out.gold = await ev('JSON.stringify((()=>{try{const k=Object.keys(localStorage)[0];const s=JSON.parse(localStorage.getItem(k));return {gold:s.gold,gems:s.gems,stage:s.stage,best:s.best,heroes:s.heroes,up:s.up}}catch(e){return String(e)}})())');
await shot('p_home');
await tapSel('#btnHero'); await sleep(600);
out.hero = await look(); await shot('p_hero');
await tapSel('[data-a=close]'); await sleep(400);
out.afterClose = (await look()).modal ? 'modal still open' : 'closed';
return out;
