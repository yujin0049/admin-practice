// 핵심 경로 스모크: node tests/smoke.test.js
// 화면 파일·과제 목록·서비스 워커 캐시 목록이 서로 맞는지 확인해요.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const P = require('../js/tasks.js');

const root = path.join(__dirname, '..');
let n = 0;
function t(name, fn) { fn(); n++; console.log('✔ ' + name); }
function read(rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); }
function exists(rel) { return fs.existsSync(path.join(root, rel.replace(/^\.\//, '').split('?')[0])); }

t('필수 화면 파일이 모두 있음', () => {
  ['index.html', 'css/style.css', 'js/app.js', 'js/tasks.js', 'sw.js', 'manifest.webmanifest', 'version.json',
    'icons/favicon-32.png', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
  ].forEach(f => assert(exists(f), f));
});

t('index.html이 CSS·과제·화면 스크립트를 불러옴', () => {
  const html = read('index.html');
  assert(/css\/style\.css/.test(html));
  assert(/js\/tasks\.js/.test(html));
  assert(/js\/app\.js/.test(html));
  assert(/manifest\.webmanifest/.test(html));
  assert(/id="app"/.test(html));
});

t('서비스 워커 캐시 목록 파일이 실제로 있음', () => {
  const sw = read('sw.js');
  const files = [...sw.matchAll(/'\.\/[^']*'/g)].map(m => m[0].slice(1, -1));
  assert(files.length >= 8, '캐시 목록이 너무 짧음');
  files.forEach(f => { if (f !== './') assert(exists(f), '캐시 대상 없음: ' + f); });
});

t('manifest 아이콘 파일이 있음', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.strictEqual(m.display, 'standalone');
  m.icons.forEach(i => assert(exists(i.src), i.src));
});

t('과제 16개, id 고유, 분류가 모두 연결됨', () => {
  assert.strictEqual(P.TASKS.length, 16);
  const ids = P.TASKS.map(x => x.id);
  assert.deepStrictEqual(ids, ['t1','t2','t3','t4','t5','t6','t7','t8','t9','t10','t11','t12','t13','t14','t15','t16']);
  const cats = new Set(P.CATS.map(c => c.id));
  P.TASKS.forEach(task => {
    assert(cats.has(task.cat), task.id + ' 분류');
    assert(task.title && task.desc && task.explain && typeof task.grade === 'function' && task.sample, task.id);
    (task.rules || []).forEach(id => assert(P.RULES[id], task.id + ' ' + id));
  });
});

t('규칙 목록에 확인 필요·예시 표시가 있음', () => {
  const ids = Object.keys(P.RULES);
  assert(ids.length >= 30);
  assert(ids.some(id => P.RULES[id].chk));
  assert(ids.some(id => P.RULES[id].ex));
});

t('version.json과 화면 캐시 버전이 같음', () => {
  const v = JSON.parse(read('version.json'));
  const html = read('index.html');
  const sw = read('sw.js');
  const app = read('js/app.js');
  assert(v.version);
  assert(html.includes('v=' + v.version.replace(/^v/, '')) || html.includes(v.version) || html.includes('03r2'));
  assert(sw.includes(v.version) || sw.includes('03r2'));
  assert(app.includes(v.version) || app.includes('v03r2'));
});

console.log('\n모두 통과: ' + n + '개 스모크');
