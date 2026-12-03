/* Odin Ita Immobiliare — "Prenota un appuntamento"
   Un solo modulo per tutto il sito: si apre da qualsiasi elemento con [data-prenota]
   (il valore, se c'è, indica l'immobile: es. data-prenota="Villette a Siderno · Via Adelaide 11").
   Il sito è statico (GitHub Pages): la richiesta parte verso FormSubmit, che la inoltra
   per email a odinimmobiliare@gmail.com. La prima richiesta in assoluto fa arrivare a quella
   casella un'email di attivazione: va confermata una volta sola. */
(function () {
  'use strict';

  var TO = 'odinimmobiliare@gmail.com';
  var ENDPOINT = 'https://formsubmit.co/ajax/' + TO;
  var IMMOBILI = ['Villette a Siderno · Via Adelaide 11', 'Altro / informazioni generali'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoDay(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  var dlg, form, state, lastOpener;

  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'pren';
    dlg.setAttribute('aria-labelledby', 'pren-t');
    var tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    dlg.innerHTML =
      '<div class="pren__box">' +
        '<button type="button" class="pren__x" aria-label="Chiudi">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<p class="pren__kicker">Odin Ita Immobiliare</p>' +
        '<h2 class="pren__title" id="pren-t">Prenota <em>un appuntamento.</em></h2>' +
        '<p class="pren__lead">Scegli quando ti è più comodo: ti richiamiamo per confermare giorno e ora della visita.</p>' +
        '<form class="pren__form" novalidate>' +
          '<label class="pren__f pren__f--full"><span>Immobile</span><select name="Immobile">' +
            IMMOBILI.map(function (v) { return '<option>' + v + '</option>'; }).join('') + '</select></label>' +
          '<label class="pren__f"><span>Nome e cognome *</span><input name="Nome" autocomplete="name" required></label>' +
          '<label class="pren__f"><span>Telefono *</span><input name="Telefono" type="tel" autocomplete="tel" inputmode="tel" required pattern="[0-9 +\\(\\)\\.\\-]{6,}"></label>' +
          '<label class="pren__f pren__f--full"><span>Email *</span><input name="email" type="email" autocomplete="email" required></label>' +
          '<label class="pren__f"><span>Giorno preferito *</span><input name="Giorno" type="date" min="' + isoDay(tomorrow) + '" required></label>' +
          '<label class="pren__f"><span>Fascia oraria</span><select name="Fascia oraria">' +
            '<option>Mattina</option><option>Pomeriggio</option><option>Indifferente</option></select></label>' +
          '<label class="pren__f pren__f--full"><span>Messaggio</span><textarea name="Messaggio" rows="3" placeholder="Domande, esigenze, un altro giorno possibile…"></textarea></label>' +
          '<input type="text" name="_honey" class="pren__hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
          '<label class="pren__ok pren__f--full"><input type="checkbox" name="Consenso" value="Sì" required>' +
            '<span>Acconsento al trattamento dei miei dati per essere ricontattato riguardo a questa richiesta. *</span></label>' +
          '<p class="pren__err" role="alert" hidden></p>' +
          '<button type="submit" class="pren__send">Invia la richiesta</button>' +
        '</form>' +
        '<div class="pren__done" hidden>' +
          '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M15 24.5l6 6 12-13"/></svg>' +
          '<h3>Richiesta inviata.</h3>' +
          '<p>Grazie! Ti contatteremo al più presto per confermare l\'appuntamento.</p>' +
          '<button type="button" class="pren__send pren__close">Chiudi</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dlg);
    form = dlg.querySelector('form');

    dlg.querySelector('.pren__x').addEventListener('click', close);
    dlg.querySelector('.pren__close').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });   // clic fuori dal riquadro
    dlg.addEventListener('close', function () {
      document.documentElement.classList.remove('pren-open');
      if (lastOpener) lastOpener.focus({ preventScroll: true });
    });
    form.addEventListener('input', function (e) { e.target.closest('.pren__f, .pren__ok') && e.target.closest('.pren__f, .pren__ok').classList.remove('is-bad'); });
    form.addEventListener('submit', send);
  }

  function open(opener) {
    if (!dlg) build();
    lastOpener = opener;
    var what = opener && opener.getAttribute('data-prenota');
    var sel = form.elements['Immobile'];
    if (what) for (var i = 0; i < sel.options.length; i++) if (sel.options[i].text === what) sel.selectedIndex = i;
    form.hidden = false;
    dlg.querySelector('.pren__done').hidden = true;
    dlg.querySelector('.pren__lead').hidden = false;
    document.documentElement.classList.add('pren-open');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(function () { form.elements['Nome'].focus(); }, 60);
  }
  function close() { if (dlg.open) dlg.close(); }

  function error(msg) {
    var p = dlg.querySelector('.pren__err');
    p.textContent = msg; p.hidden = !msg;
  }

  function send(e) {
    e.preventDefault();
    if (state === 'sending') return;
    error('');
    var bad = null;
    Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (el) {
      var ok = el.type === 'checkbox' ? el.checked : el.value.trim() && el.checkValidity();
      (el.closest('.pren__f, .pren__ok')).classList.toggle('is-bad', !ok);
      if (!ok && !bad) bad = el;
    });
    if (bad) { error('Controlla i campi evidenziati.'); bad.focus(); return; }
    if (form.elements['_honey'].value) return;   // compilato da un robot

    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.name === '_honey') return;
      data[el.name] = el.type === 'checkbox' ? (el.checked ? 'Sì' : 'No') : el.value.trim();
    });
    if (data.Giorno) { var d = data.Giorno.split('-'); data.Giorno = d[2] + '/' + d[1] + '/' + d[0]; }
    data._subject = 'Richiesta appuntamento · ' + data.Immobile + ' · ' + data.Nome;
    data._template = 'table';
    data.Pagina = location.href.split('#')[0];

    state = 'sending';
    var btn = form.querySelector('.pren__send');
    btn.disabled = true; btn.textContent = 'Invio in corso…';
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (res) {
        if (String(res.success) !== 'true') throw new Error(res.message || '');
        form.reset();
        form.hidden = true;
        dlg.querySelector('.pren__lead').hidden = true;
        dlg.querySelector('.pren__done').hidden = false;
        dlg.scrollTop = 0;
        dlg.querySelector('.pren__close').focus();
      })
      .catch(function () {
        error('Non è stato possibile inviare la richiesta. Riprova tra poco oppure chiamaci al 328 535 7208.');
      })
      .then(function () { state = null; btn.disabled = false; btn.textContent = 'Invia la richiesta'; });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-prenota]');
    if (!b) return;
    e.preventDefault();
    open(b);
  });
})();
