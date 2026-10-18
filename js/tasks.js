/* 행정업무 연습장 - 과제 데이터와 채점 규칙
   모든 이름·숫자·문서번호는 연습용 가짜 데이터예요.
   이 파일은 브라우저(window.PRACTICE)와 node 테스트(module.exports) 둘 다에서 쓰여요. */
(function (root) {
  'use strict';

  // ---------- 공통 도우미 ----------
  function num(v) {
    if (v === null || v === undefined) return NaN;
    var s = String(v).replace(/[,\s원]/g, '');
    if (s === '') return NaN;
    return Number(s);
  }
  function won(n) { return Number(n).toLocaleString('ko-KR') + '원'; }

  // 숫자 → 한글 금액 (공문식: 1도 '일'을 붙임) 예) 113560 → 일십일만삼천오백육십
  function korean(n) {
    n = Math.floor(Number(n));
    if (!n) return '영';
    var digits = '영일이삼사오육칠팔구';
    var small = ['천', '백', '십', ''];
    var big = ['', '만', '억', '조'];
    var out = '';
    var groups = [];
    while (n > 0) { groups.push(n % 10000); n = Math.floor(n / 10000); }
    for (var g = groups.length - 1; g >= 0; g--) {
      var v = groups[g];
      if (!v) continue;
      var s = String(v).padStart(4, '0');
      var part = '';
      for (var i = 0; i < 4; i++) {
        var d = Number(s[i]);
        if (d) part += digits[d] + small[i];
      }
      out += part + big[g];
    }
    return out;
  }
  // '일천' / '천' 처럼 '일'을 빼고 써도 같은 걸로 봐요
  function normKo(s) {
    return String(s || '').replace(/\s/g, '').replace(/일(?=[십백천])/g, '');
  }
  // 공문 금액 표기 확인: 금1,650,000원(금일백육십오만원)
  function checkAmountText(text, n) {
    var t = String(text || '').replace(/\s/g, '');
    var re = new RegExp('금' + Number(n).toLocaleString('ko-KR').replace(/,/g, ',') + '원\\(금([가-힣]+)원\\)');
    var m = t.match(re);
    if (!m) return false;
    return normKo(m[1]) === normKo(korean(n));
  }
  function amountText(n) { return '금' + Number(n).toLocaleString('ko-KR') + '원(금' + korean(n) + '원)'; }

  function rule(name, pass, okMsg, failMsg) {
    return { rule: name, pass: !!pass, explain: pass ? okMsg : failMsg };
  }

  var VERSION = 'v02';
  var DISCLAIMER = '여기 나오는 결재선·단가·규칙은 연습용으로 만든 가상 규칙이에요. 실제 업무는 학교 위임전결규정과 담당 부서 안내를 꼭 확인하세요.';

  // ---------- 선택지 목록 ----------
  var DOC_TYPES = ['지출품의', '원인행위', '검수·검사', '지출결의', '지급명령'];
  var CATEGORIES = ['일반수용비', '임차료', '강사료', '자산취득비(기자재)', '국내여비', '회의비', '업무추진비'];
  var APPROVERS = ['팀장', '원장', '센터장', '부총장'];

  // ---------- 지출 단계 채점기 ----------
  function makeExpenseGrader(cfg) {
    return function (ans) {
      var docs = (ans && ans.docs) || [];
      var types = docs.map(function (d) { return d.type; });
      var res = [];

      // 1. 순서
      var same = types.length === cfg.steps.length && types.every(function (t, i) { return t === cfg.steps[i]; });
      var fail;
      if (!docs.length) fail = '아직 작성한 문서가 없어요. 화면 위쪽에서 문서를 하나씩 만들어 보세요.';
      else if (!cfg.fundsArrived && (types.indexOf('지출결의') >= 0 || types.indexOf('지급명령') >= 0))
        fail = '자금이 아직 안 들어왔어요. 지출결의·지급명령은 실제 돈이 들어온 뒤에 해요. 지금은 원인행위까지만 걸어 두면 돼요.';
      else {
        var missing = cfg.steps.filter(function (s) { return types.indexOf(s) < 0; });
        var extra = types.filter(function (t) { return cfg.steps.indexOf(t) < 0; });
        var dup = types.filter(function (t, i) { return types.indexOf(t) !== i; });
        var parts = [];
        if (missing.length) parts.push('빠진 단계: ' + missing.join(', '));
        if (extra.length) parts.push('이번 과제에선 필요 없는 단계: ' + extra.join(', '));
        if (dup.length) parts.push('두 번 만든 단계: ' + dup.join(', '));
        if (!parts.length) parts.push('순서가 바뀌었어요');
        fail = parts.join(' / ') + '. 정답 순서는 ' + cfg.steps.join(' → ') + ' 이에요.';
      }
      res.push(rule('문서 순서', same, '순서가 맞아요: ' + cfg.steps.join(' → ') + (cfg.fundsArrived ? '' : ' (자금 입금 전이라 여기서 멈춤)'), fail));

      // 2. 예산과목
      var badCat = docs.filter(function (d) { return d.category !== cfg.category; });
      res.push(rule('예산과목', docs.length && !badCat.length,
        '예산과목을 「' + cfg.category + '」로 맞게 골랐어요.',
        docs.length ? '예산과목이 틀린 문서가 있어요(' + badCat.map(function (d) { return d.type + ': ' + d.category; }).join(', ') + '). ' + cfg.categoryWhy
          : '문서가 없어서 확인할 수 없어요.'));

      // 3. 금액
      var badAmt = docs.filter(function (d) { return num(d.amount) !== cfg.amount; });
      res.push(rule('금액', docs.length && !badAmt.length,
        '금액 ' + won(cfg.amount) + '이 모든 문서에서 같아요.',
        docs.length ? '금액이 다른 문서가 있어요. 계산: ' + cfg.amountWhy + ' = ' + won(cfg.amount) + '. 품의부터 지급까지 금액은 같아야 해요.'
          : '문서가 없어서 확인할 수 없어요.'));

      // 4. 결재선 (지출품의·원인행위)
      var head = docs.filter(function (d) { return d.type === '지출품의' || d.type === '원인행위'; });
      var badAp = head.filter(function (d) { return d.approver !== cfg.approver; });
      res.push(rule('결재선(최종결재자)', head.length && !badAp.length,
        '지출품의·원인행위의 최종결재자를 「' + cfg.approver + '」로 맞게 잡았어요.',
        head.length ? '최종결재자가 틀렸어요(' + badAp.map(function (d) { return d.type + ': ' + d.approver; }).join(', ') + '). ' + cfg.approverWhy
          : '지출품의나 원인행위가 없어서 결재선을 확인할 수 없어요.'));
      return res;
    };
  }
  function expenseSample(cfg) {
    return { docs: cfg.steps.map(function (s) { return { type: s, category: cfg.category, amount: cfg.amount, approver: cfg.approver }; }) };
  }

  // ---------- 과제 1: 에어쇼 버스 ----------
  var t1cfg = {
    steps: ['지출품의', '원인행위'], fundsArrived: false,
    category: '임차료', categoryWhy: '버스를 빌리는 돈이라 「임차료」예요.',
    amount: 1650000, amountWhy: '45인승 2대 × 825,000원',
    approver: '원장', approverWhy: '가상 규칙: 교육원 일반예산 지출은 500만원 미만이면 원장 전결이에요.'
  };
  // ---------- 과제 2: 강사료 ----------
  var t2cfg = {
    steps: DOC_TYPES.slice(), fundsArrived: true,
    category: '강사료', categoryWhy: '외부 강사에게 주는 강의료라 「강사료」예요.',
    amount: 200000, amountWhy: '4시간 × 50,000원',
    approver: '원장', approverWhy: '가상 규칙: 교육원 일반예산 지출은 500만원 미만이면 원장 전결이에요.'
  };
  // ---------- 과제 5: 기자재 원인행위 ----------
  var t5cfg = {
    steps: ['지출품의', '원인행위'], fundsArrived: false,
    category: '자산취득비(기자재)', categoryWhy: '한 대 단가가 30만원을 넘는 장비라 「자산취득비(기자재)」예요.',
    amount: 6000000, amountWhy: '실습용 시뮬레이터 3대 × 2,000,000원',
    approver: '센터장', approverWhy: '가상 규칙: 글로컬 예산은 1,000만원 이상이면 부총장, 그 밖은 센터장까지예요. 600만원이라 센터장이에요.'
  };

  // ---------- 과제 3 데이터: 사무용품 ----------
  var t3items = [
    { id: 'i1', name: 'A4 복사용지(박스)', qty: 10, price: 25000 },
    { id: 'i2', name: '레이저 프린터', qty: 1, price: 420000 },
    { id: 'i3', name: '사무용 의자', qty: 4, price: 300000 },
    { id: 'i4', name: '외장하드 1TB', qty: 2, price: 89000 },
    { id: 'i5', name: '회의 테이블', qty: 1, price: 680000 }
  ];
  function t3cat(it) { return it.price > 300000 ? '자산취득비(기자재)' : '일반수용비'; }
  function t3sum(cat) { return t3items.filter(function (it) { return t3cat(it) === cat; }).reduce(function (a, it) { return a + it.qty * it.price; }, 0); }

  // ---------- 과제 4 데이터: 글로컬 결재선 ----------
  var t4docs = [
    { id: 'd1', title: '실습용 드론 구입 품의', amount: 25000000, kind: '지출' },
    { id: 'd2', title: '실습용 시뮬레이터 3대 구입 품의', amount: 6000000, kind: '지출' },
    { id: 'd3', title: '글로컬 사업 실적자료 제출(제반사항 제공) - 본문에 사업비 총액 2억원 언급', amount: 0, kind: '제반' },
    { id: 'd4', title: '정비 실습 키트 구입 품의', amount: 10000000, kind: '지출' },
    { id: 'd5', title: '교육용 소프트웨어 구입 품의', amount: 9990000, kind: '지출' }
  ];
  function t4ans(d) { if (d.kind === '제반') return '센터장'; return d.amount >= 10000000 ? '부총장' : '센터장'; }

  // ---------- 과제 6 데이터: 방 이동 ----------
  var t6people = [
    { id: 'p1', name: '강사 갑', role: '강사', room: '126' },
    { id: 'p2', name: '학생 A', role: '학생', room: '113' },
    { id: 'p3', name: '학생 B', role: '학생', room: '113' },
    { id: 'p4', name: '학생 C', role: '학생', room: '127' },
    { id: 'p5', name: '학생 D', role: '학생', room: '127' },
    { id: 'p6', name: '학생 E', role: '학생(신규)', room: '미배정' }
  ];
  var ROOMS = ['112', '113', '126', '127', '미배정'];

  // ---------- 과제 7 데이터: 기숙사비 ----------
  var t7rows = (function () {
    var names = []; for (var k = 1; k <= 14; k++) names.push((k < 10 ? '0' : '') + k);
    var rows = [];
    for (var i = 0; i < 10; i++) rows.push({ role: '학생', name: '학생 ' + names[i], status: i === 4 ? '입사 취소' : '입사' });
    for (var j = 10; j < 14; j++) rows.push({ role: '학생', name: '학생 ' + names[j], status: '추가 입사' });
    rows.push({ role: '강사', name: '강사 갑', status: '입사' });
    rows.push({ role: '강사', name: '강사 을', status: '입사' });
    return rows;
  })();
  var t7payers = t7rows.filter(function (r) { return r.role === '학생' && r.status !== '입사 취소'; }).length; // 13
  var t7per = 200000 * 4;
  var t7total = t7payers * t7per;

  // ---------- 과제 8 데이터: 입사 서류 ----------
  var t8rows = [
    { id: 's1', name: '학생 A', app: true, agree: true, paid: true },
    { id: 's2', name: '학생 B', app: false, agree: true, paid: true },
    { id: 's3', name: '학생 C', app: true, agree: true, paid: false },
    { id: 's4', name: '학생 D', app: true, agree: true, paid: true },
    { id: 's5', name: '학생 E', app: true, agree: false, paid: true },
    { id: 's6', name: '학생 F', app: true, agree: true, paid: true },
    { id: 's7', name: '학생 G', app: false, agree: false, paid: true },
    { id: 's8', name: '학생 H', app: true, agree: true, paid: true }
  ];
  function t8missing() { return t8rows.filter(function (r) { return !(r.app && r.agree && r.paid); }).map(function (r) { return r.id; }); }

  // ---------- 과제 9: 공문 ----------
  var t9initial = [
    '수신  수신자 참조',
    '(경유)',
    '제목  2026학년도 에어쇼 현장견학 버스 임차 계획 알림',
    '',
    '1. 관련: ○○교육원-0000(2026.10.5.)',
    '2. 항공정비과 에어쇼 현장견학을 아래와 같이 실시하고자 합니다.',
    '  가. 일시: 2026년 10월 23일(금) 오후 2시',
    '  나. 장소: 가상 비행장',
    '  다. 소요예산: 1,650,000원(일백육십오만원)',
    '',
    '붙임 버스 임차 견적서 1부'
  ].join('\n');
  var t9answer = [
    '수신  수신자 참조',
    '(경유)',
    '제목  2026학년도 에어쇼 현장견학 버스 임차 계획 알림',
    '',
    '1. 관련: ○○교육원-0000(2026. 10. 5.)',
    '2. 항공정비과 에어쇼 현장견학을 아래와 같이 실시하고자 합니다.',
    '  가. 일시: 2026. 10. 23.(금) 14:00',
    '  나. 장소: 가상 비행장',
    '  다. 소요예산: 금1,650,000원(금일백육십오만원)',
    '',
    '붙임  버스 임차 견적서 1부.  끝.'
  ].join('\n');

  function calendarHtml(marks) {
    // 2026년 10월: 1일 = 목요일
    var h = '<table class="cal"><caption>2026년 10월 (가상 달력)</caption><tr>';
    ['일', '월', '화', '수', '목', '금', '토'].forEach(function (d) { h += '<th>' + d + '</th>'; });
    h += '</tr><tr>';
    var start = 4, day = 1, cell = 0;
    for (; cell < start; cell++) h += '<td></td>';
    for (; day <= 31; day++, cell++) {
      if (cell % 7 === 0) h += '</tr><tr>';
      var m = marks[day] || '';
      var cls = (cell % 7 === 0 ? 'sun ' : '') + (cell % 7 === 6 ? 'sat ' : '') + (day === 19 ? 'today ' : '') + (m ? 'mark' : '');
      h += '<td class="' + cls + '"><b>' + day + '</b>' + (m ? '<small>' + m + '</small>' : '') + '</td>';
    }
    while (cell % 7) { h += '<td></td>'; cell++; }
    return h + '</tr></table>';
  }

  var t11items = [
    { id: 'A', text: '에어쇼 버스 지출품의 상신 (10.21.(수) 아침까지 결재 완료 필요, 결재에 꼬박 2근무일 걸림)' },
    { id: 'B', text: '현장견학 여행자보험 가입 (마감 10.22.(목))' },
    { id: 'C', text: '4대폭력 예방교육 개인 이수 (마감 10.31.(토))' },
    { id: 'D', text: '강의확인서 수합 (마감 10.26.(월))' },
    { id: 'E', text: '사무실 서류 정리 (마감 없음)' }
  ];

  function tableHtml(head, rows) {
    var h = '<div class="tbl-wrap"><table class="tbl"><tr>';
    head.forEach(function (c) { h += '<th>' + c + '</th>'; });
    h += '</tr>';
    rows.forEach(function (r) { h += '<tr>'; r.forEach(function (c) { h += '<td>' + c + '</td>'; }); h += '</tr>'; });
    return h + '</table></div>';
  }
  var ox = function (b) { return b ? '<span class="o">O</span>' : '<span class="x">X</span>'; };

  // ---------- 과제 목록 ----------
  var TASKS = [
    // ===== 지출 =====
    {
      id: 't1', cat: 'expense', catName: '지출 단계', level: '쉬움', type: 'expense',
      title: '에어쇼 견학 버스 임차 - 원인행위까지',
      desc: '<p>항공정비과 에어쇼 현장견학에 쓸 버스를 빌려요. <b>45인승 2대, 1대당 825,000원</b>이에요.</p>' +
        '<p>예산은 시스템에 <b>배정돼 있지만</b>, 자금은 <b>아직 안 들어왔어요</b>. 그래서 원장님이 「원인행위까지만 걸어 두라」고 하셨어요.</p>' +
        '<p>가상 결재 규칙: 교육원 일반예산은 500만원 미만이면 <b>원장 전결</b>.</p>',
      sys: { project: '교육원 운영비(일반)', budget: '배정됨', funds: '미입금', balance: 12000000 },
      cfg: t1cfg, grade: makeExpenseGrader(t1cfg), sample: expenseSample(t1cfg),
      explain: '원인행위는 「이 예산으로 이 업체와 이만큼 쓰겠다」고 예산을 잡아 두는 단계예요. 예산만 배정돼 있으면 통장에 돈이 없어도 할 수 있어요. 지출결의와 지급명령은 돈이 들어온 뒤에 이어서 해요. 업체에는 「대금은 입금 후 지급」이라고 미리 알려 두세요.'
    },
    {
      id: 't2', cat: 'expense', catName: '지출 단계', level: '보통', type: 'expense',
      title: '외부 강사료 지급 - 처음부터 끝까지',
      desc: '<p>외부 강사가 <b>4시간</b> 특강을 했어요. 가상 단가는 <b>시간당 50,000원</b>이에요. (세금 공제는 이번 연습에서 빼요.)</p>' +
        '<p>예산도 배정됐고 자금도 <b>들어와 있어요</b>. 강의는 끝났고 강의확인서도 받았어요. 지급까지 모든 단계를 해 보세요.</p>' +
        '<p>가상 결재 규칙: 교육원 일반예산은 500만원 미만이면 <b>원장 전결</b>.</p>',
      sys: { project: '교육원 운영비(일반)', budget: '배정됨', funds: '입금됨', balance: 3000000 },
      cfg: t2cfg, grade: makeExpenseGrader(t2cfg), sample: expenseSample(t2cfg),
      explain: '강사료도 다른 지출과 같은 순서예요. 지출품의 → 원인행위 → 검수·검사 → 지출결의 → 지급명령. 강사료에서 「검수·검사」는 강의확인서로 강의가 실제로 있었는지 확인하는 단계라고 보면 돼요.'
    },
    {
      id: 't3', cat: 'expense', catName: '지출 단계', level: '보통', type: 'fields',
      title: '사무용품 구입 - 예산과목 나누기',
      desc: '<p>아래 물품을 한꺼번에 사려고 해요. 가상 규칙: <b>한 품목의 단가가 30만원을 넘으면</b> 「자산취득비(기자재)」, 아니면 「일반수용비」예요.</p>' +
        '<p>품목마다 예산과목을 고르고, 과목별 합계를 적어 보세요. <b>30만원 「넘는다」</b>는 말에 주의하세요.</p>',
      context: tableHtml(['품목', '수량', '단가', '금액'], t3items.map(function (it) { return [it.name, it.qty, won(it.price), won(it.qty * it.price)]; })),
      fields: t3items.map(function (it) { return { id: it.id, label: it.name + ' (단가 ' + won(it.price) + ')', type: 'select', options: ['일반수용비', '자산취득비(기자재)'] }; })
        .concat([
          { id: 'sumA', label: '일반수용비 합계(원)', type: 'number', unit: '원' },
          { id: 'sumB', label: '자산취득비(기자재) 합계(원)', type: 'number', unit: '원' }
        ]),
      grade: function (a) {
        a = a || {};
        var res = t3items.map(function (it) {
          var c = t3cat(it);
          return rule(it.name + ' 분류', a[it.id] === c, '「' + c + '」 맞아요.',
            '단가 ' + won(it.price) + (it.price > 300000 ? '은 30만원을 넘어서' : (it.price === 300000 ? '은 딱 30만원이라 「넘지」 않아서' : '은 30만원 이하라서')) + ' 「' + c + '」예요.');
        });
        res.push(rule('일반수용비 합계', num(a.sumA) === t3sum('일반수용비'), won(t3sum('일반수용비')) + ' 맞아요.', '정답은 ' + won(t3sum('일반수용비')) + '이에요. (용지 250,000 + 의자 1,200,000 + 외장하드 178,000)'));
        res.push(rule('자산취득비 합계', num(a.sumB) === t3sum('자산취득비(기자재)'), won(t3sum('자산취득비(기자재)')) + ' 맞아요.', '정답은 ' + won(t3sum('자산취득비(기자재)')) + '이에요. (프린터 420,000 + 테이블 680,000)'));
        return res;
      },
      sample: (function () { var s = {}; t3items.forEach(function (it) { s[it.id] = t3cat(it); }); s.sumA = t3sum('일반수용비'); s.sumB = t3sum('자산취득비(기자재)'); return s; })(),
      explain: '기준은 「합계」가 아니라 「한 품목의 단가」예요. 의자 4개 합계는 120만원이지만 1개 단가가 30만원이라 넘지 않아서 일반수용비예요. 「넘으면」은 30만원 초과, 「이상」은 30만원 포함이라는 차이를 꼭 기억하세요.'
    },
    {
      id: 't4', cat: 'expense', catName: '지출 단계', level: '보통', type: 'fields',
      title: '글로컬 문서 결재선 정하기',
      desc: '<p>글로컬 사업 문서들의 최종결재자를 골라 보세요. 가상 규칙은 이래요.</p>' +
        '<ul><li>금액이 <b>1,000만원 이상</b>인 지출 문서 → <b>부총장</b>까지</li>' +
        '<li>그 밖의 지출 문서 → <b>센터장</b>까지</li>' +
        '<li><b>제반사항 제공</b> 문서(자료 제출 등) → 본문에 큰 금액이 나와도 <b>센터장</b>까지</li></ul>',
      context: tableHtml(['문서', '금액'], t4docs.map(function (d) { return [d.title, d.amount ? won(d.amount) : '(지출 없음)']; })),
      fields: t4docs.map(function (d) { return { id: d.id, label: d.title, type: 'select', options: ['원장', '센터장', '부총장'] }; }),
      grade: function (a) {
        a = a || {};
        return t4docs.map(function (d) {
          var c = t4ans(d);
          var why = d.kind === '제반' ? '제반사항 제공 문서는 금액이 적혀 있어도 센터장까지예요.'
            : (d.amount === 10000000 ? '딱 1,000만원이에요. 「이상」은 1,000만원을 포함하니까 부총장이에요.'
              : (d.amount > 10000000 ? '1,000만원 이상이라 부총장이에요.' : '1,000만원 미만이라 센터장이에요.'));
          return rule(d.title.split(' - ')[0], a[d.id] === c, c + ' 맞아요.', '정답은 ' + c + '. ' + why);
        });
      },
      sample: (function () { var s = {}; t4docs.forEach(function (d) { s[d.id] = t4ans(d); }); return s; })(),
      explain: '결재선은 「무슨 문서인지」를 먼저 보고, 지출 문서면 「금액」을 봐요. 「이상」은 경계값을 포함해요. 실제 규칙은 글로컬센터에 한 번 확인해 두면 헷갈릴 일이 줄어요.'
    },
    {
      id: 't5', cat: 'expense', catName: '지출 단계', level: '어려움', type: 'expense',
      title: '글로컬 기자재 구입 - 원인행위 선행',
      desc: '<p>글로컬 예산으로 <b>실습용 시뮬레이터 3대(1대 2,000,000원)</b>를 사요.</p>' +
        '<p>이월금이라 정해진 기한 안에 써야 하는데, 자금은 <b>아직 안 내려왔어요</b>. 예산은 <b>배정돼 있어요</b>. 그래서 원인행위부터 걸어 두기로 했어요.</p>' +
        '<p>예산과목과 결재선을 직접 판단하세요. (힌트: 과제 3, 4의 가상 규칙)</p>',
      sys: { project: '글로컬 사업비(이월)', budget: '배정됨', funds: '미입금', balance: 300000000 },
      cfg: t5cfg, grade: makeExpenseGrader(t5cfg), sample: expenseSample(t5cfg),
      explain: '세 가지를 한꺼번에 판단하는 문제예요. ① 자금 미입금 → 원인행위까지. ② 1대 단가 200만원 → 30만원 초과라 자산취득비(기자재). ③ 글로컬 600만원 → 1,000만원 미만이라 센터장. 기자재는 들어온 뒤 검수와 자산 등록도 챙겨야 해요.'
    },

    // ===== 숙소 =====
    {
      id: 't6', cat: 'dorm', catName: '숙소 관리', level: '보통', type: 'fields',
      title: '방 이동 처리하기',
      desc: '<p>오늘 들어온 요청 3가지를 배정표에 반영하세요. 모든 방은 <b>2인실</b>이에요.</p>' +
        '<ol><li>강사 갑을 <b>126호 → 112호</b>로 옮겨요.</li>' +
        '<li>학생 B와 학생 D의 <b>방을 서로 바꿔요</b>.</li>' +
        '<li>신규 학생 E를 빈자리에 배정해요. 단, <b>강사와 학생은 같은 방을 쓰지 않아요</b>.</li></ol>' +
        '<p>마지막으로 변경 사유를 짧게 적어 두세요. 나중에 「왜 바꿨냐」는 질문에 답할 수 있어요.</p>',
      context: '<p class="small">현재 배정표 (이름 대신 기호를 썼어요)</p>' + tableHtml(['이름', '구분', '현재 방'], t6people.map(function (p) { return [p.name, p.role, p.room]; })),
      fields: t6people.map(function (p) { return { id: p.id, label: p.name + ' (' + p.role + ')', type: 'select', options: ROOMS, def: p.room }; })
        .concat([{ id: 'memo', label: '변경 사유 메모', type: 'text', placeholder: '예) 10.19. 강사 요청으로 112호 이동 등' }]),
      grade: function (a) {
        a = a || {};
        var res = [];
        res.push(rule('강사 방 이동', a.p1 === '112', '강사 갑이 112호로 옮겼어요.', '강사 갑은 112호로 옮겨야 해요.'));
        res.push(rule('방 맞바꾸기', a.p3 === '127' && a.p5 === '113', '학생 B는 127호, 학생 D는 113호로 잘 바꿨어요.', '학생 B는 113→127호, 학생 D는 127→113호로 바꿔야 해요.'));
        res.push(rule('다른 학생은 그대로', a.p2 === '113' && a.p4 === '127', '요청 없는 학생은 그대로 뒀어요.', '학생 A(113호)·학생 C(127호)는 요청이 없었으니 그대로 둬야 해요.'));
        res.push(rule('신규 학생 배정', a.p6 === '126', '학생 E를 126호에 배정했어요.', '빈자리는 112호 1자리, 126호 2자리인데 112호에는 강사가 있어요. 그래서 126호예요.'));
        var count = {};
        t6people.forEach(function (p) { var r = a[p.id] || p.room; if (r !== '미배정') count[r] = (count[r] || 0) + 1; });
        var over = Object.keys(count).filter(function (r) { return count[r] > 2; });
        var mixed = Object.keys(count).filter(function (r) {
          var roles = t6people.filter(function (p) { return (a[p.id] || p.room) === r; }).map(function (p) { return p.role === '강사' ? 'T' : 'S'; });
          return roles.indexOf('T') >= 0 && roles.indexOf('S') >= 0;
        });
        res.push(rule('정원·혼숙 확인', !over.length && !mixed.length, '정원을 넘은 방도, 강사·학생이 같이 쓰는 방도 없어요.',
          (over.length ? '정원(2명)을 넘은 방: ' + over.join(', ') + '호. ' : '') + (mixed.length ? '강사와 학생이 같이 쓰는 방: ' + mixed.join(', ') + '호.' : '')));
        res.push(rule('변경 사유 기록', String(a.memo || '').trim().length >= 5, '변경 사유를 남겼어요.', '변경 사유를 5글자 이상 적어 두세요. 기록이 있어야 나중에 설명하기 쉬워요.'));
        return res;
      },
      sample: { p1: '112', p2: '113', p3: '127', p4: '127', p5: '113', p6: '126', memo: '10.19. 강사 요청 112호 이동, 학생 2명 방 교환, 신규 1명 126호 배정' },
      explain: '방 이동은 ① 요청대로 바꾸고 ② 정원과 같이 쓰면 안 되는 조합을 확인하고 ③ 날짜와 사유를 기록하는 순서로 하면 돼요. 바꾼 다음에는 배정표 파일, 공유 시트, 안내 이미지를 한꺼번에 고쳐야 헷갈리지 않아요.'
    },
    {
      id: 't7', cat: 'dorm', catName: '숙소 관리', level: '보통', type: 'fields',
      title: '기숙사비 계산하기',
      desc: '<p>아래 명단으로 기숙사비 총액을 계산하세요. 가상 규칙은 이래요.</p>' +
        '<ul><li>1인당 <b>월 200,000원 × 4개월</b></li><li><b>입사 취소</b>한 학생은 빼요.</li><li><b>강사</b>는 기숙사비가 없어요(면제).</li></ul>' +
        '<p>마지막 칸에는 공문에 쓰는 금액 표기로 적어 보세요. 예) 금113,560원(금일십일만삼천오백육십원)</p>',
      context: tableHtml(['번호', '구분', '이름(기호)', '상태'], t7rows.map(function (r, i) { return [i + 1, r.role, r.name, r.status]; })),
      fields: [
        { id: 'n', label: '납부 인원(명)', type: 'number', unit: '명' },
        { id: 'per', label: '1인당 4개월 금액(원)', type: 'number', unit: '원' },
        { id: 'total', label: '전체 총액(원)', type: 'number', unit: '원' },
        { id: 'text', label: '공문 금액 표기', type: 'text', placeholder: '금○○○원(금○○원)' }
      ],
      grade: function (a) {
        a = a || {};
        return [
          rule('납부 인원', num(a.n) === t7payers, t7payers + '명 맞아요.', '정답은 ' + t7payers + '명이에요. 명단 16명에서 강사 2명과 입사 취소 1명을 빼요.'),
          rule('1인당 금액', num(a.per) === t7per, won(t7per) + ' 맞아요.', '200,000원 × 4개월 = ' + won(t7per) + '이에요.'),
          rule('전체 총액', num(a.total) === t7total, won(t7total) + ' 맞아요.', t7payers + '명 × ' + won(t7per) + ' = ' + won(t7total) + '이에요.'),
          rule('공문 금액 표기', checkAmountText(a.text, t7total), '표기가 맞아요.', '「' + amountText(t7total) + '」처럼 써요. 숫자 앞에 「금」, 괄호 안에 한글 금액을 써요.')
        ];
      },
      sample: { n: t7payers, per: t7per, total: t7total, text: amountText(t7total) },
      explain: '인원 계산은 「누구를 빼는지」부터 정리하면 실수가 줄어요. 명단 전체 → 면제 대상 빼기 → 취소자 빼기. 금액은 숫자와 한글을 같이 써서 고쳐 쓰기 어렵게 하는 게 공문 규칙이에요.'
    },
    {
      id: 't8', cat: 'dorm', catName: '숙소 관리', level: '쉬움', type: 'fields',
      title: '입사 서류 빠진 사람 찾기',
      desc: '<p>입사하려면 <b>입사신청서, 개인정보 동의서, 기숙사비 입금</b> 세 가지가 다 있어야 해요.</p><p>하나라도 빠진 학생을 모두 골라 보세요. 빠진 사람에게만 따로 연락하면 돼요.</p>',
      context: tableHtml(['이름(기호)', '입사신청서', '개인정보 동의서', '기숙사비 입금'], t8rows.map(function (r) { return [r.name, ox(r.app), ox(r.agree), ox(r.paid)]; })),
      fields: [
        { id: 'pick', label: '서류가 빠진 학생 (여러 명 선택)', type: 'multi', options: t8rows.map(function (r) { return { v: r.id, t: r.name }; }) },
        { id: 'cnt', label: '빠진 학생 수(명)', type: 'number', unit: '명' }
      ],
      grade: function (a) {
        a = a || {};
        var pick = a.pick || [];
        var ans = t8missing();
        var name = function (id) { return t8rows.filter(function (r) { return r.id === id; })[0].name; };
        var miss = ans.filter(function (id) { return pick.indexOf(id) < 0; });
        var wrong = pick.filter(function (id) { return ans.indexOf(id) < 0; });
        return [
          rule('빠진 학생 모두 찾기', !miss.length, '빠진 학생을 다 찾았어요.', '놓친 학생: ' + miss.map(name).join(', ')),
          rule('잘못 고른 학생 없음', !wrong.length, '서류가 다 있는 학생은 고르지 않았어요.', '서류가 다 있는 학생을 골랐어요: ' + wrong.map(name).join(', ')),
          rule('빠진 학생 수', num(a.cnt) === ans.length, ans.length + '명 맞아요.', '정답은 ' + ans.length + '명이에요.')
        ];
      },
      sample: { pick: t8missing(), cnt: t8missing().length },
      explain: '표에서 X가 하나라도 있으면 빠진 거예요. 실제로는 이 명단을 단톡방에 그대로 올리지 말고, 빠진 사람에게만 개별로 연락하는 게 개인정보 면에서 안전해요.'
    },

    // ===== 공문 =====
    {
      id: 't9', cat: 'doc', catName: '공문서 기본', level: '보통', type: 'docfix',
      title: '틀린 공문 고치기',
      desc: '<p>아래 공문 초안에 표기 실수가 있어요. 직접 고쳐 보세요.</p>' +
        '<ul><li>날짜: <b>2026. 10. 18.</b> (점 다음 한 칸 띄기)</li><li>시간: <b>14:00</b> (24시각제, 쌍점)</li>' +
        '<li>금액: <b>금1,650,000원(금일백육십오만원)</b></li><li>붙임이 하나면 번호 없이: <b>붙임␣␣버스 임차 견적서 1부.␣␣끝.</b> (␣ = 띄어쓰기, 한글 1자 = 2타)</li></ul>' +
        '<p class="small">아이폰은 띄어쓰기를 두 번 누르면 마침표로 바뀔 수 있어요. 그럴 땐 아래 「두 칸 넣기」 버튼을 쓰세요.</p>',
      initialText: t9initial,
      grade: function (a) {
        var t = String((a && a.text) || '');
        var lines = t.split('\n').map(function (l) { return l.replace(/\s+$/, ''); }).filter(function (l) { return l.length; });
        var last = lines[lines.length - 1] || '';
        var badDate = /\d{4}\.\d|\d{4}년\s*\d+월/.test(t);
        var goodDate = /2026\. 10\. 5\./.test(t) && /2026\. 10\. 23\./.test(t);
        var res = [];
        res.push(rule('날짜 표기', goodDate && !badDate, '날짜를 「2026. 10. 5.」 형식으로 맞게 썼어요.',
          '날짜는 연·월·일 뒤에 점을 찍고 한 칸 띄어요. 「2026. 10. 5.」, 「2026. 10. 23.(금)」처럼요. 「2026.10.5.」나 「2026년 10월」은 고쳐야 해요.'));
        res.push(rule('시간 표기', /14:00/.test(t) && !/오후\s*\d|오전\s*\d/.test(t), '시간을 「14:00」으로 썼어요.', '시간은 24시각제로 「14:00」처럼 써요. 「오후 2시」는 고쳐야 해요.'));
        res.push(rule('금액 표기', checkAmountText(t, 1650000), '금액 표기가 맞아요.', '「금1,650,000원(금일백육십오만원)」처럼 숫자 앞에 「금」, 괄호 안 한글 앞에도 「금」을 써요.'));
        res.push(rule('붙임 표기', /^붙임\s{2}[^\d\s].*1부\./.test(last), '붙임 표기가 맞아요.', '붙임이 하나면 번호 없이 「붙임␣␣버스 임차 견적서 1부.」처럼 써요. 「붙임」 뒤 두 칸, 「1부」 뒤에 마침표.'));
        res.push(rule('끝 표시', /1부\.\s{2}끝\.$/.test(last), '「끝.」 표시를 맞게 했어요.', '본문(붙임) 마지막 글자 뒤에 두 칸 띄고 「끝.」을 써요. 「1부.␣␣끝.」'));
        return res;
      },
      sample: { text: t9answer },
      explain: '공문 표기는 외워 두면 매번 편해요. 날짜 「2026. 10. 18.」, 시간 「14:00」, 금액 「금○원(금○원)」, 붙임 뒤 두 칸, 마지막에 두 칸 띄고 「끝.」. 근거: 「행정 효율과 협업 촉진에 관한 규정 시행규칙」 제2조(날짜·시각·금액), 제4조(붙임·끝 표시), 행정안전부 「2025 행정업무운영 편람」.'
    },
    {
      id: 't10', cat: 'doc', catName: '공문서 기본', level: '쉬움', type: 'fields',
      title: '공문 표기 OX 퀴즈',
      desc: '<p>공문에 맞는 표기를 하나씩 골라 보세요.</p>',
      fields: [
        { id: 'q1', label: '1. 날짜 표기로 맞는 것은?', type: 'radio', options: ['2026.10.18.', '2026. 10. 18.', '2026년 10월 18일', "'26. 10. 18"] },
        { id: 'q2', label: '2. 시간 표기로 맞는 것은?', type: 'radio', options: ['오후 2시', '14시 00분', '14:00', '2:00 PM'] },
        { id: 'q3', label: '3. 금액 표기로 맞는 것은?', type: 'radio', options: ['300,000원', '금300,000원(금삼십만원)', '금 삼십만원정', '₩300,000'] },
        { id: 'q4', label: '4. 붙임이 2개일 때 맞는 것은?', type: 'radio', options: ['붙임  1. 계획서 1부.\n      2. 명단 1부.  끝.', '붙임: 계획서, 명단', '첨부 계획서 1부, 명단 1부 끝'] },
        { id: 'q5', label: '5. 본문이 표로 끝나고 표 마지막 칸까지 다 채웠을 때 「끝.」은?', type: 'radio', options: ['안 써도 된다', '표 아래 왼쪽 기본선에서 한 글자 띄우고 「끝.」', '표 맨 위에 「끝.」'] }
      ],
      grade: function (a) {
        a = a || {};
        var key = { q1: ['2026. 10. 18.', '연·월·일 뒤에 점, 점 다음 한 칸 띄기.'], q2: ['14:00', '24시각제로 시·분 사이에 쌍점.'], q3: ['금300,000원(금삼십만원)', '숫자 앞에 「금」, 괄호 안 한글.'],
          q4: ['붙임  1. 계획서 1부.\n      2. 명단 1부.  끝.', '첨부물이 두 가지 이상이면 항목을 나눠 번호를 붙이고(시행규칙 제4조 제4항), 마지막 수량 표시 뒤에 두 칸(2타) 띄우고 「끝.」을 써요.'], q5: ['표 아래 왼쪽 기본선에서 한 글자 띄우고 「끝.」', '시행규칙 제4조 제5항 제2호: 표의 마지막 칸까지 작성되면 표 아래 왼쪽 기본선에서 한 글자 띄우고 「끝.」. 표 중간에서 끝나면 「끝.」 대신 마지막 칸 다음 칸에 「이하 빈칸」을 써요.'] };
        return Object.keys(key).map(function (k, i) {
          return rule((i + 1) + '번', a[k] === key[k][0], '맞아요. ' + key[k][1], '정답: 「' + key[k][0].replace(/\n\s*/g, ' / ') + '」. ' + key[k][1]);
        });
      },
      sample: { q1: '2026. 10. 18.', q2: '14:00', q3: '금300,000원(금삼십만원)', q4: '붙임  1. 계획서 1부.\n      2. 명단 1부.  끝.', q5: '표 아래 왼쪽 기본선에서 한 글자 띄우고 「끝.」' },
      explain: '근거는 「행정 효율과 협업 촉진에 관한 규정 시행규칙」 제2조·제4조와 행정안전부 「2025 행정업무운영 편람」이에요. 헷갈리면 과제 9로 직접 고쳐 보면서 손에 익혀요.'
    },

    // ===== 일정 =====
    {
      id: 't11', cat: 'plan', catName: '일정·마감', level: '보통', type: 'fields',
      title: '오늘 뭐부터 할까? 순서 정하기',
      desc: '<p>오늘은 <b>2026. 10. 19.(월)</b>이에요. 할 일 5개를 먼저 할 순서대로 정렬하세요 (▲▼ 버튼).</p>' +
        '<p>기준: <b>마감이 가깝고</b>, <b>다른 사람 결재·처리 시간이 필요한 일</b>이 먼저예요. 마감 없는 일은 맨 뒤.</p>',
      context: calendarHtml({ 19: '오늘', 21: '품의', 22: '보험', 26: '강의확인서', 31: '4대폭력' }),
      fields: [
        { id: 'order', label: '할 일 순서 (위가 먼저)', type: 'order', items: t11items, def: ['E', 'C', 'D', 'B', 'A'] },
        { id: 'cdate', label: '4대폭력 예방교육은 실제로 언제까지 끝내는 게 안전할까요?', type: 'select', options: ['10.29.(목)', '10.30.(금)', '10.31.(토)', '11.2.(월)'] }
      ],
      grade: function (a) {
        a = a || {};
        var o = a.order || [];
        return [
          rule('1순위', o[0] === 'A', '에어쇼 품의가 1순위 맞아요.', '1순위는 에어쇼 품의(A)예요. 수요일 아침까지 결재가 끝나야 하는데 결재에 꼬박 2근무일(월·화)이 걸려서 오늘 올려야 해요.'),
          rule('2순위', o[1] === 'B', '보험이 2순위 맞아요.', '2순위는 보험(B)이에요. 목요일 마감이고 출발 전에 꼭 돼 있어야 해요.'),
          rule('3순위', o[2] === 'D', '강의확인서가 3순위 맞아요.', '3순위는 강의확인서(D, 10.26.)예요. 4대폭력(10.31.)보다 마감이 빨라요.'),
          rule('마감 없는 일은 맨 뒤', o[o.length - 1] === 'E', '서류 정리를 맨 뒤로 뒀어요.', '마감 없는 서류 정리(E)는 맨 뒤예요.'),
          rule('주말 마감 당기기', a.cdate === '10.30.(금)', '맞아요. 토요일 마감은 금요일까지 끝내요.', '10.31.은 토요일이라 출근하지 않아요. 전 근무일인 10.30.(금)까지 끝내야 안전해요.')
        ];
      },
      sample: { order: ['A', 'B', 'D', 'C', 'E'], cdate: '10.30.(금)' },
      explain: '순서는 「마감일」만 보면 안 되고 「내가 끝내야 하는 날」을 봐야 해요. 결재·업체 처리에 걸리는 시간을 빼고, 마감이 주말이면 앞 근무일로 당겨서 생각해요.'
    },
    {
      id: 't12', cat: 'plan', catName: '일정·마감', level: '쉬움', type: 'fields',
      title: '진짜 마감일 계산하기',
      desc: '<p>달력을 보고 「실제로 언제까지 해야 하는지」 골라 보세요. 2026년 10월 1일은 목요일이에요.</p>',
      context: calendarHtml({ 9: '한글날', 19: '오늘' }),
      fields: [
        { id: 'q1', label: '1. 마감이 10.31.(토)인 온라인 교육. 근무일 안에 안전하게 끝내려면 언제까지?', type: 'radio', options: ['10.30.(금)', '10.31.(토)', '11.2.(월)'] },
        { id: 'q2', label: '2. 결재에 꼬박 2근무일 걸리는 품의를 10.21.(수) 아침까지 끝내야 해요. 늦어도 언제 상신할까요?', type: 'radio', options: ['10.19.(월)', '10.20.(화)', '10.21.(수)'] },
        { id: 'q3', label: '3. 현장견학 출발이 10.23.(금). 보험은 출발 전날까지 가입이에요. 언제까지?', type: 'radio', options: ['10.21.(수)', '10.22.(목)', '10.23.(금)'] },
        { id: 'q4', label: '4. 내부 제출 마감이 10.9.(금) 한글날이에요. 안전하게 내려면 늦어도 언제까지?', type: 'radio', options: ['10.8.(목)', '10.9.(금)', '10.12.(월)'] }
      ],
      grade: function (a) {
        a = a || {};
        var key = { q1: ['10.30.(금)', '토요일 마감은 앞 근무일인 금요일까지.'], q2: ['10.19.(월)', '월·화 이틀 동안 결재가 돌아야 수요일 아침에 끝나 있어요.'], q3: ['10.22.(목)', '출발 전날은 목요일이에요.'], q4: ['10.8.(목)', '한글날은 공휴일이라 그 전 근무일인 목요일까지 내는 게 안전해요.'] };
        return Object.keys(key).map(function (k, i) { return rule((i + 1) + '번', a[k] === key[k][0], '맞아요. ' + key[k][1], '정답: ' + key[k][0] + '. ' + key[k][1]); });
      },
      sample: { q1: '10.30.(금)', q2: '10.19.(월)', q3: '10.22.(목)', q4: '10.8.(목)' },
      explain: '마감일을 받으면 바로 「내 마감」을 따로 적어 두세요. 주말·공휴일은 앞 근무일로 당기고, 결재·업체 시간을 빼면 돼요. 참고로 법령상 기간(민법 제161조)은 말일이 토요일·공휴일이면 다음 날로 늘어나기도 해요. 하지만 내부 요청 마감이나 온라인 시스템 마감은 그대로 닫히는 경우가 많아서, 이 연습장은 「안전한 날짜」를 정답으로 해요.'
    }
  ];

  var CATS = [
    { id: 'expense', name: '지출 단계', icon: '💳', desc: '품의부터 지급까지, 예산과목과 결재선' },
    { id: 'dorm', name: '숙소 관리', icon: '🛏️', desc: '방 이동, 기숙사비, 서류 확인' },
    { id: 'doc', name: '공문서 기본', icon: '📄', desc: '날짜·금액·붙임·끝 표시' },
    { id: 'plan', name: '일정·마감', icon: '📅', desc: '우선순위와 진짜 마감일' }
  ];

  function score(results) {
    if (!results.length) return 0;
    return Math.round(results.filter(function (r) { return r.pass; }).length / results.length * 100);
  }

  var API = {
    TASKS: TASKS, CATS: CATS, DOC_TYPES: DOC_TYPES, CATEGORIES: CATEGORIES, APPROVERS: APPROVERS,
    DISCLAIMER: DISCLAIMER, VERSION: VERSION, score: score, korean: korean, amountText: amountText, checkAmountText: checkAmountText, won: won, num: num
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.PRACTICE = API;
})(this);
