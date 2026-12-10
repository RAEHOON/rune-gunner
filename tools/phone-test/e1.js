const out = {};
await sleep(1500);
out.st = await ev('document.querySelector("#stName").innerText+" | "+document.querySelector("#stInfo").innerText');
await shot('r_home');
await tapSel('#btnPlay'); await sleep(700); out.toast = (await look()).toast; await shot('r_start');
// 고정 표시: 룬 결과가 나온 뒤 룬석을 눌러 본다
for (let i = 0; i < 30; i++) { await sleep(1000); if (await ev('document.querySelector(".reels").classList.contains("canhold")')) break; }
out.canhold = await ev('document.querySelector(".reels").className');
out.emBefore = await ev('[...document.querySelectorAll(".reel em")].map(e=>getComputedStyle(e).display).join(",")');
await tapSel('.reel', 0); await sleep(300);
out.emAfter = await ev('[...document.querySelectorAll(".reel")].map(r=>r.className+":"+getComputedStyle(r.querySelector("em")).display).join(" / ")');
await shot('r_hold');
return out;
