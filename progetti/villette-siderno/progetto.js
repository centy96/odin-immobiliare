/* Villette a Siderno — scena guidata dallo scroll.
   Lo scorrimento della sezione .story viene convertito in "unità" (1 u = 16% dello schermo):
     0–24   cartina → zoom su Siderno           24–30  il render si apre dal segnaposto
     30–37  render frontale con i dati         37–46  la camera sale: render → pianta piano terra
     dal 43 in poi le stanze, una alla volta, con tempi fissi in altezze-schermo (vedi ROOM_VH)
*/
(function () {
  'use strict';

  // ---------------------------------------------------------------- CONFIG
  var CONFIG = {
    // Punto d'arrivo dello zoom: centro di Siderno. Con l'indirizzo esatto del lotto
    // basta sostituire queste coordinate [longitudine, latitudine].
    target: [16.292, 38.278],
    // cartina d'apertura: centro e ampiezza (km sul lato lungo dello schermo) -> tutta l'Italia
    start: [12.6, 41.6],
    startMobile: [12.9, 39.9],   // su telefono l'Italia sale, sotto resta spazio per il titolo
    startSpanKm: 2600,
    // ampiezza a fine zoom: ~36 km = Siderno con i comuni vicini
    endSpanKm: 36
  };

  // Stanze: rettangoli in % sull'immagine della pianta [sinistra, alto, destra, basso], misurati sulle piante.
  // cut = angolo del rettangolo che NON fa parte della stanza (stanze a L): resta velato.
  // label = posizione dell'etichetta in % del riquadro (se manca, al centro).
  var STEPS = [
    // piano terra (pianta-terra.jpg)
    { plan: 0, rect: [8.5, 50, 68.5, 94], name: 'Soggiorno', photo: 'img/interno-soggiorno.jpg', tag: '47,39 m² con cucina', area: '47,39 m² con la cucina', text: 'Si entra direttamente nella zona giorno: un unico grande ambiente luminoso.' },
    // cucina e zona pranzo: un'unica tappa (la parte in basso a sinistra è passaggio verso il soggiorno)
    { plan: 0, rect: [20, 5.5, 91, 40], cut: [20, 31.5, 51, 40], label: [49, 45], name: 'Cucina', photo: 'img/interno-cucina.jpg', tag: 'con zona pranzo', area: 'con la zona pranzo', text: 'Cucina ad angolo con piano cottura, lavello e colonna forno. Accanto, il tavolo da sei vicino alla finestra sul giardino.' },
    { plan: 0, rect: [51, 40, 91, 49.5], name: 'Scala interna', area: '', text: 'Collega i tre livelli della casa, fino ai terrazzi in copertura.' },
    { plan: 0, rect: [69.5, 49.5, 90.5, 72.5], name: 'Ripostiglio', area: '3,80 m²', text: 'Uno spazio di servizio per tenere tutto in ordine.' },
    { plan: 0, rect: [69.5, 73, 91, 94], name: 'Bagno', area: '3,45 m²', text: 'Bagno di servizio al piano terra.' },
    // piano primo (pianta-primo.jpg)
    { plan: 1, rect: [10, 6, 59.5, 39.5], name: 'Camera', photo: 'img/interno-camera.jpg', area: '14,06 m²', text: 'Camera matrimoniale, affacciata sul balcone da 7,94 m².' },
    { plan: 1, rect: [60, 6, 89, 22], name: 'Bagno 1', photo: 'img/interno-bagno.jpg', area: '3,96 m²', text: 'Bagno con doccia.' },
    { plan: 1, rect: [60, 23, 89, 39.5], name: 'Cabina armadio', area: '4,41 m²', text: 'Un guardaroba dedicato, accanto alla camera.' },
    { plan: 1, rect: [38.5, 40, 52, 68], name: 'Disimpegno', area: '3,56 m²', text: 'Distribuisce le stanze della zona notte.' },
    { plan: 1, rect: [12.5, 40, 38.5, 58.5], name: 'Bagno', area: '4,09 m²', text: 'Secondo bagno con doccia.' },
    { plan: 1, rect: [12.5, 59.5, 48.5, 92.5], cut: [38.5, 59.5, 48.5, 69], name: 'Studio\u00a0o camera\u00a02', photo: 'img/interno-studio.jpg', area: '', text: 'Da usare come studio o come camera da letto, con affaccio sul balcone.' },
    { plan: 1, rect: [49.5, 59.5, 88.5, 92.5], cut: [49.5, 59.5, 55.5, 69], name: 'Camera 1', photo: 'img/interno-camera-1.jpg', area: '11,00 m²', text: 'Camera da letto, con accesso al balcone da 9,63 m².' },
    // copertura (tavola-copertura.png)
    { plan: 2, rect: [4.5, 3.5, 94.5, 39.5], cut: [70.5, 3.5, 94.5, 11], label: [55.3, 51.4], name: 'Terrazzo', area: '34,15 m²', text: 'Il primo dei due terrazzi sul tetto: spazio all\'aperto per pranzi, relax e verde.' },
    { plan: 2, rect: [20.5, 41.5, 43.5, 59], name: 'Locale tecnico', area: '4,37 m²', text: 'Il locale per gli impianti della casa.' },
    { plan: 2, rect: [44.5, 40.5, 57.5, 59.5], name: 'Disimpegno', area: '3,43 m²', text: 'L\'arrivo della scala, con le porte sui due terrazzi.' },
    { plan: 2, rect: [5, 60.5, 94.5, 97.5], label: [55, 50], name: 'Terrazzo', area: '35,20 m²', text: 'Il secondo terrazzo: in tutto quasi 70 m² all\'aperto, sopra la casa.' }
  ];

  // scritte già stampate sulla tavola della copertura, coperte perché le sostituiscono le etichette (in %)
  var MASKS = { 2: [[26.5, 46, 37, 53], [49.5, 44, 60, 48.8], [48.5, 19.5, 60.5, 24.2], [48.5, 76.4, 60.5, 81]] };

  // Vista d'insieme di ogni piano, mostrata prima delle singole stanze
  var FLOORS = [
    { name: 'Piano terra', area: '54,64 m² interni', text: 'La zona giorno: un open space con cucina e soggiorno, il ripostiglio e il bagno di servizio.',
      list: [['Cucina e soggiorno', '47,39 m²'], ['Ripostiglio', '3,80 m²'], ['Bagno', '3,45 m²']] },
    { name: 'Piano primo', area: '50,61 m² interni + 17,57 m² di balconi', text: 'La zona notte: tre camere da letto (una usabile anche come studio), due bagni e la cabina armadio.',
      list: [['Camera', '14,06 m²'], ['Camera 1', '11,00 m²'], ['Studio o camera 2', ''], ['Cabina armadio', '4,41 m²'], ['Bagno', '4,09 m²'], ['Bagno 1', '3,96 m²'], ['Disimpegno', '3,56 m²'], ['Balconi', '9,63 + 7,94 m²']] },
    { name: 'Copertura', area: '69,35 m² di terrazzi + 7,80 m² interni', text: 'Due terrazzi sul tetto, collegati dalla scala e dal locale tecnico.',
      list: [['Terrazzo', '35,20 m²'], ['Terrazzo', '34,15 m²'], ['Locale tecnico', '4,37 m²'], ['Disimpegno', '3,43 m²']] }
  ];

  // ---------------------------------------------------------------- utilità
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(u, a, b) { return clamp((u - a) / (b - a)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function outCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function inOutCubic(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function inOutSine(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }
  function windowFade(u, a, b, f) { return Math.min(seg(u, a, a + f), 1 - seg(u, b - f, b)); }

  var $ = function (s) { return document.querySelector(s); };
  var story = $('#story'), stage = $('#stage'), bar = $('#bar');
  var mapEl = $('#map-wrap'), legend = $('#legend'), introCopy = $('#intro-copy'), pin = $('#pin'), paper = $('#paper');
  var render = $('#render'), renderImg = render.querySelector('img'), renderCopy = $('#render-copy');
  var panel = $('#panel'), panelBody = $('#panel-body'), progress = $('#progress');
  var plans = Array.prototype.slice.call(document.querySelectorAll('.plan'));
  var floors = Array.prototype.slice.call(document.querySelectorAll('#floors li'));

  // ---------------------------------------------------------------- tempi delle planimetrie
  // Fino alla pianta del piano terra la scena usa le "unità" u (1 u = 16% dell'altezza schermo).
  // Poi una serie di "fermate": per ogni piano prima la vista d'insieme con i m², poi le stanze una
  // alla volta. Ogni fermata resta ferma per un tratto (HOLD), tra una e l'altra c'è un passaggio
  // fluido (TRANS) in cui il riquadro scivola sulla stanza successiva. A metà di ogni fermata
  // c'è un punto d'aggancio dello scroll.
  // Su telefono e tablet (dito, non mouse) il percorso è più corto: una "spinta" col dito
  // porta da una stanza alla successiva, invece di dover scorrere per schermate intere.
  var TOUCH = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  var COMPACT = TOUCH || window.innerWidth < 760;
  // Unità di scorrimento: l'altezza dello schermo con le barre del browser visibili (100svh).
  // La scena invece occupa tutto lo schermo visibile (100dvh): su iPhone, quando la barra degli
  // indirizzi si ritira, la scena si allunga e sotto non resta una striscia vuota; il percorso
  // di scorrimento però resta lo stesso, quindi niente salti.
  var probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;visibility:hidden;pointer-events:none;height:100vh';
  probe.style.height = '100svh';
  document.body.appendChild(probe);
  function unitH() { return probe.offsetHeight || window.innerHeight; }
  var U = unitH();
  var VH_PER_U = COMPACT ? 10 : 16;
  var HOLD_OVERVIEW = COMPACT ? 70 : 140, HOLD_ROOM = COMPACT ? 55 : 120;   // in % di altezza schermo
  var TRANS_ROOM = COMPACT ? 40 : 60, TRANS_FLOOR = COMPACT ? 70 : 110;
  var STOPS = [], TL = {};
  (function schedule() {
    var v = 46 * VH_PER_U;
    FLOORS.forEach(function (f, fi) {
      if (fi > 0) v += TRANS_FLOOR;
      STOPS.push({ plan: fi, kind: 'overview', info: f, a: v, b: v + HOLD_OVERVIEW });
      v += HOLD_OVERVIEW;
      STEPS.filter(function (st) { return st.plan === fi; }).forEach(function (st) {
        v += TRANS_ROOM;
        STOPS.push({ plan: fi, kind: 'room', step: st, info: st, a: v, b: v + HOLD_ROOM });
        v += HOLD_ROOM;
      });
    });
    TL.end = v + 40;
    STOPS.forEach(function (st) { st.snap = (st.a + st.b) / 2; });
  })();

  // stanze: contorno + etichetta (nome e m²) per ogni stanza, più un "riflettore" per pianta
  Object.keys(MASKS).forEach(function (pi) {
    MASKS[pi].forEach(function (m) {
      var el = document.createElement('div');
      el.className = 'plan-mask';
      el.style.left = m[0] + '%'; el.style.top = m[1] + '%';
      el.style.width = (m[2] - m[0]) + '%'; el.style.height = (m[3] - m[1]) + '%';
      plans[pi].appendChild(el);
    });
  });
  var spots = plans.map(function (p) {
    var el = document.createElement('div');
    el.className = 'spot';
    p.appendChild(el);
    return el;
  });
  // velo sull'angolo escluso di una zona a L (es. ripostiglio e bagno accanto all'open space)
  var cuts = plans.map(function (p) {
    var el = document.createElement('div');
    el.className = 'spot-cut';
    p.appendChild(el);
    return el;
  });
  // angolo tagliato di una stanza a L: da che parte sta
  function cutSide(r, c) { return { left: c[0] <= r[0] + 0.01, top: c[1] <= r[1] + 0.01 }; }
  function lShape(r, c) {
    var w = r[2] - r[0], h = r[3] - r[1];
    var x0 = (c[0] - r[0]) / w * 100, x1 = (c[2] - r[0]) / w * 100, y0 = (c[1] - r[1]) / h * 100, y1 = (c[3] - r[1]) / h * 100;
    var sd = cutSide(r, c), pts;
    if (sd.top && sd.left) pts = [[x1, 0], [100, 0], [100, 100], [0, 100], [0, y1], [x1, y1]];
    else if (sd.top) pts = [[0, 0], [x0, 0], [x0, y1], [100, y1], [100, 100], [0, 100]];
    else if (sd.left) pts = [[0, 0], [100, 0], [100, 100], [x1, 100], [x1, y0], [0, y0]];
    else pts = [[0, 0], [100, 0], [100, y0], [x0, y0], [x0, 100], [0, 100]];
    return 'polygon(' + pts.map(function (q) { return q[0].toFixed(2) + '% ' + q[1].toFixed(2) + '%'; }).join(',') + ')';
  }
  STEPS.forEach(function (s) {
    var el = document.createElement('div');
    el.className = 'room';
    el.style.left = s.rect[0] + '%';
    el.style.top = s.rect[1] + '%';
    el.style.width = (s.rect[2] - s.rect[0]) + '%';
    el.style.height = (s.rect[3] - s.rect[1]) + '%';
    if (s.cut) el.style.setProperty('--clip', lShape(s.rect, s.cut));   // stanza a L: il contorno salta l'angolo che non le appartiene
    var tag = document.createElement('span');
    tag.className = 'room__tag';
    if (s.label) { tag.style.left = s.label[0] + '%'; tag.style.top = s.label[1] + '%'; }
    tag.innerHTML = '<b></b><small></small>';
    tag.firstChild.textContent = s.name;
    tag.lastChild.textContent = s.tag !== undefined ? s.tag : s.area;
    if (!tag.lastChild.textContent) tag.removeChild(tag.lastChild);
    el.appendChild(tag);
    plans[s.plan].appendChild(el);
    s.el = el; s.tag = tag;
  });

  // ---------------------------------------------------------------- cartina vettoriale (MapLibre, WebGL)
  // La carta è vettoriale e disegnata dalla scheda grafica: nitida a ogni zoom e fluida a 60 fps.
  // Lo scroll muove solo la "camera" (centro e zoom); i nomi sono un livello SVG sopra la mappa.
  // Nomi sulla cartina: [testo, lon, lat, tipo, km min, km max, allineamento]
  // (km = ampiezza inquadrata sul lato lungo dello schermo entro cui il nome è visibile)
  var LABELS = [
    ['Mar Mediterraneo', 15.2, 34.9, 'sea', 1500, 1e9], ['Mar Tirreno', 12.2, 40.0, 'sea', 450, 1e9],
    ['Mar Adriatico', 15.4, 43.0, 'sea', 500, 1e9], ['Mar Ionio', 18.6, 38.0, 'sea', 300, 1e9],
    ['Mar Ligure', 8.9, 43.75, 'sea', 900, 1e9], ['Mar Ionio', 16.45, 38.19, 'sea', 0, 300],
    ['Golfo di Squillace', 16.78, 38.72, 'sea', 90, 420],
    ['Francia', 4.6, 45.6, 'country', 1100, 1e9], ['Svizzera', 8.1, 46.75, 'country', 1100, 1e9],
    ['Austria', 14.4, 47.35, 'country', 1100, 1e9], ['Slovenia', 14.85, 46.05, 'country', 1500, 1e9],
    ['Croazia', 16.3, 45.45, 'country', 1100, 1e9], ['Bosnia', 17.8, 44.15, 'country', 1100, 1e9],
    ['Serbia', 20.9, 44.0, 'country', 1100, 1e9], ['Montenegro', 19.25, 42.8, 'country', 1500, 1e9],
    ['Albania', 20.05, 41.0, 'country', 900, 1e9], ['Grecia', 22.2, 39.6, 'country', 900, 1e9],
    ['Tunisia', 9.6, 34.2, 'country', 1100, 1e9], ['Algeria', 5.0, 35.2, 'country', 1500, 1e9],
    ['Spagna', -3.5, 40.2, 'country', 1500, 1e9], ['Malta', 14.4, 35.88, 'country', 600, 1400, 'r'],
    ['Italia', 12.55, 42.75, 'italy', 700, 1e9],
    ['Sicilia', 14.15, 37.6, 'region', 180, 1100], ['Sardegna', 9.0, 40.05, 'region', 500, 1e9],
    ['Calabria', 16.45, 39.15, 'calabria', 120, 1100], ['Basilicata', 16.05, 40.5, 'region', 160, 800],
    ['Puglia', 16.7, 40.95, 'region', 200, 800], ['Campania', 14.85, 40.95, 'region', 200, 800],
    ['Roma', 12.496, 41.903, 'city', 500, 1e9], ['Milano', 9.19, 45.464, 'city', 900, 1e9],
    ['Napoli', 14.268, 40.852, 'city', 300, 1e9], ['Bari', 16.871, 41.117, 'city', 300, 1e9],
    ['Palermo', 13.361, 38.116, 'city', 300, 1e9], ['Firenze', 11.255, 43.770, 'city', 900, 1e9],
    ['Venezia', 12.316, 45.440, 'city', 900, 1e9], ['Taranto', 17.24, 40.464, 'city', 250, 900],
    ['Messina', 15.554, 38.193, 'city', 60, 700, 'l'], ['Reggio Calabria', 15.647, 38.111, 'city', 50, 900, 'r'],
    ['Catanzaro', 16.594, 38.905, 'city', 60, 900], ['Cosenza', 16.25, 39.298, 'city', 80, 700],
    ['Crotone', 17.125, 39.08, 'city', 80, 700], ['Vibo Valentia', 16.101, 38.676, 'city', 60, 500, 'l'],
    ['Locri', 16.262, 38.241, 'town', 0, 160, 'l'], ['Gioiosa Ionica', 16.300, 38.334, 'town', 0, 110],
    ['Marina di Gioiosa', 16.333, 38.300, 'town', 0, 80, 'r'], ['Roccella Ionica', 16.402, 38.323, 'town', 0, 160, 'r'],
    ['Gerace', 16.220, 38.271, 'town', 0, 110, 'l'], ['Grotteria', 16.264, 38.364, 'town', 0, 80, 'l'],
    ['Ardore', 16.167, 38.192, 'town', 0, 110, 'l'], ['Bovalino', 16.177, 38.150, 'town', 0, 140, 'l'],
    ['Agnana', 16.228, 38.302, 'town', 0, 60, 'l']
  ];
  var geo = window.ODIN_GEO, map = null, mapReady = false;
  var DEG = Math.PI / 180, KM = 6371;
  var PAL = {
    sea: '#DCE6EB', land: '#FBF8F1', others: '#ECE6DA', othersLine: '#B7AD9C', border: '#A49985',
    italyLine: '#A2937B', cal: '#F2E6CF', gold: '#B8924F', goldText: '#8A6B33', ripple: '#C3D3DC', grat: 'rgba(22,48,78,0.09)'
  };
  function fcol(geoms) { return { type: 'FeatureCollection', features: geoms.map(function (g) { return { type: 'Feature', properties: {}, geometry: g }; }) }; }
  function mpoly() { var c = []; for (var i = 0; i < arguments.length; i++) c = c.concat(arguments[i].coordinates); return { type: 'MultiPolygon', coordinates: c }; }
  // contorni come linee separate (una per anello): servono per il "disegno a matita" dell'entrata
  function rings(mp) { var out = []; mp.coordinates.forEach(function (p) { p.forEach(function (r) { out.push({ type: 'LineString', coordinates: r }); }); }); return fcol(out); }
  function graticule(step) {
    var L = [];
    for (var x = -20; x <= 50; x += step) L.push({ type: 'LineString', coordinates: [[x, 20], [x, 64]] });
    for (var y = 20; y <= 64; y += step) L.push({ type: 'LineString', coordinates: [[-20, y], [50, y]] });
    return fcol(L);
  }
  // zoom di MapLibre (tasselli da 512 px) corrispondente a un'ampiezza in km sul lato lungo dello schermo
  function zoomFor(spanKm) {
    var L = Math.max(window.innerWidth, stage.clientHeight);
    return Math.log2(2 * Math.PI * (L * KM * Math.cos(CONFIG.target[1] * DEG) / spanKm) / 512);
  }
  function fadeBy(zA, zB, from, to) { return ['interpolate', ['linear'], ['zoom'], zA, from, zB, to]; }
  function lineDraw(color, p) {   // linea visibile fino alla frazione p della sua lunghezza
    return p >= 1 ? ['interpolate', ['linear'], ['line-progress'], 0, color, 1, color]
                  : ['step', ['line-progress'], color, Math.max(0.0001, p), 'rgba(0,0,0,0)'];
  }
  function zoomStyles() {   // soglie che dipendono dalla dimensione dello schermo
    if (!mapReady) return;
    map.setPaintProperty('comuni', 'line-opacity', fadeBy(zoomFor(140), zoomFor(70), 0, 1));
    map.setPaintProperty('siderno-fill', 'fill-opacity', fadeBy(zoomFor(220), zoomFor(120), 0, 1));
    map.setPaintProperty('siderno-line', 'line-opacity', fadeBy(zoomFor(220), zoomFor(120), 0, 1));
    map.setPaintProperty('grat5', 'line-opacity', fadeBy(zoomFor(700), zoomFor(500), 1, 0));
    map.setPaintProperty('grat1', 'line-opacity', fadeBy(zoomFor(700), zoomFor(500), 0, 1));
  }

  function initMap(onProgress, onReady) {
    var fail = function () { document.documentElement.classList.add('no-map'); onReady(false); };
    if (!window.maplibregl || !geo) { fail(); return; }
    var italy = mpoly(geo.italyNord, geo.sudAltri, geo.calabria);
    var land = mpoly(geo.others, italy);
    try {
      map = new maplibregl.Map({
        container: 'map', interactive: false, attributionControl: false, renderWorldCopies: false,
        antialias: true, fadeDuration: 0, maxTileCacheSize: 2000, pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        center: CONFIG.start, zoom: zoomFor(CONFIG.startSpanKm * INTRO.zoomFrom),
        style: {
          version: 8,
          sources: {
            land: { type: 'geojson', data: fcol([land]), tolerance: 0.25, buffer: 64 },
            others: { type: 'geojson', data: fcol([geo.others]), tolerance: 0.25 },
            borders: { type: 'geojson', data: fcol([geo.borders]), tolerance: 0.25 },
            italy: { type: 'geojson', data: fcol([italy]), tolerance: 0.2 },
            italyLines: { type: 'geojson', data: rings(italy), lineMetrics: true, tolerance: 0.2 },
            calabria: { type: 'geojson', data: fcol([geo.calabria]), tolerance: 0.2 },
            calLines: { type: 'geojson', data: rings(geo.calabria), lineMetrics: true, tolerance: 0.2 },
            comuni: { type: 'geojson', data: fcol([geo.comuni]), tolerance: 0.2 },
            siderno: { type: 'geojson', data: fcol([geo.siderno]), tolerance: 0.15 },
            grat5: { type: 'geojson', data: graticule(5) },
            grat1: { type: 'geojson', data: graticule(1) }
          },
          layers: [
            { id: 'sea', type: 'background', paint: { 'background-color': PAL.sea } },
            { id: 'grat5', type: 'line', source: 'grat5', paint: { 'line-color': PAL.grat, 'line-width': 0.6 } },
            { id: 'grat1', type: 'line', source: 'grat1', paint: { 'line-color': PAL.grat, 'line-width': 0.6, 'line-opacity': 0 } },
            { id: 'ripple2', type: 'line', source: 'land', paint: { 'line-color': PAL.ripple, 'line-width': 18, 'line-opacity': 0.28, 'line-blur': 2 }, layout: { 'line-join': 'round' } },
            { id: 'ripple1', type: 'line', source: 'land', paint: { 'line-color': PAL.ripple, 'line-width': 7, 'line-opacity': 0.55, 'line-blur': 1 }, layout: { 'line-join': 'round' } },
            { id: 'others-fill', type: 'fill', source: 'others', paint: { 'fill-color': PAL.others } },
            { id: 'others-line', type: 'line', source: 'others', paint: { 'line-color': PAL.othersLine, 'line-width': 0.6 } },
            { id: 'borders', type: 'line', source: 'borders', paint: { 'line-color': PAL.border, 'line-width': 0.7, 'line-dasharray': [4, 3] } },
            { id: 'italy-fill', type: 'fill', source: 'italy', paint: { 'fill-color': PAL.land } },
            { id: 'italy-line', type: 'line', source: 'italyLines', paint: { 'line-color': PAL.italyLine, 'line-width': 0.8, 'line-gradient': lineDraw(PAL.italyLine, 1) }, layout: { 'line-join': 'round' } },
            { id: 'cal-fill', type: 'fill', source: 'calabria', paint: { 'fill-color': PAL.cal } },
            { id: 'comuni', type: 'line', source: 'comuni', paint: { 'line-color': 'rgba(138,107,51,0.32)', 'line-width': 0.7, 'line-dasharray': [2, 2.5], 'line-opacity': 0 } },
            { id: 'cal-line', type: 'line', source: 'calLines', paint: { 'line-width': 1.2, 'line-gradient': lineDraw(PAL.gold, 1) }, layout: { 'line-join': 'round' } },
            { id: 'siderno-fill', type: 'fill', source: 'siderno', paint: { 'fill-color': 'rgba(184,146,79,0.34)', 'fill-opacity': 0 } },
            { id: 'siderno-line', type: 'line', source: 'siderno', paint: { 'line-color': PAL.goldText, 'line-width': 1.6, 'line-opacity': 0 }, layout: { 'line-join': 'round' } }
          ]
        }
      });
    } catch (err) { fail(); return; }
    map.on('error', function () {});
    map.once('load', function () {
      mapReady = true;
      zoomStyles();
      prewarm(onProgress, function () { onReady(true); });
    });
    // etichette (SVG sopra la mappa)
    var labels = $('#m-labels'), NS = 'http://www.w3.org/2000/svg';
    LABELS.forEach(function (l) {
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'lbl lbl--' + l[3]);
      var dot = l[3] === 'city' || l[3] === 'town';
      if (dot) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('r', l[3] === 'city' ? 3 : 2.4); g.appendChild(c); }
      var t = document.createElementNS(NS, 'text');
      t.textContent = l[3] === 'country' || l[3] === 'italy' ? l[0].toUpperCase() : l[0];
      var al = l[6] || (dot ? 'r' : 'm');
      t.setAttribute('text-anchor', al === 'm' ? 'middle' : al === 'r' ? 'start' : 'end');
      if (dot) { t.setAttribute('x', al === 'r' ? 8 : -8); t.setAttribute('y', 4.5); }
      g.appendChild(t);
      g.style.display = 'none';
      labels.appendChild(g);
      l.el = g;
    });
  }

  // Durante il caricamento la mappa percorre da sola tutto il tragitto dello zoom (nascosta sotto
  // la schermata di attesa): così ogni livello di dettaglio è già pronto e lo scroll non aspetta nulla.
  function prewarm(onProgress, done) {
    var pts = [-1];
    for (var u = 0; u <= 24; u += 1.5) pts.push(u);
    var i = 0, t0 = Date.now();
    (function next() {
      if (i >= pts.length || Date.now() - t0 > 6000) { done(); return; }   // mai più di 6 s di attesa
      onProgress(i / pts.length);
      cameraAt(pts[i] < 0 ? 0 : pts[i], pts[i] < 0 ? 0 : INTRO.len);
      i++;
      var go = false, t = setTimeout(fire, 1200);
      function fire() { if (go) return; go = true; clearTimeout(t); requestAnimationFrame(next); }
      map.once('idle', fire);
    })();
  }

  function dms(v, pos, neg) {
    var a = Math.abs(v), d = Math.floor(a), m = Math.round((a - d) * 60);
    if (m === 60) { d++; m = 0; }
    return d + '°' + (m < 10 ? '0' : '') + m + '′ ' + (v >= 0 ? pos : neg);
  }
  function niceKm(x) {
    var p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p;
    return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * p;
  }
  // posizione della "camera" per un punto u dello scroll e un istante sec dell'entrata
  function view(u, sec) {
    var vw = window.innerWidth;
    var zq = inOutSine(seg(u, 2.5, 23));                  // zoom (scala logaritmica)
    var e = inOutCubic(seg(u, 2.5, 21));                   // il centro scivola su Siderno
    var span = CONFIG.startSpanKm * Math.pow(CONFIG.endSpanKm / CONFIG.startSpanKm, zq);
    span *= Math.pow(INTRO.zoomFrom, 1 - inOutCubic(seg(sec, 0, 2.3)));   // entrata: la carta arriva da lontano
    var f = (1 - e) * span / CONFIG.startSpanKm;
    var st = vw < 700 ? CONFIG.startMobile : CONFIG.start;
    return { span: span, lon: CONFIG.target[0] + (st[0] - CONFIG.target[0]) * f, lat: CONFIG.target[1] + (st[1] - CONFIG.target[1]) * f };
  }
  function cameraAt(u, sec) {
    var c = view(u, sec);
    map.jumpTo({ center: [c.lon, c.lat], zoom: zoomFor(c.span) });
    return c;
  }
  var lastCam = '', lastIntro = -1;
  function camera(u) {
    if (!mapReady) return;
    var vw = window.innerWidth, vh = stage.clientHeight, L = Math.max(vw, vh);
    var c = view(u, INTRO.sec);
    var key = c.lon.toFixed(6) + c.lat.toFixed(6) + c.span.toFixed(4) + vw + 'x' + vh;
    var introOn = INTRO.sec < INTRO.len;
    if (key === lastCam && !introOn && lastIntro === INTRO.sec) return;
    lastCam = key;
    map.jumpTo({ center: [c.lon, c.lat], zoom: zoomFor(c.span) });
    var span = c.span;

    // entrata: la costa si disegna come a matita, poi si riempie; il resto della carta affiora
    if (lastIntro !== INTRO.sec) {
      lastIntro = INTRO.sec;
      var x = INTRO.sec, draw = outCubic(seg(x, 0.15, 1.8)), fill = seg(x, 1.0, 1.9);
      map.setPaintProperty('italy-line', 'line-gradient', lineDraw(PAL.italyLine, draw));
      map.setPaintProperty('cal-line', 'line-gradient', lineDraw(PAL.gold, draw));
      map.setPaintProperty('italy-fill', 'fill-opacity', fill);
      map.setPaintProperty('cal-fill', 'fill-opacity', fill);
      var oth = seg(x, 0.2, 1.3);
      map.setPaintProperty('others-fill', 'fill-opacity', oth);
      map.setPaintProperty('others-line', 'line-opacity', oth);
      map.setPaintProperty('borders', 'line-opacity', seg(x, 0.8, 1.6));
      var rp = seg(x, 1.2, 2.2);
      map.setPaintProperty('ripple1', 'line-opacity', 0.55 * rp);
      map.setPaintProperty('ripple2', 'line-opacity', 0.28 * rp);
    }

    // nomi: compaiono e scompaiono con la scala, con una dissolvenza morbida ai bordi
    for (var i = 0; i < LABELS.length; i++) {
      var l = LABELS[i], li = introOn ? outCubic(seg(INTRO.sec, 1.25 + i * 0.025, 1.85 + i * 0.025)) : 1;
      var o = l[4] === 0 ? clamp(Math.log(l[5] / span) / 0.3 + 0.5)
            : Math.min(clamp(Math.log(span / l[4]) / 0.3 + 0.5), clamp(Math.log(l[5] / span) / 0.3 + 0.5));
      o *= li;
      var p = o > 0.01 ? map.project([l[1], l[2]]) : null;
      if (!p || p.x < -200 || p.x > vw + 200 || p.y < -60 || p.y > vh + 60) { if (l.on !== false) { l.el.style.display = 'none'; l.on = false; } continue; }
      if (l.on !== true) { l.el.style.display = ''; l.on = true; }
      l.el.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
      l.el.style.opacity = o.toFixed(3);
    }

    // scala grafica e coordinate del centro
    var kmPerPx = span / L, km = niceKm(kmPerPx * (vw < 700 ? 90 : 130));
    scaleBar.style.width = (km / kmPerPx).toFixed(1) + 'px';
    scaleTxt.textContent = (km >= 1 ? km : km.toFixed(1)) + ' km';
    coordEl.textContent = dms(c.lat, 'N', 'S') + ' · ' + dms(c.lon, 'E', 'O');
  }
  var scaleBar = $('#scale-bar'), scaleTxt = $('#scale-txt'), coordEl = $('#coord');

  // ---------------------------------------------------------------- altezza della storia e agganci
  var snaps = STOPS.map(function () {
    var m = document.createElement('span');
    m.className = 'snap';
    m.setAttribute('aria-hidden', 'true');
    story.appendChild(m);
    return m;
  });
  function layoutStory() {
    var vh = U;
    story.style.height = Math.round((TL.end + 100) / 100 * vh) + 'px';
    STOPS.forEach(function (s, i) { snaps[i].style.top = Math.round(s.snap / 100 * vh) + 'px'; });
  }

  // ---------------------------------------------------------------- layout planimetrie
  function layoutPlans() {
    var vw = window.innerWidth, vh = stage.clientHeight;
    var area;
    if (vw >= 900) {
      panelH = null; panel.style.height = '';
      var pw = panel.offsetWidth;
      area = { l: 24, t: 92, r: vw - pw - 72, b: vh - 40 };
    } else {
      area = { l: 16, t: 84, r: vw - 16, b: vh - sizePanel() - 16 };
    }
    plans.forEach(function (p) {
      var img = p.querySelector('img');
      var ar = img.getAttribute('width') / img.getAttribute('height');
      var aw = area.r - area.l, ah = area.b - area.t;
      var w = Math.min(aw, ah * ar), h = w / ar;
      p.style.width = w + 'px';
      p.style.height = h + 'px';
      p.style.left = (area.l + (aw - w) / 2) + 'px';
      p.style.top = (area.t + (ah - h) / 2) + 'px';
    });
    fitTags();
  }

  // Su telefono il pannello è alto quanto il suo contenuto (niente spazio bianco sotto testi brevi):
  // si misura ogni fermata una volta, la pianta tiene conto della più alta, il pannello cambia
  // altezza con una transizione morbida passando da una fermata all'altra.
  var panelH = null;
  function sizePanel() {
    var keep = shown, maxH = 0;
    panel.style.transition = 'none';
    panel.style.height = 'auto';
    panelH = null;
    var hs = STOPS.map(function (s) {
      shown = null; fillPanel(s);
      var h = Math.ceil(panel.offsetHeight);
      maxH = Math.max(maxH, h);
      return h;
    });
    panelH = hs;
    shown = null;
    fillPanel(keep || STOPS[0]);
    panel.offsetHeight;   // applica l'altezza senza transizione
    panel.style.transition = '';
    return maxH;
  }

  // Etichette: devono stare tutte dentro la propria stanza (larghezza E altezza).
  // Si prova in ordine: normale, su due righe, in verticale, ridotta (anche su due righe o in verticale).
  // Se nemmeno così entra (stanze minuscole su telefono), nella vista d'insieme l'etichetta non si
  // mostra (la stanza resta segnata dal tratteggio) e, quando tocca a quella stanza, compare appena
  // fuori dal riquadro d'oro, sopra (o sotto, se la stanza è in cima alla pianta).
  var TRIES = [[], ['is-wrap'], ['is-vert'], ['is-mini'], ['is-mini', 'is-wrap'], ['is-mini', 'is-vert'], ['is-vert', 'is-line'], ['is-mini', 'is-vert', 'is-line']];   // is-line: nome e m² su una riga sola
  function fitTags() {
    STEPS.forEach(function (s) {
      var tag = s.tag;
      tag.className = 'room__tag';
      tag.style.maxWidth = '';
      tag.style.left = s.label ? s.label[0] + '%' : '';
      tag.style.top = s.label ? s.label[1] + '%' : '';
      s.out = false;
      var W = s.el.offsetWidth, H = s.el.offsetHeight;
      if (!W || !H) return;   // pianta non ancora impaginata
      var rw = W - 6, rh = H - 6;
      if (s.cut) {   // stanza a L: conta solo lo spazio libero attorno al punto dell'etichetta
        var r = s.rect, c = s.cut, lx = s.label ? s.label[0] : 50, ly = s.label ? s.label[1] : 50;
        var px = r[0] + (r[2] - r[0]) * lx / 100, py = r[1] + (r[3] - r[1]) * ly / 100;
        var x0 = r[0], x1 = r[2], y0 = r[1], y1 = r[3];
        if (py > c[1] && py < c[3]) { if (c[0] <= r[0]) x0 = c[2]; else x1 = c[0]; }
        if (px > c[0] && px < c[2]) { if (c[1] <= r[1]) y0 = c[3]; else y1 = c[1]; }
        rw = Math.min(rw, 2 * Math.min(px - x0, x1 - px) / (r[2] - r[0]) * W - 6);
        rh = Math.min(rh, 2 * Math.min(py - y0, y1 - py) / (r[3] - r[1]) * H - 6);
      }
      var twoWords = /\s/.test(s.name);
      for (var i = 0; i < TRIES.length; i++) {
        var t = TRIES[i];
        if (t.indexOf('is-wrap') >= 0 && !twoWords) continue;
        tag.className = 'room__tag ' + t.join(' ');
        var vert = t.indexOf('is-vert') >= 0;
        if (t.indexOf('is-wrap') >= 0) tag.style.maxWidth = Math.max(rw, 40) + 'px';
        else tag.style.maxWidth = '';
        var w = vert ? tag.offsetHeight : tag.offsetWidth, h = vert ? tag.offsetWidth : tag.offsetHeight;
        if (w <= rw && h <= rh) return;
      }
      // non entra: fuori dal riquadro, centrata sulla stanza ma sempre dentro la pianta
      s.out = true;
      tag.style.maxWidth = '';
      var below = s.rect[1] < 14;
      tag.className = 'room__tag is-out' + (below ? ' is-below' : '');
      var P = s.el.offsetParent ? s.el.offsetParent.offsetWidth : W;
      var cx = s.el.offsetLeft + W / 2, half = tag.offsetWidth / 2 + 6;
      var ok = Math.min(Math.max(cx, half), P - half);
      tag.style.left = (50 + (ok - cx) / W * 100) + '%';
      tag.style.top = '';
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitTags(); });

  // ---------------------------------------------------------------- pannello
  var shown = null;
  var pName = $('#panel-name'), pArea = $('#panel-area'), pText = $('#panel-text'), pList = $('#panel-list');
  var pPhoto = $('#panel-photo-img');
  function fillPanel(stop) {
    if (stop === shown) return;
    shown = stop;
    if (panelH && window.innerWidth < 900) panel.style.height = panelH[STOPS.indexOf(stop)] + 'px';
    var d = stop.info;
    pName.textContent = d.name;
    pArea.textContent = d.area;
    pText.textContent = d.text;
    pList.innerHTML = '';
    panel.classList.toggle('is-overview', stop.kind === 'overview');
    // foto della stanza (render d'interni), dove c'è
    var photo = stop.kind === 'room' && d.photo;
    panel.classList.toggle('has-photo', !!photo);
    if (photo) { pPhoto.src = d.photo; pPhoto.alt = 'Render della stanza: ' + d.name; }
    if (stop.kind === 'overview') {
      d.list.forEach(function (r) {
        var li = document.createElement('li');
        li.innerHTML = '<span></span><span></span>';
        li.firstChild.textContent = r[0];
        li.lastChild.textContent = r[1];
        pList.appendChild(li);
      });
    }
  }

  // dove siamo tra le fermate: fermata A, fermata B e avanzamento t (0 = A, 1 = B)
  function stopsAt(v) {
    if (v <= STOPS[0].b) return [STOPS[0], STOPS[0], 0];
    for (var i = 1; i < STOPS.length; i++) {
      var s = STOPS[i];
      if (v < s.a) return [STOPS[i - 1], s, seg(v, STOPS[i - 1].b, s.a)];
      if (v <= s.b) return [s, s, 0];
    }
    var last = STOPS[STOPS.length - 1];
    return [last, last, 0];
  }
  var FULL = [0, 0, 100, 100];
  function rectOf(stop) { return stop.kind === 'room' ? stop.step.rect : FULL; }

  // ---------------------------------------------------------------- scena
  function setPlan(i, opacity, transform) {
    plans[i].style.opacity = opacity;
    plans[i].style.transform = transform;
    plans[i].style.visibility = opacity > 0.001 ? 'visible' : 'hidden';
  }

  function update(v) {
    var vh = stage.clientHeight, vw = window.innerWidth;
    var u = v / VH_PER_U;
    var p = clamp(v / TL.end);
    progress.style.transform = 'scaleX(' + p + ')';

    // 1. cartina e zoom
    var mapOn = u < 31;
    mapEl.style.visibility = mapOn ? 'visible' : 'hidden';
    mapEl.style.opacity = mapOn ? 1 : 0;
    if (mapOn) camera(u);
    legend.style.opacity = mapOn && !INTRO.wait ? (1 - seg(u, 24.5, 27)) * seg(INTRO.sec, 1.7, 2.4) : 0;
    introCopy.style.opacity = 1 - seg(u, 0.5, 3.5);
    introCopy.style.transform = 'translateY(' + (-seg(u, 0, 4) * 40) + 'px)';
    var pinIn = seg(u, 16, 18.5), pinOut = seg(u, 25, 27);
    pin.style.opacity = pinIn * (1 - pinOut);
    pin.style.transform = 'scale(' + (0.6 + 0.4 * outCubic(pinIn)) + ')';

    // 2. il render si apre a cerchio dal segnaposto
    var r = inOutCubic(seg(u, 24, 30));
    var R = Math.hypot(vw, vh) / 2 + 4;
    render.style.clipPath = r >= 1 ? 'none' : 'circle(' + (r * R).toFixed(1) + 'px at 50% 50%)';
    render.style.visibility = r > 0 ? 'visible' : 'hidden';

    // 3. render con i dati, poi 4. la camera sale: il render scende e la pianta si "stende"
    var t = seg(u, 37, 46);
    var zoomIn = 1.22 - 0.22 * r;
    render.style.opacity = 1 - seg(t, 0.15, 0.65);
    render.style.transform = 'translateY(' + (t * 16).toFixed(2) + 'vh) scale(' + (1 + 0.1 * t).toFixed(4) + ')';
    renderImg.style.transform = 'scale(' + zoomIn.toFixed(4) + ')';
    var rc = windowFade(u, 30.5, 38, 1.6);
    renderCopy.style.opacity = rc;
    renderCopy.style.transform = 'translateY(' + ((1 - seg(u, 30.5, 32.5)) * 30).toFixed(1) + 'px)';
    paper.style.opacity = seg(t, 0.05, 0.55);

    // 5. planimetrie: fermate e passaggi fluidi
    var e = outCubic(seg(t, 0.1, 1));
    var st = stopsAt(v), A = st[0], B = st[1], tt = st[2], k = inOutSine(tt);
    var op = [0, 0, 0], tf = ['', '', ''];
    if (A.plan === B.plan) {
      op[A.plan] = 1; tf[A.plan] = 'none';
    } else {   // cambio di piano: quello vecchio sale e svanisce, il nuovo arriva dal basso
      op[A.plan] = 1 - k; tf[A.plan] = 'translateY(' + (-5 * k).toFixed(2) + 'vh) scale(' + (1 + 0.04 * k).toFixed(4) + ')';
      op[B.plan] = k;     tf[B.plan] = 'translateY(' + (5 * (1 - k)).toFixed(2) + 'vh) scale(' + (0.96 + 0.04 * k).toFixed(4) + ')';
    }
    if (A.plan === 0 && B.plan === 0) {   // la pianta del piano terra si "stende" mentre la camera sale
      op[0] = seg(t, 0.1, 0.5);
      tf[0] = 'translateY(' + ((1 - e) * 22).toFixed(2) + 'vh) rotateX(' + ((1 - e) * 62).toFixed(2) + 'deg) scale(' + (0.72 + 0.28 * e).toFixed(4) + ')';
    }
    for (var pi = 0; pi < plans.length; pi++) setPlan(pi, op[pi], tf[pi] || 'none');

    // riflettore: scivola dalla fermata A alla B (vista d'insieme = pianta intera, senza velatura)
    spots.forEach(function (sp, pi) {
      var dim = 0, rc = FULL;
      if (A.plan === B.plan && A.plan === pi) {
        var ra = rectOf(A), rb = rectOf(B);
        rc = [lerp(ra[0], rb[0], k), lerp(ra[1], rb[1], k), lerp(ra[2], rb[2], k), lerp(ra[3], rb[3], k)];
        dim = lerp(A.kind === 'room' ? 1 : 0, B.kind === 'room' ? 1 : 0, k);
      } else if (A.plan !== B.plan && A.plan === pi && A.kind === 'room') {
        rc = rectOf(A); dim = 1 - seg(k, 0, 0.5);
      }
      // angolo velato delle stanze a L (scivola anche lui se entrambe le stanze ne hanno uno)
      var cutA = A.step && A.step.cut, cutB = B.step && B.step.cut;
      var cw = A.plan === B.plan && A.plan === pi ? lerp(cutA ? 1 : 0, cutB ? 1 : 0, k) : (A.plan === pi && cutA ? 1 : 0);
      var cr = cutA && cutB ? [0, 1, 2, 3].map(function (j) { return lerp(cutA[j], cutB[j], k); }) : (cutA || cutB);
      var owner = cutA && (!cutB || k < .5) ? A.step : (cutB ? B.step : null);
      cuts[pi].style.opacity = (dim * cw).toFixed(3);
      if (cr && owner && dim * cw > 0.001) {
        var sd = cutSide(owner.rect, owner.cut);
        cuts[pi].className = 'spot-cut' + (sd.left ? ' is-l' : ' is-r') + (sd.top ? ' is-t' : ' is-b');
        cuts[pi].style.left = cr[0] + '%'; cuts[pi].style.top = cr[1] + '%';
        cuts[pi].style.width = (cr[2] - cr[0]) + '%'; cuts[pi].style.height = (cr[3] - cr[1]) + '%';
      }
      sp.style.opacity = dim.toFixed(3);
      if (dim > 0.001) {
        sp.style.left = rc[0].toFixed(3) + '%'; sp.style.top = rc[1].toFixed(3) + '%';
        sp.style.width = (rc[2] - rc[0]).toFixed(3) + '%'; sp.style.height = (rc[3] - rc[1]).toFixed(3) + '%';
      }
    });
    // etichette: tutte nella vista d'insieme, poi solo quella della stanza attiva
    var wa = 1 - k, wb = k;
    STEPS.forEach(function (s) {
      var o = 0;
      if (A.kind === 'overview' && A.plan === s.plan) o = Math.max(o, wa);
      if (B.kind === 'overview' && B.plan === s.plan) o = Math.max(o, wb);
      if (A.step === s) o = Math.max(o, wa);
      if (B.step === s) o = Math.max(o, wb);
      var active = (A.step === s ? wa : 0) + (B.step === s ? wb : 0);
      s.el.style.opacity = o.toFixed(3);
      s.el.style.setProperty('--act', active.toFixed(3));
      // etichetta fuori misura: solo quando tocca a quella stanza, non nella vista d'insieme
      s.tag.style.opacity = s.out ? (o > 0.001 ? Math.min(1, active / o) : 0).toFixed(3) : '';
    });

    // 6. pannello: il contenuto cambia a metà passaggio, con una dissolvenza continua
    var po = seg(u, 42.5, 45.5);
    panel.style.opacity = po;
    panel.style.pointerEvents = po > 0.5 ? 'auto' : 'none';
    var near = tt < 0.5 ? A : B;
    fillPanel(near);
    var bo = clamp((Math.abs(1 - 2 * tt) - 0.1) / 0.6);
    panelBody.style.opacity = bo.toFixed(3);
    panelBody.style.transform = 'translateY(' + ((1 - bo) * (tt < 0.5 ? -10 : 10)).toFixed(1) + 'px)';
    floors.forEach(function (f, i) { f.classList.toggle('is-current', i === near.plan); });

    // barra: logo scuro sopra la cartina e le piante, chiaro sopra il render
    var theme = 'dark';
    if (window.scrollY < story.offsetTop + story.offsetHeight - 40) {
      theme = u < 29.2 || paper.style.opacity > 0.5 ? 'light' : 'dark';   // cartina e piante chiare, render scuro
    } else {
      document.querySelectorAll('main > section[data-theme]').forEach(function (s) {
        var b = s.getBoundingClientRect();
        if (b.top <= 36 && b.bottom > 36) theme = s.getAttribute('data-theme');
      });
    }
    if (bar.getAttribute('data-theme') !== theme) bar.setAttribute('data-theme', theme);
    bar.classList.toggle('is-solid', window.scrollY >= story.offsetTop + story.offsetHeight - 40);
  }

  // ---------------------------------------------------------------- movimento fluido
  // La scena non salta da una posizione all'altra a ogni scatto della rotellina: segue lo
  // scroll con un'inerzia morbida (costante di tempo SMOOTH_MS), fotogramma per fotogramma.
  // Col dito lo scorrimento del telefono è già morbido: la scena lo segue direttamente, senza ritardo.
  var SMOOTH_MS = TOUCH ? 0 : 140;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INTRO = { sec: 0, len: 2.6, zoomFrom: 3.2, t0: 0 };
  var vCur = null, lastT = 0, running = false;
  function target() { return Math.max(0, (window.scrollY - story.offsetTop) / U * 100); }
  function frame(now) {
    var dt = lastT ? Math.min(64, now - lastT) : 16;
    lastT = now;
    if (INTRO.sec < INTRO.len && !INTRO.wait) { if (!INTRO.t0) INTRO.t0 = now; INTRO.sec = Math.min(INTRO.len, (now - INTRO.t0) / 1000); }
    var vt = target();
    if (vCur === null || reduce || !SMOOTH_MS || Math.abs(vt - vCur) > 400) vCur = vt;   // salti lunghi (link, ricarica): niente corsa
    else vCur += (vt - vCur) * (1 - Math.exp(-dt / SMOOTH_MS));
    if (Math.abs(vt - vCur) < 0.03) vCur = vt;
    update(vCur);
    if (vCur !== vt || (INTRO.sec < INTRO.len && !INTRO.wait)) requestAnimationFrame(frame);
    else { running = false; lastT = 0; }
  }
  function request() { if (!running) { running = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', request, { passive: true });
  // Sul telefono la barra degli indirizzi che compare e scompare manda continui "resize" mentre si
  // scorre: si ridisegna tutto solo se cambia davvero lo spazio (larghezza o altezza della scena).
  var lastW = window.innerWidth, lastH = stage.clientHeight;
  window.addEventListener('resize', function () {
    var w = window.innerWidth, h = stage.clientHeight;
    if (w === lastW && Math.abs(h - lastH) < 2) return;
    var wide = w !== lastW;
    lastW = w; lastH = h;
    if (wide) { U = unitH(); layoutStory(); }   // solo l'altezza (barra del browser): il percorso non cambia
    layoutPlans(); lastCam = ''; zoomStyles(); request();
  });

  if (!location.hash) window.scrollTo(0, 0);   // aggiornando si riparte dall'inizio: l'entrata parte sempre
  layoutStory();
  layoutPlans();
  // caricamento: la mappa si prepara dietro la schermata d'attesa, poi parte l'entrata
  var loader = $('#loader'), loaderBar = $('#loader-bar');
  var startAt = target();
  INTRO.wait = true;
  initMap(function (f) { loaderBar.style.transform = 'scaleX(' + (0.1 + 0.9 * f).toFixed(3) + ')'; }, function (ok) {
    loaderBar.style.transform = 'scaleX(1)';
    if (reduce || !ok || startAt > 5) INTRO.sec = INTRO.len;
    else stage.classList.add('is-intro');
    INTRO.wait = false;
    lastCam = ''; lastIntro = -1;
    update(vCur === null ? target() : vCur);
    setTimeout(function () { loader.classList.add('is-done'); request(); }, 120);
  });
  update(target());
  request();
  // le immagini delle piante possono cambiare l'altezza del pannello su mobile: ricalcola dopo il caricamento
  window.addEventListener('load', function () {
    layoutPlans(); lastCam = ''; request();
    // le foto delle stanze si caricano in anticipo: al cambio di stanza compaiono subito
    STEPS.forEach(function (s) { if (s.photo) { var im = new Image(); im.src = s.photo; } });
  });

  // ---------------------------------------------------------------- numeri che crescono fino al valore giusto
  (function () {
    var nums = Array.prototype.slice.call(document.querySelectorAll('.count'));
    if (!nums.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // decimali all'italiana: 47.39 -> "47,39"
    function fmt(v, el) { var d = (el.dataset.to.split('.')[1] || '').length; return v.toFixed(d).replace('.', ','); }
    nums.forEach(function (el) {
      el.textContent = fmt(0, el);
    });
    function run(el, delay) {
      var to = +el.dataset.to, dur = to > 9 ? 1900 : 1300, t0 = 0;
      // larghezza fissa sul valore finale: il numero non spinge il testo vicino mentre cresce
      el.textContent = el.dataset.to.replace('.', ',');
      el.style.minWidth = Math.ceil(el.getBoundingClientRect().width) + 'px';
      el.textContent = fmt(0, el);
      function step(t) {
        if (!t0) t0 = t + delay;
        var k = Math.min(1, Math.max(0, (t - t0) / dur));
        var e = 1 - Math.pow(1 - k, 4);
        el.textContent = k < 1 ? fmt(e * to, el) : el.dataset.to.replace('.', ',');
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        if (!x.isIntersecting) return;
        io.unobserve(x.target);
        // i numeri dello stesso gruppo partono insieme, uno dopo l'altro
        var group = x.target.closest('.numbers');
        var list = group ? Array.prototype.slice.call(group.querySelectorAll('.count')) : [x.target];
        list.forEach(function (el, i) {
          if (el.dataset.ran) return;
          el.dataset.ran = '1'; io.unobserve(el);
          run(el, i * 160);
        });
      });
    }, { threshold: .6 });
    nums.forEach(function (el) { io.observe(el); });
  })();

  // ---------------------------------------------------------------- slideshow interni: scorre di lato mentre si scrolla
  var ss = $('#ss');
  if (ss) {
    var sticky = ss.querySelector('.ss__sticky'), head = ss.querySelector('.ss__head'), sbar = ss.querySelector('.ss__bar');
    var prog = $('#ss-progress'), progWrap = prog.parentNode.parentNode;
    var vp = $('#ss-viewport'), track = $('#ss-track');
    var slides = Array.prototype.slice.call(ss.querySelectorAll('.ss__slide'));
    var simgs = slides.map(function (s) { return s.querySelector('img'); });
    var N = slides.length;
    var num = $('#ss-num'), nm = $('#ss-name'), fl = $('#ss-floor'), bPrev = $('#ss-prev'), bNext = $('#ss-next');
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var SW = 0, GAP = 0, OFF = 0, range = 1, xT = 0, xC = 0, act = -1, sraf = 0, slast = 0;
    var ssnaps = slides.map(function () { var m = document.createElement('div'); m.className = 'snap'; m.setAttribute('aria-hidden', 'true'); ss.appendChild(m); return m; });

    function layoutSS() {
      var vw = document.documentElement.clientWidth, vh = Math.min(sticky.clientHeight, unitH()), mobile = vw < 760;
      var ratio = mobile ? 4 / 3 : 16 / 10;
      var cs = getComputedStyle(sticky);
      var used = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + head.offsetHeight + sbar.offsetHeight +
        progWrap.offsetHeight + parseFloat(getComputedStyle(vp).marginTop) + 6;
      var availH = Math.max(150, vh - used);
      SW = Math.min(mobile ? vw * 0.86 : Math.min(vw * 0.68, 1180), availH * ratio);
      // su telefono la foto si allunga in verticale per riempire lo spazio libero (quasi quadrata, mai ritratto)
      if (mobile) ratio = Math.max(1.02, Math.min(4 / 3, SW / Math.min(availH, SW)));
      GAP = mobile ? 12 : Math.round(Math.min(40, vw * 0.025));
      OFF = (vw - SW) / 2;
      ss.style.setProperty('--sw', SW.toFixed(1) + 'px');
      ss.style.setProperty('--sh', (SW / ratio).toFixed(1) + 'px');
      ss.style.setProperty('--gap', GAP + 'px');
      range = Math.max(1, ss.offsetHeight - sticky.clientHeight);
      ssnaps.forEach(function (m, i) { m.style.top = Math.round(i / (N - 1) * range) + 'px'; });
      measure(); xC = xT; paint();
    }
    function measure() {
      range = Math.max(1, ss.offsetHeight - sticky.clientHeight);   // la scena segue la barra del browser
      var p = -ss.getBoundingClientRect().top / range;
      xT = Math.min(1, Math.max(0, p)) * (N - 1);
    }
    function paint() {
      track.style.transform = 'translate3d(' + (OFF - xC * (SW + GAP)).toFixed(2) + 'px,0,0)';
      for (var i = 0; i < N; i++) {
        var d = i - xC, ad = Math.min(1, Math.abs(d));
        slides[i].style.transform = 'scale(' + (1 - ad * 0.1).toFixed(4) + ')';
        slides[i].style.opacity = (1 - ad * 0.55).toFixed(3);
        if (!calm) simgs[i].style.transform = 'translate3d(' + (Math.max(-1.4, Math.min(1.4, d)) * -5.5).toFixed(2) + '%,0,0)';
      }
      prog.style.transform = 'scaleX(' + (xC / (N - 1)).toFixed(4) + ')';
      var a = Math.max(0, Math.min(N - 1, Math.round(xC)));
      if (a !== act) {
        act = a;
        slides.forEach(function (s, k) { s.classList.toggle('is-on', k === a); });
        num.textContent = (a < 9 ? '0' : '') + (a + 1);
        nm.textContent = slides[a].dataset.name; fl.textContent = slides[a].dataset.floor;
        bPrev.disabled = a === 0; bNext.disabled = a === N - 1;
        [a + 1, a + 2].forEach(function (k) { if (simgs[k] && simgs[k].loading === 'lazy') simgs[k].loading = 'eager'; });
      }
    }
    function sframe(t) {
      sraf = 0;
      var dt = slast ? Math.min(64, t - slast) : 16; slast = t;
      if (calm || TOUCH) xC = xT; else xC += (xT - xC) * (1 - Math.exp(-dt / 110));
      if (Math.abs(xT - xC) < 0.0008) xC = xT;
      paint();
      if (xC !== xT) sraf = requestAnimationFrame(sframe); else slast = 0;
    }
    function kick() { measure(); if (!sraf) sraf = requestAnimationFrame(sframe); }
    function goTo(i, instant) {
      i = Math.max(0, Math.min(N - 1, i));
      var top = ss.getBoundingClientRect().top + window.scrollY + i / (N - 1) * range;
      window.scrollTo({ top: Math.round(top), behavior: instant || calm ? 'auto' : 'smooth' });
    }

    window.addEventListener('scroll', kick, { passive: true });
    var ssW = 0, ssH = 0;
    window.addEventListener('resize', function () {   // come sopra: niente ricalcoli per la barra degli indirizzi
      var w = document.documentElement.clientWidth, h = unitH();
      if (w === ssW && Math.abs(h - ssH) < 2) return;
      ssW = w; ssH = h; layoutSS();
    });
    window.addEventListener('load', layoutSS);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutSS);
    layoutSS();

    bPrev.addEventListener('click', function () { goTo(act - 1); });
    bNext.addEventListener('click', function () { goTo(act + 1); });
    sticky.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { goTo(act - 1); e.preventDefault(); }
      if (e.key === 'ArrowRight') { goTo(act + 1); e.preventDefault(); }
    });
    // con il tasto Tab su una foto fuori schermo: la porta al centro
    slides.forEach(function (s, i) {
      s.querySelector('button').addEventListener('focus', function () { sticky.scrollLeft = 0; if (i !== act) goTo(i); });
    });

    // foto a schermo intero
    var lb = $('#lightbox'), lbImg = $('#lightbox-img'), lbCap = $('#lightbox-cap'), at = 0;
    var openShot = function (i) {
      at = (i + N) % N;
      var s = slides[at], img = simgs[at];
      if (img.loading === 'lazy') img.loading = 'eager';
      lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt;
      lbCap.textContent = s.dataset.name + ' · ' + s.dataset.floor;
      if (!lb.open) { lb.showModal(); document.documentElement.classList.add('lb-open'); }
    };
    slides.forEach(function (s, i) {
      s.querySelector('button').addEventListener('click', function () {
        if (i === act && lb && lb.showModal) openShot(i); else goTo(i);
      });
    });
    if (lb && lb.showModal) {
      $('#lb-prev').addEventListener('click', function () { openShot(at - 1); });
      $('#lb-next').addEventListener('click', function () { openShot(at + 1); });
      $('#lb-close').addEventListener('click', function () { lb.close(); });
      lb.addEventListener('close', function () {
        document.documentElement.classList.remove('lb-open');
        if (at !== act) goTo(at, true);
      });
      lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
      lb.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') openShot(at - 1);
        if (e.key === 'ArrowRight') openShot(at + 1);
      });
    }
  }
  // ---------------------------------------------------------------- disegno tecnico che si traccia + luogo
  (function () {
    var td = $('#td'), place = document.querySelector('.place');
    Array.prototype.forEach.call(document.querySelectorAll('.place__item'), function (el, i) { el.style.setProperty('--i', i); });
    if (!('IntersectionObserver' in window) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      if (td) td.classList.add('is-on', 'is-drawn');
      if (place) place.classList.add('is-on');
      return;
    }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        if (!x.isIntersecting) return;
        io.unobserve(x.target);
        x.target.classList.add('is-on');
        // finito il disegno gli assi diventano a tratto e punto e il tasto risponde subito al passaggio del mouse
        if (x.target === td) setTimeout(function () { td.classList.add('is-drawn'); }, 3800);
      });
    }, { threshold: .3 });
    if (td) io.observe(td);
    if (place) io.observe(place);
  })();
})();
