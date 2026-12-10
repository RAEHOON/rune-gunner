const out = {};
out.now = { lang: await ev('I18N.lang'), nav: await ev('navigator.language'), title: await ev('document.title'), home: (await look()).btns.slice(0, 13), gold: await ev('JSON.parse(localStorage.getItem("rg_save_v1")).gold') };
await shot('l_home');
await tapSel('#btnPlay'); await sleep(7000); await shot('l_battle');
return out;
