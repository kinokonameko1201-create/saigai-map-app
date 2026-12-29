// 川・山のカメラ画像。デモ用に描画する。本番は <img> に差し替える。
window.drawCamera = function (cv, h, time) {
  const W = cv.width = 720, H = cv.height = 420, g = cv.getContext('2d');
  let s = 7 + h.id.charCodeAt(1) * 131 + (h.id.charCodeAt(2) || 0) * 17;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const bad = h.lv >= 2, hz = H * .36;
  const poly = (c, a) => { g.fillStyle = c; g.beginPath(); a.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const lin = (y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };

  g.fillStyle = bad ? lin(0, hz * 1.3, '#59646b', '#a3abab') : lin(0, hz * 1.3, '#8b9da8', '#ced6d6'); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * hz * .8, R = 60 + r() * 130, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, bad ? 'rgba(66,76,82,.2)' : 'rgba(240,244,244,.2)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  const ridge = (y, a, c) => { const ph = r() * 9, pts = [[0, H]]; for (let x = 0; x <= W; x += 8) pts.push([x, y - Math.sin(x / 130 + ph) * a - Math.sin(x / 47 + ph * 2) * a * .3 - r() * 3]); pts.push([W, H]); poly(c, pts); };
  const trees = (n, y0, y1, cs) => { for (let i = 0; i < n; i++) { const t = i / n, y = y0 + (y1 - y0) * t + r() * 6, R = 3 + t * 9 + r() * 3; g.fillStyle = cs[r() * cs.length | 0]; g.beginPath(); g.ellipse(r() * W, y, R, R * (.8 + r() * .5), 0, 0, 7); g.fill(); } };

  if (h.t === 'river') {
    ridge(hz - 34, 22, bad ? '#6d7b7c' : '#8fa3a0'); ridge(hz - 10, 12, bad ? '#465650' : '#5f7a68');
    trees(180, hz - 14, hz + 6, ['#3c4f42', '#4a5f4b', '#33463b']);
    g.fillStyle = lin(hz, H, '#5f6d52', '#46543d'); g.fillRect(0, hz, W, H);
    for (let i = 0; i < 1500; i++) { const y = hz + Math.pow(r(), 1.6) * (H - hz), k = (y - hz) / (H - hz); g.fillStyle = r() > .5 ? 'rgba(120,136,92,.35)' : 'rgba(40,52,34,.35)'; g.fillRect(r() * W, y, 1 + k * 4, 1 + k * 5); }
    const vx = W * .52, vy = hz + 2;
    const at = (b, t) => [vx + (b - vx) * (.17 + .83 * t), vy + (H - vy) * Math.pow(t, 1.15)];           // 奥行き t の点
    const TL = -W * .02, TR = W * 1.02, BL = W * .3, BR = W * .74;          // 堤防の上・底
    [[TL - 90, TL, '#8b8d86'], [TR, TR + 90, '#8b8d86']].forEach(q => poly(q[2], [at(q[0], .03), at(q[1], .03), at(q[1], 1), at(q[0], 1)]));
    poly(lin(hz, H, '#8d8f88', '#a4a59c'), [at(TL, .03), at(BL, .03), at(BL, 1), at(TL, 1)]);
    poly(lin(hz, H, '#777a75', '#8c8e87'), [at(BR, .03), at(TR, .03), at(TR, 1), at(BR, 1)]);
    g.strokeStyle = 'rgba(40,44,42,.28)'; g.lineWidth = 1;
    for (let i = 1; i < 6; i++) [[TL, BL], [TR, BR]].forEach(q => { const b = q[0] + (q[1] - q[0]) * i / 6; g.beginPath(); g.moveTo(...at(b, .03)); g.lineTo(...at(b, 1)); g.stroke(); });
    for (let i = 0; i < 14; i++) { const t = .04 * Math.pow(1.27, i); [[TL, BL], [BR, TR]].forEach(q => { g.beginPath(); g.moveTo(...at(q[0], t)); g.lineTo(...at(q[1], t)); g.stroke(); }); }
    const f = [.1, .42, .84, 1.3][h.lv], L = BL + (TL - BL) * f, Rr = BR + (TR - BR) * f;
    const col = [['#8fa5a6', '#33575c'], ['#97a096', '#55644f'], ['#a59a86', '#6d5a3c'], ['#b3aa9a', '#6a553a']][h.lv];
    // 水面。氾濫時は岸を越えて不規則に広がる
    const edge = (b, side) => { const a = []; for (let i = 0; i <= 40; i++) { const t = i / 40, q = at(b, t), w = h.lv === 3 ? (Math.sin(i * .9 + side) * 26 + Math.sin(i * 2.3) * 14 + 46) * (.25 + t) : Math.sin(i * 1.7 + side) * 3 * t; a.push([q[0] + side * w, q[1]]); } return a; };
    const shape = edge(L, -1).concat(edge(Rr, 1).reverse()); poly(lin(hz, H, col[0], col[1]), shape);
    g.save(); g.beginPath(); shape.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.clip();
    for (let i = 0; i < 60; i++) { const t = r(), y = vy + (H - vy) * t, x = r() * W, w = (60 + r() * 150) * (.3 + t), q = g.createRadialGradient(0, 0, 0, 0, 0, w); q.addColorStop(0, r() > .5 ? 'rgba(214,212,200,.16)' : 'rgba(40,32,20,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(1, .13); g.fillStyle = q; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); }
    for (let i = 0; i < 520; i++) {
      const t = Math.pow(r(), 1.1), y = vy + (H - vy) * Math.pow(t, 1.15), x = r() * W, w = (5 + r() * 20) * (.2 + t), up = (1.5 + r() * 2.5) * t * (1 + h.lv * .5);
      g.strokeStyle = r() > .35 ? `rgba(236,234,224,${.1 + h.lv * .05})` : 'rgba(30,24,14,.2)'; g.lineWidth = .5 + t * 1.3; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .3, y - up * 2, x, y); g.quadraticCurveTo(x + w * .5, y + up, x + w, y - up * .5); g.stroke();
    }
    g.restore();
    if (h.lv === 3) for (let i = 0; i < 16; i++) { const y = hz + 26 + r() * (H - hz), x = r() < .5 ? r() * W * .2 : W * (.8 + r() * .2); g.fillStyle = '#4b5f42'; for (let j = 0; j < 9; j++) { g.beginPath(); g.ellipse(x + (r() - .5) * 26, y + (r() - .5) * 6, 3 + r() * 6, 5 + r() * 9, 0, 0, 7); g.fill(); } }
    // 水位標
    const px = at(TL + (BL - TL) * .62, .62), ph = 120; g.fillStyle = '#eef0ec'; g.fillRect(px[0], px[1] - ph, 17, ph + (h.lv < 2 ? 14 : -10));
    for (let i = 0; i < 8; i++) { g.fillStyle = i < 2 ? '#c8202a' : i < 4 ? '#e4a400' : '#23292c'; g.fillRect(px[0], px[1] - ph + i * 15, i % 2 ? 9 : 17, 5); }
    if (h.lv === 3) for (let i = 0; i < 9; i++) { const a = at(TL + r() * (TR - TL), .3 + r() * .7); g.strokeStyle = 'rgba(66,50,30,.8)'; g.lineWidth = 2 + r() * 4; g.beginPath(); g.moveTo(...a); g.lineTo(a[0] + 12 + r() * 34, a[1] + r() * 9 - 4); g.stroke(); }
  } else {
    ridge(hz * .62, 26, bad ? '#6d7b7c' : '#8fa3a0');
    const top = x => H * .2 + Math.pow((x - W * .52) / W, 2) * H * .9; const hill = [[0, H]]; for (let x = 0; x <= W; x += 8) hill.push([x, top(x) - r() * 5]); hill.push([W, H]);
    poly('#3d4f3d', hill); g.save(); g.beginPath(); hill.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.clip();
    trees(1500, H * .17, H * .82, ['#3c5240', '#4b6349', '#2f4336', '#587052', '#445a40']);
    if (h.lv >= 2) {
      const w = h.lv === 3 ? 1 : .3, scar = [[W * .5, H * .3], [W * .56, H * .29], [W * (.56 + .07 * w), H * .5], [W * (.56 + .15 * w), H * .82], [W * (.5 - .16 * w), H * .82], [W * (.5 - .05 * w), H * .5]];
      poly(lin(H * .28, H * .85, '#a07a4f', '#6d4c2c'), scar); g.save(); g.beginPath(); scar.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.clip();
      for (let i = 0; i < 700; i++) { g.fillStyle = r() > .5 ? 'rgba(60,38,18,.4)' : 'rgba(196,160,112,.32)'; g.fillRect(W * .3 + r() * W * .45, H * .28 + r() * H * .56, 1 + r() * 5, 4 + r() * 18); } g.restore();
    }
    g.restore();
    poly('#5c6062', [[0, H * .82], [W, H * .8], [W, H], [0, H]]); g.strokeStyle = '#d9dad4'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, H * .97); g.lineTo(W, H * .95); g.stroke();
    if (h.lv === 3) for (let i = 0; i < 420; i++) { const x = W * .52 + (r() + r() - 1) * W * .26; g.fillStyle = ['#7d5a36', '#5e4226', '#94714a', '#6b675e'][r() * 4 | 0]; g.beginPath(); g.ellipse(x, H * (.79 + r() * .14), 4 + r() * 13, 3 + r() * 9, r() * 3, 0, 7); g.fill(); }
    g.fillStyle = '#c3c7c5'; g.fillRect(0, H * .785, W * (h.lv === 3 ? .27 : 1), 9); if (h.lv === 3) g.fillRect(W * .78, H * .785, W, 9);
    for (let x = 12; x < W; x += 56) if (h.lv < 3 || x < W * .27 || x > W * .78) g.fillRect(x, H * .785, 6, 30);
  }
  // 雨・ノイズ・周辺減光
  g.lineWidth = 1; for (let i = 0; i < [0, 90, 260, 340][h.lv]; i++) { const x = r() * W, y = r() * H, l = 10 + r() * 22; g.strokeStyle = `rgba(228,234,236,${.1 + r() * .24})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * .2, y + l); g.stroke(); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > .5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.06)'; g.fillRect(r() * W, r() * H, 2, 2); }
  const v = g.createRadialGradient(W / 2, H / 2, H * .4, W / 2, H / 2, W * .64); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
};
