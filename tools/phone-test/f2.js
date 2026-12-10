await tapSel('#btnShop'); await sleep(600); await tapSel('#modal [data-a=tab]', 1); await sleep(500);
const note = await ev('document.querySelector("#modal .note").innerText.slice(-90)');
const btn = await ev('!!document.querySelector("#modal [data-a=cloudIn]")');
await tapSel('#modal [data-a=close]');
return { note, btn };
