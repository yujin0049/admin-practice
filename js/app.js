/* 행정업무 연습장 - 화면 */
(function () {
  'use strict';
  var P = window.PRACTICE;
  var KEY = 'hwpractice_v3';
  var app = document.getElementById('app');
  var drafts = {}; // 과제별 작성 중인 답

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function smooth() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'; }
  function findTask(id) { return P.TASKS.filter(function (t) { return t.id === id; })[0]; }
  function today() { var d = new Date(); return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.'; }

  // ---------- 처음 화면 ----------
  function dashboard() {
    var prog = load();
    var done = P.TASKS.filter(function (t) { return prog[t.id] && prog[t.id].best === 100; }).length;
    var tried = P.TASKS.filter(function (t) { return prog[t.id]; });
    var avg = tried.length ? Math.round(tried.reduce(function (a, t) { return a + prog[t.id].best; }, 0) / tried.length) : 0;
    var h = '<section class="hero"><h1>행정업무 연습장</h1>' +
      '<p>실제 업무 규칙으로 연습해요. 직접 해 보고 제출하면 규칙마다 맞았는지, 근거가 뭔지 바로 알려 줘요. 아직 확정 안 된 규칙은 「확인 필요」로 따로 표시해요.</p>' +
      '<div class="stats"><div><b>' + done + ' / ' + P.TASKS.length + '</b><span>통과한 과제</span></div>' +
      '<div><b>' + tried.length + '</b><span>해 본 과제</span></div><div><b>' + avg + '점</b><span>평균 최고점</span></div></div>' +
      '<div class="bar"><i style="width:' + Math.round(done / P.TASKS.length * 100) + '%"></i></div></section>';
    P.CATS.forEach(function (c) {
      h += '<section class="cat"><h2>' + c.icon + ' ' + c.name + ' <small>' + c.desc + '</small></h2><div class="cards">';
      P.TASKS.filter(function (t) { return t.cat === c.id; }).forEach(function (t, i) {
        var p = prog[t.id];
        var badge = !p ? '<span class="badge new">안 해 봄</span>' : (p.best === 100 ? '<span class="badge ok">통과 100점</span>' : '<span class="badge try">최고 ' + p.best + '점</span>');
        h += '<a class="card" href="#/task/' + t.id + '" data-task="' + t.id + '"><div class="card-top"><span class="lv lv-' + t.level + '">' + t.level + '</span>' + badge + '</div>' +
          '<h3>' + esc(t.title) + '</h3><p class="small">' + (p ? '시도 ' + p.attempts + '회 · 마지막 ' + p.last + '점' : '눌러서 시작') + '</p></a>';
      });
      h += '</div></section>';
    });
    h += '<p class="center"><button class="btn ghost" id="reset">기록 모두 지우기</button></p>';
    app.innerHTML = h;
    window.scrollTo(0, 0);
    document.getElementById('reset').onclick = function () {
      if (confirm('점수 기록을 모두 지울까요?')) { localStorage.removeItem(KEY); dashboard(); }
    };
  }

  // ---------- 도움말 ----------
  function ruleLi(id) {
    var r = P.RULES[id]; if (!r) return '';
    return '<li class="rule-li">' + (r.chk ? '<span class="chk">확인 필요</span> ' : '') + (r.ex ? '<span class="ex">예시</span> ' : '') + esc(r.t) + '<br><span class="src">근거: ' + esc(r.s) + '</span></li>';
  }
  function help() {
    var ids = Object.keys(P.RULES);
    app.innerHTML = '<section class="panel"><h1>도움말</h1>' +
      '<h3>어떻게 쓰나요?</h3><ol><li>처음 화면에서 과제를 눌러요.</li><li>설명과 근거를 읽고 작업 화면에서 직접 해요.</li><li>「제출하고 채점받기」를 누르면 규칙마다 ✅/❌, 확정 안 된 건 🟡(채점 안 함)과 해설이 나와요.</li><li>점수는 이 기기 브라우저에만 저장돼요.</li></ol>' +
      '<h3>지출 순서 한눈에</h3><p class="small">일반 지출</p><div class="flow"><span>지출품의</span>→<span>원인행위</span>→<span>검수</span>→<span>지출결의</span>→<span>지급명령</span></div>' +
      '<p class="small">물품 구입</p><div class="flow"><span>지출품의</span>→<span>(계약)</span>→<span>원인행위</span>→<span>납품</span>→<span>검수</span>→<span>지출결의</span>→<span>지급명령</span></div>' +
      '<p class="small">글로컬 강사료</p><div class="flow"><span>강의확인서 확정(교육원)</span>→<span>지급 및 지출 의뢰(교육원)</span>→<span>원인행위·결의·지급(글로컬센터)</span></div>' +
      '<h3>이 연습장이 쓰는 규칙 (' + ids.length + '개)</h3><ul class="rule-list">' + ids.map(ruleLi).join('') + '</ul>' +
      '<p class="warn">' + esc(P.DISCLAIMER) + '</p></section>';
    window.scrollTo(0, 0);
  }

  // ---------- 과제 화면 ----------
  function taskView(id) {
    var t = findTask(id);
    if (!t) { location.hash = '#/'; return; }
    if (!drafts[id]) drafts[id] = initDraft(t);
    var idx = P.TASKS.indexOf(t);
    var h = '<a href="#/" class="back">← 처음으로</a>' +
      '<section class="panel"><div class="card-top"><span class="tag">' + t.catName + '</span><span class="lv lv-' + t.level + '">' + t.level + '</span></div>' +
      '<h1>' + (idx + 1) + '. ' + esc(t.title) + '</h1><div class="desc">' + t.desc + '</div>' +
      (t.rules ? '<details class="basis"><summary>📌 이 과제의 근거 규칙 ' + t.rules.length + '개</summary><ul class="rule-list">' + t.rules.map(ruleLi).join('') + '</ul></details>' : '') +
      (t.context ? '<div class="context">' + t.context + '</div>' : '') + '</section>' +
      '<section class="panel work"><h2>작업 화면</h2><div id="ws"></div>' +
      '<div class="actions"><button class="btn" id="submit">제출하고 채점받기</button><button class="btn ghost" id="clear">처음부터 다시</button></div></section>' +
      '<section id="result"></section>';
    app.innerHTML = h;
    renderWorkspace(t);
    document.getElementById('submit').onclick = function () { submit(t); };
    document.getElementById('clear').onclick = function () { drafts[id] = initDraft(t); renderWorkspace(t); document.getElementById('result').innerHTML = ''; };
    window.scrollTo(0, 0);
  }

  function initDraft(t) {
    if (t.type === 'docfix') return { text: t.initialText };
    var d = t.type === 'expense' ? { docs: [] } : {};
    (t.fields || []).forEach(function (f) {
      if (f.type === 'multi') d[f.id] = [];
      else if (f.type === 'order') d[f.id] = (f.def || f.items.map(function (i) { return i.id; })).slice();
      else d[f.id] = f.def != null ? f.def : '';
    });
    return d;
  }

  function renderWorkspace(t) {
    var ws = document.getElementById('ws');
    if (t.type === 'expense') {
      ws.innerHTML = '<div id="ws-sys"></div>' + (t.fields ? '<h3 class="more-q">추가 질문</h3><div id="ws-extra"></div>' : '');
      renderExpense(t, document.getElementById('ws-sys'));
      if (t.fields) renderFields(t, document.getElementById('ws-extra'));
      return;
    }
    if (t.type === 'docfix') return renderDocfix(t, ws);
    return renderFields(t, ws);
  }

  function opts(list, sel, ph) {
    return (ph ? '<option value="">' + ph + '</option>' : '') + list.map(function (o) { return '<option' + (o === sel ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('');
  }

  // --- 가상 통합정보시스템 ---
  function renderExpense(t, ws) {
    var d = drafts[t.id];
    var h = '<div class="sys"><div class="sys-top"><b>가상 통합정보시스템</b><span>연습용 · 실제 시스템 아님</span></div>' +
      '<div class="sys-status">' + (t.sys || []).map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b class="' + (x[2] || '') + '">' + esc(x[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="sys-form"><label>문서 종류<select id="f-type">' + opts(P.DOC_TYPES, '', '선택') + '</select></label>' +
      '<label>처리 부서<select id="f-dept">' + opts(P.DEPTS, '', '선택') + '</select></label>' +
      '<label>예산과목<select id="f-cat">' + opts(P.CATEGORIES, '', '선택') + '</select></label>' +
      '<label>금액(원)<input id="f-amt" type="text" inputmode="numeric" autocomplete="off" placeholder="예) 1200000"></label>' +
      '<button class="btn small" id="f-add">작성·등록</button></div><p id="f-msg" class="msg"></p>' +
      '<h3 class="sys-h">작성한 문서 (위에서부터 처리 순서)</h3>';
    if (!d.docs.length) h += '<p class="empty">아직 작성한 문서가 없어요.</p>';
    else {
      h += '<div class="tbl-wrap"><table class="tbl"><tr><th>순서</th><th>문서</th><th>처리 부서</th><th>예산과목</th><th>금액</th><th></th></tr>';
      d.docs.forEach(function (x, i) {
        h += '<tr><td>' + (i + 1) + '</td><td><b>' + esc(x.type) + '</b></td><td>' + esc(x.dept) + '</td><td>' + esc(x.category) + '</td><td class="r">' + P.won(x.amount) + '</td>' +
          '<td><button class="btn tiny ghost" data-del="' + i + '">삭제</button></td></tr>';
      });
      h += '</table></div>';
    }
    ws.innerHTML = h + '</div>';
    document.getElementById('f-add').onclick = function () {
      var x = { type: val('f-type'), dept: val('f-dept'), category: val('f-cat'), amount: P.num(val('f-amt')) };
      var msg = document.getElementById('f-msg');
      if (!x.type || !x.dept || !x.category || !(x.amount > 0)) { msg.textContent = '네 칸을 모두 채워 주세요. 금액은 숫자로 적어요.'; return; }
      d.docs.push(x);
      renderExpense(t, ws);
      var m2 = document.getElementById('f-msg'); m2.textContent = '「' + x.type + '」(' + x.dept + ') 문서를 등록했어요.'; m2.className = 'msg good';
      document.getElementById('f-dept').value = x.dept; document.getElementById('f-cat').value = x.category; document.getElementById('f-amt').value = x.amount;
    };
    Array.prototype.forEach.call(ws.querySelectorAll('[data-del]'), function (b) {
      b.onclick = function () { d.docs.splice(Number(b.getAttribute('data-del')), 1); renderExpense(t, ws); };
    });
  }
  function val(id) { return document.getElementById(id).value; }

  // --- 공문 고치기 ---
  function renderDocfix(t, ws) {
    var d = drafts[t.id];
    ws.innerHTML = '<div class="doc"><div class="doc-head">국립○○대학교 (가상 공문 · 연습용)</div><textarea id="doc-text" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" rows="14" aria-label="공문 초안">' + esc(d.text) + '</textarea></div>' +
      '<div class="actions"><button type="button" class="btn ghost small" id="two-sp">두 칸(␣␣) 넣기</button></div>' +
      '<p class="small">팁: 띄어쓰기 두 칸이 중요한 곳이 있어요. 「붙임」 뒤, 「끝.」 앞. 커서를 둔 자리에 「두 칸 넣기」를 누르면 정확히 두 칸이 들어가요.</p>';
    var ta = document.getElementById('doc-text');
    ta.oninput = function () { d.text = ta.value; };
    document.getElementById('two-sp').onclick = function () {
      var a = ta.selectionStart, b = ta.selectionEnd;
      ta.value = ta.value.slice(0, a) + '  ' + ta.value.slice(b);
      ta.selectionStart = ta.selectionEnd = a + 2; d.text = ta.value; ta.focus();
    };
  }

  // --- 일반 입력 ---
  function renderFields(t, ws) {
    var d = drafts[t.id];
    var h = '<div class="fields">';
    t.fields.forEach(function (f) {
      h += '<div class="field" data-f="' + f.id + '"><div class="flabel">' + esc(f.label) + '</div>';
      if (f.type === 'select') h += '<select data-id="' + f.id + '" aria-label="' + esc(f.label) + '">' + opts(f.options, d[f.id], '선택') + '</select>';
      else if (f.type === 'number') h += '<input data-id="' + f.id + '" type="text" inputmode="numeric" autocomplete="off" aria-label="' + esc(f.label) + '" value="' + esc(d[f.id]) + '" placeholder="숫자만 (쉼표 가능)">';
      else if (f.type === 'text') h += '<input data-id="' + f.id + '" type="text" autocomplete="off" autocorrect="off" aria-label="' + esc(f.label) + '" value="' + esc(d[f.id]) + '" placeholder="' + esc(f.placeholder || '') + '">';
      else if (f.type === 'radio') h += f.options.map(function (o, i) {
        return '<label class="opt"><input type="radio" name="' + t.id + f.id + '" data-radio="' + f.id + '" data-v="' + i + '"' + (d[f.id] === o ? ' checked' : '') + '><span>' + esc(o) + '</span></label>';
      }).join('');
      else if (f.type === 'multi') h += f.options.map(function (o) {
        return '<label class="opt inline"><input type="checkbox" data-multi="' + f.id + '" value="' + o.v + '"' + (d[f.id].indexOf(o.v) >= 0 ? ' checked' : '') + '><span>' + esc(o.t) + '</span></label>';
      }).join('');
      else if (f.type === 'order') {
        h += '<ol class="order">' + d[f.id].map(function (iid, i) {
          var it = f.items.filter(function (x) { return x.id === iid; })[0];
          return '<li><span class="oid">' + iid + '</span><span class="otext">' + esc(it.text) + '</span><span class="obtn"><button class="btn tiny ghost" data-up="' + i + '" aria-label="위로">▲</button><button class="btn tiny ghost" data-down="' + i + '" aria-label="아래로">▼</button></span></li>';
        }).join('') + '</ol>';
      }
      h += '</div>';
    });
    ws.innerHTML = h + '</div>';
    Array.prototype.forEach.call(ws.querySelectorAll('[data-id]'), function (el) {
      var ev = el.tagName === 'SELECT' ? 'onchange' : 'oninput';
      el[ev] = function () { d[el.getAttribute('data-id')] = el.value; };
    });
    Array.prototype.forEach.call(ws.querySelectorAll('[data-radio]'), function (el) {
      el.onchange = function () { var f = fieldOf(t, el.getAttribute('data-radio')); d[f.id] = f.options[Number(el.getAttribute('data-v'))]; };
    });
    Array.prototype.forEach.call(ws.querySelectorAll('[data-multi]'), function (el) {
      el.onchange = function () {
        var id = el.getAttribute('data-multi');
        d[id] = Array.prototype.filter.call(ws.querySelectorAll('[data-multi="' + id + '"]'), function (c) { return c.checked; }).map(function (c) { return c.value; });
      };
    });
    Array.prototype.forEach.call(ws.querySelectorAll('[data-up],[data-down]'), function (b) {
      b.onclick = function () {
        var fid = b.closest('.field').getAttribute('data-f');
        var arr = d[fid];
        var i = Number(b.getAttribute('data-up') != null ? b.getAttribute('data-up') : b.getAttribute('data-down'));
        var j = b.hasAttribute('data-up') ? i - 1 : i + 1;
        if (j < 0 || j >= arr.length) return;
        var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        renderFields(t, ws);
      };
    });
  }
  function fieldOf(t, id) { return t.fields.filter(function (f) { return f.id === id; })[0]; }

  // ---------- 채점 ----------
  function submit(t) {
    var ans = JSON.parse(JSON.stringify(drafts[t.id]));
    var results = t.grade(ans);
    var sc = P.score(results);
    var prog = load();
    var p = prog[t.id] || { best: 0, attempts: 0 };
    p.attempts += 1; p.last = sc; p.best = Math.max(p.best, sc); p.date = today();
    prog[t.id] = p; save(prog);
    var passN = results.filter(function (r) { return r.pass === true; }).length;
    var scoredN = results.filter(function (r) { return !r.pending; }).length;
    var pendN = results.length - scoredN;
    var idx = P.TASKS.indexOf(t);
    var next = P.TASKS[idx + 1];
    var h = '<section class="panel result ' + (sc === 100 ? 'pass' : 'fail') + '"><div class="score"><b>' + sc + '점</b><span>' + passN + ' / ' + scoredN + ' 규칙 통과' + (pendN ? ' · 확인 필요 ' + pendN + '개(채점 안 함)' : '') + ' · 최고 ' + p.best + '점 · ' + p.attempts + '번째 시도</span></div>' +
      '<p class="cheer">' + (sc === 100 ? '완벽해요! 이 과제는 통과예요. 🎉' : (sc >= 60 ? '거의 다 왔어요. ❌ 표시만 고쳐서 다시 제출해 보세요.' : '괜찮아요, 처음엔 다 그래요. 해설을 읽고 다시 해 봐요.')) + '</p><ul class="rules">';
    results.forEach(function (r) {
      var cls = r.pending ? 'pend' : (r.pass ? 'ok' : 'no'), mk = r.pending ? '🟡' : (r.pass ? '✅' : '❌');
      h += '<li class="' + cls + '"><span class="mark">' + mk + '</span><div><b>' + esc(r.rule) + (r.pending ? ' <span class="chk">확인 필요</span>' : '') + '</b><p>' + esc(r.explain) + '</p></div></li>';
    });
    h += '</ul><div class="explain"><h3>💡 해설</h3><p>' + esc(t.explain) + '</p><p class="warn small">' + esc(P.DISCLAIMER) + '</p></div>' +
      '<div class="actions"><button class="btn ghost" id="show-sample">모범답안 보기</button>' + (next ? '<a class="btn" href="#/task/' + next.id + '">다음 과제 →</a>' : '<a class="btn" href="#/">처음으로</a>') + '</div><div id="sample"></div></section>';
    var box = document.getElementById('result');
    box.innerHTML = h;
    document.getElementById('show-sample').onclick = function () { document.getElementById('sample').innerHTML = sampleHtml(t); };
    box.scrollIntoView({ behavior: smooth(), block: 'start' });
  }

  function sampleHtml(t) {
    var s = t.sample;
    var h = '<div class="sample"><h3>모범답안</h3>';
    if (t.type === 'expense') {
      h += '<ol>' + s.docs.map(function (x) { return '<li>' + esc(x.type) + ' · ' + esc(x.dept) + (t.cfg && t.cfg.category ? ' · ' + esc(x.category) : '') + (t.cfg && t.cfg.amount ? ' · ' + P.won(x.amount) : '') + '</li>'; }).join('') + '</ol>';
      if (t.cfg && !t.cfg.category) h += '<p class="small">예산과목은 이 과제에서 채점하지 않아요.</p>';
      if (t.fields) h += fieldsSample(t, s);
    } else if (t.type === 'docfix') {
      h += '<pre>' + esc(s.text) + '</pre>';
    } else {
      h += fieldsSample(t, s);
    }
    return h + '<button class="btn small ghost" id="fill-sample">모범답안을 작업 화면에 채우기</button></div>';
  }
  function fieldsSample(t, s) {
      return '<ul>' + t.fields.map(function (f) {
        var v = s[f.id];
        if (v === undefined) return '<li><b>' + esc(f.label) + '</b>: (채점 안 함)</li>';
        if (f.type === 'multi') v = v.map(function (id) { return f.options.filter(function (o) { return o.v === id; })[0].t; }).join(', ');
        if (f.type === 'order') v = v.join(' → ');
        if (f.type === 'number') v = f.unit === '원' ? P.won(v) : v + (f.unit || '');
        return '<li><b>' + esc(f.label) + '</b>: ' + esc(String(v).replace(/\n\s*/g, ' / ')) + '</li>';
      }).join('') + '</ul>';
  }
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'fill-sample') {
      var id = (location.hash.match(/task\/(\w+)/) || [])[1];
      var t = findTask(id); if (!t) return;
      drafts[id] = JSON.parse(JSON.stringify(t.sample));
      renderWorkspace(t);
      document.getElementById('ws').scrollIntoView({ behavior: smooth() });
    }
  });

  // ---------- 길 찾기 ----------
  function route() {
    var h = location.hash || '#/';
    var m = h.match(/^#\/task\/(\w+)/);
    if (m) taskView(m[1]);
    else if (h === '#/help') help();
    else dashboard();
  }
  window.addEventListener('hashchange', route);
  var ver = document.getElementById('ver'); if (ver) ver.textContent = '(' + P.VERSION + ')';
  route();
  // 버전 확인 후 강제 갱신(캐시 무시). 원격 version.json 과 로컬이 다르면 저장본을 지우고 다시 연다.
  var APP_VERSION = 'v03r2';
  function forceRefreshIfStale() {
    return fetch('./version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (v) {
      var remote = v && (v.version || '');
      var local = null;
      try { local = localStorage.getItem('hwpractice_appver'); } catch (e) {}
      if (remote && local && remote !== local) {
        var done = Promise.resolve();
        if (window.caches) {
          done = caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) { return caches.delete(k); }));
          });
        }
        return done.then(function () {
          if (navigator.serviceWorker) {
            return navigator.serviceWorker.getRegistrations().then(function (rs) {
              return Promise.all(rs.map(function (r) { return r.update(); }));
            });
          }
        }).then(function () {
          try { localStorage.setItem('hwpractice_appver', remote); } catch (e) {}
          location.reload();
        });
      }
      if (remote) { try { localStorage.setItem('hwpractice_appver', remote); } catch (e) {} }
    }).catch(function () {});
  }
  forceRefreshIfStale();
  // 홈 화면에 추가했을 때 오프라인으로 열리게 (http/https에서만)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) { return reg.update(); }).catch(function () {});
    });
  }
})();
