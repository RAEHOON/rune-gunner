// 사용: node cdp.js <스크립트파일>  — 스크립트는 async 함수 본문. ev(js), tap(x,y), tapSel(sel), sleep(ms), key(name) 사용 가능. 반환값을 JSON으로 출력
const fs = require('fs');
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const page = list.find(p => p.type === 'page' && /appassets/.test(p.url));
  if (!page) { console.log('NO PAGE', JSON.stringify(list)); process.exit(1); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = {}; const logs = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && wait[d.id]) { wait[d.id](d); delete wait[d.id]; }
    else if (d.method === 'Runtime.consoleAPICalled') logs.push('[' + d.params.type + '] ' + d.params.args.map(a => a.value !== undefined ? a.value : a.description).join(' '));
    else if (d.method === 'Runtime.exceptionThrown') logs.push('[EXC] ' + (d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description || d.params.exceptionDetails.text) + ' @' + d.params.exceptionDetails.lineNumber);
  };
  const send = (method, params) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  await send('Runtime.enable');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ev = async js => {
    const r = await send('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) return 'ERR: ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text);
    return r.result && r.result.result ? r.result.result.value : r;
  };
  const tap = async (x, y) => {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await sleep(40);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(120);
  };
  const drag = async (x1, y1, x2, y2, ms) => {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
    const n = 10;
    for (let i = 1; i <= n; i++) { await sleep((ms || 200) / n); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / n, y: y1 + (y2 - y1) * i / n }] }); }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(100);
  };
  // 보이는 요소의 가운데를 실제 터치로 누른다. sel은 CSS 선택자, nth는 몇 번째(0부터)
  const tapSel = async (sel, nth) => {
    const p = await ev(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => e.offsetParent !== null || e.getClientRects().length); const e = els[${nth || 0}]; if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); const x = r.left + r.width/2, y = r.top + r.height/2; const top = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, n: els.length, hit: top === e || e.contains(top) || (top && top.contains(e)), topEl: top ? top.tagName + '#' + top.id + '.' + top.className : null, text: e.innerText.slice(0, 40) }; })()`);
    if (!p) return 'NOT FOUND: ' + sel;
    await tap(p.x, p.y);
    return p;
  };
  // 지금 화면 요약: 열린 창 제목, 버튼들, 토스트
  const look = () => ev(`(() => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none'; }; const m = [...document.querySelectorAll('.modal,#modal,[class*=modal]')].filter(vis)[0]; return { vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, modal: m ? m.innerText.slice(0, 1500) : null, btns: [...document.querySelectorAll('button,[data-a]')].filter(vis).map(b => (b.id || b.dataset.a || '') + ':' + b.innerText.replace(/\\n/g, ' ').slice(0, 24) + (b.disabled ? '(X)' : '')).slice(0, 60), toast: [...document.querySelectorAll('[class*=toast],#toast,[id*=banner]')].filter(vis).map(t => t.innerText).join(' | ') }; })()`);
  const shot = async name => { const cp = require('child_process'); const adb = 'C:/Users/han/android-dev/sdk/platform-tools/adb.exe'; try { cp.execSync('"' + adb + '" shell screencap -p /sdcard/Download/rg.png', { stdio: 'ignore' }); cp.execSync('"' + adb + '" pull /sdcard/Download/rg.png "' + __dirname + '/' + name + '.png"', { stdio: 'ignore' }); } catch (e) { return 'shot fail'; } };
  try {
    const body = fs.readFileSync(process.argv[2], 'utf8');
    const fn = new (Object.getPrototypeOf(async function () { }).constructor)('ev', 'tap', 'tapSel', 'sleep', 'look', 'drag', 'send', 'shot', 'require', body);
    const out = await fn(ev, tap, tapSel, sleep, look, drag, send, shot, require);
    console.log(JSON.stringify(out, null, 1));
  } catch (e) { console.log('SCRIPT ERR', e.stack); }
  if (logs.length) console.log('--- console ---\n' + logs.join('\n'));
  ws.close(); process.exit(0);
})();
