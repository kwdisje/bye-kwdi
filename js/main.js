// 해시(#Editorial 등)로 페이지를 전환하고 목차 레이어를 여닫는다.
(function () {
  var pages = Array.prototype.map.call(document.querySelectorAll('.page'), function (s) {
    return s.id.replace(/^page-/, '');
  });
  var home = pages[0];
  // 링크로 옮겨 가면 글 맨 위에서, '뒤로 가기'로 돌아오면 읽던 자리에서 시작한다
  var shownPage = null, viaLink = false, readAt = {};
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function closeAll() {
    document.querySelectorAll('.toc-layer').forEach(function (l) { l.hidden = true; });
    document.querySelectorAll('[data-menu="open"]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
  }

  function route() {
    var p = decodeURIComponent(location.hash.slice(1));
    if (pages.indexOf(p) < 0) p = home;
    closeAll();
    pages.forEach(function (x) { document.getElementById('page-' + x).hidden = (x !== p); });
    var sec = document.getElementById('page-' + p);
    document.body.style.background = sec.getAttribute('data-bg');
    var h = sec.querySelector('h1');
    var site = document.querySelector('meta[name="site-title"]').content;
    document.title = p === home ? site : (h ? h.innerText.replace(/\s+/g, ' ') + ' — ' + site : site);
    window.scrollTo(0, (!viaLink && shownPage && readAt[p]) || 0);
    shownPage = p; viaLink = false;
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      if (a.hash === (location.hash || '#' + home)) {   // 지금 보는 글을 다시 고르면 목차만 닫고 맨 위로
        e.preventDefault(); closeAll(); window.scrollTo(0, 0); return;
      }
      readAt[shownPage] = window.scrollY; viaLink = true;
      return;
    }
    var b = e.target.closest('[data-menu]');
    if (!b) return;
    var sec = b.closest('.page'), layer = sec.querySelector('.toc-layer');
    if (b.getAttribute('data-menu') === 'open') {
      layer.hidden = false; b.setAttribute('aria-expanded', 'true');
      var c = layer.querySelector('[data-menu="close"]'); if (c) c.focus();
    } else {
      closeAll(); var o = sec.querySelector('[data-menu="open"]'); if (o) o.focus();
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  window.addEventListener('hashchange', route);
  route();
})();

// 읽은 정도 막대: 글을 어디까지 읽었는지 헤더 아래 초록 선으로 보여 준다 (휴대폰에서만 보임 — style.css 의 .read-bar)
// 이전/다음 글 버튼이 화면 아래에 나타나는 때를 100%로 본다. 이 버튼이 없는 메인에는 넣지 않는다.
(function () {
  var items = [];
  document.querySelectorAll('.page').forEach(function (sec) {
    var head = sec.querySelector('.site-header'), pager = sec.querySelector('.pager');
    if (!head || !pager) return;
    var bar = document.createElement('div');
    bar.className = 'read-bar'; bar.setAttribute('aria-hidden', 'true');
    head.appendChild(bar);
    items.push({ sec: sec, bar: bar, pager: pager });
  });
  function update() {
    items.forEach(function (it) {
      if (it.sec.hidden) return;
      var end = it.pager.getBoundingClientRect().top + window.scrollY - window.innerHeight;
      var read = end > 0 ? Math.max(0, Math.min(1, window.scrollY / end)) : 1;
      it.bar.style.transform = 'scaleX(' + read + ')';
    });
  }
  var raf = 0;
  function later() { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }
  window.addEventListener('scroll', later, { passive: true });
  window.addEventListener('resize', later);
  window.addEventListener('hashchange', later);
  update();
})();

// 사진 갤러리: .gallery 안의 <img>들을 넘겨보기 UI로 바꾼다 (css/style.css 의 갤러리 설명 참고)
(function () {
  document.querySelectorAll('.gallery').forEach(function (g) {
    var imgs = Array.prototype.slice.call(g.children).filter(function (el) { return el.tagName === 'IMG'; });
    if (!imgs.length) return;
    var mode = g.classList.contains('gallery--swipe') ? 'swipe'
             : g.classList.contains('gallery--thumbs') ? 'thumbs' : 'slider';

    var stage = document.createElement('div'); stage.className = 'gallery__stage';
    var track = document.createElement('div'); track.className = 'gallery__track';
    track.tabIndex = 0;
    track.setAttribute('role', 'region');
    track.setAttribute('aria-label', '사진 ' + imgs.length + '장, 좌우로 넘겨 보기');
    imgs.forEach(function (im) { im.draggable = false; track.appendChild(im); });
    stage.appendChild(track);
    g.appendChild(stage);

    if (mode === 'swipe') {
      // 데스크톱: 마우스로 사진을 잡고 끌어서 넘긴다 (터치·트랙패드는 원래대로)
      var startX = 0, startLeft = 0, dragging = false;
      track.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        dragging = true; startX = e.clientX; startLeft = track.scrollLeft;
        });
      track.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        if (!e.buttons) { endDrag(); return; }
        if (!track.classList.contains('is-dragging')) {
          if (Math.abs(e.clientX - startX) < 5) return;   // 조금 움직인 것은 '누르기'(크게 보기)로 본다
          track.classList.add('is-dragging'); track.setPointerCapture(e.pointerId);
        }
        track.scrollLeft = startLeft - (e.clientX - startX);
      });
      function endDrag() {
        if (!dragging) return;
        dragging = false;
        if (!track.classList.contains('is-dragging')) return;
        // 놓은 자리에서 가장 가까운 사진에 맞춰 멈춘다
        var x = track.scrollLeft, best = 0, d = Infinity;
        imgs.forEach(function (im) { var o = im.offsetLeft - track.offsetLeft; if (Math.abs(o - x) < d) { d = Math.abs(o - x); best = o; } });
        track.classList.remove('is-dragging');
        track.scrollTo({ left: best, behavior: 'smooth' });
      }
      track.addEventListener('pointerup', endDrag);
      track.addEventListener('pointercancel', endDrag);
      return;
    }

    // 사진 폭이 트랙 폭과 달라도(gallery--peek) 되도록, 가운데에 가장 가까운 사진을 현재 사진으로 본다
    function offset(im) { return im.offsetLeft - track.offsetLeft - (track.clientWidth - im.offsetWidth) / 2; }
    function current() {
      var best = 0, d = Infinity;
      imgs.forEach(function (im, i) { var x = Math.abs(offset(im) - track.scrollLeft); if (x < d) { d = x; best = i; } });
      return best;
    }
    function go(n) {
      n = Math.max(0, Math.min(imgs.length - 1, n));
      track.scrollTo({ left: offset(imgs[n]) });
    }
    // gallery--peek: 옆 사진을 눌러도 그 사진으로 넘어간다
    imgs.forEach(function (im, i) { im.addEventListener('click', function () { if (i !== current()) go(i); }); });

    function btn(cls, label, text, delta) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'gallery__btn ' + cls;
      b.setAttribute('aria-label', label); b.textContent = text;
      b.addEventListener('click', function () { go(current() + delta); });
      stage.appendChild(b);
      return b;
    }
    var prev = btn('gallery__btn--prev', '이전 사진', '‹', -1);
    var next = btn('gallery__btn--next', '다음 사진', '›', 1);
    var count = document.createElement('span'); count.className = 'gallery__count';
    count.setAttribute('aria-live', 'polite');
    stage.appendChild(count);

    var thumbs = [];
    if (mode === 'thumbs') {
      var nav = document.createElement('div'); nav.className = 'gallery__thumbs';
      imgs.forEach(function (im, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.setAttribute('aria-label', (i + 1) + '번째 사진 보기');
        var t = document.createElement('img'); t.loading = 'lazy'; t.src = im.src; t.alt = '';
        b.appendChild(t);
        b.addEventListener('click', function () { go(i); });
        nav.appendChild(b); thumbs.push(b);
      });
      g.appendChild(nav);
    }

    function update() {
      var i = current();
      count.textContent = (i + 1) + ' / ' + imgs.length;
      imgs.forEach(function (im, j) { im.classList.toggle('is-current', j === i); });
      prev.hidden = i === 0;
      next.hidden = i === imgs.length - 1;
      thumbs.forEach(function (b, j) {
        b.setAttribute('aria-current', j === i ? 'true' : 'false');
        if (j === i && b.parentNode.scrollWidth > b.parentNode.clientWidth) {
          b.parentNode.scrollLeft = b.offsetLeft - (b.parentNode.clientWidth - b.offsetWidth) / 2;
        }
      });
    }
    var raf = 0;
    track.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); }
    });
    window.addEventListener('hashchange', function () { setTimeout(update, 0); });
    update();
  });
})();

