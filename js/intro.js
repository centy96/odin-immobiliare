/* Odin Ita — intro animata.
   Tutte le posizioni sono calcolate qui in pixel dello schermo e applicate come attributi
   "transform" dell'SVG: nessuna trasformazione CSS sugli elementi interni, così il
   risultato è identico in Safari, Chrome, Firefox e sui telefoni. */
(function () {
  'use strict';

  // ---- Timeline (secondi) --------------------------------------------------
  var T = {
    oStart: 0.15, oAppear: 0.55,                 // la O compare al centro
    spinDur: 1.75, turns: 3,                     // gira e rallenta: i colori si separano
    shutter: 0.11,                               // durata della scia (sfocatura di movimento)
    moveStart: 1.85, moveDur: 0.7,               // va al suo posto nella scritta
    bStart: 2.05, bStep: 0.08, bDur: 0.75,       // edifici (crescono da terra)
    l1Start: 2.2, l1Step: 0.05, l1Dur: 0.55, l1Dy: 70,
    l2Start: 2.55, l2Dur: 0.75,
    ulStart: 2.9, ulDur: 0.5,
    shStart: 3.05, shDur: 0.75, shFrom: 360, shTo: 1424,
    end: 3.95                                    // poi parte l'uscita
  };
  var LOGO = { cx: 859.5, cy: 747.5, w: 1599, h: 1425, ground: 855 };
  var O = { cx: 189, cy: 1055.4, r: 124.5 };

  // ---- Easing (stesse curve del video) -------------------------------------
  function bezier(x1, y1, x2, y2) {
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, s = x;
      for (var i = 0; i < 30; i++) {
        s = (lo + hi) / 2;
        var bx = 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
        if (bx < x) lo = s; else hi = s;
      }
      return 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
    };
  }
  var E = {
    outQuart: bezier(.25, 1, .5, 1),
    outCubic: bezier(.33, 1, .68, 1),
    inOutCubic: bezier(.65, 0, .35, 1),
    outBack: bezier(.34, 1.4, .64, 1)
  };
  function p(t, start, dur, ease) {
    var x = (t - start) / dur;
    return ease(x < 0 ? 0 : x > 1 ? 1 : x);
  }
  function lerp(a, b, q) { return a + (b - a) * q; }
  function f(n) { return Math.round(n * 100) / 100; }

  // ---- API pubblica -------------------------------------------------------
  window.OdinIntro = function (svg, onDone) {
    var logo = svg.querySelector('#i-logo');
    var oGroup = svg.querySelector('#i-o');
    var copies = Array.prototype.slice.call(oGroup.querySelectorAll('[data-c]'));
    var buildings = Array.prototype.slice.call(svg.querySelectorAll('[data-b]'));
    var l1 = Array.prototype.slice.call(svg.querySelectorAll('[data-l1]'));
    var l2 = Array.prototype.slice.call(svg.querySelectorAll('[data-l2]'));
    var ul = svg.querySelector('#i-ul');
    var shine = svg.querySelector('#i-shine');
    var ulCx = parseFloat(ul.getAttribute('data-cx'));

    var L = {};   // layout in pixel
    function layout() {
      var vw = window.innerWidth, vh = window.innerHeight;
      svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
      var w = Math.min(vw * 0.78, 580, vh * 0.6 * LOGO.w / LOGO.h);
      var k = w / LOGO.w;
      L.k = k;
      L.tx = vw / 2 - k * LOGO.cx;
      L.ty = vh / 2 - k * LOGO.cy;
      logo.setAttribute('transform', 'translate(' + f(L.tx) + ' ' + f(L.ty) + ') scale(' + k + ')');
      // la O parte al centro esatto della finestra, grande circa un terzo del lato corto
      L.ox0 = vw / 2; L.oy0 = vh / 2;
      L.s0 = Math.max(k, Math.min(vw, vh) * 0.34 / (2 * O.r));
      // ...e arriva esattamente nella sua posizione dentro "ODIN"
      L.ox1 = L.tx + k * O.cx; L.oy1 = L.ty + k * O.cy;
    }
    layout();
    window.addEventListener('resize', layout);

    var dt = T.shutter / copies.length;
    function frame(t) {
      // O: comparsa, rotazione con scia, spostamento
      var pa = p(t, T.oStart, T.oAppear, E.outBack);
      var pm = p(t, T.moveStart, T.moveDur, E.inOutCubic);
      var s = lerp(L.s0, L.k, pm) * Math.max(pa, 0);
      oGroup.setAttribute('opacity', f(Math.min(Math.max(pa, 0), 1)));
      oGroup.setAttribute('transform', 'translate(' + f(lerp(L.ox0, L.ox1, pm)) + ' ' + f(lerp(L.oy0, L.oy1, pm)) + ') scale(' + Math.max(s, 0.0001) + ')');
      for (var c = 0; c < copies.length; c++) {
        var ps = p(t - c * dt, T.oStart, T.spinDur, E.outCubic);
        copies[c].setAttribute('transform', 'rotate(' + f(-360 * T.turns * (1 - ps)) + ')');
      }
      // edifici
      for (var i = 0; i < buildings.length; i++) {
        var b = buildings[i], idx = +b.getAttribute('data-b');
        var sb = p(t, T.bStart + idx * T.bStep, T.bDur, E.outQuart);
        b.setAttribute('visibility', sb > 0 ? 'visible' : 'hidden');
        b.setAttribute('transform', 'translate(0 ' + LOGO.ground + ') scale(1 ' + Math.max(sb, 0.0001) + ') translate(0 ' + (-LOGO.ground) + ')');
      }
      // ODIN ITA
      for (var j = 0; j < l1.length; j++) {
        var q1 = p(t, T.l1Start + (+l1[j].getAttribute('data-l1')) * T.l1Step, T.l1Dur, E.outCubic);
        l1[j].setAttribute('opacity', f(q1));
        l1[j].setAttribute('transform', 'translate(0 ' + f(T.l1Dy * (1 - q1)) + ')');
      }
      // IMMOBILIARE SRL (le lettere convergono verso il centro)
      var q2 = p(t, T.l2Start, T.l2Dur, E.outQuart);
      for (var m = 0; m < l2.length; m++) {
        l2[m].setAttribute('opacity', f(q2));
        l2[m].setAttribute('transform', 'translate(' + f(+l2[m].getAttribute('data-l2') * (1 - q2)) + ' 0)');
      }
      // linea dorata
      var qu = p(t, T.ulStart, T.ulDur, E.inOutCubic);
      ul.setAttribute('visibility', qu > 0 ? 'visible' : 'hidden');
      ul.setAttribute('transform', 'translate(' + ulCx + ' 0) scale(' + Math.max(qu, 0.0001) + ' 1) translate(' + (-ulCx) + ' 0)');
      // riflesso sugli edifici
      var qs = p(t, T.shStart, T.shDur, E.inOutCubic);
      shine.setAttribute('x', f(T.shFrom - 260 + qs * (T.shTo - T.shFrom)));
    }

    var t0 = null, done = false, raf = 0;
    function tick(now) {
      if (t0 === null) t0 = now;
      var t = (now - t0) / 1000;
      frame(t);
      if (t >= T.end) { finish(); return; }
      raf = requestAnimationFrame(tick);
    }
    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      frame(T.end);   // stato finale pulito, anche se si è saltato
      window.removeEventListener('resize', layout);
      onDone();
    }
    frame(0);
    raf = requestAnimationFrame(tick);
    return { skip: finish };
  };
})();
