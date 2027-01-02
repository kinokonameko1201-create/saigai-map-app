// ホーム画面への追加、オフライン保存
(function () {
  const root = document.documentElement, app = document.querySelector('#app');
  const standalone = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  app.append(document.querySelector('#demobar'));
  // Safariは上端の色を枠全体に広げるので、「デモ」の帯をボタンの上に置く
  if (ios && /Version\/.*Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPT\/|Brave/.test(navigator.userAgent) && !navigator.brave) { root.classList.add('low'); dispatchEvent(new Event('resize')); }
  // iPhoneのホーム画面から開いたとき：「デモ」の帯はボタンの上、画面の上端は不透明な帯。高さは実際に描ける高さに合わせる
  if (ios && standalone()) {
    root.classList.add('iosapp', 'low');
    const edge = document.createElement('div'); edge.id = 'edge'; app.append(edge);
    let h = 0; const size = () => { h = innerHeight; root.style.setProperty('--ih', h + 'px'); };
    size(); addEventListener('resize', size, { capture: true }); dispatchEvent(new Event('resize'));
    for (const t of [500, 1000, 2000, 4000]) setTimeout(() => { if (innerHeight !== h) dispatchEvent(new Event('resize')); }, t);
  }
  let ev = null;
  const bar = document.createElement('div'); bar.id = 'install'; bar.hidden = true; app.append(bar);
  const show = v => { bar.hidden = !v; root.classList.toggle('installing', v); };
  const seen = () => { try { return localStorage.getItem('saigai-app-seen'); } catch (e) { return 0; } };
  const close = () => { show(false); try { localStorage.setItem('saigai-app-seen', 1); } catch (e) {} };
  const HOW = ios ? '共有ボタン →「ホーム画面に追加」' : 'ブラウザのメニュー →「ホーム画面に追加」';
  function draw(how) {
    bar.innerHTML = how ? `<span>${HOW}</span><button class="x" aria-label="閉じる">${icon('x')}</button>` : `<span>アプリとして使う</span><button class="add">追加</button><button class="x" aria-label="閉じる">${icon('x')}</button>`;
    bar.querySelector('.x').onclick = close; const a = bar.querySelector('.add'); if (a) a.onclick = add;
  }
  async function add() {
    if (ev) { const e = ev; ev = null; e.prompt(); await e.userChoice; close(); } else { draw(true); show(true); }
  }
  window.appInstall = { can: () => !standalone(), add };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; if (!seen()) { draw(); show(true); } });
  addEventListener('appinstalled', close);
  if (ios && !standalone() && !seen()) { draw(); show(true); }

  // 新しい版が届いたら、開いた直後に限り自動で入れ替える
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    let touched = false; addEventListener('pointerdown', () => touched = true, { once: true, capture: true });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!touched && performance.now() < 15000) location.reload(); }, { once: true });
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then(() => setTimeout(keep, 4000)).catch(() => {});
  // 大崎上島町の地図を先に保存する
  async function keep() {
    if (!navigator.onLine || !navigator.serviceWorker.controller) return;
    try {
      const t = (await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0], list = [];
      const X = (l, z) => Math.floor((l + 180) / 360 * 2 ** z), Y = (l, z) => Math.floor((1 - Math.asinh(Math.tan(l * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
      for (let z = 8; z <= 14; z++) for (let x = X(132.835, z); x <= X(132.945, z); x++) for (let y = Y(34.29, z); y <= Y(34.2, z); y++) list.push(t.replace('{z}', z).replace('{x}', x).replace('{y}', y));
      while (list.length) await Promise.all(list.splice(0, 4).map(u => fetch(u).catch(() => {})));
      root.dataset.saved = 1;
    } catch (e) {}
  }
})();
