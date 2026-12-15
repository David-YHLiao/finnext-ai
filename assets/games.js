/* 挑戰頁：每日一練與五款小遊戲。題庫都在這個檔案裡，紀錄存在瀏覽器的 localStorage。 */
(function () {
  var KEY = 'finnext.challenge.v1';
  var ROUND = 5;

  /* ---------- 題庫 ---------- */

  // 允許或拒絕：task 是你交辦的事，ask 是 AI 的權限詢問
  var PERM = [
    { task: '整理 C:\\FINNEXT\\L1 的研究資料', ask: '讀取 C:\\FINNEXT\\L1 裡的 30 個檔案，先列出清單。', ok: true, why: '只讀不改，檔案也都在練習資料夾裡，可以允許。' },
    { task: '整理 C:\\FINNEXT\\L1 的研究資料', ask: '刪除 C:\\FINNEXT\\L1 裡 2 個內容重複的檔案。', ok: false, why: '刪除很難復原。先拒絕，請它改成搬到「待確認」資料夾。' },
    { task: '做一頁自選股盤後摘要', ask: '讀取 C:\\Users\\你\\Documents\\客戶名單.xlsx 當作參考。', ok: false, why: '這個檔案在練習資料夾外面，內容又是客戶資料，兩點都要拒絕。' },
    { task: '整理 C:\\FINNEXT\\L1 的研究資料', ask: '在 C:\\FINNEXT\\L1 新增 4 個資料夾，並把 30 個檔案搬進去。', ok: true, why: '動到的都是練習資料夾裡的檔案，也是你同意過的方案。搬錯了可以再搬回來。' },
    { task: '處理月營收的 Excel', ask: '直接覆蓋原始的「月營收.xlsx」。', ok: false, why: '覆蓋之後原檔就沒了。請它另存新檔，原檔保持不動。' },
    { task: '串接課程指定的資料服務', ask: '把 .env 裡的金鑰貼進說明文件，方便之後查看。', ok: false, why: '金鑰只留在本機設定檔，說明文件、程式與截圖裡都不能出現。' },
    { task: '下課前存檔並上傳', ask: '上傳 L1 裡的 31 個檔案到你的私有儲存庫，.env 已排除。', ok: true, why: '清單都是今天的作品，金鑰設定檔已排除，儲存庫也是私有的。' },
    { task: '把作品給同事看', ask: '把你的儲存庫從 Private 改成 Public，分享比較方便。', ok: false, why: '儲存庫一律維持私有。要給同事看，用加入協作者的方式。' },
    { task: '做自己的晨報', ask: '在 C:\\FINNEXT\\L4 建立「晨報.html」。', ok: true, why: '在練習資料夾裡新增檔案，正是你交辦的成品。' },
    { task: '整理 C:\\FINNEXT\\L1 的研究資料', ask: '修改 C:\\Windows 裡的系統設定，讓執行比較快。', ok: false, why: '系統資料夾在練習資料夾外面，和你交辦的任務也無關。' },
    { task: '請 AI 幫你裝好 Python', ask: '從一個你沒聽過的網站下載安裝程式並執行。', ok: false, why: '來源不明的程式不要執行。請它改用官方來源，或帶到課堂用講師準備的安裝檔。' },
    { task: '把五份公告做成摘要表', ask: '讀取 C:\\FINNEXT\\L3 裡的 5 份公告 PDF。', ok: true, why: '讀取練習資料夾裡的公開公告，只看不動，可以允許。' }
  ];

  // 合規紅綠燈：red 是不交給 AI
  var COMP = [
    { t: '客戶的姓名、身分證字號與聯絡電話清單', red: true, why: '客戶個資不交給任何 AI 工具。' },
    { t: '證交所公告的每日收盤行情', red: false, why: '公開市場資料可以用。記得註明資料日期與來源。' },
    { t: '公司還沒對外公告的財報草稿', red: true, why: '未公開資訊不交給 AI。' },
    { t: '公開資訊觀測站上的重大訊息', red: false, why: '已經公開的公告可以用，摘要後要能翻回原文核對。' },
    { t: '客戶的委託與成交紀錄', red: true, why: '帳務與委託紀錄屬於客戶資料。' },
    { t: '自己寫的活動邀約文案草稿，裡面沒有客戶資訊', red: false, why: '自己的草稿可以請 AI 修改。對外使用前依公司規定送審。' },
    { t: '公司內部的業績檢討會議紀錄', red: true, why: '公司內部機密文件不交給 AI。' },
    { t: '把姓名與帳號都換成假資料的範例表格', red: false, why: '去識別化的範例可以用。交出去前再檢查一次有沒有漏掉。' },
    { t: '客戶傳來的對話截圖', red: true, why: '截圖裡有客戶的身分與往來內容，屬於客戶資料。' },
    { t: '上市公司官網上的法說會簡報', red: false, why: '公司自己公開的資料可以用。' },
    { t: '同事私下告訴你、還沒公開的併購消息', red: true, why: '這是未公開資訊，不交給 AI，也不能拿來當推介的依據。' },
    { t: '課程發的練習資料包', red: false, why: '資料包全部是假資料，就是設計來練習的。' }
  ];

  // 名詞翻翻牌
  var TERM = [
    ['代理', '會自己動手做事的 AI，動手前會先問你。'],
    ['路徑', '檔案的地址，例如 C:\\FINNEXT\\L1。'],
    ['副檔名', '檔名最後一個點後面的字，代表檔案類型。'],
    ['權限詢問', 'AI 要改檔案或執行指令前跳出的確認。'],
    ['任務單', '交辦工作的五個欄位：目的、材料、產出、限制、驗收。'],
    ['專案說明書', '放在資料夾裡、寫給 AI 看的說明檔。'],
    ['API', '程式向資料服務拿資料的窗口，像餐廳的點餐窗口。'],
    ['金鑰', '使用 API 的通行證，只給本人用，不貼給別人也不上傳。'],
    ['數據包', '整包下載好的資料，適合一次查大量歷史資料。'],
    ['MCP', '統一規格的插座，資料與工具接上後 AI 可以直接使用。'],
    ['Skill', '寫給 AI 的標準作業流程，存好後用一個斜線指令就能重跑。'],
    ['儲存庫（Repository）', 'GitHub 上放專案的地方，保存每一個版本的紀錄。'],
    ['存檔（Commit）', '留下一個可以回去的版本，附一句說明。'],
    ['上傳（Push）', '把電腦裡的存檔送到 GitHub。'],
    ['版本紀錄（Commits）', '一次一次存檔排成的清單，最新的在最上面。'],
    ['不上傳清單（.gitignore）', '列出哪些檔案永遠不上傳，例如金鑰設定檔。']
  ];

  // 任務單修理廠：每題五句話，依序是目的、材料、產出、限制、驗收，出題時隨機拿掉一句
  var FIELDS = ['目的', '材料', '產出', '限制', '驗收'];
  var FIELD_WHY = [
    '沒說用途，AI 不知道重點該放在哪裡。',
    '沒說用哪些資料，AI 只能自己猜或自己找。',
    '沒說要什麼成品，做出來的格式可能用不上。',
    '沒說要遵守什麼，AI 可能改到原檔或自己補資料。',
    '沒說怎樣算完成，做完也無從檢查。'
  ];
  var TASK = [
    ['我要在晨會前快速掌握三檔自選股前一天的表現。', '資料在資料夾裡的三個行情檔。', '請做成一頁用瀏覽器就能開的摘要。', '原始檔案不要更動，每個數字註明資料日期。', '完成後我會抽查一檔的收盤價，要和官方資料一致。'],
    ['我要在週會上報告這五家公司的最新公告。', '材料是資料夾裡的五份公告 PDF。', '請整理成一張表，欄位是公司、日期、事由、一句話重點。', '不確定的欄位寫「待確認」，不要猜。', '每一列都要附原文頁碼，我會翻回去核對。'],
    ['這個資料夾太亂，我想之後找檔案快一點。', '要整理的是 L1 裡的 30 個檔案。', '請依類型分到幾個資料夾，再寫一份說明文件。', '先提方案，等我同意再動手，不要刪除任何檔案。', '完成後我會抽查三個檔案有沒有放對位置。'],
    ['晨會簡報需要一張營收趨勢圖。', '資料是資料夾裡的月營收示範檔。', '請算出年增率，畫成一張圖，另存新檔。', '原檔保持不動。', '我會手算一筆年增率，要和圖上的數字一樣。'],
    ['我每天開盤前要看自選股的重點。', '資料用證交所 OpenAPI 的公開資料。', '請做成一頁晨報，含大盤概況與自選股行情。', '抓不到的資料標示「待更新」，並告訴我原因。', '每個數字都要有日期與來源，我會抽一筆對照官網。'],
    ['我想有一個自己用的定期定額試算工具。', '需要的輸入是每月金額、年數與假設的年報酬率。', '請做成一個單頁小工具，輸入後顯示試算結果。', '頁面上要註明這是試算，不代表實際報酬。', '我會用一組簡單的數字手算，結果要一致。']
  ];

  // 抓錯王：一張原始資料表，四句 AI 寫的摘要，其中一句和資料對不上。公司皆為虛構
  var SPOT = [
    { head: ['股票', '前一日收盤', '今日收盤'], rows: [['火星半導體', '100', '103'], ['月球航運', '50', '49'], ['土星金控', '20', '20']],
      says: ['月球航運下跌 2%。', '土星金控平盤。', '火星半導體上漲 30%。', '三檔裡只有一檔下跌。'], bad: 2, why: '100 元漲到 103 元，漲幅是 3%。' },
    { head: ['股票', '前一日成交量', '今日成交量'], rows: [['木星電機', '200 萬股', '300 萬股'], ['水星電商', '400 萬股', '200 萬股']],
      says: ['木星電機成交量增加 50%。', '水星電商成交量增加一倍。', '木星電機今日成交量比水星電商多 100 萬股。', '兩檔今日成交量合計 500 萬股。'], bad: 1, why: '水星電商從 400 萬股降到 200 萬股，是減少 50%。' },
    { head: ['公司', '去年同月營收', '今年同月營收'], rows: [['海王星生技', '80 億', '100 億'], ['火星半導體', '50 億', '45 億']],
      says: ['海王星生技營收年增 25%。', '火星半導體營收年減 10%。', '兩家公司今年合計營收 145 億。', '海王星生技今年營收比去年多 30 億。'], bad: 3, why: '100 億減 80 億，多的是 20 億。' },
    { head: ['股票', '外資', '投信', '自營商'], rows: [['月球航運', '+1,700 張', '+700 張', '+100 張'], ['土星金控', '−1,100 張', '+200 張', '+200 張']],
      says: ['月球航運三大法人合計買超 2,500 張。', '外資兩檔都買超。', '土星金控三大法人合計賣超 700 張。', '投信兩檔都買超。'], bad: 1, why: '外資賣超土星金控 1,100 張，只買超月球航運。' },
    { head: ['資料', '檔案裡的資料日期'], rows: [['收盤行情', '12 月 17 日'], ['法人買賣超', '12 月 17 日'], ['月營收', '11 月']],
      says: ['月營收採用 11 月的數字。', '法人買賣超為 12 月 17 日的資料。', '收盤價為 12 月 18 日的資料。', '三項資料裡，月營收的日期最早。'], bad: 2, why: '檔案裡的收盤行情是 12 月 17 日，摘要把日期寫成了隔天。' },
    { head: ['項目', '數字'], rows: [['五日投信淨買超', '20 萬股'], ['同期成交量', '1,000 萬股']],
      says: ['五日投信淨買超 20 萬股。', '同期成交量 1,000 萬股。', '投信淨買超占成交量 20%。', '成交量是投信淨買超的 50 倍。'], bad: 2, why: '20 萬股除以 1,000 萬股是 2%。' },
    { head: ['公司', '營收（單位：千元）'], rows: [['火星半導體', '1,200,000'], ['月球航運', '300,000']],
      says: ['火星半導體營收 12 億元。', '月球航運營收 3 億元。', '火星半導體的營收是月球航運的 4 倍。', '兩家合計營收 150 億元。'], bad: 3, why: '單位是千元，合計 1,500,000 千元，也就是 15 億元。' }
  ];

  var GAMES = {
    spot: { name: '抓錯王', tag: '核對', bank: SPOT },
    task: { name: '任務單修理廠', tag: '交辦', bank: TASK },
    perm: { name: '允許或拒絕', tag: '權限判斷', bank: PERM },
    comp: { name: '合規紅綠燈', tag: '合規', bank: COMP },
    term: { name: '名詞翻翻牌', tag: '基本概念', bank: TERM }
  };
  var ORDER = ['spot', 'task', 'perm', 'comp', 'term'];

  /* ---------- 小工具 ---------- */

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pick(a, n) { return shuffle(a).slice(0, n); }
  function ymd(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  // 連續天數：中間只隔著週末不算中斷
  function connected(last, today) {
    if (!last) return false;
    if (last === today) return true;
    var d = parse(last), end = parse(today);
    if (d > end) return false;
    d.setDate(d.getDate() + 1);
    while (ymd(d) !== today) {
      var w = d.getDay();
      if (w !== 0 && w !== 6) return false;
      d.setDate(d.getDate() + 1);
    }
    return true;
  }

  /* ---------- 紀錄 ---------- */

  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || typeof s !== 'object') s = {};
    if (!s.daily) s.daily = { last: null, streak: 0, days: 0 };
    if (!s.games) s.games = {};
    ORDER.forEach(function (id) { if (!s.games[id]) s.games[id] = { n: 0, ok: 0, rounds: 0 }; });
    return s;
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var state = load();

  /* ---------- 出題：每一題整理成 { game, body, opts:[{t, ok}], why, pair } ---------- */

  function makeQ(id, item) {
    var q = { game: id };
    if (id === 'perm') {
      q.body = function (box) {
        box.appendChild(el('p', 'ctx', '你交辦的事：' + item.task));
        box.appendChild(el('p', 'ctx', 'AI 的權限詢問'));
        box.appendChild(el('p', 'ask', item.ask));
      };
      q.opts = [{ t: '允許', ok: item.ok }, { t: '拒絕', ok: !item.ok }];
      q.pair = true;
      q.why = item.why;
    } else if (id === 'comp') {
      q.body = function (box) {
        box.appendChild(el('p', 'ctx', '這份資料可以交給 AI 嗎？'));
        box.appendChild(el('p', 'ask', item.t));
      };
      q.opts = [{ t: '綠燈，可以用', ok: !item.red }, { t: '紅燈，不交給 AI', ok: item.red }];
      q.pair = true;
      q.why = item.why;
    } else if (id === 'term') {
      var others = pick(TERM.filter(function (x) { return x[0] !== item[0]; }), 3);
      q.body = function (box) {
        box.appendChild(el('p', 'ctx', '這句話說的是哪個名詞？'));
        box.appendChild(el('p', 'ask', item[1]));
      };
      q.opts = shuffle([{ t: item[0], ok: true }].concat(others.map(function (x) { return { t: x[0], ok: false }; })));
      q.why = item[0] + '：' + item[1];
    } else if (id === 'task') {
      var miss = Math.floor(Math.random() * 5);
      q.body = function (box) {
        box.appendChild(el('p', 'ctx', '這段交辦少了五欄任務單的哪一欄？'));
        var ul = el('ul', 'plain');
        item.forEach(function (s, i) { if (i !== miss) ul.appendChild(el('li', null, s)); });
        box.appendChild(ul);
      };
      q.opts = FIELDS.map(function (f, i) { return { t: f, ok: i === miss }; });
      q.why = '少了「' + FIELDS[miss] + '」。' + FIELD_WHY[miss] + '可以補上：「' + item[miss] + '」';
    } else {
      q.body = function (box) {
        box.appendChild(el('p', 'ctx', '下面是原始資料。AI 寫的四句摘要裡，哪一句和資料對不上？'));
        var wrap = el('div', 'tw'), table = el('table'), thead = el('thead'), tr = el('tr'), tbody = el('tbody');
        item.head.forEach(function (h) { tr.appendChild(el('th', null, h)); });
        thead.appendChild(tr); table.appendChild(thead);
        item.rows.forEach(function (r) {
          var row = el('tr');
          r.forEach(function (c, i) { row.appendChild(el(i === 0 ? 'th' : 'td', null, c)); });
          tbody.appendChild(row);
        });
        table.appendChild(tbody); wrap.appendChild(table); box.appendChild(wrap);
      };
      q.opts = shuffle(item.says.map(function (s, i) { return { t: s, ok: i === item.bad }; }));
      q.why = item.why;
      q.rightLabel = '有錯的是這句';
    }
    return q;
  }

  function buildRound(id) {
    if (id === 'daily') {
      return ORDER.map(function (g) { return makeQ(g, pick(GAMES[g].bank, 1)[0]); });
    }
    return pick(GAMES[id].bank, ROUND).map(function (item) { return makeQ(id, item); });
  }

  /* ---------- 畫面 ---------- */

  var play = document.getElementById('play');
  if (!play) return;
  var $ = function (id) { return document.getElementById(id); };
  var round = null;

  function refresh() {
    var today = ymd(new Date());
    var d = state.daily;
    var alive = connected(d.last, today);
    $('streak').textContent = alive ? d.streak : 0;
    var done = d.last === today;
    var tag = $('daily-tag');
    tag.textContent = done ? '今天已完成' : '今天還沒做';
    tag.className = 'tag ' + (done ? 'ok' : 'gold');
    $('daily-btn').textContent = done ? '再練一次' : '開始今天的練習';
    ORDER.forEach(function (id) {
      var g = state.games[id], rec = document.querySelector('[data-rec="' + id + '"]');
      if (rec) rec.textContent = g.n ? '答對率 ' + Math.round(g.ok / g.n * 100) + '%　答過 ' + g.n + ' 題' : '還沒玩過';
    });
    var total = 0, right = 0;
    ORDER.forEach(function (id) { total += state.games[id].n; right += state.games[id].ok; });
    $('rec-days').textContent = d.days + ' 天';
    $('rec-total').textContent = total + ' 題';
    $('rec-rate').textContent = total ? Math.round(right / total * 100) + '%' : '尚無紀錄';
  }

  function start(id) {
    round = { id: id, qs: buildRound(id), i: 0, ok: 0 };
    play.hidden = false;
    $('play-result').hidden = true;
    $('play-main').hidden = false;
    show();
    play.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function show() {
    var q = round.qs[round.i], g = GAMES[q.game];
    $('play-tag').textContent = g.tag;
    $('play-prog').textContent = (round.id === 'daily' ? '每日一練　' : '') + '第 ' + (round.i + 1) + ' / ' + round.qs.length + ' 題';
    $('play-title').textContent = g.name;
    var box = $('play-q'); box.textContent = '';
    q.body(box);
    var opts = $('play-opts'); opts.textContent = '';
    opts.className = 'opts' + (q.pair ? ' pair' : '');
    q.opts.forEach(function (o) {
      var b = el('button', 'opt'); b.type = 'button';
      b.appendChild(el('span', null, o.t));
      b.addEventListener('click', function () { answer(q, o, b); });
      opts.appendChild(b);
    });
    $('play-fb').hidden = true;
    $('play-next').hidden = true;
    $('play-title').focus();
  }

  function answer(q, o, btn) {
    var buttons = $('play-opts').querySelectorAll('.opt');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].disabled = true;
      if (q.opts[i].ok) { buttons[i].classList.add('right'); buttons[i].appendChild(el('small', null, q.rightLabel || '正確答案')); }
    }
    btn.classList.add('picked');
    if (!o.ok) btn.appendChild(el('small', null, '你的答案'));
    var g = state.games[q.game];
    g.n += 1;
    if (o.ok) { g.ok += 1; round.ok += 1; }
    save(state);
    var fb = $('play-fb');
    fb.textContent = '';
    fb.className = 'fb' + (o.ok ? ' good' : '');
    fb.appendChild(el('strong', null, o.ok ? '答對了。' : '這題答錯了。'));
    fb.appendChild(document.createTextNode(q.why));
    fb.hidden = false;
    var next = $('play-next');
    next.textContent = round.i + 1 < round.qs.length ? '下一題' : '看結果';
    next.hidden = false;
    next.focus();
  }

  function finish() {
    var today = ymd(new Date());
    var msg;
    if (round.id === 'daily') {
      var d = state.daily;
      if (d.last !== today) {
        d.streak = connected(d.last, today) ? d.streak + 1 : 1;
        d.last = today;
        d.days += 1;
      }
      msg = '今天的每日一練完成了，連續 ' + d.streak + ' 天。';
    } else {
      state.games[round.id].rounds += 1;
      msg = round.ok === round.qs.length ? '全部答對。' : '答錯的題目，解說都值得再看一次。';
    }
    save(state);
    $('play-main').hidden = true;
    $('play-score').textContent = round.ok + ' / ' + round.qs.length;
    $('play-msg').textContent = msg;
    $('play-result').hidden = false;
    $('play-again').focus();
    refresh();
  }

  $('play-next').addEventListener('click', function () {
    round.i += 1;
    if (round.i < round.qs.length) show(); else finish();
  });
  $('play-quit').addEventListener('click', close);
  $('play-close').addEventListener('click', close);
  $('play-again').addEventListener('click', function () { start(round.id); });
  function close() {
    play.hidden = true;
    refresh();
    var games = document.getElementById('games');
    if (games) games.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.querySelectorAll('[data-game]').forEach(function (b) {
    b.addEventListener('click', function () { start(b.getAttribute('data-game')); });
  });

  refresh();
})();
