// 사용: node check.js <언어코드>  — out/<코드>.json(게임 글)과 out/<코드>.store.json(스토어 글)을 검사한다
const fs = require('fs'), code = process.argv[2], keys = require('./keys.json'); let bad = 0;
const say = s => { bad++; console.log('X ' + s); };
let d = {}; try { d = JSON.parse(fs.readFileSync(__dirname + '/out/' + code + '.json', 'utf8')); } catch (e) { say('game json: ' + e.message); }
const ph = s => (s.match(/\{\d+\}/g) || []).sort().join(), tags = s => (s.match(/<\/?[a-z0-9]+/gi) || []).map(t => t.toLowerCase()).sort().join();
for (const k of keys) {
  const v = d[k];
  if (typeof v !== 'string' || !v.trim()) { say('missing: ' + JSON.stringify(k.slice(0, 60))); continue; }
  if (ph(k) !== ph(v)) say('placeholders differ: ' + JSON.stringify(k.slice(0, 60)));
  if (tags(k) !== tags(v)) say('html tags differ: ' + JSON.stringify(k.slice(0, 60)));
  if (/[가-힣]/.test(v)) say('korean left: ' + JSON.stringify(v.slice(0, 60)));
  if (/^\s/.test(k) !== /^\s/.test(v) || /\s$/.test(k) !== /\s$/.test(v)) say('leading/trailing space differs: ' + JSON.stringify(k.slice(0, 60)));
}
for (const k of Object.keys(d)) if (!keys.includes(k)) say('unknown key: ' + JSON.stringify(k.slice(0, 60)));
let s = {}; try { s = JSON.parse(fs.readFileSync(__dirname + '/out/' + code + '.store.json', 'utf8')); } catch (e) { say('store json: ' + e.message); }
const len = t => [...String(t || '')].length;
if (!s.title || len(s.title) > 30) say('store title must be 1-30 chars, is ' + len(s.title));
if (!s.short || len(s.short) > 80) say('store short must be 1-80 chars, is ' + len(s.short));
if (!s.full || len(s.full) > 4000) say('store full must be 1-4000 chars, is ' + len(s.full));
if (!Array.isArray(s.shots) || s.shots.length !== 5) say('store shots must be 5 strings');
console.log(bad ? bad + ' problem(s)' : 'OK ' + code);
