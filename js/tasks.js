/* 행정업무 연습장 v03 - 과제·채점 규칙
   규칙은 실제 업무 규칙(노션 기록·담당 봇 확인·공개 법령)만 쓰고, 확인 안 된 것은 「확인 필요」로 표시해요.
   사람 이름·금액·문서번호는 모두 연습용 가짜예요.
   브라우저(window.PRACTICE)와 node 테스트(module.exports) 둘 다에서 쓰여요. */
(function (root) {
  'use strict';
  var VERSION = 'v03';

  // ---------- 도우미 ----------
  function num(v) {
    if (v === null || v === undefined) return NaN;
    var s = String(v).replace(/[,\s원명]/g, '');
    return s === '' ? NaN : Number(s);
  }
  function won(n) { return Number(n).toLocaleString('ko-KR') + '원'; }
  function korean(n) {
    n = Math.floor(Number(n)); if (!n) return '영';
    var D = '영일이삼사오육칠팔구', S = ['천', '백', '십', ''], B = ['', '만', '억', '조'], g = [], out = '';
    while (n > 0) { g.push(n % 10000); n = Math.floor(n / 10000); }
    for (var i = g.length - 1; i >= 0; i--) {
      if (!g[i]) continue;
      var s = String(g[i]).padStart(4, '0'), p = '';
      for (var j = 0; j < 4; j++) { var d = Number(s[j]); if (d) p += D[d] + S[j]; }
      out += p + B[i];
    }
    return out;
  }
  function normKo(s) { return String(s || '').replace(/\s/g, '').replace(/일(?=[십백천])/g, ''); }
  function checkAmountText(text, n) {
    var t = String(text || '').replace(/\s/g, '');
    var m = t.match(new RegExp('금' + Number(n).toLocaleString('ko-KR') + '원\\(금([가-힣]+)원\\)'));
    return !!m && normKo(m[1]) === normKo(korean(n));
  }
  function amountText(n) { return '금' + Number(n).toLocaleString('ko-KR') + '원(금' + korean(n) + '원)'; }
  // 화면 칸 수(한글·전각 = 2칸)로 위치 비교
  function col(str, idx) { if (idx < 0) return -1; var w = 0; for (var i = 0; i < idx; i++) w += /[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(str[i]) ? 2 : 1; return w; }
  function rule(name, pass, okMsg, failMsg) { return { rule: name, pass: !!pass, explain: pass ? okMsg : failMsg }; }
  function pending(name, msg) { return { rule: name, pass: null, pending: true, explain: msg }; }
  function tableHtml(head, rows) {
    var h = '<div class="tbl-wrap"><table class="tbl"><tr>';
    head.forEach(function (c) { h += '<th>' + c + '</th>'; });
    h += '</tr>';
    rows.forEach(function (r) { h += '<tr>'; r.forEach(function (c) { h += '<td>' + c + '</td>'; }); h += '</tr>'; });
    return h + '</table></div>';
  }
  var ox = function (b) { return b ? '<span class="o">O</span>' : '<span class="x">X</span>'; };
  var CHECK = '<span class="chk">확인 필요</span>';
  var EX = '<span class="ex">예시</span>';

  // ---------- 규칙 목록 (근거 표시용) ----------
  // src: 노션(봇 규칙 정리 등) / 담당 봇 확인 / 법령 / 학교 내부 기준 / 확인 필요 / 예시
  var RULES = {
    R1: { t: '지출 기본 순서: 지출품의 → 원인행위 → 검수 → 지출결의 → 지급명령', s: '노션 「봇 규칙 정리」 지출단계 리마인더' },
    R2: { t: '물품 구입 순서: 품의 → (계약) → 원인행위 → 납품 → 검수 → 지출결의 → 지급명령. 원인행위는 납품 전', s: '노션 「봇 규칙 정리」 + 지출단계 리마인더 정정(10.18.)' },
    R3: { t: '3천만원 이하 구매는 계약서 작성을 생략할 수 있어도 품의·원인행위는 생략하지 않음', s: '지출단계 리마인더(국가계약법 시행령 제49조)' },
    R4: { t: '물품 일반지출은 2단계경쟁 대상이 아님(종합쇼핑몰 다수공급자계약일 때만 적용)', s: '노션 「봇 규칙 정리」' },
    R5: { t: '원인행위는 현금이 아니라 예산 배정을 기준으로 함. 지출결의·지급은 돈이 들어온 뒤', s: '사용자 확인(공유 기억)' },
    R6: { t: '입금돼야 예산이 생기는 외부 재원(예: 운영비)은 입금 전엔 품의까지만. 원인행위·결의·지급은 입금 확인·받는 계좌 확정 뒤', s: '지출단계 리마인더·엑셀봇 확인(10.18.)' },
    R7: { t: '글로컬 강사료: 교육원이 서류 수합·강의확인서 확정·내부결재 후 「지급 및 지출 의뢰」. 원인행위·지출결의·지급은 글로컬센터', s: '노션 「봇 규칙 정리」 12번·「강사료·재료비 진행 과정」 + 지출단계 리마인더' },
    R8: { t: '강사료는 강의가 끝난 뒤 검수(강의확인)를 거쳐서만 결의. 4주 묶음 강의가 끝난 뒤 지급의뢰', s: '노션 「봇 규칙 정리」·「업무 인수인계」' },
    R9: { t: '글로컬센터 제출 서류: 강사료 지급신청서, 신분증 사본, 개인정보 수집 동의서, 이력서 또는 재직증명서', s: '노션 「업무 인수인계」 + 사용자 확인' },
    R9b: { t: '통장사본: 글로컬 제출 목록에선 빠지지만, 지급신청서 첨부란 규칙에는 「통장사본 1부」가 남아 있음', s: '확인 필요(노션 규칙끼리 다름)', chk: true },
    R10: { t: '강사료 세금·실지급액은 급여 담당이 확정한 뒤 적고, 그 전엔 칸을 비워 둠', s: '노션 「봇 규칙 정리」' },
    R11: { t: '견학 경비(버스·보험)는 글로컬 예산이라도 학과가 품의·원인행위·지출결의를 직접 함. 단, 글로컬이 직접 운영하는 견학은 글로컬이 처리', s: '노션 「글로컬 상신요령」(6월 선례) + 지출단계 리마인더' },
    R12: { t: '견학 경비 품의는 견학 전에 끝냄(사후품의 방지). 보험은 견학 전날까지 가입', s: '노션 「봇 규칙 정리」' },
    R13: { t: '예산과목: 버스 = 임차료, 보험 = 공공요금 및 제세', s: '지출단계 리마인더(10.18.)' },
    R14: { t: '견학 경비의 지급명령을 누가 하는지', s: '확인 필요', chk: true },
    R15: { t: '글로컬 재료비 등(강사료 외): 학과·교육원은 「제반사항 제공 → 원인행위」까지만. 그 뒤 검수·지출결의·지급 주체는 확인 필요', s: '노션 「봇 규칙 정리」(10.17. 사용자 지시)', chk: true },
    R16: { t: '글로컬 기자재: 글로컬센터가 행정지원과에 구입 의뢰 → 계약·공사감독은 행정지원과 → 납품 후 관리·운영은 행정지원과 및 학과', s: '사용자 확인(센터 문서 선례) + 노션 「강사료·재료비 진행 과정」' },
    R17: { t: '한 품목이 30만원을 넘으면 기자재', s: '노션 「업무 인수인계」(10.17. 사용자 지시)' },
    R18: { t: '결재선: 글로컬 예산 1,000만원 이상 사용 문서는 부총장까지, 제반사항 제공 문서는 센터장까지', s: '학교 내부 기준(10.14. 사용자 지시, 노션 「글로컬 상신요령」) — 위임전결 규정 확인 필요' },
    R19: { t: '글로컬 1,000만원 미만 문서는 「일반 결재선」. 구체적인 최종결재자는 확인 필요', s: '노션 「업무 인수인계」', chk: true },
    R20: { t: '기숙사비 = 200,000원 × 학생 수 × 4개월. 강사·직원은 넣지 않음(교직원으로 따로 신청, 본인 부담)', s: '노션 「업무 인수인계」 + 엑셀봇 확인(생활관 규정 제5조①·제31조)' },
    R21: { t: '계획보다 많이 쓰게 되면 지출 전에 승인을 받음', s: '노션 「업무 인수인계」 + 엑셀봇 확인' },
    R22: { t: '기숙사는 4인 1실', s: '노션 「업무 인수인계」(10.14. 사용자 확인)' },
    R23: { t: '학생은 정해진 날짜까지 입소', s: '노션 「업무 인수인계」 + 엑셀봇 확인' },
    R24: { t: '방학 중 내부 학생이 머물려면 특별개관 승인이 필요(제3조②)', s: '엑셀봇 확인(생활관 규정)' },
    R25: { t: '통제 시간 23:30~05:00', s: '엑셀봇 확인 + 노션 기숙사 운영 규칙' },
    R26: { t: '21:00 이후 입사신청서 작성·지문 등록은 사감실에서', s: '엑셀봇 확인' },
    R27: { t: '출입 비밀번호는 공지에 쓰지 않고 입소자에게 개인별로 알려 줌', s: '엑셀봇 확인' },
    R28: { t: '단체방에는 개인정보(주민등록번호, 계좌번호 전체)를 쓰지 않음. 계좌는 은행명과 끝 네 자리만', s: '노션 「봇 규칙 정리」 7번·엑셀봇 규칙' },
    R29: { t: '휴강·보강은 통합시스템 기록이 기준이고 스프레드시트는 참고용. 시스템에 메뉴가 없으면 교육원 기록도 함께 남김(운영규정 제23조)', s: '노션 「봇 규칙 정리」 17번·「업무 인수인계」' },
    R30: { t: '강의확인서나 시트가 통합시스템과 다르면 지출결의로 넘기지 않음', s: '노션 「봇 규칙 정리」 + 지출단계 리마인더' },
    R31: { t: '통합시스템 접속: 비교과(비정규) = 크롬, 교과(정규) = 엣지', s: '노션 「글로컬 상신요령」(10.14. 사용자 지시)' },
    R32: { t: '교육규정 제24조: 강의는 1일 8시간 이내. 넘으면 확인 필요', s: '노션 「봇 규칙 정리」(규정봇)' },
    R33: { t: '날짜는 「2026. 10. 5.」처럼 연·월·일 글자 대신 온점, 월·일 앞에 0을 쓰지 않음. 시각은 24시각제 「14:00」', s: '「행정업무의 운영 및 혁신에 관한 규정」 제7조제5항, 행정업무운영 편람' },
    R34: { t: '금액은 「금1,650,000원(금일백육십오만원)」처럼 숫자 다음 괄호에 한글', s: '「행정업무의 운영 및 혁신에 관한 규정 시행규칙」 제2조제2항' },
    R35: { t: '붙임은 본문 다음 줄에 명칭·수량, 두 가지 이상이면 번호를 붙여 「2.」를 「1.」에 맞추고, 마지막 항목 뒤에만 두 칸 띄고 「끝.」. 붙임이 하나면 번호 없음', s: '「행정업무의 운영 및 혁신에 관한 규정 시행규칙」 제4조제4항·제5항, 행정업무운영 편람' },
    R36: { t: '본문이 표로 끝날 때: 마지막 칸까지 채우면 표 아래 왼쪽 기본선에서 한 글자 띄고 「끝.」, 중간까지만 채우면 「끝.」 없이 다음 칸에 「이하 빈칸」', s: '「행정업무의 운영 및 혁신에 관한 규정 시행규칙」 제4조제5항제2호' },
    R37: { t: '마감이 주말·공휴일이면 앞 근무일까지 끝내 두기(이 연습장의 안전 기준). 법령상 기간은 민법 제161조로 다음 날까지 늘어날 수 있음', s: '예시(실무 습관) — 법령 기준 아님', ex: true },
    R38: { t: '30만원 이하 일반 물품(사무용품 등)의 정확한 예산과목 이름', s: '확인 필요', chk: true }
  };

  var DISCLAIMER = '규칙은 노션 업무 기록·담당 봇 확인·공개 법령에서 가져왔어요. 「확인 필요」가 붙은 건 아직 확정되지 않은 거라 담당자에게 확인하세요. 이름·금액·문서는 모두 연습용 가짜예요.';

  // ---------- 선택지 ----------
  var DOC_TYPES = ['지출품의', '제반사항 제공', '구입 의뢰', '계약', '원인행위', '납품', '검수', '지급 및 지출 의뢰', '지출결의', '지급명령'];
  var DEPTS = ['학과·교육원', '글로컬센터', '행정지원과'];
  var CATEGORIES = ['임차료', '공공요금 및 제세', '강사료', '기자재', '재료비', '기숙사 운영비'];

  // ---------- 지출 단계 채점기 ----------
  // cfg.variants: 허용되는 순서 목록 [[{type, dept}], ...]  cfg.category/amount 는 없으면 채점 안 함
  function makeExpenseGrader(cfg) {
    return function (ans) {
      ans = ans || {};
      var docs = ans.docs || [];
      var types = docs.map(function (d) { return d.type; });
      var res = [];
      var match = null;
      cfg.variants.forEach(function (v) {
        if (!match && v.length === types.length && v.every(function (s, i) { return s.type === types[i]; })) match = v;
      });
      var main = cfg.variants[0];
      var fail;
      if (!docs.length) fail = '아직 작성한 문서가 없어요. 위쪽에서 문서를 하나씩 만들어 보세요.';
      else if (cfg.stopAfter && types.some(function (t) { return cfg.stopAfter.indexOf(t) >= 0; })) fail = cfg.stopMsg;
      else {
        var want = main.map(function (s) { return s.type; });
        var missing = want.filter(function (s) { return types.indexOf(s) < 0; });
        var extra = types.filter(function (t) { return want.indexOf(t) < 0 && !(cfg.optional && cfg.optional.indexOf(t) >= 0); });
        var parts = [];
        if (missing.length) parts.push('빠진 단계: ' + missing.join(', '));
        if (extra.length) parts.push('이번 일에선 하지 않는 단계: ' + extra.join(', '));
        if (!parts.length) parts.push('순서가 맞지 않아요');
        fail = parts.join(' / ') + '. 정답 순서: ' + cfg.orderText;
      }
      res.push(rule('문서 순서', !!match, '순서가 맞아요: ' + cfg.orderText, fail));

      if (main[0].dept) {
        var bad = match ? docs.filter(function (d, i) { return d.dept !== match[i].dept; }) : null;
        res.push(rule('처리 부서', match && !bad.length, '단계마다 처리하는 부서를 맞게 골랐어요.',
          match ? '처리 부서가 틀린 단계: ' + bad.map(function (d) { return d.type + '(' + d.dept + ')'; }).join(', ') + '. ' + cfg.deptWhy
            : '순서가 맞아야 부서를 확인할 수 있어요. ' + cfg.deptWhy));
      }
      if (cfg.category) {
        var badC = docs.filter(function (d) { return d.category !== cfg.category; });
        res.push(rule('예산과목', docs.length && !badC.length, '예산과목 「' + cfg.category + '」 맞아요.', (docs.length ? '예산과목이 다른 문서가 있어요. ' : '문서가 없어요. ') + cfg.categoryWhy));
      }
      if (cfg.amount) {
        var badA = docs.filter(function (d) { return num(d.amount) !== cfg.amount; });
        res.push(rule('금액', docs.length && !badA.length, '금액 ' + won(cfg.amount) + '이 모든 문서에서 같아요.', (docs.length ? '금액이 다른 문서가 있어요. ' : '문서가 없어요. ') + '계산: ' + cfg.amountWhy + ' = ' + won(cfg.amount) + '. 단계가 바뀌어도 금액은 같아야 해요.'));
      }
      if (cfg.extra) res = res.concat(cfg.extra(ans));
      (cfg.pendings || []).forEach(function (p) { res.push(pending(p[0], p[1])); });
      return res;
    };
  }
  function expenseSample(cfg, extra) {
    var s = { docs: cfg.variants[0].map(function (st) { return { type: st.type, dept: st.dept || DEPTS[0], category: cfg.category || CATEGORIES[0], amount: cfg.amount || 0 }; }) };
    for (var k in (extra || {})) s[k] = extra[k];
    return s;
  }
  function steps(list, dept) { return list.map(function (x) { return typeof x === 'string' ? { type: x, dept: dept } : x; }); }

  // ===== 과제 데이터 =====
  // t1 견학 버스 (학과 직접)
  var c1 = {
    variants: [steps(['지출품의', '원인행위', '검수', '지출결의'], '학과·교육원')],
    orderText: '지출품의 → 원인행위 → 검수 → 지출결의 (모두 학과)',
    stopAfter: ['지급명령'], stopMsg: '이번 연습은 학과가 직접 하는 단계(지출결의)까지만 해요. 견학 경비의 지급명령을 누가 하는지는 아직 「확인 필요」라서 빼 두었어요.',
    deptWhy: '견학 경비는 글로컬 예산이라도 학과가 품의·원인행위·지출결의를 직접 해요. 교육원 의뢰 → 글로컬 결의는 강사료만이에요.',
    category: '임차료', categoryWhy: '버스는 「임차료」예요. (보험이면 「공공요금 및 제세」)',
    amount: 1200000, amountWhy: '버스 2대 × 600,000원(가상 금액)',
    pendings: [['지급명령 주체', '견학 경비의 지급명령을 누가 하는지는 확인 필요예요. 담당자에게 물어보고 기록해 두세요.'], ['1,000만원 미만 결재선', '이 금액은 1,000만원 미만이라 「일반 결재선」인데, 최종결재자가 누구인지는 확인 필요예요.']]
  };
  // t2 글로컬 강사료
  var c2 = {
    variants: [steps([{ type: '검수', dept: '학과·교육원' }, { type: '지급 및 지출 의뢰', dept: '학과·교육원' }, { type: '원인행위', dept: '글로컬센터' }, { type: '지출결의', dept: '글로컬센터' }, { type: '지급명령', dept: '글로컬센터' }])],
    orderText: '검수(강의확인서 확정, 교육원) → 지급 및 지출 의뢰(교육원) → 원인행위(글로컬센터) → 지출결의(글로컬센터) → 지급명령(글로컬센터)',
    deptWhy: '글로컬 강사료는 교육원이 강의확인서를 확정하고 내부결재를 받은 뒤 「지급 및 지출 의뢰」만 보내요. 원인행위·지출결의·지급은 글로컬센터가 해요.',
    amount: 200000, amountWhy: '4시간 × 가상 단가 50,000원',
    extra: function (a) {
      var need = ['강사료 지급신청서', '신분증 사본', '개인정보 수집 동의서', '이력서 또는 재직증명서'];
      var pick = a.docsReq || [];
      var miss = need.filter(function (x) { return pick.indexOf(x) < 0; });
      var wrong = pick.filter(function (x) { return need.indexOf(x) < 0 && x !== '통장사본'; });
      return [
        rule('의뢰 시점', a.when === '그 4주 묶음 강의가 모두 끝난 뒤', '맞아요. 강의가 끝난 뒤에만 지급해요.', '강사료는 강의가 끝난 뒤 검수(강의확인)를 거쳐야 해요. 4주 묶음이면 그 묶음 강의가 끝난 뒤 의뢰해요.'),
        rule('글로컬센터 제출 서류', !miss.length && !wrong.length, '서류 네 가지를 맞게 골랐어요.', (miss.length ? '빠진 서류: ' + miss.join(', ') + '. ' : '') + (wrong.length ? '필요 없는 것: ' + wrong.join(', ') + '. ' : '') + '정답: ' + need.join(', ') + '.'),
        rule('세금·실지급액 칸', a.tax === '급여 담당이 확정할 때까지 비워 둔다', '맞아요. 0도 넣지 않고 비워 둬요.', '세금·실지급액은 급여 담당이 확정한 뒤 적어요. 그 전엔 0을 넣지 말고 비워 둬요.'),
        pending('통장사본', '글로컬 제출 목록에선 빠진다고 확인됐지만, 지급신청서 첨부란 규칙에는 「통장사본 1부」가 남아 있어요. 어느 쪽이 맞는지 확인 필요라서 채점하지 않아요.')
      ];
    }
  };
  // t5 물품 구입 (학과 일반 예산)
  var c5 = {
    variants: [steps(['지출품의', '원인행위', '납품', '검수', '지출결의', '지급명령']), steps(['지출품의', '계약', '원인행위', '납품', '검수', '지출결의', '지급명령'])],
    optional: ['계약'],
    orderText: '지출품의 → (계약: 3천만원 이하면 생략 가능) → 원인행위 → 납품 → 검수 → 지출결의 → 지급명령',
    amount: 900000, amountWhy: '사무용품 묶음(가상 금액, 한 품목도 30만원을 넘지 않음)',
    extra: function (a) {
      return [
        (function () { var t = (a.docs || []).map(function (d) { return d.type; }); var i = t.indexOf('원인행위'), j = t.indexOf('납품');
          return rule('원인행위는 납품 전', i >= 0 && j >= 0 && i < j, '원인행위(예산 묶기)를 물건이 오기 전에 했어요.', '원인행위는 납품 전에 해요. 납품 뒤에 하면 사후 원인행위로 보여요.'); })(),
        rule('2단계경쟁 대상인가', a.twostep === '아니다(종합쇼핑몰 다수공급자계약일 때만 해당)', '맞아요. 물품 일반지출은 2단계경쟁 대상이 아니에요.', '물품 일반지출은 2단계경쟁 대상이 아니에요. 종합쇼핑몰 다수공급자계약일 때만 적용돼요.'),
        rule('생략할 수 있는 것', a.skip === '계약서 작성', '맞아요. 3천만원 이하면 계약서는 생략할 수 있지만 품의·원인행위는 꼭 해요.', '3천만원 이하 구매에서 생략할 수 있는 건 「계약서 작성」뿐이에요. 품의와 원인행위는 생략하지 않아요.')
      ];
    },
    pendings: [['일반 물품 예산과목', '30만원 이하 사무용품의 정확한 예산과목 이름은 확인 필요라 채점하지 않아요.']]
  };
  // t6 글로컬 재료비
  var c6 = {
    variants: [steps(['제반사항 제공', '원인행위'], '학과·교육원')],
    orderText: '제반사항 제공 → 원인행위 (학과·교육원은 여기까지)',
    stopAfter: ['검수', '지출결의', '지급명령'], stopMsg: '글로컬 재료비는 학과·교육원이 「제반사항 제공 → 원인행위」까지만 해요. 그 뒤 검수·지출결의·지급을 누가 하는지는 확인 필요예요.',
    deptWhy: '두 단계 모두 학과·교육원이 해요.',
    category: '재료비', categoryWhy: '실습에 쓰고 없어지는 재료라 「재료비」로 연습해요.',
    amount: 2400000, amountWhy: '실습 재료 묶음(가상 금액)',
    extra: function (a) {
      return [
        rule('제반사항 제공 결재선', a.line === '센터장', '맞아요. 제반사항 제공 문서는 센터장까지예요.', '제반사항 제공 문서는 센터장까지 결재해요. (학교 내부 기준, 위임전결 규정 확인 필요)'),
        rule('그다음 단계 처리', a.next === '확인 필요 - 담당자에게 물어보고 기록한다', '맞아요. 모르는 건 지어내지 않고 확인해요.', '원인행위 뒤 검수·지출결의·지급 주체는 아직 확인되지 않았어요. 추측하지 말고 담당자에게 물어보고 기록해요.')
      ];
    }
  };
  // t7 입금 전 운영비
  var c7 = {
    variants: [steps(['지출품의'], '학과·교육원')],
    orderText: '지출품의만 (입금 전)',
    stopAfter: ['원인행위', '검수', '지출결의', '지급명령'], stopMsg: '운영비처럼 돈이 들어와야 예산이 생기는 경우, 입금 전에는 품의까지만 해요. 원인행위·결의·지급은 입금을 확인하고 받는 계좌가 정해진 뒤예요.',
    deptWhy: '품의는 학과·교육원이 올려요.',
    category: '기숙사 운영비', categoryWhy: '기숙사 운영비로 쓰는 돈이에요.',
    amount: 10400000, amountWhy: '200,000원 × 학생 13명 × 4개월',
    extra: function (a) {
      return [
        rule('입금 뒤 순서', a.after === '원인행위 → 검수 → 지출결의 → 지급명령', '맞아요.', '입금 확인 뒤에는 원인행위 → 검수 → 지출결의 → 지급명령 순서예요.'),
        rule('계획보다 많을 때', a.over === '지출 전에 승인을 받는다', '맞아요. 계획보다 많으면 쓰기 전에 승인받아요.', '계획보다 많이 쓰게 되면 지출 전에 승인을 받아야 해요.')
      ];
    }
  };

  // t3 예산과목·기자재
  var t3items = [
    { id: 'b1', name: '견학 버스 임차', q: 'cat' , a: '임차료' },
    { id: 'b2', name: '견학 여행자보험', q: 'cat', a: '공공요금 및 제세' },
    { id: 'i1', name: '레이저 프린터 (단가 420,000원)', q: 'eq', a: '기자재', price: 420000, qty: 1 },
    { id: 'i2', name: '사무용 의자 4개 (단가 300,000원)', q: 'eq', a: '기자재 아님', price: 300000, qty: 4 },
    { id: 'i3', name: '실습 공구 세트 (단가 350,000원)', q: 'eq', a: '기자재', price: 350000, qty: 2 },
    { id: 'i4', name: 'A4 복사용지 10박스 (단가 25,000원)', q: 'eq', a: '기자재 아님', price: 25000, qty: 10 }
  ];
  var t3eqSum = t3items.filter(function (i) { return i.a === '기자재'; }).reduce(function (s, i) { return s + i.price * i.qty; }, 0);

  // t4 결재선
  var t4docs = [
    { id: 'd1', title: '글로컬 예산 실습장비 구입 품의 (25,000,000원)', a: '부총장', why: '1,000만원 이상이라 부총장까지예요.' },
    { id: 'd2', title: '글로컬 예산 실습 키트 구입 품의 (10,000,000원)', a: '부총장', why: '딱 1,000만원이에요. 「이상」은 1,000만원을 포함해서 부총장이에요.' },
    { id: 'd3', title: '제반사항 제공 공문 (본문에 소요예산 20,000,000원)', a: '센터장', why: '제반사항 제공 문서는 금액이 커도 센터장까지만이에요.' },
    { id: 'd4', title: '글로컬 예산 교재 구입 품의 (9,900,000원)', a: '일반 결재선(확인 필요)', why: '1,000만원 미만은 「일반 결재선」이에요. 최종결재자가 누구인지는 확인 필요예요.' }
  ];

  // t8 기자재 경로
  var t8steps = [
    { id: 'e1', label: '기자재 구입 의뢰 공문을 보내는 곳', a: '글로컬센터 → 행정지원과' },
    { id: 'e2', label: '계약을 맺는 곳', a: '행정지원과' },
    { id: 'e3', label: '공사감독을 하는 곳', a: '행정지원과' },
    { id: 'e4', label: '납품 뒤 관리·운영', a: '행정지원과 및 학과' }
  ];
  var T8OPTS = ['학과 → 글로컬센터', '글로컬센터 → 행정지원과', '행정지원과', '학과', '글로컬센터', '행정지원과 및 학과'];

  // t9 기숙사비
  var t9rows = (function () {
    var r = [];
    for (var i = 1; i <= 14; i++) r.push({ role: '학생', name: '학생 ' + (i < 10 ? '0' : '') + i, status: i === 5 ? '입소 취소' : (i > 10 ? '입소 예정' : '입소') });
    r.push({ role: '강사', name: '강사 갑', status: '입소(교직원 신청)' });
    r.push({ role: '강사', name: '강사 을', status: '입소(교직원 신청)' });
    r.push({ role: '직원', name: '직원 병', status: '입소(교직원 신청)' });
    return r;
  })();
  var t9n = t9rows.filter(function (r) { return r.role === '학생' && r.status !== '입소 취소'; }).length; // 13
  var t9total = 200000 * t9n * 4;
  var t9plan = 200000 * 10 * 4;

  // t10 방 이동 (4인 1실)
  var t10people = [
    { id: 'p1', name: '강사 갑', role: '강사', room: 'B동 101' },
    { id: 'p2', name: '학생 A', role: '학생', room: 'A동 201' },
    { id: 'p3', name: '학생 B', role: '학생', room: 'A동 201' },
    { id: 'p4', name: '학생 C', role: '학생', room: 'A동 201' },
    { id: 'p5', name: '학생 D', role: '학생', room: 'A동 202' },
    { id: 'p6', name: '학생 E', role: '학생', room: 'A동 202' },
    { id: 'p7', name: '학생 F', role: '학생(신규)', room: '미배정' },
    { id: 'p8', name: '학생 G', role: '학생(신규)', room: '미배정' }
  ];
  var ROOMS = ['A동 201', 'A동 202', 'B동 101', 'B동 105', '미배정'];

  // t12 입사 서류
  var t12rows = [
    { id: 's1', name: '학생 A', app: true, agree: true, finger: true },
    { id: 's2', name: '학생 B', app: false, agree: true, finger: true },
    { id: 's3', name: '학생 C', app: true, agree: true, finger: false },
    { id: 's4', name: '학생 D', app: true, agree: true, finger: true },
    { id: 's5', name: '학생 E', app: true, agree: false, finger: true },
    { id: 's6', name: '학생 F', app: true, agree: true, finger: true },
    { id: 's7', name: '학생 G', app: false, agree: false, finger: true },
    { id: 's8', name: '학생 H', app: true, agree: true, finger: true }
  ];
  function t12missing() { return t12rows.filter(function (r) { return !(r.app && r.agree && r.finger); }).map(function (r) { return r.id; }); }

  // t13 공문
  var t13initial = [
    '수신  수신자 참조',
    '(경유)',
    '제목  2026학년도 항공정비과 현장견학 버스 임차 계획 알림',
    '',
    '1. 관련: 현장견학 운영 계획(2026.10.05.)',
    '2. 항공정비과 현장견학을 아래와 같이 실시하고자 합니다.',
    '  가. 일시: 2026년 10월 23일(금) 오전 9시',
    '  나. 장소: 가상 비행장',
    '  다. 소요예산: 1,200,000원(일백이십만원)',
    '',
    '붙임 1. 버스 임차 견적서 1부',
    '2. 참가자 명단 1부. 끝.'
  ].join('\n');
  var t13answer = [
    '수신  수신자 참조',
    '(경유)',
    '제목  2026학년도 항공정비과 현장견학 버스 임차 계획 알림',
    '',
    '1. 관련: 현장견학 운영 계획(2026. 10. 5.)',
    '2. 항공정비과 현장견학을 아래와 같이 실시하고자 합니다.',
    '  가. 일시: 2026. 10. 23.(금) 09:00',
    '  나. 장소: 가상 비행장',
    '  다. 소요예산: 금1,200,000원(금일백이십만원)',
    '',
    '붙임  1. 버스 임차 견적서 1부.',
    '      2. 참가자 명단 1부.  끝.'
  ].join('\n');

  function calendarHtml(marks) {
    var h = '<table class="cal"><caption>2026년 10월 (가상 달력)</caption><tr>';
    ['일', '월', '화', '수', '목', '금', '토'].forEach(function (d) { h += '<th>' + d + '</th>'; });
    h += '</tr><tr>';
    var cell = 0;
    for (; cell < 4; cell++) h += '<td></td>';
    for (var day = 1; day <= 31; day++, cell++) {
      if (cell % 7 === 0) h += '</tr><tr>';
      var m = marks[day] || '';
      var cls = (cell % 7 === 0 ? 'sun ' : '') + (cell % 7 === 6 ? 'sat ' : '') + (day === 19 ? 'today ' : '') + (m ? 'mark' : '');
      h += '<td class="' + cls + '"><b>' + day + '</b>' + (m ? '<small>' + m + '</small>' : '') + '</td>';
    }
    while (cell % 7) { h += '<td></td>'; cell++; }
    return h + '</tr></table>';
  }
  var t15items = [
    { id: 'A', text: '견학(10.23.(금)) 버스·보험 지출품의 상신 — 견학 전에 품의를 끝내야 하고, 품의가 돼야 보험 가입도 진행돼요' },
    { id: 'B', text: '견학 여행자보험 가입 (견학 전날 10.22.(목)까지)' },
    { id: 'C', text: '4대폭력 예방교육 개인 이수 (마감 10.31.(토))' },
    { id: 'D', text: '강사료 강의확인서 확정 (4주 묶음 정산 마감 10.26.(월))' },
    { id: 'E', text: '사무실 서류 정리 (마감 없음)' }
  ];

  function quizGrader(key) {
    return function (a) {
      a = a || {};
      return Object.keys(key).map(function (k, i) {
        var K = key[k];
        if (K.pending) return pending((i + 1) + '번', K.why);
        return rule((i + 1) + '번', a[k] === K.a, '맞아요. ' + K.why, '정답: 「' + K.a.replace(/\n\s*/g, ' / ') + '」. ' + K.why);
      });
    };
  }
  function quizSample(key) { var s = {}; Object.keys(key).forEach(function (k) { if (!key[k].pending) s[k] = key[k].a; }); return s; }

  // ===== 과제 목록 =====
  var t10key = {
    q1: { a: '23:30~05:00', why: '통제 시간은 23:30~05:00이에요.' },
    q2: { a: '사감실에서 한다', why: '21:00 이후 입사신청서 작성과 지문 등록은 사감실에서 해요.' },
    q3: { a: '공지에 쓰지 않고 입소자에게 개인별로 알려 준다', why: '출입 비밀번호는 공지에 쓰지 않아요.' },
    q4: { a: '특별개관 승인이 필요하다', why: '방학 중 내부 학생 체류는 특별개관 승인이 필요해요(생활관 규정 제3조②).' }
  };
  var t11key = {
    q1: { a: '단체방엔 마감·준비물만 쓰고 개인정보는 쓰지 않는다', why: '단체방에는 주민등록번호나 계좌번호 전체 같은 개인정보를 쓰지 않아요.' },
    q2: { a: '은행명과 끝 네 자리만', why: '방에서 계좌를 말해야 하면 은행명과 끝 네 자리만 써요.' },
    q3: { a: '본인에게 직접 받아 보험사에만 넘기고 가입 뒤 지운다', why: '주민등록번호는 본인에게 직접 받아 보험사에만 넘기고, 가입이 끝나면 삭제해요(가능하면 보험사가 직접 받게 해요).' }
  };
  var t14key = {
    q1: { a: '2026. 10. 5.', why: '연·월·일 대신 온점, 점 다음 한 칸, 월·일 앞에 0을 쓰지 않아요(영 제7조제5항).' },
    q2: { a: '09:00', why: '24시각제로 시·분 사이에 쌍점을 찍어요. 「오전 9시」는 고쳐요(영 제7조제5항).' },
    q3: { a: '금300,000원(금삼십만원)', why: '숫자 다음 괄호 안에 한글 금액, 양쪽 모두 앞에 「금」(시행규칙 제2조제2항).' },
    q4: { a: '붙임  1. 계획서 1부.\n      2. 명단 1부.  끝.', why: '두 가지 이상이면 번호를 붙이고 「2.」를 「1.」에 맞춰요. 「끝.」은 마지막 항목 뒤에만(시행규칙 제4조제4항·제5항).' },
    q5: { a: '표 아래 왼쪽 기본선에서 한 글자 띄우고 「끝.」', why: '표의 마지막 칸까지 채웠으면 표 아래에 「끝.」을 써요(시행규칙 제4조제5항제2호).' },
    q6: { a: '마지막으로 쓴 칸의 다음 칸에 「이하 빈칸」, 「끝.」은 쓰지 않음', why: '표 중간까지만 채웠으면 「끝.」 대신 「이하 빈칸」이에요(시행규칙 제4조제5항제2호).' }
  };
  var t16key = {
    q1: { a: '통합시스템 기록', why: '휴강·보강은 통합시스템 기록이 기준이고 스프레드시트는 참고용이에요.' },
    q2: { a: '지출결의로 넘기지 않고 먼저 맞춰 본다', why: '강의확인서나 시트가 통합시스템과 다르면 결의로 넘기지 않아요.' },
    q3: { a: '크롬', why: '비교과(비정규)는 크롬으로 접속해요.' },
    q4: { a: '엣지', why: '교과(정규)는 엣지로 접속해요.' },
    q5: { a: '교육원 기록(스프레드시트)도 함께 남긴다', why: '시스템에 메뉴가 없으면 교육원 기록을 함께 남겨요(운영규정 제23조).' },
    q6: { a: '「확인 필요」로 표시하고 확인한다', why: '교육규정 제24조: 1일 8시간 이내예요. 넘으면 확인 필요로 표시해요.' }
  };

  var TASKS = [
    // ===== 지출 =====
    { id: 't1', cat: 'expense', catName: '지출 단계', level: '쉬움', type: 'expense', rules: ['R11', 'R1', 'R13', 'R12', 'R14', 'R19'],
      title: '견학 버스 비용 - 학과가 직접 처리하기',
      desc: '<p>항공정비과가 <b>직접 운영하는</b> 현장견학이에요. 예산은 <b>글로컬 예산</b>이에요. 버스 <b>2대, 1대 600,000원</b>(가상 금액)을 빌렸고, 견학이 끝나 세금계산서도 받았어요.</p>' +
        '<p>학과가 직접 하는 단계를 순서대로 만들어 보세요. 단계마다 <b>처리 부서</b>도 골라요.</p>' +
        '<p class="small">견학 경비의 지급명령은 누가 하는지 아직 ' + CHECK + '이라 이번엔 빼요.</p>',
      sys: [['예산', '글로컬 예산(가상)'], ['견학 운영', '학과 직접 운영'], ['견학', '끝남', 'ok'], ['세금계산서', '받음', 'ok']],
      cfg: c1, grade: makeExpenseGrader(c1), sample: expenseSample(c1),
      explain: '견학 경비(버스·보험)는 글로컬 예산이라도 학과가 품의 → 원인행위 → 검수 → 지출결의를 직접 해요(6월 견학 선례). 교육원이 의뢰하고 글로컬이 결의하는 건 강사료뿐이에요. 단, 글로컬센터가 직접 운영하는 견학이면 글로컬이 처리해요. 품의는 견학 전에 끝내야 사후품의가 되지 않아요.' },

    { id: 't2', cat: 'expense', catName: '지출 단계', level: '보통', type: 'expense', rules: ['R7', 'R8', 'R9', 'R9b', 'R10'],
      title: '글로컬 강사료 - 누가 어디까지 하나',
      desc: '<p>글로컬 예산으로 외부 강사가 <b>4시간</b> 특강을 했어요(가상 단가 시간당 50,000원). 이번 4주 묶음 강의는 모두 끝났어요.</p>' +
        '<p>교육원이 하는 일과 글로컬센터가 하는 일을 나눠서, 처음부터 지급까지 문서를 만들어 보세요. 아래 질문에도 답해요.</p>',
      sys: [['예산', '글로컬 예산(가상)'], ['강의', '4주 묶음 끝남', 'ok'], ['강의확인서', '강사 서명 받음', 'ok']],
      fields: [
        { id: 'when', label: '지급 및 지출 의뢰는 언제 보내나요?', type: 'radio', options: ['강의 시작 전에 미리', '그 4주 묶음 강의가 모두 끝난 뒤', '학기가 끝난 뒤 한꺼번에'] },
        { id: 'docsReq', label: '글로컬센터에 함께 보내는 서류를 모두 고르세요', type: 'multi', options: [{ v: '강사료 지급신청서', t: '강사료 지급신청서' }, { v: '신분증 사본', t: '신분증 사본' }, { v: '개인정보 수집 동의서', t: '개인정보 수집 동의서' }, { v: '이력서 또는 재직증명서', t: '이력서 또는 재직증명서' }, { v: '통장사본', t: '통장사본 (확인 필요 · 채점 안 함)' }, { v: '출장명령서', t: '출장명령서' }] },
        { id: 'tax', label: '지급신청서의 세금·실지급액 칸은?', type: 'radio', options: ['0을 넣는다', '대충 계산해서 넣는다', '급여 담당이 확정할 때까지 비워 둔다'] }
      ],
      cfg: c2, grade: makeExpenseGrader(c2),
      sample: expenseSample(c2, { when: '그 4주 묶음 강의가 모두 끝난 뒤', docsReq: ['강사료 지급신청서', '신분증 사본', '개인정보 수집 동의서', '이력서 또는 재직증명서'], tax: '급여 담당이 확정할 때까지 비워 둔다' }),
      explain: '글로컬 강사료에서 교육원은 ① 강사 서류 수합 ② 강의확인서 확정(검수) ③ 내부결재 ④ 「지급 및 지출 의뢰」까지 해요. 원인행위·지출결의·지급은 글로컬센터가 해요. 강의가 끝나기 전에는 의뢰하지 않아요.' },

    { id: 't3', cat: 'expense', catName: '지출 단계', level: '보통', type: 'fields', rules: ['R13', 'R17', 'R38'],
      title: '예산과목과 기자재 구분하기',
      desc: '<p>버스·보험의 예산과목을 고르고, 물품은 <b>기자재인지 아닌지</b> 나눠 보세요. 기준: <b>한 품목의 단가가 30만원을 넘으면 기자재</b>.</p>' +
        '<p class="small">30만원 이하 일반 물품의 정확한 예산과목 이름은 ' + CHECK + '이라 묻지 않아요.</p>',
      fields: t3items.map(function (it) {
        return it.q === 'cat' ? { id: it.id, label: it.name + ' 예산과목', type: 'select', options: ['임차료', '공공요금 및 제세', '일반수용비', '강사료'] }
          : { id: it.id, label: it.name, type: 'select', options: ['기자재', '기자재 아님'] };
      }).concat([{ id: 'eqsum', label: '기자재 합계(원)', type: 'number', unit: '원' }]),
      grade: function (a) {
        a = a || {};
        var res = t3items.map(function (it) {
          var why = it.q === 'cat' ? (it.a === '임차료' ? '버스는 임차료예요.' : '보험은 공공요금 및 제세예요.')
            : (it.price > 300000 ? '단가가 30만원을 넘어서 기자재예요.' : (it.price === 300000 ? '단가가 딱 30만원이라 「넘지」 않아서 기자재가 아니에요.' : '단가가 30만원 이하라 기자재가 아니에요.'));
          return rule(it.name.split(' (')[0], a[it.id] === it.a, '「' + it.a + '」 맞아요.', '정답은 「' + it.a + '」. ' + why);
        });
        res.push(rule('기자재 합계', num(a.eqsum) === t3eqSum, won(t3eqSum) + ' 맞아요.', '프린터 420,000 + 공구 세트 350,000 × 2 = ' + won(t3eqSum) + '이에요. 기준은 합계가 아니라 한 품목의 단가예요.'));
        return res;
      },
      sample: (function () { var s = {}; t3items.forEach(function (i) { s[i.id] = i.a; }); s.eqsum = t3eqSum; return s; })(),
      explain: '기자재 기준은 「한 품목의 단가」예요. 의자 4개 합계가 120만원이어도 1개가 30만원이라 넘지 않아요. 「넘으면」은 30만원 초과예요.' },

    { id: 't4', cat: 'expense', catName: '지출 단계', level: '보통', type: 'fields', rules: ['R18', 'R19'],
      title: '글로컬 문서 결재선 정하기',
      desc: '<p>글로컬 문서의 최종결재자를 골라 보세요.</p><ul><li>글로컬 예산 <b>1,000만원 이상</b> 사용 문서 → <b>부총장</b>까지</li><li><b>제반사항 제공</b> 문서 → <b>센터장</b>까지</li><li>1,000만원 미만 → 일반 결재선 ' + CHECK + '</li></ul>' +
        '<p class="src">근거: 학교 내부 기준(10.14. 사용자 지시, 노션 「글로컬 상신요령」) — 위임전결 규정 확인 필요</p>',
      fields: t4docs.map(function (d) { return { id: d.id, label: d.title, type: 'select', options: ['센터장', '부총장', '일반 결재선(확인 필요)'] }; }),
      grade: function (a) { a = a || {}; return t4docs.map(function (d) { return rule(d.title.split(' (')[0], a[d.id] === d.a, d.a + ' 맞아요.', '정답은 ' + d.a + '. ' + d.why); }); },
      sample: (function () { var s = {}; t4docs.forEach(function (d) { s[d.id] = d.a; }); return s; })(),
      explain: '먼저 문서 종류(제반사항 제공인지)를 보고, 그다음 금액을 봐요. 「이상」은 경계값을 포함해요. 이 기준은 편람이 아니라 학교 내부 기준이라, 위임전결 규정으로 한 번 확인해 두면 좋아요.' },

    { id: 't5', cat: 'expense', catName: '지출 단계', level: '보통', type: 'expense', rules: ['R2', 'R3', 'R4', 'R38'],
      title: '물품 구입 순서 (원인행위는 납품 전)',
      desc: '<p>학과 예산으로 사무용품 묶음을 사요. 합계 <b>900,000원</b>(가상), 한 품목도 30만원을 넘지 않아요. 예산은 배정돼 있어요.</p>' +
        '<p>물건 구입은 일반 지출보다 단계가 많아요. <b>계약</b>은 3천만원 이하면 생략할 수 있어요(넣어도 정답).</p>',
      sys: [['예산', '학과 예산(가상)'], ['예산 배정', '됨', 'ok'], ['금액', '3천만원 이하']],
      fields: [
        { id: 'twostep', label: '이 구매는 2단계경쟁 대상인가요?', type: 'radio', options: ['그렇다', '아니다(종합쇼핑몰 다수공급자계약일 때만 해당)'] },
        { id: 'skip', label: '3천만원 이하라서 생략할 수 있는 것은?', type: 'radio', options: ['지출품의', '원인행위', '계약서 작성', '검수'] }
      ],
      cfg: c5, grade: makeExpenseGrader(c5), sample: expenseSample(c5, { twostep: '아니다(종합쇼핑몰 다수공급자계약일 때만 해당)', skip: '계약서 작성' }),
      explain: '물품은 품의 → (계약) → 원인행위 → 납품 → 검수 → 지출결의 → 지급명령이에요. 원인행위를 납품 뒤에 하면 사후 원인행위로 보여요. 원인행위 서류에 세금계산서·납품서를 붙이지 않도록 조심해요.' },

    { id: 't6', cat: 'expense', catName: '지출 단계', level: '보통', type: 'expense', rules: ['R15', 'R18'],
      title: '글로컬 재료비 - 원인행위까지만',
      desc: '<p>글로컬 예산으로 실습 재료(<b>2,400,000원</b>, 가상)를 사요. 강사료가 아닌 재료비예요.</p>' +
        '<p>학과·교육원이 하는 단계만 만들어 보세요. 그다음 단계는 누가 하는지 ' + CHECK + '이에요.</p>',
      sys: [['예산', '글로컬 예산(가상)'], ['종류', '재료비(강사료 외)'], ['예산 배정', '됨', 'ok']],
      fields: [
        { id: 'line', label: '제반사항 제공 문서의 최종결재자는?', type: 'radio', options: ['센터장', '부총장'] },
        { id: 'next', label: '원인행위 다음의 검수·지출결의·지급은?', type: 'radio', options: ['학과가 계속 한다', '글로컬센터가 한다', '확인 필요 - 담당자에게 물어보고 기록한다'] }
      ],
      cfg: c6, grade: makeExpenseGrader(c6), sample: expenseSample(c6, { line: '센터장', next: '확인 필요 - 담당자에게 물어보고 기록한다' }),
      explain: '글로컬 재료비(강사료 외)는 학과·교육원이 「제반사항 제공 → 원인행위」까지만 해요(10.17. 지시). 그 뒤는 글로컬 쪽 처리로 추정되지만 확정이 아니라서, 담당자에게 확인하고 기록해요. 원인행위는 예산을 묶는 단계라 실제 돈은 지급명령 때 나가요.' },

    { id: 't7', cat: 'expense', catName: '지출 단계', level: '어려움', type: 'expense', rules: ['R6', 'R5', 'R20', 'R21'],
      title: '입금 전 운영비 - 품의까지만',
      desc: '<p>기숙사 운영비는 <b>외부에서 돈이 들어와야 예산이 생겨요</b>. 지금은 아직 <b>입금 전</b>이에요.</p>' +
        '<p>학생 13명 × 200,000원 × 4개월을 쓸 계획이에요. 지금 할 수 있는 단계까지만 만들어 보세요.</p>',
      sys: [['재원', '외부 운영비(가상)'], ['입금', '아직 안 됨', 'bad'], ['예산 배정', '입금 뒤 생김', 'bad']],
      fields: [
        { id: 'after', label: '입금을 확인하고 받는 계좌가 정해지면 그다음 순서는?', type: 'radio', options: ['지출결의 → 지급명령', '원인행위 → 검수 → 지출결의 → 지급명령', '지급명령 → 원인행위'] },
        { id: 'over', label: '원래 계획(학생 10명)보다 많이 쓰게 됐어요. 어떻게 하나요?', type: 'radio', options: ['일단 쓰고 나중에 보고한다', '지출 전에 승인을 받는다'] }
      ],
      cfg: c7, grade: makeExpenseGrader(c7), sample: expenseSample(c7, { after: '원인행위 → 검수 → 지출결의 → 지급명령', over: '지출 전에 승인을 받는다' }),
      explain: '원칙은 「원인행위는 현금이 아니라 예산 배정을 기준으로 한다」예요. 그런데 운영비처럼 돈이 들어와야 예산이 생기는 경우엔 입금 전엔 배정도 없으니 품의까지만 해요. 원인행위·결의·지급은 입금을 확인하고 받는 계좌가 정해진 뒤에 해요.' },

    { id: 't8', cat: 'expense', catName: '지출 단계', level: '보통', type: 'fields', rules: ['R16', 'R17'],
      title: '글로컬 기자재 - 누가 사고 누가 관리하나',
      desc: '<p>글로컬 예산으로 단가 200만원짜리 실습 장비 3대(가상)를 들여와요. 단가가 30만원을 넘으니 <b>기자재</b>예요.</p><p>기자재는 학과가 직접 사지 않아요. 단계마다 맡는 곳을 골라 보세요.</p>',
      fields: t8steps.map(function (s) { return { id: s.id, label: s.label, type: 'select', options: T8OPTS }; }),
      grade: function (a) { a = a || {}; return t8steps.map(function (s) { return rule(s.label, a[s.id] === s.a, s.a + ' 맞아요.', '정답은 「' + s.a + '」예요.'); }); },
      sample: (function () { var s = {}; t8steps.forEach(function (x) { s[x.id] = x.a; }); return s; })(),
      explain: '글로컬 기자재는 글로컬센터가 행정지원과에 구입을 의뢰하고, 계약과 공사감독은 행정지원과가 해요. 들어온 뒤 관리·운영은 행정지원과와 학과가 함께 해요. 학과는 납품 때 검수 입회와 관리 대장·스티커 같은 관리를 챙겨요.' },

    // ===== 숙소 =====
    { id: 't9', cat: 'dorm', catName: '숙소 관리', level: '보통', type: 'fields', rules: ['R20', 'R21', 'R34'],
      title: '기숙사비 계산하기',
      desc: '<p>아래 명단으로 기숙사비를 계산하세요. <b>200,000원 × 학생 수 × 4개월</b>. 강사·직원은 넣지 않아요(교직원으로 따로 신청하고 본인이 내요). 입소 취소한 학생도 빼요.</p>' +
        '<p>마지막 칸은 공문 금액 표기로 적어요. 예) 금113,560원(금일십일만삼천오백육십원)</p>',
      context: tableHtml(['번호', '구분', '이름(기호)', '상태'], t9rows.map(function (r, i) { return [i + 1, r.role, r.name, r.status]; })),
      fields: [
        { id: 'n', label: '계산에 넣는 학생 수(명)', type: 'number', unit: '명' },
        { id: 'total', label: '기숙사비 총액(원)', type: 'number', unit: '원' },
        { id: 'text', label: '공문 금액 표기', type: 'text', placeholder: '금○○○원(금○○원)' },
        { id: 'over', label: '원래 계획은 학생 10명(' + won(t9plan) + ')이었어요. 차액은 어떻게?', type: 'radio', options: ['그냥 쓴다', '지출 전에 승인을 받는다', '강사에게 나눠 받는다'] }
      ],
      grade: function (a) {
        a = a || {};
        return [
          rule('학생 수', num(a.n) === t9n, t9n + '명 맞아요.', '정답은 ' + t9n + '명. 표의 17명 중 교원 2명·직원 1명·입소 취소 1명을 빼요.'),
          rule('총액', num(a.total) === t9total, won(t9total) + ' 맞아요.', '200,000원 × ' + t9n + '명 × 4개월 = ' + won(t9total) + '이에요.'),
          rule('공문 금액 표기', checkAmountText(a.text, t9total), '표기가 맞아요.', '「' + amountText(t9total) + '」처럼 써요(시행규칙 제2조제2항).'),
          rule('계획보다 많을 때', a.over === '지출 전에 승인을 받는다', '맞아요. 계획을 넘는 ' + won(t9total - t9plan) + '은 쓰기 전에 승인받아요.', '계획보다 많이 쓰게 되면 지출 전에 승인을 받아야 해요.')
        ];
      },
      sample: { n: t9n, total: t9total, text: amountText(t9total), over: '지출 전에 승인을 받는다' },
      explain: '인원은 「학생만」 세요. 강사·직원은 교직원으로 따로 입사 신청하고 생활관비를 본인이 내요(생활관 규정 제5조①·제31조). 운영비에서 나가지 않아요.' },

    { id: 't10', cat: 'dorm', catName: '숙소 관리', level: '보통', type: 'fields', rules: ['R22', 'R23'],
      title: '방 배정 고치기 (4인 1실)',
      desc: '<p>요청 두 가지를 배정표에 반영하세요. 방은 모두 <b>4인 1실</b>이에요. 보통 강사는 B동, 학생은 A동을 써요(예시).</p>' +
        '<ol><li>강사 갑이 소음 때문에 <b>B동 101 → B동 105</b>로 옮겨요.</li><li>신규 학생 F, G를 <b>정원이 남는 A동 방</b>에 넣어요. 한 방이 4명을 넘으면 안 돼요.</li></ol>' +
        '<p>변경 사유도 짧게 적어 두세요.</p>',
      context: '<p class="small">현재 배정표 (이름 대신 기호)</p>' + tableHtml(['이름', '구분', '현재 방'], t10people.map(function (p) { return [p.name, p.role, p.room]; })),
      fields: t10people.map(function (p) { return { id: p.id, label: p.name + ' (' + p.role + ')', type: 'select', options: ROOMS, def: p.room }; }).concat([{ id: 'memo', label: '변경 사유 메모', type: 'text', placeholder: '예) 10.19. 시끄러워 교원 방 이동, 신규 2명 배정' }]),
      grade: function (a) {
        a = a || {};
        var count = {};
        t10people.forEach(function (p) { var r = a[p.id] || p.room; if (r !== '미배정') count[r] = (count[r] || 0) + 1; });
        var over = Object.keys(count).filter(function (r) { return count[r] > 4; });
        var fg = [a.p7, a.p8];
        return [
          rule('강사 방 이동', a.p1 === 'B동 105', '강사 갑이 B동 105로 옮겼어요.', '강사 갑은 B동 105로 옮겨야 해요.'),
          rule('기존 학생 그대로', a.p2 === 'A동 201' && a.p3 === 'A동 201' && a.p4 === 'A동 201' && a.p5 === 'A동 202' && a.p6 === 'A동 202', '요청 없는 학생은 그대로 뒀어요.', '요청이 없는 학생 A~E는 원래 방에 그대로 둬요.'),
          rule('신규 학생 배정', fg.every(function (r) { return r === 'A동 201' || r === 'A동 202'; }), '신규 학생을 A동 방에 넣었어요.', '신규 학생 F, G는 A동(201 또는 202)에 넣어요.'),
          rule('정원 4명', !over.length && fg.every(function (r) { return r && r !== '미배정'; }), '4명을 넘은 방이 없어요.', over.length ? '4명을 넘은 방: ' + over.join(', ') + '. A동 201은 이미 3명이라 1자리만 남아요.' : '신규 학생을 배정해야 해요.'),
          rule('변경 사유 기록', String(a.memo || '').trim().length >= 5, '변경 사유를 남겼어요.', '변경 사유를 5글자 이상 적어 두세요.')
        ];
      },
      sample: { p1: 'B동 105', p2: 'A동 201', p3: 'A동 201', p4: 'A동 201', p5: 'A동 202', p6: 'A동 202', p7: 'A동 201', p8: 'A동 202', memo: '10.19. 시끄러워 B동 105 이동, 신규 2명 A동 배정' },
      explain: '방을 바꿀 때는 ① 요청대로 고치고 ② 4인 정원을 넘지 않는지 보고 ③ 날짜와 사유를 남겨요. 교원과 학생 건물을 나누는 건 실제 운영 관행이라 규칙으로 채점하지는 않아요.' },

    { id: 't11', cat: 'dorm', catName: '숙소 관리', level: '쉬움', type: 'fields', rules: ['R25', 'R26', 'R27', 'R24', 'R23'],
      title: '기숙사 운영 규칙 퀴즈',
      desc: '<p>입소 안내에 꼭 들어가는 규칙이에요. 맞는 걸 골라 보세요.</p>',
      fields: [
        { id: 'q1', label: '1. 기숙사 통제 시간은?', type: 'radio', options: ['22:00~06:00', '23:30~05:00', '24:00~06:00'] },
        { id: 'q2', label: '2. 21:00 이후 입소하는 학생의 입사신청서·지문 등록은?', type: 'radio', options: ['다음 날 행정실에서 한다', '사감실에서 한다', '안 해도 된다'] },
        { id: 'q3', label: '3. 출입문 비밀번호 안내는?', type: 'radio', options: ['입소 공지에 적는다', '단체방에 올린다', '공지에 쓰지 않고 입소자에게 개인별로 알려 준다'] },
        { id: 'q4', label: '4. 방학 중 내부 학생이 기숙사에 머물려면?', type: 'radio', options: ['그냥 머물면 된다', '특별개관 승인이 필요하다', '사감에게 말만 하면 된다'] }
      ],
      grade: quizGrader(t10key), sample: quizSample(t10key),
      explain: '학생은 정해진 날짜까지 입소해요. 비밀번호처럼 보안이 필요한 건 공지문에 넣지 않는 게 기본이에요.' },

    { id: 't12', cat: 'dorm', catName: '숙소 관리', level: '쉬움', type: 'fields', rules: ['R28', 'R26'],
      title: '입사 서류 확인 · 단체방 안내',
      desc: '<p>입소하려면 <b>입사신청서, 개인정보 동의서, 지문 등록</b>이 다 있어야 해요(연습용 체크리스트). 하나라도 빠진 학생을 모두 고르고, 안내 방법도 골라 보세요.</p>',
      context: tableHtml(['이름(기호)', '입사신청서', '개인정보 동의서', '지문 등록'], t12rows.map(function (r) { return [r.name, ox(r.app), ox(r.agree), ox(r.finger)]; })),
      fields: [
        { id: 'pick', label: '서류가 빠진 학생 (여러 명 선택)', type: 'multi', options: t12rows.map(function (r) { return { v: r.id, t: r.name }; }) },
        { id: 'cnt', label: '빠진 학생 수(명)', type: 'number', unit: '명' },
        { id: 'q1', label: '단체방 안내는 어떻게?', type: 'radio', options: ['빠진 학생 이름과 주민등록번호 앞자리를 올린다', '단체방엔 마감·준비물만 쓰고 개인정보는 쓰지 않는다'] },
        { id: 'q2', label: '기숙사비 받을 계좌를 단체방에 써야 할 때는?', type: 'radio', options: ['계좌번호 전체', '은행명과 끝 네 자리만'] },
        { id: 'q3', label: '견학 보험 때문에 주민등록번호가 필요할 때는?', type: 'radio', options: ['단체방으로 모은다', '본인에게 직접 받아 보험사에만 넘기고 가입 뒤 지운다'] }
      ],
      grade: function (a) {
        a = a || {};
        var pick = a.pick || [], ans = t12missing();
        var nm = function (id) { return t12rows.filter(function (r) { return r.id === id; })[0].name; };
        var miss = ans.filter(function (id) { return pick.indexOf(id) < 0; }), wrong = pick.filter(function (id) { return ans.indexOf(id) < 0; });
        return [
          rule('빠진 학생 모두 찾기', !miss.length, '빠진 학생을 다 찾았어요.', '놓친 학생: ' + miss.map(nm).join(', ')),
          rule('잘못 고른 학생 없음', !wrong.length, '서류가 다 있는 학생은 고르지 않았어요.', '서류가 다 있는 학생을 골랐어요: ' + wrong.map(nm).join(', ')),
          rule('빠진 학생 수', num(a.cnt) === ans.length, ans.length + '명 맞아요.', '정답은 ' + ans.length + '명이에요.')
        ].concat(quizGrader(t11key)({ q1: a.q1, q2: a.q2, q3: a.q3 }).map(function (r, i) { r.rule = ['단체방 안내', '계좌 표기', '주민등록번호'][i]; return r; }));
      },
      sample: { pick: t12missing(), cnt: t12missing().length, q1: t11key.q1.a, q2: t11key.q2.a, q3: t11key.q3.a },
      explain: '단체방에는 주민등록번호나 계좌번호 전체 같은 개인정보를 쓰지 않아요. 계좌는 은행명과 끝 네 자리만 써요.' },

    // ===== 공문 =====
    { id: 't13', cat: 'doc', catName: '공문서 기본', level: '보통', type: 'docfix', rules: ['R33', 'R34', 'R35'],
      title: '틀린 공문 고치기',
      desc: '<p>아래 공문 초안의 표기 실수를 고쳐 보세요.</p><ul><li>날짜: <b>2026. 10. 5.</b> (점 다음 한 칸, 월·일 앞에 0 없음)</li><li>시각: <b>09:00</b> (24시각제, 쌍점)</li>' +
        '<li>금액: <b>금1,200,000원(금일백이십만원)</b></li><li>붙임 두 개: <b>붙임␣␣1. ○○ 1부.</b> 다음 줄 <b>「2.」를 「1.」에 맞추고</b> 마지막에만 <b>␣␣끝.</b></li></ul>' +
        '<p class="small">아이폰은 띄어쓰기 두 번이 마침표로 바뀔 수 있어요. 「두 칸 넣기」 버튼을 쓰세요.</p>',
      initialText: t13initial,
      grade: function (a) {
        var t = String((a && a.text) || '');
        var lines = t.split('\n').map(function (l) { return l.replace(/\s+$/, ''); }).filter(function (l) { return l.length; });
        var n = lines.length, l1 = lines[n - 2] || '', l2 = lines[n - 1] || '';
        var badDate = /\d{4}\.\d|\d{4}년\s*\d+월|\.\s0\d\./.test(t);
        var goodDate = /2026\. 10\. 5\./.test(t) && /2026\. 10\. 23\./.test(t);
        var i1 = col(l1, l1.indexOf('1.')), i2 = col(l2, l2.indexOf('2.'));
        return [
          rule('날짜 표기', goodDate && !badDate, '날짜를 「2026. 10. 5.」 형식으로 맞게 썼어요.', '「2026. 10. 5.」처럼 연·월·일 뒤에 온점, 점 다음 한 칸, 월·일 앞에 0을 쓰지 않아요(영 제7조제5항). 「2026.10.05.」, 「2026년 10월」은 고쳐요.'),
          rule('시각 표기', /09:00/.test(t) && !/오[전후]\s*\d/.test(t), '시각을 「09:00」으로 썼어요.', '시각은 24시각제로 「09:00」처럼 써요(영 제7조제5항).'),
          rule('금액 표기', checkAmountText(t, 1200000), '금액 표기가 맞아요.', '「금1,200,000원(금일백이십만원)」처럼 써요(시행규칙 제2조제2항).'),
          rule('붙임 첫 줄', /^붙임\s{2}1\.\s\S.*1부\.$/.test(l1), '붙임 첫 줄이 맞아요.', '「붙임␣␣1. 버스 임차 견적서 1부.」처럼 「붙임」 뒤 두 칸, 수량 뒤 마침표. 「끝.」은 여기에 쓰지 않아요.'),
          rule('붙임 둘째 줄 맞춤', i1 > 0 && i2 === i1 && /^\s+2\./.test(l2), '「2.」를 「1.」에 맞췄어요.', '둘째 항목의 「2.」는 왼쪽 끝이 아니라 「1.」과 같은 위치에 맞춰요(공백으로 들여쓰기).'),
          rule('끝 표시', /1부\.\s{2}끝\.$/.test(l2) && !/끝\./.test(l1), '마지막 항목 뒤에만 두 칸 띄고 「끝.」을 썼어요.', '「끝.」은 마지막 붙임 항목 뒤에만, 두 칸 띄고 써요(시행규칙 제4조제5항).')
        ];
      },
      sample: { text: t13answer },
      explain: '근거: 날짜·시각은 「행정업무의 운영 및 혁신에 관한 규정」 제7조제5항, 금액은 같은 규정 시행규칙 제2조제2항, 붙임·끝은 시행규칙 제4조제4항·제5항, 그리고 행정안전부 「2025 행정업무운영 편람」.' },

    { id: 't14', cat: 'doc', catName: '공문서 기본', level: '쉬움', type: 'fields', rules: ['R33', 'R34', 'R35', 'R36'],
      title: '공문 표기 퀴즈',
      desc: '<p>공문에 맞는 표기를 골라 보세요.</p>',
      fields: [
        { id: 'q1', label: '1. 날짜 표기로 맞는 것은?', type: 'radio', options: ['2026.10.5.', '2026. 10. 05.', '2026. 10. 5.', '2026년 10월 5일'] },
        { id: 'q2', label: '2. 시각 표기로 맞는 것은?', type: 'radio', options: ['오전 9시', '9시 00분', '09:00', '9:00 AM'] },
        { id: 'q3', label: '3. 금액 표기로 맞는 것은?', type: 'radio', options: ['300,000원', '금300,000원(금삼십만원)', '금 삼십만원정', '₩300,000'] },
        { id: 'q4', label: '4. 붙임이 2개일 때 맞는 것은?', type: 'radio', options: ['붙임  1. 계획서 1부.\n      2. 명단 1부.  끝.', '붙임  1. 계획서 1부.  끝.\n2. 명단 1부.  끝.', '붙임  1. 계획서 1부.\n2. 명단 1부.  끝.'] },
        { id: 'q5', label: '5. 본문이 표로 끝나고 마지막 칸까지 채웠을 때 「끝.」은?', type: 'radio', options: ['안 쓴다', '표 아래 왼쪽 기본선에서 한 글자 띄우고 「끝.」', '표 맨 위에 「끝.」'] },
        { id: 'q6', label: '6. 표를 중간까지만 채웠을 때는?', type: 'radio', options: ['표 아래에 「끝.」', '마지막으로 쓴 칸의 다음 칸에 「이하 빈칸」, 「끝.」은 쓰지 않음', '빈칸은 지우고 「끝.」'] }
      ],
      grade: quizGrader(t14key), sample: quizSample(t14key),
      explain: '근거: 「행정업무의 운영 및 혁신에 관한 규정」 제7조제5항(날짜·시각), 같은 규정 시행규칙 제2조제2항(금액)·제4조제4항·제5항(붙임·끝·이하 빈칸), 「2025 행정업무운영 편람」.' },

    // ===== 일정·통합시스템 =====
    { id: 't15', cat: 'plan', catName: '일정·통합시스템', level: '보통', type: 'fields', rules: ['R12', 'R8', 'R37'],
      title: '오늘 뭐부터 할까? 순서 정하기',
      desc: '<p>오늘은 <b>2026. 10. 19.(월)</b>이에요. 할 일 5개를 먼저 할 순서대로 정렬하세요(▲▼).</p>' +
        '<p>기준: 견학 품의는 <b>견학 전에</b> 끝내야 하고(사후품의 방지), 보험은 <b>견학 전날까지</b> 가입해요. 마감 없는 일은 맨 뒤.</p>',
      context: calendarHtml({ 19: '오늘', 22: '보험', 23: '견학', 26: '정산', 31: '교육' }),
      fields: [
        { id: 'order', label: '할 일 순서 (위가 먼저)', type: 'order', items: t15items, def: ['E', 'C', 'D', 'B', 'A'] },
        { id: 'cdate', label: '마감이 10.31.(토)인 온라인 교육, 근무일 안에 끝내려면? (예시 기준)', type: 'select', options: ['10.29.(목)', '10.30.(금)', '10.31.(토)', '11.2.(월)'] }
      ],
      grade: function (a) {
        a = a || {}; var o = a.order || [];
        return [
          rule('1순위', o[0] === 'A', '견학 품의가 1순위 맞아요.', '1순위는 견학 품의(A)예요. 품의가 돼야 보험 가입도 진행되고, 견학 전에 끝내야 사후품의가 되지 않아요.'),
          rule('2순위', o[1] === 'B', '보험이 2순위 맞아요.', '2순위는 보험(B)이에요. 견학 전날(10.22.)까지 가입해야 해요.'),
          rule('3순위', o[2] === 'D', '강의확인서가 3순위 맞아요.', '3순위는 강의확인서(D, 정산 마감 10.26.)예요.'),
          rule('마감 없는 일은 맨 뒤', o[o.length - 1] === 'E', '서류 정리를 맨 뒤로 뒀어요.', '마감 없는 서류 정리(E)는 맨 뒤예요.'),
          rule('주말 마감 당기기 (예시)', a.cdate === '10.30.(금)', '맞아요. 이 연습장의 예시 기준으로는 금요일까지 끝내요.', '이 연습장의 예시 기준: 토요일 마감은 앞 근무일인 10.30.(금)까지. (법령상 기간은 민법 제161조로 늘어날 수 있지만, 시스템 마감은 그대로 닫히는 경우가 많아요.)')
        ];
      },
      sample: { order: ['A', 'B', 'D', 'C', 'E'], cdate: '10.30.(금)' },
      explain: '순서는 「마감일」만 보지 말고 「앞 단계가 끝나야 다음 단계가 되는 일」을 먼저 해요. 견학은 품의 → 보험 가입 → 견학 순서라 품의가 가장 급해요. 주말 마감을 앞으로 당기는 건 실무 습관(예시)이에요.' },

    { id: 't16', cat: 'plan', catName: '일정·통합시스템', level: '쉬움', type: 'fields', rules: ['R29', 'R30', 'R31', 'R32'],
      title: '휴강·보강과 통합시스템',
      desc: '<p>강사료와 직접 이어지는 규칙이에요. 맞는 걸 골라 보세요.</p>',
      fields: [
        { id: 'q1', label: '1. 휴강·보강의 기준 기록은?', type: 'radio', options: ['스프레드시트', '통합시스템 기록', '단체방 공지'] },
        { id: 'q2', label: '2. 강의확인서 시수가 통합시스템과 다르면?', type: 'radio', options: ['강의확인서대로 결의한다', '지출결의로 넘기지 않고 먼저 맞춰 본다', '적은 쪽으로 결의한다'] },
        { id: 'q3', label: '3. 비교과(비정규) 통합시스템은 어느 브라우저로?', type: 'radio', options: ['크롬', '엣지', '아무거나'] },
        { id: 'q4', label: '4. 교과(정규) 통합시스템은 어느 브라우저로?', type: 'radio', options: ['크롬', '엣지', '아무거나'] },
        { id: 'q5', label: '5. 통합시스템에 휴보강 메뉴가 없을 때는?', type: 'radio', options: ['기록하지 않는다', '교육원 기록(스프레드시트)도 함께 남긴다'] },
        { id: 'q6', label: '6. 하루 강의가 9시간으로 잡혀 있으면?', type: 'radio', options: ['그대로 둔다', '「확인 필요」로 표시하고 확인한다'] }
      ],
      grade: quizGrader(t16key), sample: quizSample(t16key),
      explain: '강사료는 「실제로 한 강의」만 지급해요. 그래서 기준 기록(통합시스템)과 강의확인서가 맞아야 결의로 넘어가요.' }
  ];

  var CATS = [
    { id: 'expense', name: '지출 단계', icon: '💳', desc: '누가·어떤 순서로·어떤 과목으로' },
    { id: 'dorm', name: '숙소 관리', icon: '🛏️', desc: '기숙사비, 방 배정, 운영 규칙, 개인정보' },
    { id: 'doc', name: '공문서 기본', icon: '📄', desc: '날짜·금액·붙임·끝 표시' },
    { id: 'plan', name: '일정·통합시스템', icon: '📅', desc: '우선순위와 휴강·보강' }
  ];

  function score(results) {
    var scored = results.filter(function (r) { return !r.pending; });
    if (!scored.length) return 0;
    return Math.round(scored.filter(function (r) { return r.pass; }).length / scored.length * 100);
  }

  var API = { VERSION: VERSION, TASKS: TASKS, CATS: CATS, RULES: RULES, DOC_TYPES: DOC_TYPES, DEPTS: DEPTS, CATEGORIES: CATEGORIES,
    DISCLAIMER: DISCLAIMER, score: score, korean: korean, amountText: amountText, checkAmountText: checkAmountText, won: won, num: num };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.PRACTICE = API;
})(this);
