// 언어 고르기와 번역. 게임 코드의 글은 한국어로 쓰고 TR`…` 로 감싼다. 다른 언어는 lang/<언어>.js 의 표에서 찾아 바꾼다.
// 표에 없는 글은 한국어 그대로 나온다. 언어를 바꾸면 화면을 새로 연다(이름·설명 표가 처음 켤 때 만들어지기 때문).
(function () {
  var LIST = [['ko', '한국어'], ['en', 'English'], ['ja', '日本語'], ['zh-TW', '繁體中文'], ['zh-CN', '简体中文'], ['de', 'Deutsch'], ['fr', 'Français'], ['es', 'Español'], ['pt', 'Português']];
  var has = function (l) { return LIST.some(function (x) { return x[0] === l; }); };
  function fromDevice() {
    var a = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
    for (var i = 0; i < a.length; i++) {
      var l = String(a[i] || '').toLowerCase();
      if (l.indexOf('zh') === 0) return /cn|sg|hans/.test(l) ? 'zh-CN' : 'zh-TW';
      var p = l.split('-')[0];
      if (has(p)) return p;
    }
    return 'en';
  }
  var lang = null;
  try { lang = localStorage.getItem('rg_lang'); } catch (e) { /* 무시 */ }
  if (!has(lang)) lang = fromDevice();
  var DICT = null;
  window.I18N = {
    lang: lang, list: LIST,
    locale: { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', 'zh-TW': 'zh-TW', 'zh-CN': 'zh-CN', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR' }[lang],
    set: function (l) { if (!has(l)) return; try { localStorage.setItem('rg_lang', l); } catch (e) { /* 무시 */ } location.reload(); },
    /** index.html 에 적혀 있는 글을 바꾼다 */
    dom: function () {
      document.documentElement.lang = lang;
      if (lang === 'ko') return;
      document.title = TR('룬빨 마법사');
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, todo = [];
      while ((n = w.nextNode())) if (/[가-힣]/.test(n.nodeValue)) todo.push(n);
      todo.forEach(function (t) { var s = t.nodeValue, k = s.trim(); t.nodeValue = s.replace(k, TR(k)); });
    },
  };
  // TR`글 ${값}` 또는 TR('글'). 표의 열쇠는 값 자리를 {0} {1} … 로 바꾼 한국어 원문이다.
  window.TR = function (strs) {
    var n = arguments.length - 1, i, key;
    if (typeof strs === 'string') key = strs;
    else if (lang === 'ko' || !(DICT || (DICT = window.I18N_DICT || null))) { key = strs[0]; for (i = 1; i <= n; i++) key += arguments[i] + strs[i]; return key; }
    else { key = strs[0]; for (i = 1; i < strs.length; i++) key += '{' + (i - 1) + '}' + strs[i]; }
    if (!DICT && lang !== 'ko') DICT = window.I18N_DICT || null;
    var out = DICT && typeof DICT[key] === 'string' ? DICT[key] : key;
    if (typeof strs === 'string' || !n) return out;
    var args = arguments;
    return out.replace(/\{(\d+)\}/g, function (m, d) { return +d < n ? args[+d + 1] : m; });
  };
  if (lang !== 'ko') document.write('<script src="lang/' + lang + '.js"><\/script>');
})();
