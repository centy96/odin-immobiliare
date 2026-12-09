/* Odin Ita Immobiliare — Worker di Cloudflare
   Serve i file del sito così come sono e, in più, riceve le richieste del modulo
   "Prenota un appuntamento" (POST /api/prenota) e le inoltra per email a
   odinimmobiliare@gmail.com tramite Cloudflare Email Routing.
   Il mittente è prenotazioni@odinimmobiliare.com; "Rispondi" va direttamente al cliente. */
import { EmailMessage } from 'cloudflare:email';

const FROM = 'prenotazioni@odinimmobiliare.com';
const FROM_NAME = 'Sito Odin Ita Immobiliare';
const TO = 'odinimmobiliare@gmail.com';
const SITES = ['odinimmobiliare.com', 'www.odinimmobiliare.com'];

// campi accettati, nell'ordine in cui compaiono nell'email, con la lunghezza massima
const FIELDS = [
  ['Immobile', 120], ['Nome', 120], ['Telefono', 40], ['email', 160],
  ['Giorno', 20], ['Fascia oraria', 30], ['Messaggio', 3000], ['Consenso', 10], ['Pagina', 300],
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/prenota') return prenota(request, env);
    return env.ASSETS.fetch(request);
  },
};

async function prenota(request, env) {
  if (request.method !== 'POST') return reply(405, 'Metodo non consentito');

  // accetta solo richieste partite dal sito (o dall'anteprima di Cloudflare)
  const origin = request.headers.get('Origin') || '';
  let host = '';
  try { host = new URL(origin).hostname; } catch (e) { /* niente */ }
  if (!SITES.includes(host) && !host.endsWith('.workers.dev') && host !== 'localhost') {
    return reply(403, 'Origine non consentita');
  }

  let body;
  try { body = await request.json(); } catch (e) { return reply(400, 'Richiesta non valida'); }
  if (!body || typeof body !== 'object') return reply(400, 'Richiesta non valida');
  if (body._honey) return reply(200, 'ok', true);   // compilato da un robot: fingiamo che sia andata

  const data = {};
  for (const [k, max] of FIELDS) data[k] = clean(body[k], max);
  if (!data.Nome || !data.Telefono || !data.Giorno) return reply(400, 'Mancano dei campi obbligatori');
  if (!/^[0-9 +().\-]{6,}$/.test(data.Telefono)) return reply(400, 'Telefono non valido');
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(data.email)) return reply(400, 'Email non valida');
  if (data.Consenso !== 'Sì') return reply(400, 'Manca il consenso');

  const subject = 'Richiesta appuntamento · ' + (data.Immobile || 'Sito') + ' · ' + data.Nome;
  const raw = mime({
    from: FROM_NAME + ' <' + FROM + '>',
    to: TO,
    replyTo: data.Nome + ' <' + data.email + '>',
    subject,
    text: FIELDS.map(([k]) => label(k) + ': ' + (data[k] || '—')).join('\n'),
    html: html(data),
  });

  try {
    await env.MAIL.send(new EmailMessage(FROM, TO, raw));
  } catch (e) {
    console.log('invio non riuscito', e && e.message);
    return reply(502, 'Invio non riuscito');
  }
  return reply(200, 'ok', true);
}

function reply(status, message, success) {
  return new Response(JSON.stringify({ success: success ? 'true' : 'false', message }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function clean(v, max) {
  return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
}

function label(k) { return k === 'email' ? 'Email' : k; }

function esc(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function html(data) {
  const rows = FIELDS.map(([k]) => {
    let v = esc(data[k] || '—').replace(/\n/g, '<br>');
    if (k === 'Telefono' && data[k]) v = '<a href="tel:' + esc(data[k].replace(/[^0-9+]/g, '')) + '">' + v + '</a>';
    if (k === 'email' && data[k]) v = '<a href="mailto:' + esc(data[k]) + '">' + v + '</a>';
    return '<tr><th style="text-align:left;vertical-align:top;padding:8px 16px 8px 0;color:#6b7280;font-weight:600;white-space:nowrap">' +
      esc(label(k)) + '</th><td style="padding:8px 0;color:#1b2a4a">' + v + '</td></tr>';
  }).join('');
  return '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">' +
    '<p style="color:#1b2a4a;font-size:17px;margin:0 0 12px"><b>Nuova richiesta di appuntamento dal sito</b></p>' +
    '<table style="border-collapse:collapse">' + rows + '</table>' +
    '<p style="color:#6b7280;font-size:13px;margin-top:16px">Per rispondere al cliente basta premere "Rispondi".</p>' +
    '</body></html>';
}

// ---- costruzione dell'email (MIME) ----

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function wrap(s) { return s.replace(/.{1,76}/g, '$&\r\n'); }
function word(s) { return /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + b64(s) + '?='; }
function addr(s) {
  const m = s.match(/^(.*)<([^>]+)>$/);
  if (!m) return s;
  const name = m[1].trim().replace(/"/g, '');
  return (name ? (/^[\x20-\x7e]*$/.test(name) ? '"' + name + '"' : word(name)) + ' ' : '') + '<' + m[2] + '>';
}

function mime({ from, to, replyTo, subject, text, html }) {
  const boundary = 'odin-' + crypto.randomUUID();
  const id = '<' + crypto.randomUUID() + '@odinimmobiliare.com>';
  return [
    'From: ' + addr(from),
    'To: ' + to,
    'Reply-To: ' + addr(replyTo),
    'Subject: ' + word(subject),
    'Date: ' + new Date().toUTCString().replace('GMT', '+0000'),
    'Message-ID: ' + id,
    'MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="' + boundary + '"',
    '',
    '--' + boundary,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(b64(text)),
    '--' + boundary,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(b64(html)),
    '--' + boundary + '--',
    '',
  ].join('\r\n');
}
