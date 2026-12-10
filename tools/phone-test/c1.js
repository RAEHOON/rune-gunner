await sleep(2500);
const a = await look();
const errs = await ev('window.__errs || null');
return { a, hero: await ev('document.querySelector("#btnHero") && document.querySelector("#btnHero").innerText'), st: await ev('document.querySelector("#stInfo") && document.querySelector("#stInfo").innerText') };