// 메인 방명록 "남기는 말": 보내기·목록 모두 응답 시트에 붙인 Apps Script 웹 앱(pages/00_main.html 의 data-api)을 거친다.
// (기관망에서 docs.google.com — 구글 폼·시트 — 이 막혀 있어서, 열려 있는 script.google.com 을 쓴다)
// data-api 가 비어 있으면 예시 글을 보여 주는 임시 화면으로 동작하고, 아무것도 전송하지 않는다.
(function () {
  var gb = document.querySelector('.guestbook');
  if (!gb) return;
  var form = gb.querySelector('.guestbook__form');
  var list = document.querySelector('.guestbook__list');     // 목록은 입력 칸 아래 '남겨진 말'에 있다
  var more = document.querySelector('.guestbook__more');
  var PAGE = 12;                                             // 처음에 보여 줄 글 수 · '더 보기' 한 번에 늘어나는 수
  var shown = PAGE;
  var status = gb.querySelector('.guestbook__status');
  var submit = gb.querySelector('.guestbook__submit');
  var cfg = gb.dataset;
  var demo = !cfg.api;
  var MINE_KEY = 'yjy-guestbook-mine';
  var MINE_TTL = 24 * 60 * 60 * 1000;   // 내 글을 '방금 남긴 글'로 보여 주는 최대 시간

  var DEMO = [
    ['2026. 12. 15', '예시 이름', '[예시] 실제 방명록이 연결되면 이 자리에 동료들이 남긴 말이 보입니다.'],
    ['2026. 12. 14', '예시 이름', '[예시] 짧은 글.'],
    ['2026. 12. 13', '예시 이름', '[예시] 여러 줄로 남긴 글은\n이렇게 줄바꿈이 그대로 보입니다.\n\n빈 줄도 유지됩니다.'],
    ['2026. 12. 12', '예시 이름', '[예시] 긴 글이 들어왔을 때 칸 안에서 어떻게 보이는지 확인하기 위한 문장입니다. 글이 길어지면 자연스럽게 다음 줄로 넘어가고, 카드 높이가 글 길이에 따라 달라집니다.'],
    ['2026. 12. 11', '예시 이름', '[예시] 목록 확인용 글 1'],
    ['2026. 12. 10', '예시 이름', '[예시] 목록 확인용 글 2'],
    ['2026. 12. 9', '예시 이름', '[예시] 목록 확인용 글 3']
  ];
  // 길이가 제각각인 예시 글 (배치 확인용)
  [2, 5, 1, 3, 6, 2, 4, 1].forEach(function (len, i) {
    DEMO.push(['2026. 12. ' + (8 - Math.floor(i / 2)), '예시 이름',
      '[예시] 목록 확인용 글 ' + (i + 4) + new Array(len).join(' 길이를 다르게 하려고 덧붙인 문장입니다.')]);
  });

  // 시트에서 온 날짜 → { day: "2026. 12. 17", t: 정렬용 시각 }
  // "2026. 12. 17 …" 모양과 "Thu Dec 17 2026 11:09:26 GMT+0900 (…)" 모양(Apps Script가 날짜를 그대로 글자로 바꿀 때)을 모두 받는다
  var MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
  function stamp(s) {
    s = String(s || '');
    var m = /^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/.exec(s);
    if (m) return { day: m[1] + '. ' + +m[2] + '. ' + +m[3], t: Date.UTC(+m[1], m[2] - 1, +m[3]) };
    m = /(\w{3}) (\d{1,2}) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT([+-])(\d{2})(\d{2})/.exec(s);
    if (m && MONTHS[m[1]]) {
      var off = (m[7] === '-' ? -1 : 1) * (m[8] * 60 + +m[9]) * 60000;
      return { day: m[3] + '. ' + MONTHS[m[1]] + '. ' + +m[2],
               t: Date.UTC(+m[3], MONTHS[m[1]] - 1, +m[2], +m[4], +m[5], +m[6]) - off };
    }
    return { day: s, t: 0 };
  }
  function day(s) { return stamp(s).day; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate();
  }

  function loadMine() {
    try {
      var now = Date.now();
      return (JSON.parse(localStorage.getItem(MINE_KEY)) || []).filter(function (m) { return now - m.t < MINE_TTL; });
    } catch (e) { return []; }
  }
  function saveMine(arr) { try { localStorage.setItem(MINE_KEY, JSON.stringify(arr)); } catch (e) {} }

  function item(date, name, msg, mine) {
    var li = document.createElement('div');
    li.setAttribute('role', 'listitem');
    li.className = 'guestbook__item' + (mine ? ' guestbook__item--mine' : '');
    // 포스트잇 색: 이름+글로 정해지는 파스텔 색(새로고침해도 같은 카드는 같은 색). 색 목록은 style.css의 .note-1~6
    var h = 0, key = name + msg;
    for (var k = 0; k < key.length; k++) h = (h * 31 + key.charCodeAt(k)) >>> 0;
    li.className += ' note-' + (h % 6 + 1);
    var meta = document.createElement('div'); meta.className = 'guestbook__meta';
    var n = document.createElement('span'); n.className = 'guestbook__name'; n.textContent = name;
    var d = document.createElement('span'); d.className = 'guestbook__date'; d.textContent = date;
    meta.appendChild(n); meta.appendChild(d);
    if (mine) {
      var b = document.createElement('span'); b.className = 'guestbook__badge';
      b.textContent = demo ? '임시 화면 · 전송되지 않음' : '방금 남긴 글';
      meta.appendChild(b);
    }
    var p = document.createElement('p'); p.className = 'guestbook__msg'; p.textContent = msg;
    li.appendChild(meta); li.appendChild(p);
    return li;
  }

  var posted = [];   // 공개 목록 [날짜, 이름, 남기는 말] — 최신순
  function render() {
    // 공개 목록에 이미 올라온 내 글은 '방금 남긴 글'에서 뺀다
    var key = function (name, msg) { return name.trim() + '\u0000' + msg.trim(); };
    var seen = {};
    posted.forEach(function (r) { seen[key(r[1], r[2])] = true; });
    var mine = loadMine().filter(function (m) { return !seen[key(m.name, m.message)]; });
    saveMine(mine);

    cards = [];
    mine.slice().reverse().forEach(function (m) { cards.push(item(m.date, m.name, m.message, true)); });
    posted.slice(0, shown).forEach(function (r) { cards.push(item(day(r[0]), r[1], r[2], false)); });
    if (more) {
      var rest = posted.length - shown;
      more.hidden = rest <= 0;
      more.textContent = '더 보기 (' + Math.max(rest, 0) + ')';
    }
    layout();
  }

  // 벽돌 쌓기: 단을 나누고, 최신 글부터 차례로 '지금 가장 짧은 단' 아래에 붙인다
  // → 카드 위아래에 빈틈이 없고, 새 글은 대체로 위쪽 · 왼쪽에 온다
  var cards = [];
  function columns() {
    var w = list.clientWidth;
    return w >= 840 ? 3 : w >= 520 ? 2 : 1;
  }
  function layout() {
    list.textContent = '';
    if (!cards.length) {
      var e = document.createElement('p'); e.className = 'guestbook__empty';
      e.textContent = '아직 남겨진 말이 없어요. 첫 번째로 남겨 주세요.';
      list.appendChild(e);
      return;
    }
    var cols = [];
    for (var c = 0, n = columns(); c < n; c++) {
      var col = document.createElement('div'); col.className = 'guestbook__col';
      list.appendChild(col); cols.push({ el: col, count: 0 });
    }
    cards.forEach(function (card) {
      var best = cols[0];
      cols.forEach(function (col) {
        var h = col.el.offsetHeight, bh = best.el.offsetHeight;
        if (h < bh || (h === bh && col.count < best.count)) best = col;   // 높이가 같으면(숨겨진 상태 등) 개수로
      });
      best.el.appendChild(card); best.count++;
    });
  }
  var resizeTimer = 0, lastWidth = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (list.clientWidth && list.clientWidth !== lastWidth) { lastWidth = list.clientWidth; layout(); }
    }, 150);
  });

  function load() {
    if (demo) { posted = DEMO; render(); return; }
    // 응답: { ok: true, entries: [[날짜, 이름, 남기는 말], …] } — 숨김 안 된 글만, 최신순
    fetch(cfg.api, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) throw new Error('bad response');
        posted = (data.entries || []).filter(function (r) {
          return r && r.length >= 3 && String(r[1]).trim() && String(r[2]).trim();
        }).map(function (r, i) {
          var st = stamp(r[0]);
          return { row: [st.day, String(r[1]), String(r[2])], t: st.t, i: i };
        }).sort(function (a, b) { return (b.t - a.t) || (a.i - b.i); })   // 최신순 (시각이 같으면 받은 순서대로)
          .map(function (x) { return x.row; });
        render();
      })
      .catch(function () {
        posted = []; render();
        var e = list.querySelector('.guestbook__empty');
        if (e) e.textContent = '목록을 불러오지 못했어요. 잠시 후 다시 열어 주세요.';
      });
  }

  function say(text, isError) {
    status.textContent = text;
    status.classList.toggle('is-error', !!isError);
  }
  function fallback() {
    if (!cfg.formUrl) return;
    status.appendChild(document.createTextNode(' '));
    var a = document.createElement('a');
    a.href = cfg.formUrl; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = '폼으로 직접 남기기';
    status.appendChild(a);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name.value.trim();
    var message = form.elements.message.value.trim();
    if (!name) { say('이름을 적어 주세요.', true); form.elements.name.focus(); return; }
    if (!message) { say('남기는 말을 적어 주세요.', true); form.elements.message.focus(); return; }

    function done() {
      var mine = loadMine();
      mine.push({ name: name, message: message, date: today(), t: Date.now() });
      saveMine(mine);
      form.elements.message.value = '';
      render();
      say(demo ? '[임시 화면] 실제로 전송되지는 않았어요.' : '남겨 주셔서 고맙습니다.');
    }

    if (form.elements.website.value) { done(); return; }   // 봇: 보낸 척만 한다
    if (demo) { done(); return; }

    submit.disabled = true;
    say('보내는 중…');
    // text/plain 으로 보내야 브라우저의 사전 확인(preflight) 없이 Apps Script 로 바로 간다
    fetch(cfg.api, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ name: name, message: message })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) throw new Error('not saved');
        done();
        load();   // 바로 공개 목록을 다시 읽는다 (올라온 내 글은 '방금 남긴 글'에서 빠진다)
      })
      .catch(function () { say('보내지 못했어요. 잠시 후 다시 시도해 주세요.', true); fallback(); })
      .then(function () { submit.disabled = false; });
  });

  if (more) more.addEventListener('click', function () { shown += PAGE; render(); });

  load();
  // 메인으로 돌아올 때마다 새 글을 다시 불러온다 (다른 글에서 처음 열었을 때의 배치도 이때 바로잡힌다)
  var page = gb.closest('.page');
  window.addEventListener('hashchange', function () {
    if (!page.hidden) load();   // 페이지 전환(route)이 먼저 실행된 뒤라 hidden 이 최신 상태다
  });
})();

