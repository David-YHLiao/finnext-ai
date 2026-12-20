/* 登入後的功能：登入與首次註冊、登入後首頁、作品牆、通知中心。
   資料都經過 api 這一層讀寫，後端是 Supabase。assets/config.js 沒有填連線設定時，這個檔案什麼都不做。 */
(function () {
  var cfg = window.FINNEXT_CONFIG || {};
  var body = document.body;
  var base = body.getAttribute('data-base') || '';
  var page = body.getAttribute('data-page') || '';
  var configured = !!(cfg.url && cfg.key) || !!window.__finnextApi;
  // 需要登入才能看的頁面。公開首頁 index.html 的代號是 home，登入後首頁 home.html 的代號是 me，兩個不能混用
  var MEMBER_PAGE = { me: 1, works: 1, notices: 1, daily: 1, slides: 1 };
  var PATHS = { me: 'home.html', works: 'works.html', notices: 'notices.html', daily: 'daily/', slides: 'slides.html' };
  var KIND = { system: ['公', '系統公告'], course: ['課', '課程提醒'], work: ['作', '作品互動'], community: ['社', '社群'], badge: ['成', '成就'], message: ['信', '站內信'], daily: ['報', '晨報'] };
  var LESSONS = [
    { n: 1, title: '從聊天到交辦，完成第一個任務', date: '2026-12-18', when: '12 月 18 日（五）15:00 到 17:00' },
    { n: 2, title: '把話說清楚，學會驗收', date: '2026-12-28', when: '12 月 28 日（一）15:00 到 17:00' },
    { n: 3, title: '讓 AI 處理 Excel、PDF 與簡報', date: '2027-01-08', when: '1 月 8 日（五）15:00 到 17:00' },
    { n: 4, title: '連上公開資料，做出自己的晨報', date: '2027-01-15', when: '1 月 15 日（五）15:00 到 17:00' },
    { n: 5, title: '串接 API 與數據包', date: '2027-01-22', when: '1 月 22 日（五）15:00 到 17:00' },
    { n: 6, title: '結業發表，用 AI 解決工作上的一件事', date: '2027-01-29', when: '1 月 29 日（五）15:00 到 17:00' },
    { n: 7, title: 'Skill 與 MCP，把做法和工具接起來' }, { n: 8, title: 'GitHub 進階，回到上一版、和同事交換' }
  ];

  /* ---------- 小工具 ---------- */

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function show(id, on) { var e = $(id); if (e) e.hidden = !on; }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function when(iso) {
    var d = new Date(iso), diff = (Date.now() - d.getTime()) / 60000;
    if (diff < 1) return '剛剛';
    if (diff < 60) return Math.floor(diff) + ' 分鐘前';
    if (diff < 1440) return Math.floor(diff / 60) + ' 小時前';
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }
  function fail(box, err) {
    var e = typeof box === 'string' ? $(box) : box;
    if (!e) return;
    e.textContent = (err && err.message) ? err.message : '操作沒有成功，請再試一次。';
    e.hidden = false;
  }
  // 登入後要回到哪一頁：只接受站內的相對路徑
  function safeNext(n) {
    n = n || '';
    return /^[a-z0-9._\/-]*(#[\w-]*)?$/i.test(n) && n.charAt(0) !== '/' && n.indexOf('//') < 0 && n.indexOf('..') < 0 ? n : '';
  }
  function herePath() { return (base ? 'daily/' : (location.pathname.split('/').pop() || '')) + location.hash; }
  function toLogin(next) {
    try { sessionStorage.setItem('finnext.next', safeNext(next)); } catch (e) {}
    location.replace(base + 'login.html');
  }
  function takeNext() {
    var n = '';
    try { n = sessionStorage.getItem('finnext.next') || ''; sessionStorage.removeItem('finnext.next'); } catch (e) {}
    return safeNext(n);
  }
  function safeLink(link) { return /^[a-z0-9._-]+\.html(#[\w-]*)?$/i.test(link || '') ? base + link : ''; }

  /* ---------- 資料存取 ---------- */

  function loadLib() {
    return new Promise(function (resolve, reject) {
      if (window.supabase && window.supabase.createClient) return resolve();
      var s = document.createElement('script');
      s.src = cfg.lib.src;
      s.integrity = cfg.lib.integrity;
      s.crossOrigin = 'anonymous';
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('登入功能載入失敗，請重新整理頁面，或換一個網路再試。')); };
      document.head.appendChild(s);
    });
  }

  function makeApi(sb) {
    var uid = null, names = null;
    function must(r) { if (r.error) throw new Error(r.error.message || '操作沒有成功'); return r.data; }
    function people() {
      if (names) return Promise.resolve(names);
      return sb.from('profiles').select('id,nickname,branch').then(must).then(function (rows) {
        names = {}; rows.forEach(function (p) { names[p.id] = p; }); return names;
      });
    }
    return {
      session: function () {
        return sb.auth.getSession().then(function (r) {
          var s = r.data && r.data.session;
          uid = s ? s.user.id : null;
          return s ? { id: uid } : null;
        });
      },
      signIn: function (redirect) { return sb.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: redirect } }).then(must); },
      // 只登出這一台裝置。預設會把同一個帳號在其他裝置的登入也一起登出
      signOut: function () { return sb.auth.signOut({ scope: 'local' }); },
      profile: function () { return sb.from('profiles').select('*').eq('id', uid).maybeSingle().then(must); },
      // 課堂報到。後端還沒更新時，這些呼叫會失敗，畫面上的報到區塊就不顯示
      checkinOpen: function () { return sb.rpc('checkin_open').then(must); },
      checkIn: function (code) { return sb.rpc('check_in', { p_code: code }).then(must); },
      myCheckins: function () { return sb.from('checkins').select('lesson,created_at').eq('user_id', uid).order('lesson').then(must); },
      checkinSessions: function () { return sb.from('checkin_sessions').select('lesson,code,is_open,opened_at').then(must); },
      allCheckins: function () { return sb.from('checkins').select('user_id,lesson,by_admin,created_at').then(must); },
      openCheckin: function (lesson) { return sb.rpc('open_checkin', { p_lesson: lesson }).then(must); },
      closeCheckin: function () { return sb.rpc('close_checkin').then(must); },
      setCheckin: function (user, lesson, on) { return sb.rpc('set_checkin', { p_user: user, p_lesson: lesson, p_on: on }).then(must); },
      // 課堂回饋。全班的回饋只能透過函式讀，匿名的不會帶出姓名
      myFeedback: function () { return sb.from('feedback').select('lesson,score,pace,good,improve,anonymous').eq('user_id', uid).then(must); },
      sendFeedback: function (f) {
        return sb.rpc('send_feedback', { p_lesson: f.lesson, p_score: f.score, p_pace: f.pace, p_good: f.good, p_improve: f.improve, p_anonymous: f.anonymous }).then(must);
      },
      allFeedback: function () { return sb.rpc('all_feedback').then(must); },
      members: function () {
        return sb.from('profiles').select('id,nickname,branch,role,disabled,created_at').order('created_at', { ascending: false }).then(must);
      },
      register: function (nickname, branch, invite) {
        return sb.rpc('register_profile', { p_nickname: nickname, p_branch: branch, p_invite: invite }).then(must);
      },
      works: function () {
        return Promise.all([
          sb.from('works').select('*').order('created_at', { ascending: false }).then(must),
          people(),
          sb.from('likes').select('work,user_id').then(must),
          sb.from('comments').select('work').then(must)
        ]).then(function (r) {
          var likes = {}, mine = {}, cmts = {};
          r[2].forEach(function (l) { likes[l.work] = (likes[l.work] || 0) + 1; if (l.user_id === uid) mine[l.work] = true; });
          r[3].forEach(function (c) { cmts[c.work] = (cmts[c.work] || 0) + 1; });
          return r[0].map(function (w) {
            var p = r[1][w.author] || {};
            w.author_name = p.nickname || '同學'; w.author_branch = p.branch || '';
            w.likes = likes[w.id] || 0; w.liked = !!mine[w.id]; w.comments = cmts[w.id] || 0; w.mine = w.author === uid;
            return w;
          });
        });
      },
      addWork: function (f, file) {
        var up = Promise.resolve(null);
        if (file) {
          var ext = file.type === 'image/png' ? '.png' : '.jpg';
          var path = uid + '/' + Date.now() + ext;
          up = sb.storage.from('works').upload(path, file, { contentType: file.type }).then(must).then(function () { return path; });
        }
        return up.then(function (path) {
          return sb.from('works').insert({ lesson: f.lesson, title: f.title, description: f.description, prompt: f.prompt, repo: f.repo, image_path: path }).then(must);
        });
      },
      deleteWork: function (id, imagePath) {
        return sb.from('works').delete().eq('id', id).then(must).then(function () {
          // 截圖一併刪掉；刪不掉不影響作品已經刪除的結果
          if (imagePath) return sb.storage.from('works').remove([imagePath]).then(function () {}, function () {});
        });
      },
      like: function (work, on) {
        return on ? sb.from('likes').insert({ work: work }).then(must)
                  : sb.from('likes').delete().eq('work', work).eq('user_id', uid).then(must);
      },
      comments: function (work) {
        return Promise.all([sb.from('comments').select('*').eq('work', work).order('created_at').then(must), people()]).then(function (r) {
          return r[0].map(function (c) { c.author_name = (r[1][c.author] || {}).nickname || '同學'; return c; });
        });
      },
      addComment: function (work, text) { return sb.from('comments').insert({ work: work, body: text }).then(must); },
      imageUrl: function (path) {
        return sb.storage.from('works').createSignedUrl(path, 3600).then(must).then(function (d) { return d.signedUrl; });
      },
      packUrl: function (name) {
        return sb.storage.from('packs').createSignedUrl(name, 120, { download: name }).then(must).then(function (d) { return d.signedUrl; });
      },
      // 網頁版簡報，直接讀內容顯示在 slides.html
      slides: function (n) { return sb.storage.from('packs').download('finnext-l' + n + '-slides.html').then(must).then(function (b) { return b.text(); }); },
      packs: function () { return sb.storage.from('packs').list('', { sortBy: { column: 'name', order: 'asc' } }).then(must); },
      uploadPack: function (file) {
        return sb.storage.from('packs').upload(file.name, file, { upsert: true, contentType: file.type || 'application/zip' }).then(must);
      },
      setFeatured: function (id, on) { return sb.rpc('set_featured', { p_work: id, p_on: on }).then(must); },
      setHidden: function (id, on) { return sb.rpc('set_hidden', { p_work: id, p_on: on }).then(must); },
      announcements: function (n) { return sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(n).then(must); },
      addAnnouncement: function (title, text) { return sb.from('announcements').insert({ title: title, body: text }).then(must); },
      notifications: function () { return sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(50).then(must); },
      unread: function () {
        return sb.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false).then(function (r) {
          if (r.error) throw new Error(r.error.message); return r.count || 0;
        });
      },
      markRead: function (id) {
        var q = sb.from('notifications').update({ read: true }).eq('read', false);
        if (id) q = q.eq('id', id);
        return q.then(must);
      }
    };
  }

  function getApi() {
    if (window.__finnextApi) return Promise.resolve(window.__finnextApi);
    return loadLib().then(function () { return makeApi(window.supabase.createClient(cfg.url, cfg.key)); });
  }
  function hasStoredSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^sb-.*-auth-token$/.test(k)) return true;
      }
    } catch (e) {}
    return !!window.__finnextApi;
  }

  /* ---------- 導覽列 ---------- */

  function addLink(links, text, href, cls, before) {
    var a = el('a', cls, text); a.href = base + href;
    if (before) links.insertBefore(a, before); else links.appendChild(a);
    return a;
  }
  function decorateNav(profile, unread, api) {
    var links = $('links'), cta = document.querySelector('.nav .btn.sm');
    if (!links || !cta || document.querySelector('.nav-tools')) return;
    var tools = el('div', 'nav-tools');
    if (profile) {
      var challenge = links.querySelector('a[href$="challenge.html"]');
      var w = addLink(links, '作品牆', 'works.html', '', challenge);
      if (page === 'works') w.setAttribute('aria-current', 'page');
      addLink(links, '通知' + (unread ? '（' + unread + ' 則未讀）' : ''), 'notices.html', 'only-m');
      addLink(links, '我的首頁', 'home.html', 'only-m');
      var bell = el('a', 'bell' + (page === 'notices' ? ' on' : '')); bell.href = base + 'notices.html';
      bell.setAttribute('aria-label', '通知' + (unread ? '，' + unread + ' 則未讀' : ''));
      bell.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
      if (unread) bell.appendChild(el('i', null, unread > 9 ? '9+' : String(unread)));
      var signOut = function (ev) {
        if (ev) ev.preventDefault();
        api.signOut().then(function () { location.replace(base || './'); });
      };
      var outM = addLink(links, '登出', 'login.html', 'only-m');
      outM.addEventListener('click', signOut);
      var wrap = el('div', 'me-wrap');
      var me = el('button', 'me'); me.type = 'button';
      me.setAttribute('aria-haspopup', 'true'); me.setAttribute('aria-expanded', 'false'); me.setAttribute('aria-controls', 'me-menu');
      me.appendChild(el('span', 'ava', (profile.nickname || '我').slice(0, 1)));
      me.appendChild(el('span', null, profile.nickname));
      var menu = el('div', 'me-menu'); menu.id = 'me-menu'; menu.hidden = true;
      var m1 = el('a', null, '我的首頁'); m1.href = base + 'home.html';
      var m2 = el('a', null, '通知中心'); m2.href = base + 'notices.html';
      var m3 = el('button', null, '登出'); m3.type = 'button'; m3.addEventListener('click', signOut);
      menu.appendChild(m1); menu.appendChild(m2); menu.appendChild(m3);
      var setOpen = function (on) { menu.hidden = !on; me.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      me.addEventListener('click', function (ev) { ev.stopPropagation(); setOpen(menu.hidden); });
      document.addEventListener('click', function (ev) { if (!wrap.contains(ev.target)) setOpen(false); });
      document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !menu.hidden) { setOpen(false); me.focus(); } });
      wrap.appendChild(me); wrap.appendChild(menu);
      tools.appendChild(bell); tools.appendChild(wrap);
    } else {
      var login = el('a', 'btn gold sm', '登入'); login.href = base + 'login.html';
      tools.appendChild(login);
      addLink(links, '登入', 'login.html', 'only-m');
    }
    cta.parentNode.replaceChild(tools, cta);
  }

  /* ---------- 登入與首次註冊 ---------- */

  function pageLogin(api) {
    var states = ['st-busy', 'st-in', 'st-reg', 'st-disabled'];
    function to(id) { states.forEach(function (s) { show(s, s === id); }); }
    var q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ''));
    var oauthErr = q.get('error_description') || h.get('error_description');
    var oauthCode = q.get('error_code') || h.get('error_code');
    if (oauthErr || oauthCode) history.replaceState(null, '', location.pathname);
    function route() {
      return api.session().then(function (s) {
        if (!s) {
          to('st-in');
          if (oauthCode === 'bad_oauth_state') fail('in-err', new Error('登入的時效過了。請再按一次「用 GitHub 登入」，跳到 GitHub 後盡快按同意。'));
          else if (oauthErr) fail('in-err', new Error('GitHub 登入沒有完成：' + oauthErr));
          return;
        }
        return api.profile().then(function (p) {
          if (!p) { to('st-reg'); $('reg-nick').focus(); return; }
          if (p.disabled) { to('st-disabled'); return; }
          location.replace(base + (takeNext() || 'home.html'));
        });
      });
    }
    $('in-btn').addEventListener('click', function () {
      show('in-err', false);
      api.signIn(location.origin + location.pathname).catch(function (e) { fail('in-err', e); });
    });
    $('reg-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      show('reg-err', false);
      var nick = $('reg-nick').value.trim(), branch = $('reg-branch').value.trim(), invite = $('reg-invite').value.trim();
      if (!nick || !branch || !invite) return fail('reg-err', new Error('三個欄位都要填。'));
      if (!$('reg-agree').checked) return fail('reg-err', new Error('請先勾選同意，才能完成註冊。'));
      $('reg-btn').disabled = true;
      api.register(nick, branch, invite).then(function () { location.replace(base + (takeNext() || 'home.html')); })
        .catch(function (e) { $('reg-btn').disabled = false; fail('reg-err', e); });
    });
    var out = function () { api.signOut().then(function () { location.replace(base + 'login.html'); }); };
    $('reg-out').addEventListener('click', out);
    $('dis-out').addEventListener('click', out);
    return route();
  }

  /* ---------- 登入後首頁 ---------- */

  function pageHome(api, me) {
    $('hi').textContent = me.nickname + '，歡迎回來';
    var today = ymd(new Date());
    var next = LESSONS.filter(function (l) { return l.date && l.date >= today; })[0];
    var cur = next || LESSONS.filter(function (l) { return l.date; }).pop();
    $('now-tag').textContent = (next ? '下一堂課' : '最近一堂課') + '　·　第 ' + cur.n + ' 堂';
    $('now-title').textContent = cur.title;
    $('now-when').textContent = cur.when;
    $('now-link').href = base + 'lesson-' + cur.n + '.html';
    var streak = 0;
    try { var st = JSON.parse(localStorage.getItem('finnext.challenge.v1')); streak = (st && st.daily && st.daily.last === today) ? st.daily.streak : 0; } catch (e) {}
    $('daily-state').textContent = streak ? '今天已完成，連續 ' + streak + ' 天。' : '今天還沒練。五題，約兩分鐘。';

    function loadAnn() {
      return api.announcements(5).then(function (rows) {
        var ul = $('ann'); ul.textContent = '';
        if (!rows.length) { ul.appendChild(el('li', null, '目前沒有公告。')); return; }
        rows.forEach(function (a) {
          var li = el('li'), d = new Date(a.created_at), t = el('time', null, (d.getMonth() + 1) + '/' + d.getDate());
          var box = el('div'); box.appendChild(el('strong', null, a.title));
          if (a.body) box.appendChild(el('p', 'small muted', a.body));
          li.appendChild(t); li.appendChild(box); ul.appendChild(li);
        });
      });
    }
    if (me.role === 'admin') {
      show('ann-form', true);
      $('ann-form').addEventListener('submit', function (ev) {
        ev.preventDefault(); show('ann-err', false);
        var t = $('ann-title').value.trim(), b = $('ann-body').value.trim();
        if (!t) return fail('ann-err', new Error('公告要有標題。'));
        api.addAnnouncement(t, b).then(function () { $('ann-title').value = ''; $('ann-body').value = ''; return loadAnn(); })
          .catch(function (e) { fail('ann-err', e); });
      });
    }
    /* 課堂報到：學員端 */
    var hm = function (iso) { var d = new Date(iso); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
    var ckTries = 0, ckWait = null;
    // 頁面開著等講師開放報到：每 15 秒看一次，最多看 20 分鐘；分頁沒在看的時候先不查
    var ckPoll = function () { ckWait = setTimeout(function () { if (document.hidden) ckPoll(); else loadCheckin(); }, 15000); };
    var loadCheckin = function () {
      // 瀏覽器還留著舊版網頁時，畫面上沒有報到區塊，這一段就不做
      if (!api.checkinOpen || !$('checkin-form')) return Promise.resolve();
      return Promise.all([api.checkinOpen(), api.myCheckins()]).then(function (r) {
        var open = r[0], mine = r[1] || [];
        var nums = mine.map(function (c) { return c.lesson; });
        $('my-attend').textContent = nums.filter(function (n) { return n >= 1 && n <= 6; }).length;
        $('my-attend-list').textContent = nums.length ? '已報到：第 ' + nums.join('、') + ' 堂。結業標準是出席至少四堂，加課不列入。' : '還沒有報到紀錄。上課時講師會開放報到。';
        show('attend-card', true);
        show('checkin-card', !!open);
        clearTimeout(ckWait);
        if (!open) { if (ckTries++ < 80) ckPoll(); return; }
        var done = mine.filter(function (c) { return c.lesson === open; })[0];
        $('checkin-title').textContent = '第 ' + open + ' 堂　' + (done ? '已完成報到' : '現在開放報到');
        show('checkin-form', !done); show('checkin-done', !!done);
        if (done) $('checkin-done').textContent = '報到時間 ' + hm(done.created_at) + '。';
      }).catch(function () { show('checkin-card', false); show('attend-card', false); });
    };
    if ($('checkin-form')) $('checkin-form').addEventListener('submit', function (ev) {
      ev.preventDefault(); show('checkin-err', false);
      var code = $('checkin-code').value.replace(/\s/g, '');
      if (!/^\d{6}$/.test(code)) return fail('checkin-err', new Error('報到碼是六位數字，請照投影幕上的數字輸入。'));
      $('checkin-btn').disabled = true;
      api.checkIn(code).then(function () { $('checkin-btn').disabled = false; $('checkin-code').value = ''; return loadCheckin(); })
        .catch(function (e) { $('checkin-btn').disabled = false; fail('checkin-err', e); });
    });
    loadCheckin();

    /* 課堂回饋：學員端。只列出已經上過的堂次，預設選最近一堂 */
    var PACE = [['fast', '太快'], ['ok', '剛好'], ['slow', '太慢']];
    var held = LESSONS.filter(function (l) { return l.date && l.date <= today; });
    var fbLoad = function () {};
    var setupFeedback = function () {
      if (!api.myFeedback || !$('fb-form') || !held.length) return Promise.resolve();
      var fb = { mine: {}, score: 0, pace: '' }, pick = $('fb-lesson');
      held.slice().reverse().forEach(function (l) { var o = el('option', null, '第 ' + l.n + ' 堂　' + l.title); o.value = l.n; pick.appendChild(o); });
      var group = function (id, items, key) {
        var row = $(id);
        items.forEach(function (it) {
          var b = el('button', 'chipb', it[1]); b.type = 'button'; b.setAttribute('data-v', it[0]);
          b.addEventListener('click', function () { fb[key] = it[0]; show('fb-ok', false); paint(); });
          row.appendChild(b);
        });
      };
      var paint = function () {
        [['fb-score', fb.score], ['fb-pace', fb.pace]].forEach(function (g) {
          Array.prototype.forEach.call($(g[0]).children, function (b) {
            var on = String(g[1]) === b.getAttribute('data-v');
            b.className = 'chipb' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
        });
      };
      var fill = function () {
        var m = fb.mine[+pick.value] || {};
        fb.score = m.score || 0; fb.pace = m.pace || '';
        $('fb-good').value = m.good || ''; $('fb-improve').value = m.improve || '';
        // 改成記名之前選了不顯示名字的人，更新前先讓他知道這次會顯示名字
        show('fb-was-anon', !!m.anonymous);
        if ($('fb-anon')) $('fb-anon').checked = !!m.anonymous;
        $('fb-btn').textContent = m.score ? '更新回饋' : '送出回饋';
        show('fb-err', false); paint();
      };
      group('fb-score', [[1, '1 很少'], [2, '2'], [3, '3'], [4, '4'], [5, '5 很多']], 'score');
      group('fb-pace', PACE, 'pace');
      pick.addEventListener('change', function () { show('fb-ok', false); fill(); });
      $('fb-form').addEventListener('submit', function (ev) {
        ev.preventDefault(); show('fb-err', false); show('fb-ok', false);
        if (!fb.score || !fb.pace) return fail('fb-err', new Error('請先選「這堂課的收穫」和「上課的速度」。'));
        var f = { lesson: +pick.value, score: fb.score, pace: fb.pace, good: $('fb-good').value.trim(), improve: $('fb-improve').value.trim(), anonymous: !!($('fb-anon') && $('fb-anon').checked) }; // 現在都記名。畫面上還是舊版表單時，照學員勾選的送
        $('fb-btn').disabled = true;
        api.sendFeedback(f).then(function () {
          $('fb-btn').disabled = false; fb.mine[f.lesson] = f; fill();
          $('fb-ok').textContent = '已收到第 ' + f.lesson + ' 堂的回饋，謝謝。想補充的話，直接修改再按「更新回饋」。';
          show('fb-ok', true); fbLoad();
        }).catch(function (e) { $('fb-btn').disabled = false; fail('fb-err', e); });
      });
      return api.myFeedback().then(function (rows) {
        (rows || []).forEach(function (r) { fb.mine[r.lesson] = r; });
        fill(); show('feedback', true);
        if (location.hash === '#feedback') $('feedback').scrollIntoView();
      }).catch(function () { show('feedback', false); });
    };
    setupFeedback();

    /* 課堂回饋：管理員端 */
    if (me.role === 'admin' && api.allFeedback && $('fb-admin')) {
      show('fb-admin', true);
      var fbRows = [], fbPick = $('fb-pick');
      fbPick.value = String(held.length ? held[held.length - 1].n : 1);
      var renderFb = function () {
        var rows = fbRows.filter(function (r) { return r.lesson === +fbPick.value; }), ul = $('fb-list'), sum = 0, n = { fast: 0, ok: 0, slow: 0 };
        rows.forEach(function (r) { sum += r.score; n[r.pace]++; });
        $('fb-sum').textContent = rows.length
          ? '收到 ' + rows.length + ' 份　·　收穫平均 ' + (sum / rows.length).toFixed(1) + ' 分（滿分 5 分）　·　速度：' + PACE.map(function (p) { return p[1] + ' ' + n[p[0]] + ' 人'; }).join('、')
          : '這一堂還沒有人寫回饋。';
        ul.textContent = '';
        rows.forEach(function (r) {
          var li = el('li'), pace = PACE.filter(function (p) { return p[0] === r.pace; })[0];
          li.appendChild(el('b', null, r.anonymous ? '不顯示名字' : r.nickname));
          li.appendChild(el('small', null, '　' + (r.anonymous ? '' : r.branch + ' · ') + '收穫 ' + r.score + ' 分 · 速度' + (pace ? pace[1] : '') + (r.written_at ? ' · ' + when(r.written_at) : '')));
          if (r.good) li.appendChild(el('p', null, '有收穫：' + r.good));
          if (r.improve) li.appendChild(el('p', null, '卡住或想調整：' + r.improve));
          ul.appendChild(li);
        });
      };
      fbLoad = function () {
        $('fb-reload').disabled = true;
        return api.allFeedback().then(function (rows) {
          fbRows = rows || []; $('fb-reload').disabled = false;
          show('fb-admin-err', false); show('fb-admin-body', true); renderFb();
        }).catch(function () {
          $('fb-reload').disabled = false; show('fb-admin-body', false);
          fail('fb-admin-err', new Error('回饋沒有讀取成功。第一次使用時，後端的資料表要先更新，再重新整理這一頁。'));
        });
      };
      $('fb-reload').addEventListener('click', function () { fbLoad(); });
      fbPick.addEventListener('change', renderFb);
      fbLoad();
    }

    /* 課堂報到：管理員端 */
    var ckChanged = function () {};
    if (me.role === 'admin' && api.checkinSessions && $('checkin-admin')) {
      show('checkin-admin', true);
      var ck = { sessions: [], members: [], checkins: [], timer: null, screen: false };
      var sel = $('ck-lesson');
      sel.value = String(cur.n);
      var openSession = function () {
        return ck.sessions.filter(function (s) { return s.is_open && Date.now() - new Date(s.opened_at).getTime() < 4 * 3600000; })[0] || null;
      };
      var person = function (p, c, lesson) {
        var li = el('li'), box = el('div'), btn = el('button', 'btn line sm', c ? '取消' : '補登');
        box.appendChild(el('b', null, p.nickname));
        box.appendChild(el('small', null, p.branch + (c ? '　' + hm(c.created_at) + (c.by_admin ? ' 補登' : '') : '')));
        btn.type = 'button';
        btn.addEventListener('click', function () {
          btn.disabled = true; show('ck-err', false);
          api.setCheckin(p.id, lesson, !c).then(loadCk).catch(function (e) { btn.disabled = false; fail('ck-err', e); });
        });
        li.appendChild(box); li.appendChild(btn);
        return li;
      };
      var renderCk = function () {
        var lesson = +sel.value, s = openSession(), on = !!s && s.lesson === lesson;
        var people = ck.members.filter(function (p) { return !p.disabled && p.role !== 'admin'; });
        var got = {};
        ck.checkins.forEach(function (c) { if (c.lesson === lesson) got[c.user_id] = c; });
        var here = people.filter(function (p) { return got[p.id]; }), away = people.filter(function (p) { return !got[p.id]; });
        here.sort(function (a, b) { return new Date(got[b.id].created_at) - new Date(got[a.id].created_at); });
        $('ck-state').textContent = s
          ? '第 ' + s.lesson + ' 堂報到開放中，' + hm(s.opened_at) + ' 開始。' + (on ? '報到碼：' : '現在選的是第 ' + lesson + ' 堂，按「開放報到」會先關閉第 ' + s.lesson + ' 堂。')
          : '目前沒有開放報到。';
        show('ck-code', on); $('ck-code').textContent = on ? s.code : '';
        show('ck-open', !on); show('ck-show', on); show('ck-close', !!s);
        var tally = '已報到 ' + here.length + ' / ' + people.length + ' 人';
        $('ck-count').textContent = '第 ' + lesson + ' 堂　' + tally;
        var fill = function (id, list, empty) {
          var ul = $(id); ul.textContent = '';
          if (!list.length) ul.appendChild(el('li', 'none', empty));
          list.forEach(function (p) { ul.appendChild(person(p, got[p.id], lesson)); });
        };
        fill('ck-absent', away, people.length ? '全員到齊。' : '還沒有學員註冊。');
        fill('ck-present', here, '還沒有人報到。');
        if (!on) ck.screen = false;
        show('ck-screen', ck.screen);
        if (on) {
          $('ck-screen-tag').textContent = '第 ' + lesson + ' 堂 · 課堂報到';
          $('ck-screen-code').textContent = s.code;
          $('ck-screen-count').textContent = tally;
        }
        clearInterval(ck.timer); ck.timer = null;
        if (s) ck.timer = setInterval(function () { if (!document.hidden) loadCk(); }, 8000);
      };
      var loadCk = function () {
        return Promise.all([api.checkinSessions(), api.members(), api.allCheckins()]).then(function (r) {
          ck.sessions = r[0] || []; ck.members = r[1] || []; ck.checkins = r[2] || [];
          show('ck-err', false); show('ck-body', true); renderCk(); ckChanged();
        }).catch(function () {
          show('ck-body', false);
          fail('ck-err', new Error('報到功能還沒有啟用：後端的資料表要先更新。更新後重新整理這一頁。'));
        });
      };
      var act = function (btn, job) {
        btn.addEventListener('click', function () {
          btn.disabled = true; show('ck-err', false);
          job().then(function () { btn.disabled = false; return loadCk(); }).catch(function (e) { btn.disabled = false; fail('ck-err', e); });
        });
      };
      act($('ck-open'), function () { return api.openCheckin(+sel.value); });
      act($('ck-close'), function () { return api.closeCheckin(); });
      act($('ck-reload'), function () { return Promise.resolve(); });
      sel.addEventListener('change', renderCk);
      $('ck-show').addEventListener('click', function () { ck.screen = true; renderCk(); });
      $('ck-screen-close').addEventListener('click', function () { ck.screen = false; renderCk(); });
      document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && ck.screen) { ck.screen = false; renderCk(); } });
      loadCk();
    }
    if (me.role === 'admin') {
      show('member-admin', true);
      var ROLE = { student: '學員', navigator: '領航員', admin: '管理員' };
      var stamp = function (iso) {
        var d = new Date(iso);
        return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      };
      var loadMembers = function () {
        show('member-err', false); $('member-reload').disabled = true;
        return Promise.all([api.members(), api.works(), api.allCheckins ? api.allCheckins().catch(function () { return null; }) : null,
          api.allFeedback ? api.allFeedback().catch(function () { return null; }) : null]).then(function (r) {
          // 回饋用暱稱加單位對應到人。不具名的只記下那一堂有人這樣填，不去對是誰
          var wrote = {}, unnamed = {};
          (r[3] || []).forEach(function (f) { if (f.anonymous) unnamed[f.lesson] = 1; else wrote[f.nickname + '\n' + f.branch + '\n' + f.lesson] = 1; });
          var fbText = function (p) {
            if (!r[3]) return '尚未啟用';
            if (p.role === 'admin') return '不用填';
            var g = [[], [], []];
            held.forEach(function (l) { g[wrote[p.nickname + '\n' + p.branch + '\n' + l.n] ? 0 : unnamed[l.n] ? 1 : 2].push(l.n); });
            return ['已填', '未填或未具名', '未填'].map(function (t, i) { return g[i].length ? t + '：第 ' + g[i].join('、') + ' 堂' : ''; }).filter(Boolean).join('　') || '還沒開課';
          };
          var lessons = {}, seen = {}, n = { student: 0, navigator: 0, admin: 0 }, body = $('member-rows');
          (r[2] || []).forEach(function (c) { if (c.lesson >= 1 && c.lesson <= 6) (seen[c.user_id] = seen[c.user_id] || []).push(c.lesson); });
          r[1].forEach(function (w) {
            if (w.hidden || w.lesson < 1 || w.lesson > 6) return;
            (lessons[w.author] = lessons[w.author] || []).push(w.lesson);
          });
          body.textContent = '';
          r[0].forEach(function (p) {
            n[p.role] = (n[p.role] || 0) + 1;
            var tr = el('tr'), ls = lessons[p.id] || [];
            var uniq = ls.filter(function (x, i) { return ls.indexOf(x) === i; }).sort();
            tr.appendChild(el('th', null, p.nickname));
            tr.appendChild(el('td', null, p.branch));
            tr.appendChild(el('td', null, (ROLE[p.role] || p.role) + (p.disabled ? '（已停用）' : '')));
            tr.appendChild(el('td', null, stamp(p.created_at)));
            var at = (seen[p.id] || []).sort();
            tr.appendChild(el('td', null, !r[2] ? '尚未啟用' : at.length ? at.length + ' 堂（第 ' + at.join('、') + ' 堂）' : '還沒有'));
            tr.appendChild(el('td', null, fbText(p)));
            tr.appendChild(el('td', null, ls.length ? ls.length + ' 件（第 ' + uniq.join('、') + ' 堂）' : '還沒有'));
            body.appendChild(tr);
          });
          $('member-sum').textContent = '已註冊 ' + r[0].length + ' 人：學員 ' + n.student + ' 人、領航員 ' + n.navigator + ' 人、管理員 ' + n.admin + ' 人。最新註冊的在最上面。';
          show('member-table', r[0].length > 0); $('member-reload').disabled = false;
        }).catch(function (e) {
          $('member-reload').disabled = false; $('member-sum').textContent = '名單沒有讀取成功。'; fail('member-err', e);
        });
      };
      $('member-reload').addEventListener('click', loadMembers);
      loadMembers();
      // 報到名單有變動時，成員名單的出席欄位跟著更新
      var ckSeen = '';
      ckChanged = function () {
        var key = ck && ck.checkins ? ck.checkins.length + ':' + ck.checkins.map(function (c) { return c.user_id + c.lesson; }).sort().join(',') : '';
        if (ckSeen && key !== ckSeen) loadMembers();
        ckSeen = key;
      };
    }
    if (me.role === 'admin') {
      show('pack-admin', true);
      var loadPacks = function () {
        return api.packs().then(function (rows) {
          var ul = $('pack-list'); ul.textContent = '';
          rows = rows.filter(function (r) { return r.name && r.id; });
          if (!rows.length) ul.appendChild(el('li', null, '還沒有上傳任何檔案。'));
          rows.forEach(function (r) { ul.appendChild(el('li', null, r.name + '　' + when(r.updated_at || r.created_at) + '更新')); });
        });
      };
      $('pack-form').addEventListener('submit', function (ev) {
        ev.preventDefault(); show('pack-err', false); show('pack-ok', false);
        var f = $('pack-file').files[0];
        if (!f) return fail('pack-err', new Error('請先選一個檔案。'));
        if (!/^[a-z0-9._-]+\.(zip|pdf|html)$/i.test(f.name)) return fail('pack-err', new Error('檔名只能用英文、數字、點與連字號，並以 .zip、.pdf 或 .html 結尾，例如 finnext-l3-pack.zip。'));
        $('pack-btn').disabled = true;
        api.uploadPack(f).then(function () { $('pack-btn').disabled = false; $('pack-form').reset(); show('pack-ok', true); return loadPacks(); })
          .catch(function (e) { $('pack-btn').disabled = false; fail('pack-err', e); });
      });
      loadPacks().catch(function (e) { fail('pack-err', e); });
    }
    $('out').addEventListener('click', function () { api.signOut().then(function () { location.replace(base || './'); }); });

    return Promise.all([loadAnn(), api.works().then(function (ws) {
      $('my-count').textContent = ws.filter(function (w) { return w.mine; }).length;
      var box = $('featured'); box.textContent = '';
      var picks = ws.filter(function (w) { return w.featured; }).slice(0, 3);
      if (!picks.length) { box.appendChild(el('p', 'muted', '還沒有精選作品。上傳作品後，講師會從裡面挑選。')); return; }
      picks.forEach(function (w) {
        var a = el('a', 'card lesson'); a.href = base + 'works.html#' + w.id;
        a.appendChild(el('span', 'tag gold', '講師精選'));
        a.appendChild(el('h3', null, w.title));
        a.appendChild(el('p', null, w.author_name + ' · 第 ' + w.lesson + ' 堂'));
        box.appendChild(a);
      });
    })]);
  }

  /* ---------- 作品牆 ---------- */

  function pageWorks(api, me) {
    var all = [], filter = { lesson: 0, tag: '' }, open = null;
    var staff = me.role === 'admin' || me.role === 'navigator';

    function chips() {
      var row = $('f-lesson'); row.textContent = ''; row.appendChild(el('span', null, '堂次'));
      [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach(function (n) {
        var b = el('button', 'chipb' + (filter.lesson === n ? ' on' : ''), n ? '第 ' + n + ' 堂' : '全部'); b.type = 'button';
        b.setAttribute('aria-pressed', filter.lesson === n ? 'true' : 'false');
        b.addEventListener('click', function () { filter.lesson = n; draw(); });
        row.appendChild(b);
      });
      var row2 = $('f-tag'); row2.textContent = ''; row2.appendChild(el('span', null, '標籤'));
      [['featured', '講師精選'], ['mine', '我的作品']].forEach(function (t) {
        var b = el('button', 'chipb' + (filter.tag === t[0] ? ' on' : ''), t[1]); b.type = 'button';
        b.setAttribute('aria-pressed', filter.tag === t[0] ? 'true' : 'false');
        b.addEventListener('click', function () { filter.tag = filter.tag === t[0] ? '' : t[0]; draw(); });
        row2.appendChild(b);
      });
    }

    function draw() {
      chips();
      var list = all.filter(function (w) {
        if (filter.lesson && w.lesson !== filter.lesson) return false;
        if (filter.tag === 'featured' && !w.featured) return false;
        if (filter.tag === 'mine' && !w.mine) return false;
        return true;
      });
      $('count').textContent = '目前有 ' + all.length + ' 件作品。';
      var grid = $('grid'); grid.textContent = '';
      show('empty', !list.length);
      list.forEach(function (w) {
        var card = el('button', 'card work'); card.type = 'button';
        var th = null;
        if (w.image_path) {
          th = el('div', 'th');
          (function (box) {
            api.imageUrl(w.image_path).then(function (u) { var im = el('img'); im.alt = w.title + ' 的截圖'; im.src = u; box.appendChild(im); }).catch(function () { box.textContent = '截圖載入失敗'; });
          })(th);
        }
        var inn = el('div', 'in'), tags = el('div', 'tags');
        tags.appendChild(el('span', 'tag', '第 ' + w.lesson + ' 堂'));
        if (w.featured) tags.appendChild(el('span', 'tag gold', '講師精選'));
        if (w.mine) tags.appendChild(el('span', 'tag navy', '我的作品'));
        if (w.hidden) tags.appendChild(el('span', 'tag', '已下架'));
        inn.appendChild(tags); inn.appendChild(el('h3', null, w.title));
        inn.appendChild(el('p', 'by', w.author_name + (w.author_branch ? ' · ' + w.author_branch : '')));
        var acts = el('div', 'acts');
        acts.appendChild(el('span', null, w.likes + ' 個讚'));
        acts.appendChild(el('span', null, w.comments + ' 則留言'));
        if (w.repo) acts.appendChild(el('span', 'repo', '附儲存庫'));
        inn.appendChild(acts); if (th) card.appendChild(th); card.appendChild(inn);
        card.addEventListener('click', function () { detail(w.id); });
        grid.appendChild(card);
      });
    }

    function reload() {
      return api.works().then(function (ws) { all = ws; draw(); if (open) detail(open, true); });
    }

    function detail(id, keep) {
      var w = all.filter(function (x) { return x.id === id; })[0];
      if (!w) { show('detail', false); open = null; return; }
      open = id;
      show('detail', true); show('d-err', false);
      $('d-tags').textContent = '第 ' + w.lesson + ' 堂' + (w.featured ? '　·　講師精選' : '');
      $('d-title').textContent = w.title;
      $('d-by').textContent = w.author_name + (w.author_branch ? ' · ' + w.author_branch : '') + ' · ' + when(w.created_at);
      $('d-desc').textContent = w.description || '作者沒有填說明。';
      show('d-prompt-box', !!w.prompt); $('d-prompt').textContent = w.prompt || '';
      var repo = $('d-repo'); repo.textContent = '';
      if (w.repo) {
        repo.appendChild(document.createTextNode('GitHub 儲存庫：'));
        if (/^[\w.-]+\/[\w.-]+$/.test(w.repo)) {
          var a = el('a', null, w.repo); a.href = 'https://github.com/' + w.repo; a.target = '_blank'; a.rel = 'noopener';
          repo.appendChild(a);
          repo.appendChild(document.createTextNode('。儲存庫是私有的，被加為協作者才打得開。'));
        } else repo.appendChild(document.createTextNode(w.repo));
      }
      var shot = $('d-shot'); shot.hidden = true;
      if (w.image_path) api.imageUrl(w.image_path).then(function (u) { shot.src = u; shot.alt = w.title + ' 的截圖'; shot.hidden = false; }).catch(function () {});
      var like = $('d-like');
      like.textContent = (w.liked ? '收回讚' : '按讚') + '（' + w.likes + '）';
      like.onclick = function () { api.like(w.id, !w.liked).then(reload).catch(function (e) { fail('d-err', e); }); };
      var del = $('d-del'); del.hidden = !(w.mine || me.role === 'admin');
      del.onclick = function () {
        if (!window.confirm('確定要刪除「' + w.title + '」嗎？刪除後無法復原。')) return;
        api.deleteWork(w.id, w.image_path).then(function () { open = null; show('detail', false); return reload(); }).catch(function (e) { fail('d-err', e); });
      };
      var feat = $('d-feat'); feat.hidden = !staff;
      feat.textContent = w.featured ? '取消精選' : '設為講師精選';
      feat.onclick = function () { api.setFeatured(w.id, !w.featured).then(reload).catch(function (e) { fail('d-err', e); }); };
      var hide = $('d-hide'); hide.hidden = me.role !== 'admin';
      hide.textContent = w.hidden ? '恢復上架' : '下架';
      hide.onclick = function () { api.setHidden(w.id, !w.hidden).then(reload).catch(function (e) { fail('d-err', e); }); };
      api.comments(w.id).then(function (rows) {
        var ul = $('d-cmts'); ul.textContent = '';
        if (!rows.length) ul.appendChild(el('li', null, '還沒有留言。'));
        rows.forEach(function (c) {
          var li = el('li'); li.appendChild(el('small', null, c.author_name + ' · ' + when(c.created_at)));
          li.appendChild(document.createTextNode(c.body)); ul.appendChild(li);
        });
      }).catch(function (e) { fail('d-err', e); });
      $('c-form').onsubmit = function (ev) {
        ev.preventDefault();
        var t = $('c-body').value.trim(); if (!t) return;
        api.addComment(w.id, t).then(function () { $('c-body').value = ''; return reload(); }).catch(function (e) { fail('d-err', e); });
      };
      if (!keep) { $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('d-title').focus(); }
    }

    $('d-close').addEventListener('click', function () { open = null; show('detail', false); });
    $('to-upload').addEventListener('click', function () { $('upload').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('u-title').focus(); });
    document.querySelectorAll('[data-copy-text]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = $(b.getAttribute('data-copy-text')).textContent;
        if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { var o = b.textContent; b.textContent = '已複製'; setTimeout(function () { b.textContent = o; }, 1600); });
      });
    });

    $('u-form').addEventListener('submit', function (ev) {
      ev.preventDefault(); show('u-err', false); show('u-ok', false);
      var f = { lesson: +$('u-lesson').value, title: $('u-title').value.trim(), repo: $('u-repo').value.trim(), description: $('u-desc').value.trim(), prompt: $('u-prompt').value.trim() };
      var file = $('u-file').files[0] || null;
      if (!f.title) return fail('u-err', new Error('請填作品標題。'));
      if (file && !/^image\/(png|jpeg)$/.test(file.type)) return fail('u-err', new Error('截圖只收 PNG 或 JPG。'));
      if (file && file.size > 3 * 1024 * 1024) return fail('u-err', new Error('截圖請小於 3 MB。'));
      if (!$('u-agree').checked) return fail('u-err', new Error('請先勾選確認作品不含客戶資料、內部機密與金鑰。'));
      $('u-btn').disabled = true;
      api.addWork(f, file).then(function () {
        $('u-form').reset(); $('u-btn').disabled = false; show('u-ok', true);
        filter = { lesson: 0, tag: 'mine' };
        return reload();
      }).then(function () { $('grid').scrollIntoView({ behavior: 'smooth', block: 'start' }); })
        .catch(function (e) { $('u-btn').disabled = false; fail('u-err', e); });
    });

    return reload().then(function () {
      var id = location.hash.replace(/^#/, '');
      if (id === 'upload') $('upload').scrollIntoView();
      else if (id) detail(id);
    });
  }

  /* ---------- 通知中心 ---------- */

  function pageNotices(api) {
    function load() {
      return api.notifications().then(function (rows) {
        var box = $('nts'); box.textContent = '';
        var unread = rows.filter(function (n) { return !n.read; }).length;
        $('n-count').textContent = unread ? unread + ' 則未讀' : '沒有未讀通知';
        var badge = document.querySelector('.bell i');
        if (badge) { if (unread) badge.textContent = unread > 9 ? '9+' : String(unread); else badge.parentNode.removeChild(badge); }
        $('n-all').disabled = !unread;
        show('n-empty', !rows.length); box.hidden = !rows.length;
        rows.forEach(function (n) {
          var k = KIND[n.kind] || ['通', '通知'];
          var b = el('button', 'nt' + (n.read ? '' : ' new')); b.type = 'button';
          b.appendChild(el('span', 'ic', k[0]));
          var tx = el('span', 'tx'); tx.appendChild(el('p', null, n.body)); tx.appendChild(el('small', null, k[1] + ' · ' + when(n.created_at)));
          b.appendChild(tx);
          if (!n.read) { var dot = el('span', 'dot'); dot.setAttribute('aria-label', '未讀'); b.appendChild(dot); }
          b.addEventListener('click', function () {
            var go = safeLink(n.link);
            (n.read ? Promise.resolve() : api.markRead(n.id)).then(function () { if (go) location.href = go; else load(); })
              .catch(function (e) { fail('n-err', e); });
          });
          box.appendChild(b);
        });
      });
    }
    $('n-all').addEventListener('click', function () { api.markRead(null).then(load).catch(function (e) { fail('n-err', e); }); });
    return load();
  }

  /* ---------- 資料包下載與日報頁 ---------- */

  // 課程頁上的下載按鈕：沒登入先帶去登入，登入後向後端要一個短時間有效的下載連結
  function bindPacks(api, me) {
    document.querySelectorAll('[data-pack]').forEach(function (b) {
      var hint = b.parentNode.querySelector('[data-pack-hint]');
      if (!me && hint) hint.textContent = '登入後才能下載。' + hint.textContent;
      b.addEventListener('click', function () {
        if (!me) return toLogin(herePath());
        b.disabled = true;
        api.packUrl(b.getAttribute('data-pack')).then(function (u) { b.disabled = false; location.href = u; })
          .catch(function () { b.disabled = false; if (hint) hint.textContent = '下載沒有成功。請再試一次，還是不行就告訴講師。'; });
      });
    });
  }

  // 課程簡報：網址用 slides.html#l1 表示第 1 堂。內容放進不能執行程式的框架裡顯示
  function pageSlides(api) {
    var m = /^#l([1-8])$/.exec(location.hash), box = $('sl-box'), frame = $('sl-frame');
    if (!m) { show('sl-state', false); return fail('sl-err', new Error('找不到這一堂的簡報。請從課程頁進來。')); }
    var n = +m[1], les = LESSONS[n - 1];
    document.title = '第 ' + n + ' 堂簡報｜FINNEXT AI 學院';
    $('sl-title').textContent = '第 ' + n + ' 堂簡報';
    $('sl-back').textContent = '第 ' + n + ' 堂　' + les.title; $('sl-back').href = base + 'lesson-' + n + '.html';
    // 寬的畫面照投影片原樣縮放，窄的畫面改成直式排列、字放大
    var fit = function () {
      var d = frame.contentDocument, w = box.clientWidth;
      if (!d || !d.body || !w) return;
      var phone = w < 700, root = d.documentElement;
      root.className = phone ? 'phone' : 'wide';
      root.style.setProperty('--z', phone ? 0.66 : w / 1280);
      frame.style.height = Math.ceil(d.querySelector('.stage').getBoundingClientRect().height) + 'px';
    };
    frame.addEventListener('load', function () {
      if (!frame.contentDocument || !frame.contentDocument.querySelector('.stage')) return;
      fit(); setTimeout(fit, 600);
      if (frame.contentDocument.fonts && frame.contentDocument.fonts.ready) frame.contentDocument.fonts.ready.then(fit);
    });
    window.addEventListener('resize', fit);
    window.addEventListener('hashchange', function () { location.reload(); });
    $('sl-pdf').addEventListener('click', function () {
      $('sl-pdf').disabled = true;
      api.packUrl('finnext-l' + n + '-slides.pdf').then(function (u) { $('sl-pdf').disabled = false; location.href = u; })
        .catch(function () { $('sl-pdf').disabled = false; $('sl-hint').textContent = '下載沒有成功。請再試一次，或改用電腦下載。'; });
    });
    return api.slides(n).then(function (html) {
      $('sl-state').textContent = '往下滑就能看完。字太小的話，可以用兩指放大。';
      show('sl-box', true); show('sl-more', true);
      frame.srcdoc = html;
    }).catch(function () {
      show('sl-state', false);
      fail('sl-err', new Error('這一堂的簡報還沒有放上來，或讀取沒有成功。請重新整理再試一次，還是不行就告訴講師。'));
    });
  }

  function pageDaily() {
    var f = $('daily-frame');
    if (f && !f.getAttribute('src')) f.setAttribute('src', f.getAttribute('data-src'));
  }

  /* ---------- 啟動 ---------- */

  function start() {
    show('gate-off', !configured);
    if (!configured) return;
    // GitHub 登入失敗或時效過期時，後端會把人送回網站首頁並在網址帶上錯誤，這裡轉到登入頁顯示說明
    if (page !== 'login' && /[?#&]error(_code|_description)?=/.test(location.search + location.hash)) {
      location.replace(base + 'login.html' + (location.search || '?' + location.hash.replace(/^#/, '')));
      return;
    }
    var needsApi = page === 'login' || MEMBER_PAGE[page] || hasStoredSession();
    if (!needsApi) { decorateNav(null, 0); bindPacks(null, null); return; }
    getApi().then(function (api) {
      if (page === 'login') { show('gate-on', true); return pageLogin(api); }
      return api.session().then(function (s) {
        if (!s) { if (MEMBER_PAGE[page]) toLogin(PATHS[page] + location.hash); else { decorateNav(null, 0); bindPacks(null, null); } return; }
        return api.profile().then(function (me) {
          if (!me || me.disabled) { if (MEMBER_PAGE[page]) toLogin(PATHS[page] + location.hash); else { decorateNav(null, 0); bindPacks(null, null); } return; }
          return api.unread().catch(function () { return 0; }).then(function (n) {
            decorateNav(me, n, api);
            bindPacks(api, me);
            if (!MEMBER_PAGE[page]) return;
            show('gate-on', true);
            if (page === 'me') return pageHome(api, me);
            if (page === 'works') return pageWorks(api, me);
            if (page === 'notices') return pageNotices(api);
            if (page === 'daily') return pageDaily();
            if (page === 'slides') return pageSlides(api);
          });
        });
      });
    }).catch(function (e) {
      show('gate-on', false);
      var box = $('gate-err');
      if (box) fail(box, e);
    });
  }
  start();
})();
