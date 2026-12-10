const out = { spins: [] };
for (let i = 0; i < 40 && out.spins.length < 3; i++) {
  await sleep(1500);
  const dis = await ev('document.querySelector("#btnSpin").disabled');
  const auto = await ev('document.querySelector("#btnAuto").innerText');
  if (i === 0) out.auto = auto;
  const reels = await ev('[...document.querySelectorAll(".reel")].map(r=>r.className+"|"+(r.querySelector("u")?r.querySelector("u").innerText:"")+"|"+(r.querySelector("em")?getComputedStyle(r.querySelector("em")).display:"")).join(" / ")');
  if (/win|dim/.test(reels)) { out.spins.push({ reels, hint: await ev('(document.querySelector("#hint")||{}).innerText||""'), banner: (await look()).toast }); await shot('p_spin' + out.spins.length); await sleep(2500); }
}
await tapSel('#btnPause'); await sleep(600);
out.pause = (await look()).modal; await shot('p_pause');
return out;
