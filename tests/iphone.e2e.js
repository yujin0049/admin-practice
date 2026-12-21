// iPhone 뷰포트 점검 + 전체 흐름 + 오프라인(서비스 워커) 확인 (Chrome으로 iPhone 화면을 흉내 냄)
// 준비: npm i puppeteer-core  /  사용: node tests/iphone.e2e.js <주소(끝에 /)> [스크린샷 접두어 또는 -]
// 예) python3 -m http.server 8765 실행 후 node tests/iphone.e2e.js http://localhost:8765/ -
const puppeteer = require('puppeteer-core');
const BASE = process.argv[2] || 'http://localhost:8765/practice/';
const SHOT = process.argv[3] || '-';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const VIEWS = [{ name: '390x844', width: 390, height: 844, deviceScaleFactor: 3 }, { name: '375x667', width: 375, height: 667, deviceScaleFactor: 2 }];
let fails = 0; const log = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };

async function tap(p, sel) { await p.waitForSelector(sel); await p.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await p.tap(sel); await new Promise(r => setTimeout(r, 350)); }
async function audit(p, label) {
  return p.evaluate(() => {
    const out = { overflow: document.documentElement.scrollWidth > window.innerWidth + 1, small: [], fonts: [] };
    const els = document.querySelectorAll('a[href], button, select, input, textarea, label.opt');
    els.forEach(el => {
      if (el.matches('label.opt input')) return; // 라벨 전체가 터치 영역
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      if (r.height < 44 || r.width < 44) out.small.push((el.id || el.className || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' "' + (el.innerText || el.value || '').slice(0, 15) + '"');
      if (el.matches('select, input:not([type=radio]):not([type=checkbox]), textarea')) {
        const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 16) out.fonts.push((el.id || el.getAttribute('data-id')) + ' ' + fs);
      }
    });
    return out;
  }).then(r => {
    log(!r.overflow, label + ' 가로 스크롤 없음');
    log(!r.small.length, label + ' 터치 영역 44px 이상' + (r.small.length ? ' → ' + r.small.slice(0, 5).join(' | ') : ''));
    log(!r.fonts.length, label + ' 입력칸 글자 16px 이상' + (r.fonts.length ? ' → ' + r.fonts.join(', ') : ''));
  });
}

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errors = [], external = [];
  for (const v of VIEWS) {
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setUserAgent(UA);
    await p.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.deviceScaleFactor, isMobile: true, hasTouch: true });
    p.on('pageerror', e => errors.push(v.name + ' ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(v.name + ' ' + m.text()); });
    p.on('response', r => { if (r.status() >= 400) errors.push(v.name + ' HTTP ' + r.status() + ' ' + r.url()); });
    p.on('request', r => { const u = new URL(r.url()); if (!['http:', 'https:'].includes(u.protocol) ? false : u.origin !== new URL(BASE).origin) external.push(r.url()); });
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.goto(BASE, { waitUntil: 'networkidle0' });
    if (v.name === '390x844') {
      const meta = await p.$eval('meta[name=viewport]', m => m.content);
      log(/width=device-width/.test(meta) && /viewport-fit=cover/.test(meta), 'viewport meta: ' + meta);
      const icons = await p.evaluate(async () => {
        const m = await fetch(document.querySelector('link[rel=manifest]').href).then(r => r.json());
        const at = await fetch(document.querySelector('link[rel=apple-touch-icon]').href);
        const ic = await Promise.all(m.icons.map(i => fetch(new URL(i.src, document.querySelector('link[rel=manifest]').href)).then(r => r.status)));
        return { name: m.name, display: m.display, start: m.start_url, at: at.status, ic };
      });
      log(icons.at === 200 && icons.ic.every(s => s === 200) && icons.display === 'standalone', 'manifest·아이콘 ' + JSON.stringify(icons));
    }
    await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle0' });
    if (SHOT !== '-' && v.name === '390x844') await p.screenshot({ path: SHOT + '01_처음화면.png' });
    await audit(p, v.name + ' 처음화면');
    await p.goto(BASE + '#/help'); await audit(p, v.name + ' 도움말');
    for (let i = 1; i <= 16; i++) { await p.goto(BASE + '#/task/t' + i); await p.waitForSelector('#ws > *'); await audit(p, v.name + ' t' + i); }

    // --- 흐름: t1 (탭으로 작성)
    await p.goto(BASE + '#/task/t1'); await p.waitForSelector('#f-add');
    for (const type of ['지출품의', '원인행위', '검수', '지출결의']) {
      await p.select('#f-type', type); await p.select('#f-dept', '학과·교육원'); await p.select('#f-cat', '임차료');
      await p.$eval('#f-amt', e => e.value = ''); await tap(p, '#f-amt'); await p.type('#f-amt', '1,200,000');
      await tap(p, '#f-add');
    }
    await tap(p, '#submit'); await p.waitForSelector('.score b');
    log(await p.$eval('.score b', e => e.textContent) === '100점', v.name + ' t1 흐름 100점');
    await audit(p, v.name + ' t1 결과화면');
    if (SHOT !== '-' && v.name === '390x844') {
      await p.evaluate(() => window.scrollTo(0, document.querySelector('.work').offsetTop - 70));
      await p.screenshot({ path: SHOT + '02_지출단계.png' });
      await p.evaluate(() => document.querySelector('#result').scrollIntoView()); await new Promise(r => setTimeout(r, 400));
      await p.evaluate(() => window.scrollBy(0, -60));
      await p.screenshot({ path: SHOT + '03_채점결과.png' });
    }
    // 지급명령까지 추가 → 감점 (주체 확인 필요라 이 과제에선 지출결의까지)
    await p.select('#f-type', '지급명령'); await tap(p, '#f-add'); await tap(p, '#submit');
    log(await p.$eval('.score b', e => e.textContent) !== '100점', v.name + ' t1 지급명령까지 넣으면 감점');
    log(await p.$$eval('#result li.pend', a => a.length) >= 1, v.name + ' t1 확인 필요 항목이 🟡로 표시(채점 안 함)');

    // --- t13: 직접 고치기 + 두 칸 버튼
    await p.goto(BASE + '#/task/t13'); await p.waitForSelector('#doc-text');
    const caret = (fn) => p.evaluate(fn);
    await caret(() => {
      const ta = document.getElementById('doc-text');
      ta.value = ta.value.replace('(2026.10.05.)', '(2026. 10. 5.)').replace('2026년 10월 23일(금) 오전 9시', '2026. 10. 23.(금) 09:00')
        .replace('1,200,000원(일백이십만원)', '금1,200,000원(금일백이십만원)').replace('붙임 1. 버스 임차 견적서 1부', '붙임1. 버스 임차 견적서 1부.')
        .replace('2. 참가자 명단 1부. 끝.', '2. 참가자 명단 1부.끝.');
      ta.dispatchEvent(new Event('input'));
      const i = ta.value.indexOf('붙임') + 2; ta.focus(); ta.selectionStart = ta.selectionEnd = i;
    });
    await tap(p, '#two-sp');
    for (let k = 0; k < 3; k++) { await caret(() => { const ta = document.getElementById('doc-text'); const i = ta.value.lastIndexOf('\n') + 1; ta.focus(); ta.selectionStart = ta.selectionEnd = i; }); await tap(p, '#two-sp'); }
    await caret(() => { const ta = document.getElementById('doc-text'); const i = ta.value.lastIndexOf('1부.') + 3; ta.focus(); ta.selectionStart = ta.selectionEnd = i; });
    await tap(p, '#two-sp');
    await tap(p, '#submit');
    log(await p.$eval('.score b', e => e.textContent) === '100점', v.name + ' t13 두 칸 버튼으로 붙임 2개 맞춰서 100점');
    if (SHOT !== '-' && v.name === '375x667') { await p.evaluate(() => window.scrollTo(0, document.querySelector('.work').offsetTop - 70)); await p.screenshot({ path: SHOT + '04_공문고치기_375.png' }); }

    // --- t15 순서 (탭)
    await p.goto(BASE + '#/task/t15'); await p.waitForSelector('.order');
    const order = () => p.$$eval('.order .oid', a => a.map(x => x.textContent).join(''));
    const target = 'ABDCE';
    for (let i = 0; i < 5; i++) { let j = (await order()).indexOf(target[i]); while (j > i) { await tap(p, `[data-up="${j}"]`); j--; } }
    await p.select('.field[data-f="cdate"] select', '10.30.(금)'); await tap(p, '#submit');
    log(await p.$eval('.score b', e => e.textContent) === '100점', v.name + ' t15 순서 정렬 100점');
    if (SHOT !== '-' && v.name === '390x844') { await p.evaluate(() => window.scrollTo(0, document.querySelector('.work').offsetTop - 70)); await p.screenshot({ path: SHOT + '05_일정순서.png' }); }

    // --- 나머지는 모범답안 채우기 버튼으로
    for (const id of ['t2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 't14', 't16']) {
      await p.goto(BASE + '#/task/' + id); await p.waitForSelector('#submit');
      await tap(p, '#submit'); await tap(p, '#show-sample'); await tap(p, '#fill-sample'); await tap(p, '#submit');
      log(await p.$eval('.score b', e => e.textContent) === '100점', v.name + ' ' + id + ' 모범답안 채워서 100점');
    }
    await p.goto(BASE + '#/help'); await p.waitForSelector('.rule-list');
    log(await p.$$eval('.rule-list .chk', a => a.length) >= 5, v.name + ' 도움말에 확인 필요 표시');
    await p.goto(BASE + '#/task/없는과제'); await p.waitForSelector('.stats');
    log(await p.$('.hero') !== null, v.name + ' 없는 과제 주소는 처음 화면');
    await p.goto(BASE + '#/task/t1'); await p.waitForSelector('#clear');
    await tap(p, '#clear');
    log(await p.$eval('#ws', e => e.innerText).then(t => /아직 작성한 문서가 없어요/.test(t)), v.name + ' 처음부터 다시 하면 작성 문서가 비워짐');
    await p.goto(BASE + '#/'); await p.waitForSelector('.stats');
    const st = await p.$eval('.stats', e => e.innerText.replace(/\s+/g, ' '));
    log(/16 \/ 16/.test(st), v.name + ' 진행기록 저장: ' + st);
    if (SHOT !== '-' && v.name === '390x844') await p.screenshot({ path: SHOT + '06_진행기록.png' });
    p.once('dialog', d => d.accept());
    await tap(p, '#reset');
    const st2 = await p.$eval('.stats', e => e.innerText.replace(/\s+/g, ' '));
    log(/0 \/ 16/.test(st2), v.name + ' 기록 모두 지우기: ' + st2);

    // --- 오프라인: 서비스 워커
    if (v.name === '390x844') {
      const swOk = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
      await new Promise(r => setTimeout(r, 800));
      await p.setOfflineMode(true);
      await p.goto(BASE + 'index.html#/task/t11', { waitUntil: 'load' }).catch(e => errors.push('offline nav ' + e.message));
      const ok = await p.waitForSelector('#ws .fields', { timeout: 5000 }).then(() => true).catch(() => false);
      log(swOk && ok, v.name + ' 오프라인(비행기 모드)에서도 열림');
      await p.goto(BASE, { waitUntil: 'load' }).catch(() => {});
      const ok2 = await p.waitForSelector('.card', { timeout: 5000 }).then(() => true).catch(() => false);
      log(ok2, v.name + ' 오프라인 시작 주소(./)도 열림');
      await p.setOfflineMode(false);
    }
    await ctx.close();
  }
  log(!errors.filter(e => !/offline|ERR_INTERNET_DISCONNECTED/.test(e)).length, '콘솔·HTTP 오류 없음 ' + JSON.stringify(errors.slice(0, 5)));
  log(!external.length, '외부 요청 없음 ' + JSON.stringify(external.slice(0, 5)));
  console.log(fails ? '\n실패 ' + fails + '개' : '\n모두 통과');
  await b.close(); process.exit(fails ? 1 : 0);
})();
