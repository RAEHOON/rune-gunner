await sleep(6000); await shot('r_crit1'); await sleep(1500); await shot('r_crit2');
return (await look()).btns.slice(0,3);
