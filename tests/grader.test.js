// 채점 로직 테스트: node tests/grader.test.js
const P = require('../js/tasks.js');
const assert = require('assert');
let n = 0;
function t(name, fn) { fn(); n++; console.log('✔ ' + name); }
const byId = id => P.TASKS.find(x => x.id === id);

t('과제 10개 이상', () => assert(P.TASKS.length >= 10));
for (const task of P.TASKS) {
  t(task.id + ' 모범답안은 100점', () => {
    const r = task.grade(JSON.parse(JSON.stringify(task.sample)));
    const bad = r.filter(x => !x.pass);
    assert.strictEqual(P.score(r), 100, JSON.stringify(bad));
    r.forEach(x => assert(x.rule && x.explain, '규칙 이름과 해설 필요'));
  });
  t(task.id + ' 빈 답은 100점 아님', () => {
    const empty = task.type === 'expense' ? { docs: [] } : task.type === 'docfix' ? { text: task.initialText } : {};
    assert(P.score(task.grade(empty)) < 100);
  });
}
t('한글 금액', () => {
  assert.strictEqual(P.korean(113560), '일십일만삼천오백육십');
  assert.strictEqual(P.korean(300000), '삼십만');
  assert(P.checkAmountText('금300,000원(금삼십만원)', 300000));
  assert(P.checkAmountText('금10,400,000원(금천사십만원)', 10400000));
  assert(!P.checkAmountText('10,400,000원(일천사십만원)', 10400000));
  assert(!P.checkAmountText('금10,400,000원(금일천사만원)', 10400000));
});
t('t1: 자금 미입금인데 지출결의까지 하면 순서 실패 + 이유 설명', () => {
  const task = byId('t1');
  const docs = ['지출품의', '원인행위', '검수·검사', '지출결의'].map(type => ({ type, category: '임차료', amount: 1650000, approver: '원장' }));
  const r = task.grade({ docs });
  assert(!r[0].pass && /자금/.test(r[0].explain));
  assert(r[1].pass && r[2].pass && r[3].pass);
});
t('t1: 순서 뒤바뀜, 금액·결재선 틀림', () => {
  const r = byId('t1').grade({ docs: [
    { type: '원인행위', category: '일반수용비', amount: 825000, approver: '센터장' },
    { type: '지출품의', category: '임차료', amount: 1650000, approver: '원장' }] });
  assert.deepStrictEqual(r.map(x => x.pass), [false, false, false, false]);
});
t('t2: 검수 빠뜨리면 빠진 단계 안내', () => {
  const docs = ['지출품의', '원인행위', '지출결의', '지급명령'].map(type => ({ type, category: '강사료', amount: 200000, approver: '원장' }));
  const r = byId('t2').grade({ docs });
  assert(!r[0].pass && /검수/.test(r[0].explain));
});
t('t3: 딱 30만원 의자를 기자재로 하면 틀림', () => {
  const task = byId('t3'); const a = Object.assign({}, task.sample, { i3: '자산취득비(기자재)' });
  const r = task.grade(a); assert(!r.find(x => x.rule.startsWith('사무용 의자')).pass);
});
t('t4: 딱 1,000만원은 부총장, 제반사항은 센터장', () => {
  const task = byId('t4');
  const r = task.grade(Object.assign({}, task.sample, { d4: '센터장', d3: '부총장' }));
  assert.strictEqual(r.filter(x => !x.pass).length, 2);
});
t('t5: 결재선을 부총장으로 하면 결재선만 실패', () => {
  const docs = ['지출품의', '원인행위'].map(type => ({ type, category: '자산취득비(기자재)', amount: 6000000, approver: '부총장' }));
  const r = byId('t5').grade({ docs });
  assert.deepStrictEqual(r.map(x => x.pass), [true, true, true, false]);
});
t('t6: 신규 학생을 강사 방(112)에 넣으면 혼숙 실패', () => {
  const task = byId('t6'); const r = task.grade(Object.assign({}, task.sample, { p6: '112' }));
  assert(!r.find(x => x.rule === '정원·혼숙 확인').pass);
  assert(!r.find(x => x.rule === '신규 학생 배정').pass);
});
t('t7: 강사 포함 15명으로 계산하면 실패', () => {
  const r = byId('t7').grade({ n: 15, per: 800000, total: 12000000, text: '금12,000,000원(금일천이백만원)' });
  assert.deepStrictEqual(r.map(x => x.pass), [false, true, false, false]);
  assert.strictEqual(byId('t7').sample.total, 10400000);
});
t('t8: 쉼표 숫자 입력 허용', () => assert(P.num('1,650,000') === 1650000 && P.num('1,650,000원') === 1650000));
t('t9: 초안 그대로면 5개 규칙 모두 실패', () => {
  const task = byId('t9'); const r = task.grade({ text: task.initialText });
  assert.strictEqual(r.filter(x => x.pass).length, 0);
});
t('t9: 끝 앞 한 칸만 띄우면 끝 표시 실패', () => {
  const task = byId('t9'); const r = task.grade({ text: task.sample.text.replace('1부.  끝.', '1부. 끝.') });
  assert(!r.find(x => x.rule === '끝 표시').pass);
  assert(r.find(x => x.rule === '날짜 표기').pass);
});
t('t11: 마감일 순으로만 정렬(A 대신 품의 늦게)하면 실패', () => {
  const r = byId('t11').grade({ order: ['B', 'A', 'D', 'C', 'E'], cdate: '10.31.(토)' });
  assert.strictEqual(r.filter(x => x.pass).length, 2);
});
t('개인정보 없음: 명단 이름은 모두 기호(학생 A, 학생 01, 강사 갑)', () => {
  const col = { t6: 0, t7: 2, t8: 0 };
  for (const [id, c] of Object.entries(col)) {
    const rows = byId(id).context.split('<tr>').slice(2);
    assert(rows.length >= 6, id + ' 행 수');
    for (const r of rows) {
      const name = r.split('<td>')[c + 1].split('</td>')[0];
      assert(/^(학생|강사) ([A-Z]|\d{2}|갑|을)$/.test(name), id + ' 이름 형식: ' + name);
    }
  }
  assert(!/\d{6}-\d{7}|01[016789]-?\d{3,4}-?\d{4}|@/.test(JSON.stringify(P.TASKS.map(t => [t.desc, t.context, t.initialText]))), '주민번호·전화·메일 형태 없음');
});
t('t9: 붙임 뒤 한 칸만 띄우면 붙임 표기 실패', () => {
  const task = byId('t9'); const r = task.grade({ text: task.sample.text.replace('붙임  버스', '붙임 버스') });
  assert(!r.find(x => x.rule === '붙임 표기').pass);
});
t('t9: 금액 한글 앞 「금」 빠지면 실패', () => {
  const task = byId('t9'); const r = task.grade({ text: task.sample.text.replace('(금일백육십오만원)', '(일백육십오만원)') });
  assert(!r.find(x => x.rule === '금액 표기').pass);
});
t('t12: 결재 2근무일 → 월요일 상신, 토요일 마감 → 금요일', () => {
  const r = byId('t12').grade({ q1: '10.31.(토)', q2: '10.20.(화)', q3: '10.22.(목)', q4: '10.8.(목)' });
  assert.deepStrictEqual(r.map(x => x.pass), [false, false, true, true]);
});
t('버전 v02', () => assert.strictEqual(P.VERSION, 'v02'));
console.log('\n모두 통과: ' + n + '개 테스트');
