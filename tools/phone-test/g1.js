const out = {};
await sleep(1500);
out.ko = { lang: await ev('I18N.lang'), nav: await ev('navigator.language'), home: (await look()).btns.slice(0, 12) };
await tapSel('#btnLang'); await sleep(600); await shot('l_pick');
await tapSel('#modalCard [data-a=l_ja]'); await sleep(3000);
return out;
