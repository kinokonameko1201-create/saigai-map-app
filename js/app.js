(function () {
  const root = document.documentElement, SKIN = root.dataset.skin, D = window.DATA, G = window.GEO;
  const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s);
  const KEY = 'saigai-app';
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const S = { tab: 'traffic', filter: 'all', sel: null, d: 0, size: saved.size || 'm', dark: !!saved.dark };
  const TABS = { traffic: ['通行', 'road'], shelter: ['避難所', 'home'], hazard: ['川・山', 'mount'], settings: ['設定', 'gear'] };
  const ORDER = ['traffic', 'shelter', 'hazard'];
  const FILT = {
    traffic: [['all', 'すべて'], ['road', '道路'], ['route', '港']],
    shelter: [['all', 'すべて'], ['free', '空き'], ['2', '土砂'], ['3', '高潮'], ['1', '津波'], ['0', '地震']],
    hazard: [['all', 'すべて'], ['river', '川'], ['mount', '山']]
  };
  const RANK = { red: 0, yel: 1, org: 2, ok: 3, grn: 4, off: 5 };
  if (Q.get('frame')) root.classList.add('frame');

  /* ---------- 画面の骨組み ---------- */
  $('#app').innerHTML = `
    <div id="map" aria-label="地図"></div>
    <div id="maperr" hidden><b>地図を表示できません</b><button data-act="reload">再読込</button></div>
    <div id="sbar" aria-hidden="true"><b>14:37</b><span><svg viewBox="0 0 66 14"><path d="M1 10h3v3H1zM6 7h3v6H6zM11 4h3v9h-3zM16 1h3v12h-3z"/><path d="M33 3c3 0 5.7 1.2 7.7 3.100l1.5-1.600A13.3 13.3 0 0 0 33 .8c-3.6 0-6.8 1.4-9.2 3.700l1.5 1.600C27.3 4.2 30 3 33 3Zm0 4.300c1.8 0 3.4.7 4.6 1.900l1.5-1.600A8.7 8.7 0 0 0 33 5.100c-2.4 0-4.5.9-6.1 2.500l1.5 1.600A6.5 6.5 0 0 1 33 7.300Zm0 4.1-2.9 0L33 14l2.9-2.600Z"/><path d="M47 1.500h15a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H47a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z"/></svg></span></div>
    <header id="top">
      <div id="bar">
        <button id="menuBtn" class="ib" data-act="menu" aria-label="メニュー">${icon('menu')}</button>
        <div id="place">${icon('pin')}<b>${D.area}</b></div>
        <div id="time"><span id="clock"></span><i class="demo">デモ</i></div>
      </div>
      <div id="tools"></div>
    </header>
    <div id="ctl">
      <button class="ib" data-act="fit" aria-label="全体">${icon('fit')}</button>
      <button class="ib me" data-act="me" aria-label="現在地">${icon('me')}</button>
    </div>
    <div id="attr"><a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></div>
    <section id="sheet"><button class="grab" data-act="grab" aria-label="一覧の高さ"><i></i></button><div id="head"></div><div id="body"></div></section>
    <nav id="tabs"></nav>
    <div id="scrim" data-act="closeMenu"></div>
    <aside id="menu" inert></aside>
    <section id="settings" inert></section>`;
  const sheet = $('#sheet'), body = $('#body'), head = $('#head');

  /* ---------- データ → 表示項目 ---------- */
  const port = id => D.ports.find(p => p.id === id);
  const routeName = r => `${port(r.a).name} — ${port(r.b).name}`;
  const lvl = h => ({ w: D.levels[h.t][h.lv], c: D.levels.c[h.lv] });
  const shSt = s => !s.open ? { w: '未開設', c: 'off' } : s.cap && s.now >= s.cap ? { w: '満員', c: 'red' } : { w: '受入可', c: 'ok' };
  const stIcon = c => ({ red: 'x', org: 'slow', yel: 'warn', ok: 'check', grn: 'check', off: 'x' })[c];
  const count = s => s.open ? `<span class="cnt ${s.cap && s.now > s.cap ? 'over' : ''}"><b>${s.now}</b>${s.cap ? '/' + s.cap : ''}人</span>` : '';

  function items(tab = S.tab, f = S.filter) {
    if (tab === 'traffic') {
      const a = [];
      if (f !== 'route') D.roads.forEach(r => a.push({ k: 'road', id: r.id, ic: icon('road'), t: r.name, s: [r.place, r.why].filter(Boolean).join('　'), w: r.w, c: r.c }));
      if (f !== 'road') D.routes.forEach(r => a.push({ k: 'route', id: r.id, ic: icon('anchor'), t: routeName(r), s: r.c === 'ok' ? '次 ' + r.next : r.why, w: r.w, c: r.c }));
      return a.sort((x, y) => RANK[x.c] - RANK[y.c]);
    }
    if (tab === 'shelter') return D.shelters.filter(s => f === 'all' || (f === 'free' ? shSt(s).c === 'ok' : s.ok[f] !== '0'))
      .map(s => ({ k: 'shelter', id: s.id, ic: `<em>${s.id}</em>`, t: s.name, s: dist(s), x: count(s), ...shSt(s) }))
      .sort((a, b) => SR[a.c] - SR[b.c] || km(a) - km(b));
    return D.hazards.filter(h => f === 'all' || h.t === f)
      .map(h => ({ k: 'hazard', id: h.id, ic: icon(h.t), t: h.name, s: h.val ? `水位 ${h.val.toFixed(1)}m` : '', ...lvl(h) }))
      .sort((a, b) => RANK[a.c] - RANK[b.c]);
  }
  const SR = { ok: 0, red: 1, off: 2 }, km = o => (G.routes[o.id] && G.routes[o.id].m) || 1e9;
  const dist = s => km(s) < 1e9 ? (km(s) / 1000).toFixed(1) + 'km' : s.lon ? '通れる道なし' : '位置 未確認';
  const okFor = s => `<ul class="okfor">${['地震', '津波', '土砂', '高潮'].map((n, i) => { const v = s.ok[i]; return `<li class="${v === '0' ? 'no' : 'yes'}">${icon(v === '0' ? 'x' : 'check')}<b>${n}</b>${v === '2' ? '<small>2階以上</small>' : ''}</li>`; }).join('')}</ul>`;
  const tag = o => `<span class="tag ${o.c}">${icon(stIcon(o.c))}${o.w}</span>`;

  /* ---------- 描画 ---------- */
  const filters = () => `<div class="filters" role="group">${FILT[S.tab].map(([v, t]) => `<button data-act="filter" data-v="${v}" aria-pressed="${S.filter === v}">${SKIN === 'google' && S.filter === v ? icon('check') : ''}${t}</button>`).join('')}</div>`;
  const LEG = {
    traffic: [['red', '通れない'], ['org', '注意'], ['ok', '通れる']],
    shelter: [['ok', '受入可'], ['red', '満員'], ['off', '未開設']],
    hazard: [['red', '氾濫・崩落'], ['yel', '危険'], ['org', '注意'], ['grn', '平常']]
  };
  function drawTools() {
    $('#tools').innerHTML = (SKIN !== 'apple' ? filters() : '')
      + (S.tab === 'hazard' ? `<div class="notice" role="alert">${icon('warn')}<span>${D.notice}</span></div>` : '')
      + `<ul class="legend ${S.tab === 'hazard' ? 'v' : ''}">${LEG[S.tab].map(([c, t]) => `<li><i class="${c}"></i>${t}</li>`).join('')}</ul>`;
  }
  function drawTabs() {
    $('#tabs').innerHTML = ORDER.map(t => `<button data-act="tab" data-v="${t}" ${S.tab === t ? 'aria-current="page"' : ''}><span class="ind">${icon(TABS[t][1])}</span><span>${TABS[t][0]}</span></button>`).join('');
    $('#menu').innerHTML = `<div class="mh">${icon('pin')}<b>${D.area}</b></div>` + Object.keys(TABS).map(t => `<button data-act="tab" data-v="${t}" ${S.tab === t ? 'aria-current="page"' : ''}>${icon(TABS[t][1])}<span>${TABS[t][0]}</span></button>`).join('');
  }
  const row = o => `<button class="row" data-act="open" data-k="${o.k}" data-id="${o.id}"><span class="ric ${o.c}">${o.ic}</span><span class="rt"><b>${o.t}</b><small>${o.s}${o.x ? ' ' + o.x : ''}</small></span>${tag(o)}${SKIN === 'apple' ? icon('next', 'chev') : ''}</button>`;
  function sum() {
    const a = items(S.tab, 'all'), n = w => a.filter(o => o.w === w).length;
    if (S.tab === 'traffic') return `<b class="t-red">通行止 ${n('通行止')}</b><b class="t-red">欠航 ${n('欠航')}</b>`;
    if (S.tab === 'shelter') return `<b class="t-ok">受入可 ${n('受入可')}</b><b class="t-red">満員 ${n('満員')}</b>`;
    return `<b class="t-red">氾濫 ${n('氾濫')}</b><b class="t-red">崩落 ${n('崩落')}</b>`;
  }
  function drawSheet(dir) {
    sheet.classList.toggle('detail', !!S.sel); root.classList.toggle('detail-on', !!S.sel);
    if (S.sel) { const v = detail(S.sel); head.innerHTML = `<div class="dh"><button class="ib back" data-act="close" aria-label="戻る">${icon('back')}</button><h2>${v.t}</h2>${at()}</div>`; body.innerHTML = `<div class="page">${v.h}</div>`; v.after && v.after(); }
    else { head.innerHTML = `<div class="lh"><h2>${TABS[S.tab][0]}</h2><p>${sum()}</p></div>${SKIN === 'apple' ? filters() : ''}`; body.innerHTML = `<div class="list hs">${items().map(row).join('')}</div>`; }
    body.scrollTop = 0;
    if (dir) { const p = body.firstElementChild; p.style.transition = 'none'; p.style.transform = `translateX(${dir * 60}px)`; p.style.opacity = 0; p.offsetWidth; p.style.transition = ''; p.style.transform = ''; p.style.opacity = ''; }
  }
  const at = () => { const a = items(), i = a.findIndex(o => o.k === S.sel.k && o.id === S.sel.id); return i < 0 ? '' : `<span class="at">${i + 1}/${a.length}</span>`; };
  const kv = a => `<dl class="kv">${a.filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  function detail({ k, id }) {
    if (k === 'route') {
      const r = D.routes.find(x => x.id === id), alt = r.alt && D.routes.find(x => x.id === r.alt);
      return { t: `${icon('anchor')}${routeName(r)}`, h: `<div class="state ${r.c}">${icon(stIcon(r.c))}<b>${r.w}</b></div>` + kv([[r.c === 'org' ? '遅れ' : '理由', r.why], ['次の便', r.next], ['更新', last]]) + (alt ? `<h3>代わり</h3><div class="list one">${row(items('traffic', 'route').find(o => o.id === alt.id))}</div>` : '') };
    }
    if (k === 'port') {
      return { t: `${icon('anchor')}${port(id).name}`, h: `<div class="list one">${items('traffic', 'route').filter(o => { const r = D.routes.find(x => x.id === o.id); return r.a === id || r.b === id; }).map(row).join('')}</div>` };
    }
    if (k === 'road') {
      const r = D.roads.find(x => x.id === id);
      return { t: `${icon('road')}${r.name}`, h: `<div class="state ${r.c}">${icon(stIcon(r.c))}<b>${r.w}</b></div>` + kv([['場所', r.place], ['理由', r.why], ['再開', r.c === 'ok' ? '' : '未定'], ['更新', last]]) };
    }
    if (k === 'shelter') {
      const s = D.shelters.find(x => x.id === id), st = shSt(s), over = s.cap && s.now > s.cap;
      return {
        t: `<em class="num ${st.c}">${s.id}</em>${s.name}`,
        h: `<div class="cap ${st.c}"><div class="cl">${icon('man')}<span class="big ${over ? 'over' : ''}">${s.now}</span><span class="of">${s.cap ? `/ ${s.cap}人` : '人　定員 記載なし'}</span>${tag(st)}</div>
            ${s.cap ? `<div class="meter" role="meter" aria-valuenow="${s.now}" aria-valuemax="${s.cap}" aria-label="避難者数"><i style="width:${Math.min(100, s.now / s.cap * 100)}%"></i></div>` : ''}</div>
            <h3>使える災害</h3>${okFor(s)}
            ${s.lon ? `<h3>周辺マップ<span class="ml"><i class="safe"></i>安全<i class="ng">${icon('x')}</i>危険</span></h3><div id="mini" class="mini"></div>` : ''}`
          + kv([['現在地から', dist(s)], ['所在地', s.addr], ['更新', last]]),
        after: () => s.lon && mini(s)
      };
    }
    const h = D.hazards.find(x => x.id === id), l = lvl(h);
    return {
      t: `${icon(h.t)}${h.name}`,
      h: `<div class="state ${l.c}">${icon(h.t)}<b>${l.w}</b>${h.val ? `<span>水位 ${h.val.toFixed(1)}m</span>` : ''}</div>
          <figure class="cam"><canvas role="img" aria-label="${h.name}の画像"></canvas><figcaption><span>${h.name}　${last}</span><span>デモ画像</span></figcaption></figure>
          <div class="notice">${icon('warn')}<span>${D.notice}</span></div>`,
      after: () => drawCamera(body.querySelector('canvas'), h)
    };
  }
  function drawSettings() {
    $('#settings').innerHTML = `
      <div class="sh"><button class="ib back" data-act="closeSettings" aria-label="戻る">${icon('back')}</button><h1>設定</h1></div>
      <div class="sb"><h3>表示</h3><div class="grp">
        <div class="set col"><span class="sl">${icon('text')}文字</span><div class="seg" role="radiogroup" aria-label="文字">${[['s', '小'], ['m', '中'], ['l', '大']].map(([v, t]) => `<button role="radio" data-act="size" data-v="${v}" class="z-${v}" aria-checked="${S.size === v}">${SKIN === 'google' && S.size === v ? icon('check') : ''}${t}</button>`).join('')}</div></div>
        <button class="set" role="switch" data-act="dark" aria-checked="${S.dark}"><span class="sl">${icon('moon')}ダークモード</span><span class="sw"><i>${icon(S.dark ? 'check' : 'x')}</i></span></button>
      </div>${window.appInstall && appInstall.can() ? `<h3>アプリ</h3><div class="grp"><button class="set" data-act="install"><span class="sl">${icon('home')}ホーム画面に追加</span><span class="go">追加</span></button></div>` : ''}<h3>情報</h3><div class="grp">
        <div class="set"><span class="sl">${icon('pin')}地域</span><span class="sv">${D.area}</span></div>
        <div class="set"><span class="sl">${icon('clock')}更新</span><span class="sv">5分ごと</span></div>
        <div class="set"><span class="sl">${icon('home')}避難所</span><span class="sv">町の一覧<br>令和6年3月</span></div>
        <div class="set"><span class="sl">${icon('map')}地図</span><span class="sv">OpenFreeMap</span></div>
      </div></div>`;
  }
  function applyPrefs() {
    root.dataset.size = S.size; root.dataset.theme = S.dark ? 'dark' : 'light';
    try { localStorage.setItem(KEY, JSON.stringify({ size: S.size, dark: S.dark })); } catch (e) {}
  }

  /* ---------- シート ---------- */
  const fitH = (h, max) => { if (!S.sel) return h; const p = parseFloat(getComputedStyle(body).paddingBottom); return Math.min(max, head.offsetTop + head.offsetHeight + body.firstElementChild.offsetHeight + p + 14); };
  function detents() {
    const H = $('#app').offsetHeight, rem = parseFloat(getComputedStyle(root).fontSize), nav = $('#tabs').offsetHeight, top = $('#bar').getBoundingClientRect().bottom;
    if (SKIN === 'apple') return [nav + 5.6 * rem + 46, fitH(H * .47, H - top - 10), H - top - 10];
    if (SKIN === 'google') return [nav + 8.9 * rem + 26, fitH(H * .52, H - Math.max(72, top + 8)), H - Math.max(72, top + 8), nav + 28];   // 3 = つまみだけ（地図を大きく）
    return [H * .27, fitH(H * .45, H - top - 48), H - top - 48];
  }
  let sh = 0;
  function setH(h, anim) { sh = h; sheet.classList.toggle('anim', !!anim); root.classList.toggle('shanim', !!anim); root.style.setProperty('--sh', h + 'px'); }
  function snap(i, anim = true) {
    S.d = i; root.style.setProperty('--nav', $('#tabs').offsetHeight + 'px'); const d = detents(); sheet.dataset.d = i; root.dataset.d = i; setH(d[i], anim); root.classList.toggle('full', d[i] >= d[2] - 4); if (i === 0 || i === 3) body.scrollTop = 0;
  }
  const pad = () => ({ top: Math.max(...[...document.querySelectorAll('#bar,#top .filters,#top .notice,#top .legend:not(.v)')].map(e => e.getBoundingClientRect().bottom)) + (S.tab === 'hazard' && !S.sel ? { s: 84, m: 90, l: 118 }[S.size] : 24), ...(innerWidth >= 760 ? { bottom: 40, left: 450, right: 60 } : { bottom: Math.min(sh, innerHeight * .68) + (S.sel ? 20 : S.tab === 'shelter' ? 56 : 24), left: 30, right: 30 }) });

  const off = () => { const p = pad(); return [(p.left - p.right) / 2, (p.top - p.bottom) / 2]; };

  /* ---------- 操作：スワイプ ---------- */
  let g = null, moved = false;
  const pt = e => e.touches ? e.touches[0] : e;
  function down(e) {
    if (e.touches && e.touches.length > 1) { g = null; return; }
    if (e.button) return; const p = pt(e), t = e.target; moved = false;
    if (t.closest('.mini')) return;
    const m = t.closest('#menu'), s = t.closest('#sheet'), st = t.closest('#settings'); if (!m && !s && !st) return;
    const hs = s && t.closest('.hs'), hscroll = hs && hs.scrollWidth > hs.clientWidth + 4 ? hs : null;
    g = { x: p.clientX, y: p.clientY, h: sh, m, s, st, hscroll, sl: hscroll ? hscroll.scrollLeft : 0, top: body.scrollTop, inBody: !!t.closest('#body'), ax: '', touch: !!e.touches, vt: performance.now(), vy: p.clientY, v: 0 };
  }
  function move(e) {
    if (!g) return; const p = pt(e), dx = p.clientX - g.x, dy = p.clientY - g.y;
    if (g.s && !g.hscroll && (!g.inBody || !root.classList.contains('full')) && e.cancelable) e.preventDefault();   // ブラウザの引っ張り更新などに指の動きを取られないようにする
    if (!g.ax) { if (Math.hypot(dx, dy) < 7) return; g.ax = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; moved = true;
      if (g.s && g.ax === 'y' && g.inBody) { const full = sh >= detents()[2] - 4; if (SKIN === 'microsoft' || (full && !(g.top <= 0 && dy > 0)) || (g.top > 0)) g.ax = 'scroll'; } }
    if (g.ax === 'scroll') { if (!g.touch) body.scrollTop = g.top - dy; return; }
    if (g.ax === 'x' && g.hscroll) { if (!g.touch) g.hscroll.scrollLeft = g.sl - dx; return; }
    if (e.cancelable) e.preventDefault();
    if (g.ax === 'y' && g.s) { const d = detents(); setH(Math.max(d[3], Math.min(d[2] + 10, g.h - dy))); const n = performance.now(); if (n - g.vt > 16) { g.v = (p.clientY - g.vy) / (n - g.vt); g.vt = n; g.vy = p.clientY; } }
    else if (g.ax === 'x') {
      if (g.s) { const c = body.firstElementChild; c.style.transition = 'none'; c.style.transform = `translateX(${dx * .8}px)`; c.style.opacity = 1 - Math.min(.6, Math.abs(dx) / 320); }
      else if (g.m && dx < 0) { g.m.style.transition = 'none'; g.m.style.transform = `translateX(${dx}px)`; }
      else if (g.st && dx > 0) { g.st.style.transition = 'none'; g.st.style.transform = `translateX(${dx}px)`; }
    }
    g.dx = dx;
  }
  function up() {
    if (!g) return; const q = g; g = null;
    if (q.ax === 'y' && q.s) { const d = detents(), aim = sh - q.v * 180, go = sh - q.h; let b = 0; d.forEach((v, i) => { if (Math.abs(v - aim) < Math.abs(d[b] - aim)) b = i; }); if (b === 3 && S.d && S.d < 3 && sh > (d[0] + d[3]) / 2) b = 0;
      // 少し動かしただけでも、その向きの次の高さへ進める
      if (Math.abs(d[b] - q.h) < 5 && Math.abs(go) > 24) { let n = -1; d.forEach((v, i) => { if ((v - q.h) * go > 0 && Math.abs(v - q.h) > 4 && (n < 0 || Math.abs(v - q.h) < Math.abs(d[n] - q.h))) n = i; }); if (n >= 0) b = n; }
      snap(b); }
    if (q.ax === 'x' && !q.hscroll) {
      if (q.s) { const c = body.firstElementChild; c.style.transition = ''; if (Math.abs(q.dx) > 60) swipe(q.dx < 0 ? 1 : -1); else { c.style.transform = ''; c.style.opacity = ''; } }
      if (q.m) { q.m.style.transition = q.m.style.transform = ''; if (q.dx < -50) menu(false); }
      if (q.st) { q.st.style.transition = q.st.style.transform = ''; if (q.dx > 80) settings(false); }
    }
    setTimeout(() => moved = false, 0);
  }
  function swipe(dir) {   // 詳細：前後の項目　一覧：前後の画面
    if (S.sel) { const a = items(), i = a.findIndex(o => o.k === S.sel.k && o.id === S.sel.id), n = a[(i + dir + a.length) % a.length]; open(n.k, n.id, dir); }
    else { const i = ORDER.indexOf(S.tab) + dir; if (ORDER[i]) tab(ORDER[i], dir); else { const c = body.firstElementChild; c.style.transform = c.style.opacity = ''; } }
  }
  document.addEventListener('touchstart', down, { passive: true }); document.addEventListener('touchmove', move, { passive: false }); document.addEventListener('touchend', up); document.addEventListener('touchcancel', up);
  let lastTouch = 0; document.addEventListener('touchstart', () => lastTouch = Date.now(), { passive: true });
  document.addEventListener('mousedown', e => { if (Date.now() - lastTouch > 800) down(e); }); document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
  document.addEventListener('dragstart', e => e.preventDefault());

  /* ---------- 操作：タップ ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return; if (moved) { e.preventDefault(); return; }
    const v = b.dataset.v;
    ({
      menu: () => menu(!root.classList.contains('menu')), closeMenu: () => menu(false),
      tab: () => { menu(false); v === 'settings' ? settings(true) : tab(v); },
      filter: () => { S.filter = v; S.sel = null; drawTools(); drawSheet(); drawMap(); },
      open: () => open(b.dataset.k, b.dataset.id), close: () => close(),
      grab: () => snap(S.d === 3 ? 0 : (S.d + 1) % 3), fit: () => fit(), me: () => map && map.easeTo({ center: [D.me.lon, D.me.lat], zoom: 14.5, offset: off() }),
      size: () => { S.size = v; applyPrefs(); drawSettings(); snap(S.d, false); $(`#settings [data-v="${v}"]`).focus(); },
      dark: () => { S.dark = !S.dark; applyPrefs(); drawSettings(); restyle(); $('#settings [data-act=dark]').focus(); },
      closeSettings: () => settings(false), install: () => { settings(false); appInstall.add(); }, reload: () => location.reload()
    })[b.dataset.act]();
  });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (root.classList.contains('menu')) menu(false); else if (root.classList.contains('settings')) settings(false); else if (S.sel) close(); });
  function menu(on) { root.classList.toggle('menu', on); $('#menu').inert = !on; if (on) $('#menu button').focus({ preventScroll: true }); }
  function settings(on) { root.classList.toggle('settings', on); $('#settings').inert = !on; if (on) drawSettings(); else $('#menuBtn').focus({ preventScroll: true }); }
  function tab(t, dir) { const min = S.d === 3 && S.tab !== t; S.tab = t; S.filter = 'all'; S.sel = null; root.dataset.tab = t; drawTabs(); drawTools(); drawSheet(dir); snap(min ? 3 : 0); drawMap(); fit(); }
  function open(k, id, dir) {
    if (k === 'port') { const r = D.routes.filter(x => x.a === id || x.b === id); if (r.length === 1) { k = 'route'; id = r[0].id; } }
    if (!S.sel) S.min = S.d === 3; S.sel = { k, id }; drawSheet(dir); snap(k === 'shelter' ? 2 : 1); drawMap(); focus();
  }
  function close() { S.sel = null; drawSheet(); snap(S.min ? 3 : 0); S.min = false; drawMap(); fit(); }

  /* ---------- 地図 ---------- */
  D.routes.forEach(r => { const c = G.ferries[r.id], p = port(r.a), d = q => Math.hypot(q[0] - p.lon, q[1] - p.lat); if (d(c[0]) > d(c[c.length - 1])) c.reverse(); });
  let map, small, marks = [], minis = [], bad = false;
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const line = c => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } });
  const fc = a => ({ type: 'FeatureCollection', features: a });
  const wid = (a, b, c) => ['interpolate', ['linear'], ['zoom'], 10, a, 13, b, 16, c];
  const col = () => ['match', ['get', 's'], 'x', css('--m-red'), 'w', css('--m-org'), css('--m-ok')];
  function near(p, r) { return G.dangers.concat(G.closures.filter(c => c.s === 'x').map(c => c.p)).filter(q => Math.hypot((q[0] - p[0]) * 92000, (q[1] - p[1]) * 110940) < r); }

  function layers(m, isMini) {
    const lab = m.getStyle().layers.find(l => l.type === 'symbol'), before = lab && lab.id, rd = { 'line-cap': 'round', 'line-join': 'round' };
    const add = l => m.addLayer(l, before), empty = { type: 'geojson', data: fc([]) };
    m.addSource('safe', empty); m.addSource('safe2', empty); m.addSource('roads', { type: 'geojson', data: G.roads });
    if (!isMini) {
      m.addSource('ferry', { type: 'geojson', data: fc(D.routes.map(r => ({ ...line(G.ferries[r.id]), properties: { id: r.id, s: r.c === 'red' ? 'x' : r.c === 'org' ? 'w' : 'o' } }))) });
      add({ id: 'ferry', type: 'line', source: 'ferry', layout: rd, paint: { 'line-color': col(), 'line-width': wid(2.4, 3.5, 5), 'line-dasharray': [.1, 2] } });
      add({ id: 'road-case', type: 'line', source: 'roads', layout: rd, paint: { 'line-color': css('--m-case'), 'line-width': wid(4.5, 8, 17) } });
      add({ id: 'road', type: 'line', source: 'roads', layout: rd, paint: { 'line-color': col(), 'line-width': wid(2.4, 5, 12) } });
      m.on('click', 'road', e => { const c = e.features[0].properties.c; if (c) open('road', c); });
    }
    add({ id: 'ngroad', type: 'line', source: 'roads', filter: ['==', ['get', 's'], 'x'], layout: { ...rd, visibility: 'none' }, paint: { 'line-color': css('--m-red'), 'line-width': wid(2.4, 5, 10) } });
    add({ id: 'safe2', type: 'line', source: 'safe2', layout: rd, paint: { 'line-color': css('--m-safe'), 'line-opacity': .55, 'line-width': wid(2, 4, 8) } });
    add({ id: 'safe-case', type: 'line', source: 'safe', layout: rd, paint: { 'line-color': css('--m-case'), 'line-width': wid(6, 10, 15) } });
    add({ id: 'safe', type: 'line', source: 'safe', layout: rd, paint: { 'line-color': css('--m-safe'), 'line-width': wid(3.6, 6.5, 10) } });
  }
  function mk(m, store, lon, lat, cls, html, label, act, anchor = 'center') {
    const el = document.createElement(act ? 'button' : 'div'); el.className = 'mk ' + cls; el.innerHTML = html; if (label) el.setAttribute('aria-label', label);
    if (act) { el.dataset.act = 'open'; el.dataset.k = act[0]; el.dataset.id = act[1]; }
    store.push(new maplibregl.Marker({ element: el, anchor }).setLngLat([lon, lat]).addTo(m));
  }
  const setSafe = (m, s) => { const r = s && G.routes[s.id]; m.getSource('safe').setData(fc(r && r.main ? [line(r.main)] : [])); m.getSource('safe2').setData(fc(r ? r.local.map(line) : [])); m.setLayoutProperty('ngroad', 'visibility', s ? 'visible' : 'none'); };

  function drawMap() {
    if (!map || !map.getSource('safe')) return;
    const f = S.filter, on = (id, v) => map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'), T = S.tab === 'traffic';
    on('ferry', T && f !== 'road'); const ro = T && f !== 'route' && !(S.sel && S.sel.k === 'route'); on('road', ro); on('road-case', ro);
    const sel = S.sel && S.sel.k === 'shelter' && D.shelters.find(s => s.id === S.sel.id); setSafe(map, sel);
    marks.forEach(m => m.remove()); marks = [];
    const cur = (k, id) => S.sel && S.sel.k === k && S.sel.id === id ? ' on' : '';
    // 航路を選んだら、その航路と代わりの便だけを出す
    const one = S.sel && S.sel.k === 'route' && D.routes.find(r => r.id === S.sel.id), shown = one ? D.routes.filter(r => r === one || r.id === one.alt) : D.routes;
    map.setFilter('ferry', ['in', ['get', 'id'], ['literal', shown.map(r => r.id)]]);
    if (T) {
      if (ro) D.roads.filter(r => r.c !== 'ok').forEach(r => { const c = G.closures.find(x => x.id === r.id), p = r.lon ? [r.lon, r.lat] : c.p; mk(map, marks, p[0], p[1], `rd ${r.c}` + cur('road', r.id), `<span class="ci">${icon(stIcon(r.c))}</span><span class="lb">${r.w}</span>`, `${r.name} ${r.place} ${r.w}`, ['road', r.id]); });
      if (f !== 'road') {
        shown.forEach(r => { const c = G.ferries[r.id], p = mid(c, .36); mk(map, marks, p[0], p[1], `fy ${r.c}` + cur('route', r.id), `<span class="ci">${icon(stIcon(r.c))}</span><span class="lb">${r.w}</span>`, `${routeName(r)} ${r.w}`, ['route', r.id]); });
        D.ports.filter(p => shown.some(r => r.a === p.id || r.b === p.id)).forEach(p => { const rs = D.routes.filter(r => r.a === p.id || r.b === p.id), c = rs.every(r => r.c === 'red') ? 'red' : 'ok'; mk(map, marks, p.lon, p.lat, `pt ${c} ${p.side}`, `<span class="ci">${icon('anchor')}</span><span class="lb">${p.name}</span>`, p.name, ['port', p.id]); });
      }
    }
    if (S.tab === 'shelter') { items().reverse().forEach(o => { const s = D.shelters.find(x => x.id === o.id); if (!s.lon) return; mk(map, marks, s.lon, s.lat, `sh ${o.c}` + cur('shelter', s.id), `<span class="ci">${s.id}</span><span class="lb">${s.open ? icon('man') + s.now + (s.cap ? '/' + s.cap : '人') : '未開設'}</span>`, `${s.name} ${o.w}`, ['shelter', s.id], 'top'); });
      if (sel && sel.lon) near([sel.lon, sel.lat], 1500).forEach(p => mk(map, marks, p[0], p[1], 'ng', icon('x'), '危険')); }
    if (S.tab === 'hazard') items().slice().reverse().forEach(o => { const h = D.hazards.find(x => x.id === o.id); mk(map, marks, h.lon, h.lat, `hz ${o.c}` + cur('hazard', h.id), `<span class="ci">${icon(h.t)}</span>`, `${h.name} ${o.w}`, ['hazard', h.id]); });
    mk(map, marks, D.me.lon, D.me.lat, 'here', '<i></i>', '現在地');
  }
  function mid(c, at = .5) { let L = 0; const d = c.slice(1).map((p, i) => { const l = Math.hypot(p[0] - c[i][0], p[1] - c[i][1]); L += l; return l; }); let t = L * at; for (let i = 0; i < d.length; i++) { if (t <= d[i]) { const k = t / d[i]; return [c[i][0] + (c[i + 1][0] - c[i][0]) * k, c[i][1] + (c[i + 1][1] - c[i][1]) * k]; } t -= d[i]; } return c[0]; }
  let touched = false;   // 地図を自分で動かしたあとは、画面の高さが変わっても位置を戻さない
  function fit() { map && map.fitBounds(D.bounds[S.tab], { padding: pad(), duration: 600 }); }
  function focus() {
    if (!map || !S.sel) return; const { k, id } = S.sel, o = { padding: pad(), duration: 600 };
    if (k === 'route') { const b = new maplibregl.LngLatBounds(); G.ferries[id].forEach(p => b.extend(p)); map.fitBounds(b, { ...o, maxZoom: 14, padding: Object.fromEntries(Object.entries(o.padding).map(([a, v]) => [a, v + 34])) }); return; }
    const x = k === 'road' ? D.roads.find(r => r.id === id) : k === 'port' ? port(id) : k === 'shelter' ? D.shelters.find(s => s.id === id) : D.hazards.find(h => h.id === id);
    if (k === 'shelter' && !x.lon) return;
    const p = x.lon ? [x.lon, x.lat] : G.closures.find(c => c.id === id).p; map.easeTo({ center: p, zoom: 14, offset: off(), duration: 600 });
  }
  const opts = style => ({ style, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, minZoom: 5, maxZoom: 19, localIdeographFontFamily: '"Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif', preserveDrawingBuffer: !!Q.get('shot') });
  async function mini(s) {
    if (small) { small.remove(); small = null; }
    let st; try { st = await mapStyle(SKIN, S.dark); } catch (e) { return; }
    const box = $('#mini'); if (!box || !S.sel || S.sel.id !== s.id) return;
    const m = small = new maplibregl.Map({ container: box, center: [s.lon, s.lat], zoom: 14.2, ...opts(st) }); m.touchZoomRotate.disableRotation(); if (matchMedia('(pointer:coarse)').matches) m.dragPan.disable();   // 1本指は画面のスクロール、2本指で拡大
    m.on('load', () => { layers(m, true); setSafe(m, s); near([s.lon, s.lat], 1800).forEach(p => mk(m, minis, p[0], p[1], 'ng', icon('x'), '危険')); mk(m, minis, D.me.lon, D.me.lat, 'here', '<i></i>', '現在地'); mk(m, minis, s.lon, s.lat, 'sh on ' + shSt(s).c, `<span class="ci">${s.id}</span>`, s.name); m.ready = true; });
  }
  async function restyle() {
    const st = await mapStyle(SKIN, S.dark); map.setStyle(st, { diff: false }); map.once('style.load', () => { layers(map); drawMap(); }); if (S.sel) drawSheet();
  }
  async function boot() {
    let st; try { st = await mapStyle(SKIN, S.dark); } catch (e) { $('#maperr').hidden = false; return; }
    map = new maplibregl.Map({ container: 'map', bounds: D.bounds.traffic, fitBoundsOptions: { padding: pad() }, ...opts(st) });
    map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
    const z = () => { const v = map.getZoom(); root.dataset.z = v < 11.9 ? 0 : v < 13 ? 1 : 2; }; map.on('zoom', z); z();
    map.on('movestart', e => { if (e.originalEvent) touched = true; });
    map.on('style.load', () => { if (!map.getSource('safe')) { layers(map); drawMap(); } });
    window.__map = map; window.__mini = () => small;
  }

  /* ---------- 5分ごとの更新 ---------- */
  function clock() { const d = new Date(Math.floor(Date.now() / 3e5) * 3e5); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }
  let last = '';
  function tick() {
    // 圏外のときは時刻を進めず、最後に更新した時刻を出す
    const on = navigator.onLine; root.classList.toggle('offline', !on);
    if (!on && !last) { try { last = localStorage.getItem('saigai-app-time') || '--:--'; } catch (e) { last = '--:--'; } }
    if (!on) { $('#clock').textContent = 'オフライン ' + last; return; }
    const c = clock(), first = !last; if (c === last) { $('#clock').innerHTML = `${c}<span class="u"> 更新</span>`; return; }
    last = c; try { localStorage.setItem('saigai-app-time', c); } catch (e) {} $('#clock').innerHTML = `${c}<span class="u"> 更新</span>`; if (first) return;
    D.shelters.forEach(s => { if (s.open) s.now = Math.max(0, s.now + Math.round(Math.random() * 6 - 1)); });   // デモの増減
    D.hazards.forEach(h => { if (h.val) h.val = Math.max(.3, h.val + (Math.random() - .5) * .1); });
    if (!S.sel) drawSheet(); drawMap();
  }

  window.__app = { open, tab, settings, menu, close, snap, S, applyPrefs, restyle, drawSettings };
  root.dataset.tab = S.tab; applyPrefs(); drawTabs(); drawTools(); drawSheet(); tick(); drawSettings(); snap(0, false); boot(); setInterval(tick, 5000);
  addEventListener('online', tick); addEventListener('offline', tick);
  addEventListener('resize', () => { snap(S.d, false); if (!touched && !S.sel) fit(); });
})();
