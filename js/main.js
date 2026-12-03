/* Odin Ita Immobiliare — landing page */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------------------------------------------------------------------
     INTRO → HERO
     L'intro (js/intro.js) disegna la O al centro esatto dello schermo, la fa
     ruotare, la porta al suo posto e compone il logo. Poi lo schermo blu
     sfuma e lascia il posto all'hero, che ha lo stesso blu: nessuno stacco.
     --------------------------------------------------------------------- */
  var intro = document.getElementById('intro');
  var finished = false;

  function ready() { root.classList.add('is-ready'); }

  function leave() {
    if (finished) return;
    finished = true;
    intro.classList.add('is-leaving');
    root.classList.remove('intro-lock');
    setTimeout(ready, 200);
    // arrivati da "torna al sito" (es. #progetti): finita l'intro si scende da soli alla sezione
    var goTo = window.__odinGoTo && document.querySelector(window.__odinGoTo);
    if (goTo) setTimeout(function () {
      goTo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', window.__odinGoTo);
      // le immagini sopra possono caricarsi durante lo scorrimento e spostare la sezione: si ricorregge
      var tries = 0;
      (function fix() {
        setTimeout(function () {
          var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
          if (Math.abs(goTo.getBoundingClientRect().top - pad) > 6) goTo.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (++tries < 3) fix();
        }, 1100);
      })();
    }, 700);
    setTimeout(function () { if (intro.parentNode) intro.parentNode.removeChild(intro); }, 1400);
  }

  if (!intro || root.classList.contains('intro-skip') || typeof window.OdinIntro !== 'function') {
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
    root.classList.remove('intro-lock');
    ready();
  } else {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    var player = window.OdinIntro(document.getElementById('intro-svg'), function () { setTimeout(leave, 250); });
    requestAnimationFrame(function () { intro.classList.add('is-on'); });   // la grafica si mostra dal primo fotogramma animato
    var skip = function () { player.skip(); };
    document.getElementById('intro-skip').addEventListener('click', function (e) { e.stopPropagation(); skip(); });
    intro.addEventListener('click', skip);
    document.addEventListener('keydown', function onKey(e) {
      if (finished) { document.removeEventListener('keydown', onKey); return; }
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skip(); }
    });
    // rete di sicurezza: se per qualche motivo l'animazione non avanza, dopo 8 s si entra comunque.
    // Il conteggio parte solo con la pagina visibile (una scheda aperta in background non perde l'intro).
    (function arm() {
      if (document.hidden) { document.addEventListener('visibilitychange', arm, { once: true }); return; }
      setTimeout(skip, 8000);
    })();
  }

  /* ---------------------------------------------------------------------
     HEADER: sfondo dopo lo scroll + menu mobile a schermo intero
     --------------------------------------------------------------------- */
  var header = document.getElementById('header');
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 24); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var toggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('nav');
  function setNav(open) {
    root.classList.toggle('nav-open', open);
    document.body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.sr-only').textContent = open ? 'Chiudi il menu' : 'Apri il menu';
  }
  toggle.addEventListener('click', function () { setNav(!document.body.classList.contains('nav-open')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 960) setNav(false); });

  /* ---------------------------------------------------------------------
     COMPARSA ALLO SCROLL (a cascata dentro i gruppi)
     --------------------------------------------------------------------- */
  document.querySelectorAll('.values, .footer__grid').forEach(function (group) {
    Array.prototype.forEach.call(group.querySelectorAll('.reveal'), function (el, i) {
      el.style.setProperty('--rd', (i * 100) + 'ms');
    });
  });
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
