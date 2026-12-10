const out = { lang: await ev('I18N.lang'), title: await ev('document.title'), home: (await look()).btns.slice(0, 14), gold: await ev('JSON.parse(localStorage.getItem("rg_save_v1")).gold') };
await shot('l_ja_home');
await tapSel('#btnPlay'); await sleep(7000); await shot('l_ja_battle');
await ev('window.onBack && window.onBack()'); await sleep(600); out.pause = (await look()).modal; 
return out;
