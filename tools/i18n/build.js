// out/<코드>.json → 게임의 lang/<코드>.js, out/<코드>.store.json → docs/store/<코드>.md
const fs = require('fs'), path = require('path');
const G = path.join(__dirname, '../../app/src/main/assets/game/lang'), D = path.join(__dirname, '../../docs/store');
fs.mkdirSync(G, { recursive: true }); fs.mkdirSync(D, { recursive: true });
const names = { ko: '한국어', en: '영어', ja: '일본어', 'zh-TW': '중국어(번체)', 'zh-CN': '중국어(간체)', de: '독일어', fr: '프랑스어', es: '스페인어', pt: '포르투갈어(브라질)' };
const md = (code, s) => `# 스토어 등록 문구 — ${names[code]} (${code})\n\n## 앱 이름 (${[...s.title].length}/30자)\n\n${s.title}\n\n## 짧은 설명 (${[...s.short].length}/80자)\n\n${s.short}\n\n## 자세한 설명 (${[...s.full].length}/4000자)\n\n${s.full}\n\n## 스크린샷 문구\n\n${s.shots.map((t, i) => (i + 1) + '. ' + t).join('\n')}\n`;
fs.writeFileSync(D + '/ko.md', md('ko', require('./store.ko.json')));
for (const f of fs.readdirSync(__dirname + '/out')) {
  const m = f.match(/^([a-zA-Z-]+)\.json$/); if (!m) continue; const code = m[1];
  fs.writeFileSync(G + '/' + code + '.js', 'window.I18N_DICT = ' + JSON.stringify(JSON.parse(fs.readFileSync(__dirname + '/out/' + f, 'utf8')), null, 0).replace(/\u2028|\u2029/g, '') + ';\n');
  const sf = __dirname + '/out/' + code + '.store.json';
  if (fs.existsSync(sf)) fs.writeFileSync(D + '/' + code + '.md', md(code, JSON.parse(fs.readFileSync(sf, 'utf8'))));
  console.log('built', code);
}
