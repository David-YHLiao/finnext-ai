(function () {
  var body = document.body;
  var base = body.getAttribute('data-base') || '';
  var page = body.getAttribute('data-page') || '';
  var NAV = [
    ['home', '首頁', ''],
    ['course', '課程', 'course.html'],
    ['daily', 'AI 日報與週報', 'daily/'],
    ['resources', '資源庫', 'resources.html'],
    ['handbook', '實務手冊', 'handbook.html'],
    ['challenge', '挑戰', 'challenge.html']
  ];
  var nav = document.getElementById('nav');
  if (nav) {
    var h = '<div class="nav-in"><a class="brand" href="' + (base || './') + '">FINNE<b>X</b>T<small>AI 學院</small></a><nav class="links" id="links" aria-label="主選單">';
    NAV.forEach(function (n) {
      h += '<a href="' + ((base + n[2]) || './') + '"' + (n[0] === page ? ' aria-current="page"' : '') + '>' + n[1] + '</a>';
    });
    h += '</nav><a class="btn gold sm" href="' + base + 'lesson-0.html">課前準備</a><button id="menu" type="button" aria-expanded="false" aria-controls="links">選單</button></div>';
    nav.innerHTML = h;
    var menu = document.getElementById('menu');
    var links = document.getElementById('links');
    menu.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = links.classList.toggle('open');
      menu.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (links.classList.contains('open') && !links.contains(e.target)) {
        links.classList.remove('open');
        menu.setAttribute('aria-expanded', 'false');
      }
    });
  }
  // 實務手冊的關鍵字搜尋：只顯示內容含關鍵字的項目，整章都沒有符合時把那一章收起來
  var q = document.getElementById('hb-q');
  if (q) {
    var items = [].slice.call(document.querySelectorAll('[data-item]'));
    var chapters = [].slice.call(document.querySelectorAll('[data-chapter]'));
    var count = document.getElementById('hb-count');
    var empty = document.getElementById('hb-empty');
    var terms = document.getElementById('terms');
    q.addEventListener('input', function () {
      var k = q.value.trim().toLowerCase(), n = 0;
      items.forEach(function (it) {
        var hit = !k || it.textContent.toLowerCase().indexOf(k) >= 0;
        it.hidden = !hit;
        if (hit) n++;
      });
      chapters.forEach(function (c) { c.hidden = !c.querySelector('[data-item]:not([hidden])'); });
      if (terms) terms.hidden = !!k;
      if (count) count.textContent = k ? '符合「' + q.value.trim() + '」的有 ' + n + ' 則。' : '共 ' + items.length + ' 則。';
      if (empty) empty.hidden = n > 0;
    });
  }
  function fallbackCopy(text) {
    var a = document.createElement('textarea');
    a.value = text;
    document.body.appendChild(a);
    a.select();
    try { document.execCommand('copy'); } catch (err) {}
    document.body.removeChild(a);
  }
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.getElementById(btn.getAttribute('data-copy'));
      if (!el) return;
      var text = el.innerText.trim();
      var label = btn.textContent;
      var done = function () {
        btn.textContent = '已複製';
        setTimeout(function () { btn.textContent = label; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      } else {
        fallbackCopy(text);
        done();
      }
    });
  });
})();
