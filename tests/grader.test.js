// 채점 로직 테스트: node tests/grader.test.js
const P = require('../js/tasks.js');
const assert = require('assert');
let n = 0;
function t(name, fn) { fn(); n++; console.log('✔ ' + name); }
const byId = id => P.TASKS.find(x => x.id === id);
const clone = o => JSON.parse(JSON.stringify(o));
const fails = r => r.filter(x => x.pass === false).map(x => x.rule);

t('과제 10개 이상, 버전 v03', () => { assert(P.TASKS.length >= 10); assert.strictEqual(P.VERSION, 'v03'); });
for (const task of P.TASKS) {
  t(task.id + ' 모범답안 100점 + 규칙마다 해설', () => {
    const r = task.grade(clone(task.sample));
    assert.strictEqual(P.score(r), 100, JSON.stringify(fails(r)));
    r.forEach(x => assert(x.rule && x.explain, '규칙 이름과 해설 필요'));
  });
  t(task.id + ' 빈 답은 100점 아님', () => {
    const empty = task.type === 'expense' ? { docs: [] } : task.type === 'docfix' ? { text: task.initialText } : {};
    assert(P.score(task.grade(empty)) < 100);
  });
  t(task.id + ' 근거 규칙이 모두 목록에 있음', () => (task.rules || []).forEach(id => assert(P.RULES[id], id)));
}
t('확인 필요(pending)는 점수에서 빠짐', () => {
  assert.strictEqual(P.score([{ pass: true }, { pass: null, pending: true }]), 100);
});
// --- 지출
const doc = (type, dept, category, amount) => ({ type, dept, category, amount });
t('t1 견학: 지급명령까지 만들면 순서 실패(지급명령 주체 확인 필요)', () => {
  const s = clone(byId('t1').sample); s.docs.push(doc('지급명령', '학과·교육원', '임차료', 1200000));
  const r = byId('t1').grade(s); assert(fails(r).includes('문서 순서')); assert(/확인 필요/.test(r[0].explain));
});
t('t1 견학: 글로컬센터에 원인행위를 넘기면 처리 부서 실패', () => {
  const s = clone(byId('t1').sample); s.docs[1].dept = '글로컬센터';
  assert.deepStrictEqual(fails(byId('t1').grade(s)), ['처리 부서']);
});
t('t1 견학: 보험 과목(공공요금 및 제세)을 버스에 쓰면 과목 실패', () => {
  const s = clone(byId('t1').sample); s.docs.forEach(d => d.category = '공공요금 및 제세');
  assert.deepStrictEqual(fails(byId('t1').grade(s)), ['예산과목']);
});
t('t2 강사료: 교육원이 원인행위·결의까지 하면 부서 실패', () => {
  const s = clone(byId('t2').sample); s.docs.forEach(d => d.dept = '학과·교육원');
  assert.deepStrictEqual(fails(byId('t2').grade(s)), ['처리 부서']);
});
t('t2 강사료: 의뢰를 강의 전에 하면 실패, 통장사본 선택은 채점 안 함', () => {
  const s = clone(byId('t2').sample); s.when = '강의 시작 전에 미리'; s.docsReq.push('통장사본');
  assert.deepStrictEqual(fails(byId('t2').grade(s)), ['의뢰 시점']);
  assert(byId('t2').grade(s).some(x => x.pending && x.rule === '통장사본'));
});
t('t2 강사료: 세금 칸에 0을 넣으면 실패', () => {
  const s = clone(byId('t2').sample); s.tax = '0을 넣는다';
  assert.deepStrictEqual(fails(byId('t2').grade(s)), ['세금·실지급액 칸']);
});
t('t5 물품: 계약 넣어도 정답, 원인행위를 납품 뒤에 하면 실패', () => {
  const T = byId('t5'), s = clone(T.sample);
  s.docs.splice(1, 0, doc('계약', '학과·교육원', '임차료', 900000));
  assert.strictEqual(P.score(T.grade(s)), 100);
  const w = clone(T.sample); const i = w.docs.findIndex(d => d.type === '원인행위'); const [x] = w.docs.splice(i, 1); w.docs.splice(2, 0, x);
  const f = fails(T.grade(w)); assert(f.includes('문서 순서') && f.includes('원인행위는 납품 전'));
});
t('t5 물품: 생략 가능한 것을 원인행위로 고르면 실패', () => {
  const s = clone(byId('t5').sample); s.skip = '원인행위';
  assert.deepStrictEqual(fails(byId('t5').grade(s)), ['생략할 수 있는 것']);
});
t('t6 재료비: 지출결의까지 만들면 실패, 다음 단계 주체를 지어내면 실패', () => {
  const s = clone(byId('t6').sample); s.docs.push(doc('지출결의', '학과·교육원', '재료비', 2400000)); s.next = '글로컬센터가 한다';
  const f = fails(byId('t6').grade(s)); assert(f.includes('문서 순서') && f.includes('그다음 단계 처리'));
});
t('t7 입금 전: 원인행위까지 하면 실패(입금 전엔 품의까지만)', () => {
  const s = clone(byId('t7').sample); s.docs.push(doc('원인행위', '학과·교육원', '기숙사 운영비', 10400000));
  const r = byId('t7').grade(s); assert(fails(r).includes('문서 순서')); assert(/입금/.test(r[0].explain));
});
t('t3: 딱 30만원 의자는 기자재 아님, 보험은 공공요금 및 제세', () => {
  const s = clone(byId('t3').sample); s.i2 = '기자재'; s.b2 = '임차료';
  assert.strictEqual(fails(byId('t3').grade(s)).length, 2);
});
t('t4: 1,000만원 미만을 센터장으로 지어내면 실패(일반 결재선·확인 필요)', () => {
  const s = clone(byId('t4').sample); s.d4 = '센터장';
  assert.strictEqual(fails(byId('t4').grade(s)).length, 1);
});
t('t8 기자재: 계약을 학과로 고르면 실패', () => {
  const s = clone(byId('t8').sample); s.e2 = '학과';
  assert.strictEqual(fails(byId('t8').grade(s)).length, 1);
});
// --- 숙소
t('t9: 강사·직원 넣어 16명으로 계산하면 실패, 총액 10,400,000', () => {
  const r = byId('t9').grade({ n: 16, total: 12800000, text: '금12,800,000원(금일천이백팔십만원)', over: '그냥 쓴다' });
  assert.strictEqual(fails(r).length, 4); assert.strictEqual(byId('t9').sample.total, 10400000);
});
t('t10: 5명이 된 방은 정원 실패, 강사·학생 같은 동은 규칙 아님', () => {
  const T = byId('t10'); const s = clone(T.sample); s.p8 = 'A동 201';
  assert(fails(T.grade(s)).includes('정원 4명'));
  const ok = clone(T.sample); ok.p7 = 'A동 202'; ok.p8 = 'A동 202';
  assert.strictEqual(P.score(T.grade(ok)), 100);
  assert(!T.grade(ok).some(x => /강사.*학생|혼숙/.test(x.rule)));
});
t('t12: 단체방에 주민번호를 올리는 안내는 실패', () => {
  const s = clone(byId('t12').sample); s.q1 = '빠진 학생 이름과 주민등록번호 앞자리를 올린다';
  assert.deepStrictEqual(fails(byId('t12').grade(s)), ['단체방 안내']);
});
// --- 공문
t('t13: 초안 그대로면 모두 실패', () => {
  const T = byId('t13'); assert.strictEqual(T.grade({ text: T.initialText }).filter(x => x.pass).length, 0);
});
t('t13: 「2.」를 왼쪽 끝에 두면 맞춤 실패, 월·일 앞 0도 실패', () => {
  const T = byId('t13');
  const a = T.sample.text.replace('      2. 참가자', '2. 참가자');
  assert(fails(T.grade({ text: a })).includes('붙임 둘째 줄 맞춤'));
  const b = T.sample.text.replace('2026. 10. 5.', '2026. 10. 05.');
  assert.deepStrictEqual(fails(T.grade({ text: b })), ['날짜 표기']);
});
t('t13: 「끝.」을 첫 줄에도 쓰면 실패', () => {
  const T = byId('t13'); const a = T.sample.text.replace('견적서 1부.', '견적서 1부.  끝.');
  assert(fails(T.grade({ text: a })).length >= 1);
});
t('t14: 표 중간까지면 「이하 빈칸」', () => {
  const s = clone(byId('t14').sample); s.q6 = '표 아래에 「끝.」';
  assert.deepStrictEqual(fails(byId('t14').grade(s)), ['6번']);
});
t('t16: 강의확인서와 통합시스템이 다르면 결의로 넘기지 않음', () => {
  const s = clone(byId('t16').sample); s.q2 = '강의확인서대로 결의한다';
  assert.deepStrictEqual(fails(byId('t16').grade(s)), ['2번']);
});
// --- 정리
t('지어낸 규칙 문구가 남아 있지 않음 (원장 전결, 2근무일, 강사 면제, 혼숙, 옛 법령 이름)', () => {
  const all = JSON.stringify(P.TASKS.map(x => [x.title, x.desc, x.context, x.explain, x.fields])) + JSON.stringify(P.RULES) + P.DISCLAIMER;
  for (const bad of ['원장 전결', '2근무일', '면제', '같은 방을 쓰지', '협업 촉진', '자산취득비', '500만원']) assert(!all.includes(bad), bad);
});
t('개인정보 없음: 명단 이름은 모두 기호', () => {
  const col = { t9: 2, t10: 0, t12: 0 };
  for (const [id, c] of Object.entries(col)) {
    const rows = byId(id).context.split('<tr>').slice(2);
    for (const r of rows) {
      const name = r.split('<td>')[c + 1].split('</td>')[0];
      assert(/^(학생|강사|직원) ([A-Z]|\d{2}|갑|을|병)$/.test(name), id + ' 이름 형식: ' + name);
    }
  }
  const txt = JSON.stringify(P.TASKS.map(x => [x.desc, x.context, x.initialText, x.explain]));
  assert(!/\d{6}-\d{7}|01[016789]-?\d{3,4}-?\d{4}|@|[가-힣]+-\d{3,4}\b/.test(txt), '주민번호·전화·메일·문서번호 형태 없음');
});
t('한글 금액', () => {
  assert.strictEqual(P.korean(113560), '일십일만삼천오백육십');
  assert(P.checkAmountText('금10,400,000원(금일천사십만원)', 10400000));
  assert(!P.checkAmountText('금10,400,000원(일천사십만원)', 10400000));
});
t('t10: 변경 사유가 짧으면 실패', () => {
  const s = clone(byId('t10').sample); s.memo = '이동';
  assert.deepStrictEqual(fails(byId('t10').grade(s)), ['변경 사유 기록']);
});
t('t11: 통제 시간을 틀리면 실패', () => {
  const s = clone(byId('t11').sample); s.q1 = '22:00~06:00';
  assert.deepStrictEqual(fails(byId('t11').grade(s)), ['1번']);
});
t('t15: 주말 마감을 토요일로 두면 실패', () => {
  const s = clone(byId('t15').sample); s.cdate = '10.31.(토)';
  assert.deepStrictEqual(fails(byId('t15').grade(s)), ['주말 마감 당기기 (예시)']);
});
t('분류 목록이 모든 과제를 덮음', () => {
  const cats = {};
  P.CATS.forEach(c => { cats[c.id] = c.name; });
  P.TASKS.forEach(task => assert(cats[task.cat], task.id));
});
console.log('\n모두 통과: ' + n + '개 테스트');
