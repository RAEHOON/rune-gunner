await ev('window.onBack && window.onBack()'); await sleep(500);
await tapSel('[data-a=quit]'); await sleep(500); await tapSel('[data-a=quit]'); await sleep(1500);
await tapSel('[data-a=home]'); await sleep(800);
await tapSel('#btnLang'); await sleep(700); await shot('l_pick');
const p = await ev('(()=>{const e=document.querySelector("#modalCard [data-a=l_ja]");const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
tap(p.x, p.y); await sleep(400);
return 'tapped';
