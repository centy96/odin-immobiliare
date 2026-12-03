/* Odin Ita Immobiliare — ancore (#progetti, #contatti, …) con arrivo centrato
   Regola unica per tutto il sito:
   - si centra nello spazio visibile (sotto la barra in alto) il contenuto della sezione;
   - se la sezione ha un elemento [data-anchor-focus] (es. la scheda del progetto) e il
     contenuto intero non entra nello schermo, si centra quell'elemento;
   - se nemmeno quello entra, si allinea il suo inizio subito sotto la barra.
   La destinazione viene ricalcolata a ogni fotogramma: se intanto si caricano immagini
   più in alto e la pagina si allunga, l'arrivo resta comunque preciso. */
(function () {
  'use strict';

  var root = document.documentElement;
  var MARGIN = 28;   // aria sopra il contenuto quando è più alto dello schermo
  var FIT = 12;      // aria minima sopra e sotto perché un blocco conti come "entra nello schermo"
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function barHeight() {
    var bar = document.querySelector('.header, .bar');
    if (!bar) return 0;
    var pos = getComputedStyle(bar).position;
    return pos === 'fixed' || pos === 'sticky' ? bar.getBoundingClientRect().bottom : 0;
  }

  // il riquadro del contenuto: il contenitore interno (senza i grandi margini della sezione)
  function contentBox(target) {
    return target.querySelector('[data-anchor-box]') ||
      target.querySelector(':scope > .container, :scope > .wrap') || target;
  }

  // posizione nella pagina senza le animazioni di comparsa (translate): conta dove l'elemento starà a riposo
  function layout(el) {
    var top = 0, h = el.offsetHeight;
    for (var n = el; n; n = n.offsetParent) top += n.offsetTop;
    return { top: top, height: h };
  }

  function destination(target) {
    var top = barHeight();
    var view = window.innerHeight - top;
    var boxes = [contentBox(target)];
    var focus = target.querySelector('[data-anchor-focus]');
    if (focus) boxes.push(focus);
    var y = null;
    for (var i = 0; i < boxes.length; i++) {
      var r = layout(boxes[i]);
      if (r.height <= view - 2 * FIT) { y = r.top - top - (view - r.height) / 2; break; }
    }
    if (y === null) y = layout(boxes[boxes.length - 1]).top - top - MARGIN;   // troppo alto: inizia subito sotto la barra
    var max = root.scrollHeight - window.innerHeight;
    return Math.max(0, Math.min(max, y));
  }

  var anim = null;
  function stop() {
    if (!anim) return;
    cancelAnimationFrame(anim.raf);
    root.style.scrollBehavior = anim.behavior;
    root.style.scrollSnapType = anim.snap;
    anim = null;
  }
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { stop(); }, { passive: true });
  });

  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function go(target, done) {
    stop();
    var from = window.scrollY;
    anim = { behavior: root.style.scrollBehavior, snap: root.style.scrollSnapType };
    root.style.scrollBehavior = 'auto';      // lo scorrimento lo gestiamo noi, fotogramma per fotogramma
    root.style.scrollSnapType = 'none';
    var dist = Math.abs(destination(target) - from);
    var dur = reduce ? 0 : Math.min(1300, 450 + dist * 0.28);
    var t0 = performance.now();
    (function frame(now) {
      var k = dur ? Math.min(1, (now - t0) / dur) : 1;
      var to = destination(target);
      window.scrollTo(0, from + (to - from) * ease(k));
      if (k < 1) { anim.raf = requestAnimationFrame(frame); return; }
      stop();
      if (!target.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      if (done) done();
    })(t0);
  }

  function samePage(a) {
    var clean = function (p) { return p.replace(/index\.html$/, ''); };
    return a.origin === location.origin && clean(a.pathname) === clean(location.pathname);
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || a.classList.contains('skip-link') || !a.hash || !samePage(a)) return;
    var target = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    go(target);
  });

  // arrivo da un altro sito o pagina con #ancora già nell'indirizzo
  window.addEventListener('load', function () {
    if (window.__odinGoTo) return;   // la home ci pensa da sola, finita l'intro
    var target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) setTimeout(function () { go(target); }, 120);
  });

  window.OdinAnchor = { go: go, destination: destination };
})();