// 사진 크게 보기: 사진을 누르면 화면 가득 열린다. 같은 글의 사진끼리 넘겨 볼 수 있다.
// 휴대폰 — 두 손가락/두 번 누르기: 확대, 밀기: 이전·다음, 아래로 밀기·뒤로 가기: 닫기
// 데스크톱 — 누르기·휠: 확대, 끌기: 옮기기, ←→: 이전·다음, Esc: 닫기
(function () {
  var dlg = document.createElement('dialog');
  if (!dlg.showModal) return;   // 오래된 브라우저에서는 사진만 그대로 보인다
  dlg.className = 'viewer';
  dlg.setAttribute('aria-label', '사진 크게 보기');
  var stage = document.createElement('div'); stage.className = 'viewer__stage';
  var img = document.createElement('img'); img.className = 'viewer__img'; img.draggable = false;
  stage.appendChild(img); dlg.appendChild(stage);
  function button(cls, label, text, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'viewer__btn viewer__btn--' + cls;
    b.setAttribute('aria-label', label); b.textContent = text;
    b.addEventListener('click', fn);
    dlg.appendChild(b);
    return b;
  }
  button('close', '닫기', '✕', function () { close(); });
  var prev = button('prev', '이전 사진', '‹', function () { show(at - 1); });
  var next = button('next', '다음 사진', '›', function () { show(at + 1); });
  var count = document.createElement('span'); count.className = 'viewer__count';
  count.setAttribute('aria-live', 'polite');
  dlg.appendChild(count);
  document.body.appendChild(dlg);

  var group = [], at = 0, opener = null, openedAt = 0, pushed = false;
  var MAX = 5, s = 1, x = 0, y = 0;   // 확대 배율 · 옮긴 거리(px, 화면 가운데 기준)

  function apply(smooth) {
    var mx = Math.max(0, (img.offsetWidth * s - stage.clientWidth) / 2);
    var my = Math.max(0, (img.offsetHeight * s - stage.clientHeight) / 2);
    x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
    img.classList.toggle('is-smooth', !!smooth);
    img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    stage.classList.toggle('is-zoomed', s > 1);
  }
  function reset(smooth) { s = 1; x = y = 0; apply(smooth); }
  // 화면의 (cx, cy) 지점을 붙잡은 채 배율을 바꾼다
  function zoomAt(scale, cx, cy, smooth) {
    scale = Math.max(1, Math.min(MAX, scale));
    var px = cx - stage.clientWidth / 2, py = cy - stage.clientHeight / 2;
    x = px - (px - x) * scale / s; y = py - (py - y) * scale / s; s = scale;
    apply(smooth);
  }

  function show(n) {
    if (n < 0 || n >= group.length) { reset(true); return; }
    at = n;
    reset(false);
    img.src = group[at].src; img.alt = group[at].alt;
    var many = group.length > 1;
    // 끝에서 버튼이 사라지며 초점을 잃지 않도록 먼저 옮긴다
    if (many && at === 0 && document.activeElement === prev) { next.hidden = false; next.focus(); }
    if (many && at === group.length - 1 && document.activeElement === next) { prev.hidden = false; prev.focus(); }
    prev.hidden = at === 0; next.hidden = at === group.length - 1;
    count.hidden = !many; count.textContent = (at + 1) + ' / ' + group.length;
    [at - 1, at + 1].forEach(function (i) { if (group[i]) new Image().src = group[i].src; });   // 앞뒤 사진 미리 받기
  }
  function open(im) {
    opener = im;
    group = Array.prototype.slice.call(im.closest('.page').querySelectorAll('.is-zoomable'));
    openedAt = Date.now();
    document.documentElement.style.overflow = 'hidden';
    dlg.showModal();
    show(group.indexOf(im));
    // 휴대폰의 '뒤로 가기'가 글을 떠나지 않고 사진만 닫게 한다
    try { history.pushState({ viewer: true }, ''); pushed = true; } catch (e) { pushed = false; }
  }
  function hide() {
    if (!dlg.open) return;
    dlg.close();
    document.documentElement.style.overflow = '';
    pointers = {}; img.removeAttribute('src');
    if (opener) opener.focus({ preventScroll: true });
  }
  function close() {
    if (!dlg.open) return;
    hide();
    if (pushed) { pushed = false; history.back(); }
  }
  window.addEventListener('popstate', function () { pushed = false; hide(); });
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  dlg.addEventListener('close', function () { document.documentElement.style.overflow = ''; });
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
  });
  img.addEventListener('load', function () { apply(false); });
  window.addEventListener('resize', function () { if (dlg.open) reset(false); });

  // 손가락·마우스 움직임
  var pointers = {}, start = null, moved = false, type = '', lastTap = null;
  function list() { return Object.keys(pointers).map(function (k) { return pointers[k]; }); }
  function begin() {
    var p = list();
    start = p.length === 2
      ? { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, s: s, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2 }
      : p.length === 1 ? { px: p[0].x, py: p[0].y, x: x, y: y } : null;
  }
  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!list().length) { moved = false; type = e.pointerType; }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (list().length > 1) moved = true;
    stage.setPointerCapture(e.pointerId);
    begin();
  });
  stage.addEventListener('pointermove', function (e) {
    var p = pointers[e.pointerId];
    if (!p || !start) return;
    p.x = e.clientX; p.y = e.clientY;
    if (start.d) {
      var q = list(), mx = (q[0].x + q[1].x) / 2, my = (q[0].y + q[1].y) / 2;
      x += mx - start.mx; y += my - start.my; start.mx = mx; start.my = my;
      zoomAt(start.s * Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y) / start.d, mx, my);
      return;
    }
    var dx = e.clientX - start.px, dy = e.clientY - start.py;
    if (!moved && Math.hypot(dx, dy) < 8) return;
    moved = true;
    if (s > 1) { x = start.x + dx; y = start.y + dy; apply(false); }
    else if (type !== 'mouse') {   // 확대 전: 손가락을 따라 살짝 움직인다
      img.classList.remove('is-smooth');
      img.style.transform = Math.abs(dx) > Math.abs(dy) ? 'translateX(' + dx + 'px)' : 'translateY(' + Math.max(0, dy) + 'px)';
    }
  });
  function end(e) {
    if (!pointers[e.pointerId]) return;
    var from = start;
    delete pointers[e.pointerId];
    begin();
    if (list().length) return;
    if (!moved || s > 1 || type === 'mouse') return;
    if (!from || from.d || e.type === 'pointercancel') { reset(true); return; }
    var dx = e.clientX - from.px, dy = e.clientY - from.py;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(at + (dx < 0 ? 1 : -1));
    else if (dy > 90 && dy > Math.abs(dx)) close();
    else reset(true);
  }
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('click', function (e) {
    if (moved || Date.now() - openedAt < 350) return;
    var r = img.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { close(); return; }
    if (type !== 'mouse') {   // 터치는 두 번 눌러야 확대
      var now = Date.now(), twice = lastTap && now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40;
      lastTap = twice ? null : { t: now, x: e.clientX, y: e.clientY };
      if (!twice) return;
    }
    if (s > 1) reset(true); else zoomAt(2.5, e.clientX, e.clientY, true);
  });
  stage.addEventListener('wheel', function (e) {
    e.preventDefault();
    zoomAt(s * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.002)), e.clientX, e.clientY);
  }, { passive: false });

  // 사진마다 연결 (갤러리 썸네일은 제외)
  document.querySelectorAll('.page').forEach(function (page) {
    var imgs = page.querySelectorAll('img:not(.gallery__thumbs img)');
    imgs.forEach(function (im) {
      im.classList.add('is-zoomable');
      im.tabIndex = 0;
      im.setAttribute('role', 'button');
      im.setAttribute('aria-label', '사진 크게 보기: ' + im.alt);
      im.addEventListener('click', function () {
        // 양옆이 걸쳐 보이는 갤러리에서 옆 사진은 '그 사진으로 넘기기'가 먼저다
        if (im.closest('.gallery--peek') && !im.classList.contains('is-current')) return;
        open(im);
      });
      im.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(im); }
      });
    });
    // 첫 사진 아래에 한 번만 안내한다
    var fig = imgs.length && imgs[0].closest('figure');
    if (fig) {
      var hint = document.createElement('div'); hint.className = 'zoom-hint';
      hint.textContent = (page.querySelector('.cover') ? '그림을' : '사진을') + ' 누르면 크게 볼 수 있어요.';
      fig.appendChild(hint);
    }
  });
})();
