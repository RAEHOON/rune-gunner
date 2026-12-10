const out = {};
await sleep(1500);
out.home = (await look()).btns.slice(0, 4);
out.save = await ev('(()=>{const s=JSON.parse(localStorage.getItem("rg_save_v1"));return JSON.stringify({gold:s.gold,gems:s.gems,heroes:Object.keys(s.heroes),dev:!!s.dev})})()');
out.native = await ev('typeof Native.cloudStart+","+typeof Native.cloudSave');
await tapSel('#btnShop'); await sleep(600); await tapSel('#modal [data-a=tab]', 1); await sleep(500);
out.note = await ev('document.querySelector("#modal .note").innerText.split("\n").pop()');
await tapSel('#modal [data-a=close]');
return out;
