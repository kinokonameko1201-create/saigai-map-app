// OpenFreeMap の liberty スタイルを読み込み、型と明暗に合わせて色を変える。
(function () {
  const URL_ = 'https://tiles.openfreemap.org/styles/liberty';
  const C = {
    apple: {
      light: { land: '#f7f3ea', wood: '#d3e7bf', grass: '#dcecc9', town: '#f0ebe0', water: '#a5d6ee', river: '#7fbfe0', road: '#ffffff', main: '#fff4cf', edge: '#d8d0c0', bld: '#e6dfd2', text: '#4d4a45', halo: '#fffdf8', sea: '#3d7ea3' },
      dark: { land: '#2a2c2f', wood: '#26382d', grass: '#2b3b30', town: '#303235', water: '#12293a', river: '#2a566f', road: '#4b4e53', main: '#66624f', edge: '#1e2022', bld: '#383a3e', text: '#d5d5d8', halo: '#1d1f21', sea: '#7fb2d1' }
    },
    google: {
      light: { land: '#f4f5f3', wood: '#c6e8cc', grass: '#d5efd6', town: '#eceeec', water: '#90dbee', river: '#66c3dc', road: '#d5dee4', main: '#b4c5d2', edge: '#ffffff', bld: '#e1e5e4', text: '#3c4a4d', halo: '#ffffff', sea: '#1d7a90' },
      dark: { land: '#1b2624', wood: '#17352c', grass: '#1b3a31', town: '#21302d', water: '#062f3c', river: '#175a6c', road: '#3c4c4b', main: '#566c6d', edge: '#151d1c', bld: '#283634', text: '#c4d0cd', halo: '#101816', sea: '#6fb9cb' }
    },
    microsoft: {
      light: { land: '#f1f0ec', wood: '#d6e2c3', grass: '#e0e8d1', town: '#e8e6e1', water: '#b5d3e8', river: '#86b5d6', road: '#ffffff', main: '#ffffff', edge: '#b9b6b0', bld: '#dad7d1', text: '#424242', halo: '#ffffff', sea: '#2f6690' },
      dark: { land: '#262626', wood: '#28332a', grass: '#2c372d', town: '#2e2e2e', water: '#17283a', river: '#32587c', road: '#474747', main: '#5e5e5e', edge: '#171717', bld: '#363636', text: '#d6d6d6', halo: '#1a1a1a', sea: '#8fb8dc' }
    }
  };
  const DROP = /natural_earth|building-3d|shield|one_way|pattern|wetland|poi_transit|boundary|airport|hatching/;
  let raw;
  window.mapStyle = async function (skin, dark) {
    raw = raw || fetch(URL_).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { raw = null; throw e; });
    const s = JSON.parse(JSON.stringify(await raw)), c = C[skin][dark ? 'dark' : 'light'];
    delete s.sprite; delete s.sources.ne2_shaded;
    s.layers = s.layers.filter(l => !DROP.test(l.id)).map(l => {
      const p = l.paint = l.paint || {}, i = l.id;
      if (l.type === 'background') l.paint = { 'background-color': c.land };
      else if (l.type === 'fill') {
        const v = /water/.test(i) ? c.water : /wood|park/.test(i) ? c.wood : /grass|pitch|track|cemetery/.test(i) ? c.grass : /building/.test(i) ? c.bld : /sand/.test(i) ? c.land : c.town;
        p['fill-color'] = v; delete p['fill-outline-color']; delete p['fill-pattern']; if (i === 'building') l.maxzoom = 24;
      } else if (l.type === 'line') {
        p['line-color'] = /waterway/.test(i) ? c.river : /park/.test(i) ? c.wood : /casing/.test(i) ? c.edge : /trunk|motorway|secondary/.test(i) ? c.main : c.road;
        if (/waterway/.test(i)) p['line-width'] = ['interpolate', ['linear'], ['zoom'], 11, .8, 14, 2.2, 18, 9];
      } else if (l.type === 'symbol') {
        const o = l.layout = l.layout || {}; for (const k in o) if (/^icon/.test(k)) delete o[k]; for (const k in p) if (/^icon/.test(k)) delete p[k];
        o['text-field'] = ['coalesce', ['get', 'name:ja'], ['get', 'name']];
        p['text-color'] = /water/.test(i) ? c.sea : c.text; p['text-halo-color'] = c.halo; p['text-halo-width'] = 1.4; p['text-opacity'] = /label|name/.test(i) ? .85 : .8;
        if (/^poi/.test(i)) { o['text-anchor'] = 'center'; o['text-offset'] = [0, 0]; }
      }
      return l;
    });
    return s;
  };
})();
