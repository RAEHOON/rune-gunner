// 게임에서 번역할 한국어 원문을 모두 뽑아 keys.json 에 쓰고, 언어별 표(lang/*.js)에 빠진 글이 있으면 알려 준다.
// 사용: node keys.js
const fs = require('fs'), path = require('path'), acorn = require('acorn'), walk = require('acorn-walk');
const G = path.join(__dirname, '../../app/src/main/assets/game');
const src = fs.readFileSync(G + '/game.js', 'utf8');
const keys = new Set(), HAN = /[가-힣]/;
walk.simple(acorn.parse(src, { ecmaVersion: 'latest' }), {
  CallExpression(n) { if (n.callee.name === 'TR' && n.arguments[0] && n.arguments[0].type === 'Literal') keys.add(n.arguments[0].value); },
  TaggedTemplateExpression(n) { if (n.tag.name === 'TR') keys.add(n.quasi.quasis.reduce((a, q, i) => a + (i ? '{' + (i - 1) + '}' : '') + q.value.cooked, '')); },
});
const html = fs.readFileSync(G + '/index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
for (const m of html.matchAll(/>([^<>]*[가-힣][^<>]*)</g)) keys.add(m[1].trim());
const list = [...keys];
fs.writeFileSync(__dirname + '/keys.json', JSON.stringify(list, null, 1));
console.log('원문', list.length, '개,', list.join('').length, '자');
if (fs.existsSync(G + '/lang')) for (const f of fs.readdirSync(G + '/lang')) {
  const w = {}; new Function('window', fs.readFileSync(G + '/lang/' + f, 'utf8'))(w);
  const d = w.I18N_DICT || {}, miss = list.filter(k => typeof d[k] !== 'string'), extra = Object.keys(d).filter(k => !keys.has(k));
  const bad = list.filter(k => typeof d[k] === 'string' && (k.match(/\{\d+\}/g) || []).sort().join() !== (d[k].match(/\{\d+\}/g) || []).sort().join());
  const han = list.filter(k => typeof d[k] === 'string' && HAN.test(d[k]));
  console.log(f, '빠짐', miss.length, '남는 것', extra.length, '값 자리 다름', bad.length, '한글 남음', han.length);
  if (process.argv[2] === '-v') { miss.slice(0, 20).forEach(k => console.log('  빠짐:', k.slice(0, 70))); bad.forEach(k => console.log('  자리:', k.slice(0, 70))); han.forEach(k => console.log('  한글:', d[k].slice(0, 70))); }
}
