/*
 * Nils – Akku-Bereich: liest den Hochvoltakku des Ioniq Elektro vFL über den
 * Vgate iCar Pro 2S (ELM327 über Bluetooth LE) aus.
 *
 * Läuft nur in der Android-App (Capacitor + @capacitor-community/bluetooth-le).
 * Web Bluetooth in Chrome bekommt die Benachrichtigungen dieses Adapters nicht
 * eingeschaltet – im Browser bleibt der Bereich daher ausgeblendet.
 *
 * Dekodierung von 2101/2105 (Header 7E4, BMS) am 15.12.2026 mit Car Scanner abgeglichen.
 */
(() => {
  'use strict';

  const isApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  if (!isApp) return;
  document.body.classList.add('is-app');

  // ---------- Adapter ----------
  // Der Adapter bietet zwei Kanäle an – wir probieren beide nacheinander
  const CHANNELS = [
    { name: '18F0', svc: '000018f0-0000-1000-8000-00805f9b34fb',
      notify: '00002af0-0000-1000-8000-00805f9b34fb', write: '00002af1-0000-1000-8000-00805f9b34fb' },
    { name: 'E781', svc: 'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
      notify: 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f', write: 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f' },
  ];
  const INIT = ['ATZ', 'ATE0', 'ATL0', 'ATS1', 'ATH0', 'ATSP6', 'ATSH7E4'];

  const enc = new TextEncoder(), dec = new TextDecoder();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let BLE = null;                       // BleClient (aus ble-bundle.js)
  let device = null, chan = null;
  let rxBuf = '', rxWaiter = null, queue = Promise.resolve();
  let initialized = false, connecting = false, live = false;
  const raw = {};                        // letzte Rohantworten je PID
  let D = {};                            // letzte dekodierte Werte

  // ---------- Oberfläche ----------
  const sec = document.getElementById('obdSection');
  sec.hidden = false;
  sec.innerHTML = `
    <div class="obd-head">
      <h2>Akku</h2>
      <div class="obd-status"><span class="obd-dot" id="obdDot"></span><span id="obdStatus">Nicht verbunden</span></div>
    </div>
    <div class="obd-row">
      <button type="button" class="obd-btn primary" id="obdConnect">Verbinden</button>
      <button type="button" class="obd-btn" id="obdLive" disabled>▶ Live</button>
      <button type="button" class="obd-btn small" id="obdDisconnect" disabled>Trennen</button>
    </div>
    <div id="obdAkkuHero"></div>
    <div id="obdDash"><p class="obd-hint">Auto auf „Ready“, dann „Verbinden“. Car Scanner und nRF Connect müssen geschlossen sein. Ab dem ersten Mal verbindet die App beim Öffnen automatisch.</p></div>
    <div id="obdPlaces"></div>
    <details class="obd-dbg">
      <summary>Rohdaten &amp; Log</summary>
      <div class="obd-row" style="margin-top:.75rem">
        <input class="obd-input" id="obdCmd" placeholder="Befehl, z. B. ATRV" autocomplete="off" autocapitalize="characters">
        <button type="button" class="obd-btn small" id="obdSend" disabled>Senden</button>
        <button type="button" class="obd-btn small" id="obdCopy">Kopieren</button>
      </div>
      <pre class="obd-pre" id="obdRaw">Noch keine Daten.</pre>
      <pre class="obd-pre" id="obdLog"></pre>
    </details>`;
  const $ = (id) => document.getElementById(id);

  // Kurzübersicht „Auto“ oben im Laden-Reiter (mit Lade-Erkennung)
  const quick = document.createElement('section');
  quick.className = 'obd-quick';
  quick.setAttribute('aria-label', 'Auto');
  quick.innerHTML = `<div id="obdQuickBody"></div><div id="obdCharge"></div>`;
  const pLaden = document.getElementById('panel-laden');
  (pLaden || sec.parentElement).insertBefore(quick, pLaden ? pLaden.firstChild : sec);

  // ---------- Startseite „Auto“ (Reiter 1, im Stil der Tesla-App) ----------
  // Zeigt nur an und verweist auf die vorhandenen Seiten; gerendert wird in renderHome() (nach renderQuick).
  const home = document.createElement('section');
  home.className = 'nils-home';
  home.setAttribute('aria-label', 'Startseite Auto');
  const pAuto = document.getElementById('panel-auto');
  let homeReady = false;   // erst true, wenn alle Konstanten weiter unten definiert sind
  if (pAuto) pAuto.appendChild(home);

  // ---------- Foto von Nils: Motiv oben im Laden-Reiter ----------
  // Das Foto wählst du selbst (Galerie) – es wird verkleinert und nur auf dem Handy gespeichert (nils-obd-photo),
  // nicht im Code, nicht im Sheet. Neues Handy → Foto neu wählen.
  const PHOTO_KEY = 'nils-obd-photo';
  const hero = document.createElement('section');
  hero.className = 'nils-hero';
  hero.setAttribute('aria-label', 'Foto');
  hero.innerHTML = '<div id="nilsHeroBody"></div><input type="file" id="nilsPhotoFile" accept="image/*" hidden>';
  (pLaden || sec.parentElement).insertBefore(hero, quick);
  let heroMsg = '', delArmed = 0, photoOn = false;
  function shrinkPhoto(file, maxW, q) {
    return new Promise((resolve, reject) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        try {
          const k = Math.min(1, maxW / im.naturalWidth), c = document.createElement('canvas');
          c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          URL.revokeObjectURL(u); resolve(c.toDataURL('image/jpeg', q));
        } catch (e) { reject(e); }
      };
      im.onerror = () => { URL.revokeObjectURL(u); reject(new Error('Bild nicht lesbar')); };
      im.src = u;
    });
  }
  function renderHero() {
    let ph = null; try { ph = localStorage.getItem(PHOTO_KEY); } catch (_) {}
    const body = $('nilsHeroBody');
    photoOn = !!ph;
    $('obdAkkuHero').innerHTML = ph ? `<section class="nils-hero akku" aria-label="Foto"><img src="${ph}" alt="Nils"><div class="soc" id="nilsAkkuSoc"></div></section>` : '';   // Akku-Reiter: Foto mit aktuellem Ladestand
    hero.classList.toggle('empty', !ph);
    body.innerHTML = (ph
      ? `<img src="${ph}" alt="Nils"><div class="tools"><button type="button" id="nilsPhotoChange" aria-label="Foto ändern">📷</button><button type="button" id="nilsPhotoDel" aria-label="Foto entfernen">${delArmed ? 'Entfernen?' : '✕'}</button></div>`
      : '<button type="button" class="add" id="nilsPhotoChange">📷 Foto von deinem Auto hinzufügen</button>')
      + (heroMsg ? `<p class="obd-hint obd-warn" style="margin:.5rem 1rem">${heroMsg}</p>` : '');
    $('nilsPhotoChange').onclick = () => $('nilsPhotoFile').click();
    renderHome();
    const del = $('nilsPhotoDel');
    if (del) del.onclick = () => {
      if (!delArmed) { delArmed = 1; renderHero(); setTimeout(() => { if (delArmed) { delArmed = 0; renderHero(); } }, 3000); return; }
      delArmed = 0; try { localStorage.removeItem(PHOTO_KEY); } catch (_) {} renderHero(); renderDash();
    };
  }
  $('nilsPhotoFile').onchange = async (ev) => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    heroMsg = '';
    try { localStorage.setItem(PHOTO_KEY, await shrinkPhoto(f, 1200, 0.82)); }
    catch (e) { heroMsg = '⚠ Foto konnte nicht übernommen werden (' + (e && e.message ? e.message : e) + ')'; }
    renderHero(); renderDash();
  };
  // Ladestand auf dem Foto im Akku-Reiter (ersetzt dann die große Ladestand-Kachel)
  function akkuSoc(a, c, old) {
    const el = $('nilsAkkuSoc'); if (!el) return;
    if (!c || c.socDisplay == null) { el.innerHTML = ''; return; }
    const chg = a && !old && a.power < -0.05;
    el.innerHTML = `<div class="row"><div class="val">${nf(c.socDisplay)}<small>%</small></div><div class="obd-bar"><div style="width:${Math.min(100, c.socDisplay)}%"></div></div></div>
      <div class="sub">${chg ? `<b style="color:#4ade80">lädt · ${nf(Math.abs(a.power), 1)} kW</b> · ` : ''}BMS ${a ? nf(a.socBms) + ' %' : '–'}${old ? ' · ' + whenText(LAST.at) : ''}</div>`;
  }
  renderHero();

  function log(cls, text) {
    const el = $('obdLog');
    const line = document.createElement('div');
    line.className = cls;
    line.textContent = `${new Date().toLocaleTimeString('de-DE')}  ${text}`;
    el.appendChild(line);
    while (el.childNodes.length > 300) el.removeChild(el.firstChild);
    el.scrollTop = el.scrollHeight;
  }
  function setStatus(state, text) {
    $('obdDot').className = 'obd-dot' + (state === 'on' ? ' on' : state === 'busy' ? ' busy' : '');
    $('obdStatus').textContent = text;
    const on = state === 'on';
    $('obdLive').disabled = !on;
    $('obdSend').disabled = !on;
    $('obdDisconnect').disabled = state === 'off';
    $('obdConnect').disabled = state !== 'off';
    $('obdConnect').hidden = on;
    if (!on) stopLive();
    renderQuick();
  }

  // ---------- ELM327 ----------
  function onNotify(value) {
    rxBuf += dec.decode(value);
    const i = rxBuf.indexOf('>');
    if (i >= 0 && rxWaiter) {
      const w = rxWaiter; rxWaiter = null;
      const text = rxBuf.slice(0, i);
      rxBuf = rxBuf.slice(i + 1);
      clearTimeout(w.timer);
      w.resolve(text);
    }
  }

  // Befehle strikt nacheinander: Frage → warten auf ">" → nächste Frage
  function send(cmd, timeoutMs = 4000) {
    const job = queue.then(() => new Promise(async (resolve, reject) => {
      if (!chan) return reject(new Error('Nicht verbunden'));
      rxBuf = '';
      const timer = setTimeout(() => { rxWaiter = null; reject(new Error(`Keine Antwort auf ${cmd}`)); }, timeoutMs);
      rxWaiter = { resolve, timer };
      log('tx', '→ ' + cmd);
      try {
        const data = enc.encode(cmd + '\r');
        for (let i = 0; i < data.length; i += 20) {
          await BLE.write(device.deviceId, chan.svc, chan.write, new DataView(data.slice(i, i + 20).buffer));
        }
      } catch (e) { clearTimeout(timer); rxWaiter = null; reject(e); }
    }).then((txt) => { log('rx', '← ' + txt.trim().replace(/[\r\n]+/g, ' ⏎ ')); return txt; }));
    queue = job.catch(() => {});
    return job;
  }

  async function initElm() {
    for (const c of INIT) await send(c, c === 'ATZ' ? 6000 : 4000);
    initialized = true;
  }

  // Antwort (ggf. mehrzeilig, ISO-TP) in eine Byte-Liste verwandeln
  function parseResponse(text) {
    const bytes = [];
    for (let line of text.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean)) {
      if (/^(SEARCHING|BUS INIT|OK)/i.test(line)) continue;
      if (/NO DATA|ERROR|STOPPED|UNABLE|\?/i.test(line)) throw new Error('Adapter meldet: ' + line);
      if (/^[0-9A-F]{3}$/i.test(line)) continue;          // Längenangabe
      line = line.replace(/^[0-9A-F]:\s*/i, '');         // Zeilennummer
      (line.match(/[0-9A-F]{2}/gi) || []).forEach((h) => bytes.push(parseInt(h, 16)));
    }
    return bytes;
  }

  async function query(pid) {
    if (!initialized) await initElm();
    const bytes = parseResponse(await send(pid, 6000));
    raw[pid] = bytes;
    renderRaw();
    return bytes;
  }

  // ---------- Dekodierung ----------
  const u16 = (b, i) => (b[i] << 8) | b[i + 1];
  const s16 = (b, i) => { const v = u16(b, i); return v > 32767 ? v - 65536 : v; };
  const u32 = (b, i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];

  function decode2101(b) {
    if (b.length < 61 || b[0] !== 0x61 || b[1] !== 0x01) throw new Error('2101: unerwartete Antwort');
    const volt = u16(b, 14) / 10, amp = s16(b, 12) / 10;
    const temps = b.slice(16, 22).map((t) => (t > 127 ? t - 256 : t));
    return {
      socBms: b[6] / 2,
      maxCharge: u16(b, 7) / 100, maxDischarge: u16(b, 9) / 100,
      amp, volt, power: (volt * amp) / 1000,         // + = Entladen, − = Laden
      tMin: Math.min(...temps), tMax: Math.max(...temps), tAvg: temps.reduce((x, y) => x + y, 0) / temps.length,
      cellMax: b[25] / 50, cellMaxNo: b[26], cellMin: b[27] / 50, cellMinNo: b[28],
      aux: b[31] / 10,
      ahCharged: u32(b, 32) / 10, ahDischarged: u32(b, 36) / 10,
      kwhCharged: u32(b, 40) / 10, kwhDischarged: u32(b, 44) / 10,
      hours: u32(b, 48) / 3600,
      iso: u16(b, 59),
    };
  }
  function decode2105(b) {
    if (b.length < 34 || b[0] !== 0x61 || b[1] !== 0x05) throw new Error('2105: unerwartete Antwort');
    return { soh: u16(b, 27) / 10, sohWorstCell: b[29], socDisplay: b[33] / 2 };
  }

  // ---------- Kilometerstand ----------
  // Standard-OBD „Strecke seit Fehlercode-Löschung“ (Mode 01, PID 31). Entspricht dem
  // Tacho nur, wenn nie Fehlercodes gelöscht wurden, und läuft bei 65.535 km über.
  // Darum: einmal mit dem Tacho abgleichen (Versatz) und Überläufe mitzählen.
  const ODO_KEY = 'nils-obd-odo';
  async function readOdo() {
    let raw = null;
    try {
      await send('ATSH7DF');
      const b = await query('0131');
      for (let i = 0; i + 3 < b.length; i++) if (b[i] === 0x41 && b[i + 1] === 0x31) { raw = (b[i + 2] << 8) | b[i + 3]; break; }
    } finally {
      await send('ATSH7E4');                      // zurück zum Akku-Steuergerät
    }
    if (raw == null) throw new Error('keine Antwort auf 0131');
    let o = null; try { o = JSON.parse(localStorage.getItem(ODO_KEY) || 'null'); } catch (_) {}
    o = o || { offset: 0, last: raw, calibrated: false };
    if (raw < o.last) {
      if (o.last > 60000 && raw < 5000) { o.offset += 65536; log('info', 'km-Zähler übergelaufen – zähle weiter'); }
      else if (o.last - raw > 1) {
        // Zähler zurückgesetzt (z. B. Fehlercodes gelöscht) → neu mit dem Tacho abgleichen
        o.calibrated = false; o.offset = 0;
        log('err', '✕ km-Zähler wurde zurückgesetzt – bitte Kilometerstand neu abgleichen');
      }
    }
    o.last = raw;
    try { localStorage.setItem(ODO_KEY, JSON.stringify(o)); } catch (_) {}
    return { raw, km: raw + o.offset, calibrated: !!o.calibrated, sat: raw >= 65535 };
  }
  function calibrateOdo() {
    if (!D.km) return;
    const v = prompt('Kilometerstand laut Tacho:', String(D.km.km));
    const t = parseInt(String(v || '').replace(/\D/g, ''), 10);
    if (!(t > 0)) return;
    const o = { offset: t - D.km.raw, last: D.km.raw, calibrated: true };
    try { localStorage.setItem(ODO_KEY, JSON.stringify(o)); } catch (_) {}
    D.km = { raw: D.km.raw, km: t, calibrated: true, sat: D.km.sat };
    log('info', `Kilometer abgeglichen: Versatz ${o.offset} km`);
    renderDash();
  }

  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
  const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  // ---------- Klima: Innenraum- und Außentemperatur ----------
  // Klima-Steuergerät 7B3, Anfrage 220100. Mit zwei Messungen (kalt/warm, 19.12.2026) abgeglichen:
  // Byte 8 = Innenraum, Byte 9 = Außen, je ÷ 2 − 40 °C. (Byte 3 = Soll-Temperatur, 10 = weiterer Fühler.)
  // Nur lesen, wenn das Auto wach ist; höchstens alle 30 s, nach einem Fehlschlag erst nach 5 min wieder.
  let hvacAt = 0, hvacFailAt = 0;
  function decodeHvac(b) {
    if (b.length < 11 || b[0] !== 0x62 || b[1] !== 0x01) throw new Error('220100: unerwartete Antwort');
    const inside = b[8] / 2 - 40, outside = b[9] / 2 - 40;
    if (inside < -40 || inside > 70 || outside < -40 || outside > 70) throw new Error('220100: Werte unplausibel');
    return { inside, outside, at: Date.now() };
  }
  async function readHvac() {
    if (Date.now() - hvacAt < 30000 || Date.now() - hvacFailAt < 300000) return;
    hvacAt = Date.now();
    try {
      await send('ATSH7B3');
      D.hvac = decodeHvac(await query('220100'));
    } catch (e) {
      D.hvac = null; hvacFailAt = Date.now();
      log('info', 'Klima nicht lesbar: ' + e.message);
    } finally {
      try { await send('ATSH7E4'); } catch (_) {}                  // immer zurück zum Akku-Steuergerät
    }
  }

  // ---------- 12-V-Batterie in Ruhe ----------
  // ATRV misst der Adapter selbst an der OBD-Buchse – auch bei ausgeschaltetem Auto.
  // Aussagekräftig ist nur die Ruhespannung: Auto aus (Akku-Steuergerät schläft) und
  // seit mindestens 2 h nicht mehr wach (sonst Oberflächenladung vom Fahren/Laden).
  const V12_KEY = 'nils-obd-12v', AWAKE_KEY = 'nils-obd-awake';
  const MIN_REST_H = 2;
  const KEEP_DAYS = 400, MAX_ENTRIES = 400;                  // Ruhewerte: nur der erste Wert eines Kalendertags
  const SYNC_CFG_KEY = 'ioniq_vfl_ladebuch_sync_v1';          // gleiche Sheet-Verbindung wie das Ladebuch
  let sync12At = 0, sync12State = '';                          // '' | 'ok' | 'old' (Apps-Script ohne 12-V-Blatt)
  const dayOf = (t) => new Date(t).toDateString();
  const firstPerDay = (h) => { const seen = new Set(); return h.slice().sort((a, b) => a.at - b.at).filter((x) => { const d = dayOf(x.at); if (seen.has(d)) return false; seen.add(d); return true; }); };
  const trim12 = (h) => h.filter((x) => Date.now() - x.at < KEEP_DAYS * 864e5).slice(-MAX_ENTRIES);
  (function migrate12() {          // einmalig: auf den ersten Wert je Kalendertag ausdünnen
    if (load('nils-obd-12v-day')) return;
    const h = load(V12_KEY); if (h) store(V12_KEY, firstPerDay(h));
    store('nils-obd-12v-day', 1);
  })();
  function rate12(v) {
    if (v >= 12.6) return { t: 'voll, gesund', ic: '✅', cls: 'obd-pos' };
    if (v >= 12.4) return { t: 'in Ordnung', ic: '🙂', cls: '' };
    if (v >= 12.2) return { t: 'schwächelt', ic: '⚠️', cls: 'obd-warn' };
    return { t: 'leer oder alt', ic: '❌', cls: 'obd-warn' };
  }
  async function read12V() {
    const txt = await send('ATRV');
    const m = txt.match(/(\d+[.,]\d+)\s*V/i);
    if (!m) throw new Error('keine Spannung');
    const v = parseFloat(m[1].replace(',', '.'));
    D.v12 = v;
    if (D.d1) { store(AWAKE_KEY, Date.now()); return; }          // Auto wach → keine Ruhemessung
    const awake = load(AWAKE_KEY);
    const restH = awake ? (Date.now() - awake) / 3600e3 : null;
    if (restH != null && restH < MIN_REST_H) { log('info', `12 V: ${v} V – erst ${nf(restH, 1)} h Standzeit, noch keine Ruhemessung`); return; }
    const hist = trim12(load(V12_KEY) || []);
    const lastM = hist[hist.length - 1];
    if (lastM && dayOf(lastM.at) === dayOf(Date.now())) { log('info', `12 V in Ruhe: ${v} V (heute schon gespeichert: ${nf(lastM.v)} V)`); return; }
    hist.push({ at: Date.now(), v, restH });
    store(V12_KEY, hist);
    log('info', `12 V in Ruhe: ${v} V`);
    sync12(true);
  }

  // Abgleich mit dem Google-Sheet (Blatt „12V“): fehlende Werte hochladen, fehlende lokal ergänzen
  // (z. B. nach Handywechsel). Braucht das aktualisierte Apps-Script (google-sheet/Ladebuch.gs).
  async function sync12(force) {
    let c = null; try { c = JSON.parse(localStorage.getItem(SYNC_CFG_KEY) || '{}'); } catch (_) {}
    if (!c || !c.url || !c.token || !navigator.onLine) return;
    if (!force && Date.now() - sync12At < 60000) return;
    sync12At = Date.now();
    try {
      const q = c.url + (c.url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(c.token) + '&action=v12';
      const data = await (await fetch(q)).json();
      if (!data.ok) throw new Error(data.error || 'Token falsch');
      if (!Array.isArray(data.v12)) { sync12State = 'old'; renderDash(); return; }   // altes Apps-Script kennt „v12“ nicht
      const remote = new Map(data.v12.map((x) => [Number(x.at), x]));
      const local = load(V12_KEY) || [];
      const have = new Set(local.map((x) => x.at));
      const down = data.v12.filter((x) => !have.has(Number(x.at))).map((x) => ({ at: Number(x.at), v: Number(x.v), restH: x.restH == null || x.restH === '' ? null : Number(x.restH) }))
        .filter((x) => isFinite(x.at) && isFinite(x.v));
      // Je Kalendertag zählt nur der früheste Wert (auch wenn das Sheet aus älteren Versionen mehr enthält)
      const merged = trim12(firstPerDay(local.concat(down)));
      const up = merged.filter((x) => !remote.has(x.at));
      if (up.length) await fetch(c.url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: c.token, action: 'v12', entries: up }) });
      const changed = merged.length !== local.length || merged.some((x, i) => x.at !== local[i].at);
      if (changed) store(V12_KEY, merged);
      sync12State = 'ok';
      if (changed || up.length) renderDash();
    } catch (e) { /* offline oder Sheet nicht erreichbar – nächstes Mal */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync12(); });
  setTimeout(() => sync12(true), 4000);

  // Letzter Akku-Stand: bleibt erhalten, auch wenn das Auto aus ist oder die App neu gestartet wurde
  const LAST_KEY = 'nils-obd-last';
  let LAST = load(LAST_KEY), lastSavedAt = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden && LAST) store(LAST_KEY, LAST); });
  const whenText = (t) => { const d = new Date(t); return (new Date().toDateString() === d.toDateString() ? 'heute' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })) +
    ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };
  function rest12() { const h = load(V12_KEY) || []; return h.length ? h[h.length - 1] : null; }
  function rest12Text(r) {
    const d = new Date(r.at), today = new Date().toDateString() === d.toDateString();
    return (today ? 'heute ' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' ') +
      d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + (r.restH != null ? ` · nach max. ${nf(r.restH, 0)} h Stand` : '');
  }

  // ---------- Standort: wo das Auto zuletzt stand, und Orte Zuhause / Arbeit ----------
  // Der Adapter liefert keine Position. Wenn die App mit dem Auto spricht, ist das Handy aber im Auto –
  // dann gilt die Handy-Position beim letzten Lesen als Standort des Autos. Die Koordinaten bleiben nur auf dem
  // Handy (localStorage) und gehen weder ins Ladebuch noch ins Google-Sheet.
  // Zuhause/Arbeit: ein Ort je Knopfdruck; liegt das Auto bei einer erkannten Ladung im Umkreis, wird „Art“
  // im Ladebuch-Formular passend vorgewählt.
  const POS_KEY = 'nils-obd-pos', PLACES_KEY = 'nils-obd-places';
  const PLACE_R = 250;                                            // Umkreis in Metern
  const PLACE_NAME = { HOME: 'Zuhause', WORK: 'Arbeit' };
  let POS = load(POS_KEY);                                        // { at, lat, lon, acc } – Ort beim letzten Lesen
  let PLACES = load(PLACES_KEY) || {};                            // { HOME: {lat, lon}, WORK: {lat, lon} }
  let posBusy = false, posAsk = 0, posErr = '', placeMsg = '', settingKey = null, coordText = '', coordOpen = false;

  function getPos(opts) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('Standort nicht verfügbar'));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }),
        (e) => reject(new Error(e && e.code === 1 ? 'Standort nicht erlaubt – in den Android-Einstellungen für die App freigeben'
          : e && e.code === 3 ? 'Standort: keine Ortung gefunden (Zeitüberschreitung)' : 'Standort nicht verfügbar')),
        opts);
    });
  }
  const dist = (a, b) => {                                        // Entfernung in Metern (Haversine)
    const R = 6371000, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r;
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };
  function placeOf(pos) {                                         // 'HOME' | 'WORK' | null – der nähere Ort im Umkreis
    if (!pos) return null;
    let best = null, bd = Infinity;
    for (const k of ['HOME', 'WORK']) {
      const q = PLACES[k]; if (!q) continue;
      const d = dist(pos, q);
      if (d <= PLACE_R && d < bd) { best = k; bd = d; }
    }
    return best;
  }
  const mapUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;
  const freshPos = () => (POS && Date.now() - POS.at < 300000 ? { lat: POS.lat, lon: POS.lon, acc: POS.acc } : null);

  // Bei jedem Lesen des Autos (nicht blockierend, höchstens einmal pro Minute): Handy-Position merken
  async function touchPos() {
    if (posBusy || Date.now() - posAsk < 60000) return;
    posBusy = true; posAsk = Date.now();
    try {
      const p = await getPos({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
      POS = { at: Date.now(), lat: p.lat, lon: p.lon, acc: p.acc }; store(POS_KEY, POS); posErr = '';
    } catch (e) { posErr = e.message; }
    finally { posBusy = false; renderPlaces(); if (load(PENDING_KEY)) renderCharge(); }
  }

  // Koordinaten aus Google Maps: „50.8572372,7.6967729“, „50,857 7,696“ oder „50°51'26.1"N 7°41'48.4"E“
  function parseCoords(t) {
    t = String(t || '');
    const dms = [...t.matchAll(/(\d{1,3})\s*°\s*(?:(\d{1,2})\s*['′]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*["″”]\s*)?([NSEW])/gi)];
    let lat, lon;
    if (dms.length === 2) {
      for (const x of dms) {
        const v = (+x[1] + (+x[2] || 0) / 60 + (parseFloat(String(x[3] || '0').replace(',', '.')) || 0) / 3600) * (/[SW]/i.test(x[4]) ? -1 : 1);
        if (/[NS]/i.test(x[4])) lat = v; else lon = v;
      }
    } else {
      const n = t.match(/-?\d+(?:[.,]\d+)?/g);
      if (n && n.length === 2) { lat = parseFloat(n[0].replace(',', '.')); lon = parseFloat(n[1].replace(',', '.')); }
    }
    return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
  }
  function setCoords(k) {
    const c = parseCoords(coordText);
    if (!c) { placeMsg = '⚠ Koordinaten nicht erkannt – z. B. 50.8572, 7.6967 (in Google Maps kopiert)'; renderPlaces(true); return; }
    PLACES[k] = { lat: c.lat, lon: c.lon }; store(PLACES_KEY, PLACES);
    placeMsg = `✓ ${PLACE_NAME[k]} gespeichert (Koordinaten)`; coordText = '';
    renderPlaces(true); if (load(PENDING_KEY)) renderCharge();
  }

  async function setPlace(k) {
    if (settingKey) return;
    settingKey = k; placeMsg = ''; renderPlaces();
    try {
      const p = await getPos({ enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
      if (p.acc > 300) throw new Error(`Ortung zu ungenau (± ${p.acc} m) – bitte unter freiem Himmel noch einmal versuchen`);
      PLACES[k] = { lat: p.lat, lon: p.lon }; store(PLACES_KEY, PLACES);
      placeMsg = `✓ ${PLACE_NAME[k]} gespeichert (± ${p.acc} m)`;
    } catch (e) { placeMsg = '⚠ ' + e.message; }
    settingKey = null; renderPlaces(); if (load(PENDING_KEY)) renderCharge();
  }

  function renderPlaces(force) {
    const el = $('obdPlaces'); if (!el) return;
    if (!force && document.activeElement && document.activeElement.id === 'obdCoordIn') return;   // nicht unter den Fingern neu zeichnen
    const row = (k) => { const q = PLACES[k]; return `<div class="obd-row" style="align-items:center;margin-bottom:.5rem">
        <span class="obd-hint" style="flex:1;min-width:6rem">${PLACE_NAME[k]}: ${q ? '<b style="color:#e5e5ea">gespeichert</b>' : 'nicht festgelegt'}</span>
        <button type="button" class="obd-btn small" data-place="${k}"${settingKey ? ' disabled' : ''}>${settingKey === k ? 'Ortung…' : q ? '📍 Neu setzen' : '📍 Hier ist ' + PLACE_NAME[k]}</button>
        ${q ? `<button type="button" class="obd-btn small" data-clear="${k}" aria-label="${PLACE_NAME[k]} entfernen"${settingKey ? ' disabled' : ''}>✕</button>` : ''}</div>`; };
    const where = placeOf(POS);
    el.innerHTML = '<div class="obd-h3">Standort</div>' +
      (POS ? `<p class="obd-hint">📍 Auto zuletzt hier: <b style="color:#e5e5ea">${whenText(POS.at)}</b>${where ? ' · bei ' + PLACE_NAME[where] : ''}${POS.acc > 100 ? ` (± ${POS.acc} m)` : ''}
          · <a href="${mapUrl(POS)}" target="_blank" rel="noopener" style="color:#60a5fa">Karte öffnen ↗</a></p>`
        : '<p class="obd-hint">Noch kein Ort gespeichert – die App merkt sich den Handy-Standort bei jedem Lesen des Autos.</p>') +
      (posErr ? `<p class="obd-hint obd-warn" style="margin-top:.375rem">⚠ ${posErr}</p>` : '') +
      `<p class="obd-hint" style="margin:.75rem 0 .5rem">Für die automatische Vorwahl „Zuhause“ / „Arbeit“ im Ladebuch (Umkreis ${PLACE_R} m): an den Ladeplatz stellen und den Knopf antippen.</p>` +
      row('HOME') + row('WORK') +
      `<details id="obdCoord"${coordOpen ? ' open' : ''} style="margin:.25rem 0 .625rem"><summary class="obd-hint" style="cursor:pointer">Oder Koordinaten einfügen</summary>
        <p class="obd-hint" style="margin:.5rem 0">In Google Maps den Ladeplatz lange antippen, die Koordinaten oben im Suchfeld kopieren und hier einfügen.</p>
        <div class="obd-row" style="margin-bottom:.5rem"><input class="obd-input" id="obdCoordIn" placeholder="50.8572, 7.6967" autocomplete="off" inputmode="text" style="text-transform:none"></div>
        <div class="obd-row"><button type="button" class="obd-btn small" data-coord="HOME">Als Zuhause</button><button type="button" class="obd-btn small" data-coord="WORK">Als Arbeit</button></div></details>` +
      (placeMsg ? `<p class="obd-hint${placeMsg[0] === '⚠' ? ' obd-warn' : ''}">${placeMsg}</p>` : '');
    const ci = $('obdCoordIn'), cd = $('obdCoord');
    if (ci) { ci.value = coordText; ci.oninput = () => { coordText = ci.value; }; }
    if (cd) cd.ontoggle = () => { coordOpen = cd.open; };
    el.querySelectorAll('[data-coord]').forEach((b) => { b.onclick = () => setCoords(b.dataset.coord); });
    el.querySelectorAll('[data-place]').forEach((b) => { b.onclick = () => setPlace(b.dataset.place); });
    el.querySelectorAll('[data-clear]').forEach((b) => {
      b.onclick = () => { delete PLACES[b.dataset.clear]; store(PLACES_KEY, Object.keys(PLACES).length ? PLACES : null); placeMsg = ''; renderPlaces(); if (load(PENDING_KEY)) renderCharge(); };
    });
    renderHome();
  }

  // ---------- Zell-Übersicht (96 Zellen) ----------
  // 2102 / 2103 / 2104 liefern je 32 Zellspannungen (÷ 50 V) ab Byte 6.
  // Selbsttest: höchste/niedrigste Zelle müssen zu 2101 (Byte 25–28) passen.
  const CELL_KEY = 'nils-obd-cells';
  let cellsOpen = false, cellSel = null, cellsErr = null, cellsTried = false;
  function decodeCells(b, pid) {
    if (b.length < 38 || b[0] !== 0x61 || b[1] !== parseInt(pid.slice(2), 16)) throw new Error(pid + ': unerwartete Antwort');
    const v = b.slice(6, 38).map((x) => x / 50);
    if (v.some((x) => x < 2.5 || x > 4.3)) throw new Error(pid + ': Werte unplausibel');
    return v;
  }
  async function readCells() {
    const all = [];
    for (const pid of ['2102', '2103', '2104']) all.push(...decodeCells(await query(pid), pid));
    const max = Math.max(...all), min = Math.min(...all);
    const check = D.d1 ? (Math.abs(max - D.d1.cellMax) < 0.011 && Math.abs(min - D.d1.cellMin) < 0.011) : null;
    D.cells = { v: all, at: Date.now(), check };
    cellsErr = null;
    // je Tag einen Schnappschuss behalten (für den Verlauf)
    const hist = load(CELL_KEY) || [];
    const day = new Date().toDateString();
    const entry = { at: Date.now(), v: all.map((x) => Math.round(x * 1000)), soc: D.d5 ? D.d5.socDisplay : null };
    if (hist.length && new Date(hist[hist.length - 1].at).toDateString() === day) hist[hist.length - 1] = entry; else hist.push(entry);
    while (hist.length > 90) hist.shift();
    store(CELL_KEY, hist);
    log('info', `Zellen: ${nf(min, 2)}–${nf(max, 2)} V${check === false ? ' · ⚠ passt nicht zu 2101' : ''}`);
  }

  // Der Ioniq meldet Zellspannungen in 20-mV-Schritten (÷ 50) – eine Stufe Abweichung ist normal.
  function cellColor(dmv) {
    if (dmv < -45) return ['#E24B4A', '#501313'];
    if (dmv < -25 || dmv > 25) return ['#FAC775', '#412402'];
    return ['#5DCAA5', '#04342C'];
  }
  function cellTrend(i) {
    // mittlere Abweichung dieser Zelle über die gespeicherten Tage (mV)
    const hist = load(CELL_KEY) || [];
    if (hist.length < 2) return null;
    const ds = hist.map((h) => { const m = h.v.reduce((a, b) => a + b, 0) / h.v.length; return h.v[i] - m; });
    return { days: hist.length, avg: ds.reduce((a, b) => a + b, 0) / ds.length };
  }
  function renderCells() {
    if (!D.cells) return `<p class="obd-hint">Antippen von „Zellen lesen“ holt alle 96 Zellspannungen (Auto auf „Ready“).</p>` +
      (cellsErr ? `<p class="obd-hint obd-warn" style="margin-top:.375rem">⚠ Zellen lesen fehlgeschlagen: ${cellsErr}</p>` : '');
    const v = D.cells.v, mean = v.reduce((a, b) => a + b, 0) / v.length;
    const max = Math.max(...v), min = Math.min(...v);
    let h = `<div class="obd-tiles" style="margin-bottom:.625rem">
      ${tile('Höchste Zelle', nf(max, 2), 'V', 'Nr. ' + (v.indexOf(max) + 1))}
      ${tile('Niedrigste Zelle', nf(min, 2), 'V', 'Nr. ' + (v.indexOf(min) + 1) + ' · Δ ' + Math.round((max - min) * 1000) + ' mV')}
    </div><div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px">`;
    v.forEach((x, i) => {
      const [bg, fg] = cellColor(Math.round((x - mean) * 1000));
      const sel = cellSel === i ? 'outline:2px solid #fff;outline-offset:1px;' : '';
      h += `<button type="button" data-cell="${i}" style="all:unset;cursor:pointer;aspect-ratio:1;border-radius:3px;background:${bg};color:${fg};font-size:10px;font-weight:600;display:flex;align-items:center;justify-content:center;${sel}">${i + 1}</button>`;
    });
    h += '</div>';
    let info = 'Zelle antippen für Details';
    if (cellSel != null) {
      const x = v[cellSel], d = Math.round((x - mean) * 1000), t = cellTrend(cellSel);
      info = `Zelle ${cellSel + 1}: ${nf(x, 2)} V · ${d > 0 ? '+' : ''}${d} mV zum Mittel` +
        (t ? ` · Ø ${t.avg > 0 ? '+' : ''}${nf(t.avg, 1)} mV über ${t.days} Tage` : '');
    }
    h += `<div class="obd-hint" style="margin-top:.5rem">${info}</div>`;
    if (cellsErr) h += `<div class="obd-hint obd-warn" style="margin-top:.375rem">⚠ Letzter Versuch fehlgeschlagen: ${cellsErr}</div>`;
    h += `<div class="obd-hint" style="margin-top:.375rem;font-size:11px">
      <span style="color:#5DCAA5">■</span> ±1 Stufe (20 mV) · <span style="color:#FAC775">■</span> 2 Stufen darunter · <span style="color:#E24B4A">■</span> mehr ·
      Stand ${new Date(D.cells.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
      ${D.cells.check === true ? ' · ✓ passt zu BMS' : D.cells.check === false ? ' · ⚠ passt nicht zu BMS-Max/Min' : ''}</div>`;
    return h;
  }

  async function readAll() {
    touchPos();                                            // Handy-Position als Ort des Autos merken (läuft nebenher)
    try { D.d1 = decode2101(await query('2101')); } catch (e) { D.d1 = null; log('err', '✕ ' + e.message); }
    try { D.d5 = decode2105(await query('2105')); } catch (e) { D.d5 = null; log('err', '✕ ' + e.message); }
    if (D.d1) { try { D.km = await readOdo(); } catch (e) { log('err', '✕ km: ' + e.message); } }
    if (D.d1) await readHvac(); else D.hvac = null;
    if (D.d1 && cellsOpen) { try { await readCells(); } catch (e) { cellsErr = e.message; log('err', '✕ Zellen: ' + e.message); } }
    try { await read12V(); } catch (e) { log('err', '✕ 12 V: ' + e.message); }
    D.at = new Date();
    if (D.d1 && D.d5) {
      LAST = { at: Date.now(), d1: D.d1, d5: D.d5, km: D.km || null, hvac: D.hvac || (LAST && LAST.hvac) || null };
      if (Date.now() - lastSavedAt > 10000) { lastSavedAt = Date.now(); store(LAST_KEY, LAST); }
    }
    renderDash();
    trackCharge();
    document.dispatchEvent(new CustomEvent('nils-obd', { detail: { ...D } }));
  }

  // ---------- Anzeige ----------
  const nf = (v, d = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  const tile = (lbl, val, unit, sub = '', cls = '') =>
    `<div class="obd-tile"><div class="lbl">${lbl}</div><div class="val ${cls}">${val}<small>${unit}</small></div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;

  function tile12(r) {
    if (r) { const q = rate12(r.v); return `<div class="obd-tile" style="grid-column:1/-1"><div class="lbl">12-V-Batterie in Ruhe</div>
      <div class="val ${q.cls}">${nf(r.v)}<small>V</small></div><div class="sub">${q.ic} ${q.t} · ${rest12Text(r)}</div></div>`; }
    return `<div class="obd-tile" style="grid-column:1/-1"><div class="lbl">12-V-Batterie</div>
      <div class="val">${nf(D.v12)}<small>V</small></div><div class="sub">Ruhewert erst nach ${MIN_REST_H} h Standzeit</div></div>`;
  }

  // Verlauf der 12-V-Ruhewerte (max. 90 Tage) als Kurve; ab 2 Messungen
  function chart12() {
    const h = load(V12_KEY) || [];
    if (h.length < 2) return '';
    const W = 300, H = 96, L = 30, R = 8, T = 8, B = 16;
    const t0 = h[0].at, span = Math.max(h[h.length - 1].at - t0, 864e5);
    const vs = h.map((x) => x.v), lo = Math.min(12.0, Math.min(...vs) - 0.1), hi = Math.max(13.0, Math.max(...vs) + 0.1);
    const X = (t) => L + (t - t0) / span * (W - L - R), Y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
    const col = (v) => v >= 12.6 ? '#34d399' : v >= 12.4 ? '#d1d1d6' : '#fbbf24';
    const ref = (v, c) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${c}" stroke-width="1" stroke-dasharray="3 3" opacity=".55"/>` +
      `<text x="${L - 3}" y="${Y(v) + 3}" text-anchor="end" font-size="8" fill="#a1a1a6">${nf(v)}</text>`;
    const dd = (t) => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
    const line = h.map((x, i) => (i ? 'L' : 'M') + X(x.at).toFixed(1) + ' ' + Y(x.v).toFixed(1)).join(' ');
    const dots = h.map((x) => `<circle cx="${X(x.at).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="2.6" fill="${col(x.v)}"/>`).join('');
    const mn = h.reduce((a, b) => (b.v < a.v ? b : a));
    let trend = '';
    if (h.length >= 6) {
      const avg = (a) => a.reduce((s2, x) => s2 + x.v, 0) / a.length;
      const d = avg(h.slice(-3)) - avg(h.slice(0, 3));
      if (d <= -0.15) trend = `<div class="sub obd-warn">⚠ Trend: im Schnitt ${nf(-d, 2)} V niedriger als zu Beginn – beobachten (Kälte senkt den Wert etwas)</div>`;
    }
    return `<div class="obd-tile" style="grid-column:1/-1"><div class="lbl">12-V-Ruhespannung · Verlauf</div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;margin-top:.25rem" role="img" aria-label="Verlauf der 12-V-Ruhespannung">
        ${ref(12.6, '#34d399')}${ref(12.4, '#fbbf24')}
        <path d="${line}" fill="none" stroke="#86868b" stroke-width="1.2"/>${dots}
        <text x="${L}" y="${H - 3}" font-size="8" fill="#a1a1a6">${dd(t0)}</text>
        <text x="${W - R}" y="${H - 3}" font-size="8" fill="#a1a1a6" text-anchor="end">${dd(h[h.length - 1].at)}</text>
      </svg>
      <div class="sub">${h.length} Messungen · Tiefstwert ${nf(mn.v)} V (${dd(mn.at)})${sync12State === 'ok' ? ' · ☁ im Google-Sheet gesichert' : ''}</div>
      ${sync12State === 'old' ? '<div class="sub obd-warn">⚠ Apps-Script im Sheet aktualisieren, damit die 12-V-Werte gesichert werden (siehe Anleitung)</div>' : ''}${trend}</div>`;
  }

  // Der Zähler (0131) reicht nur bis 65.535 km: kurz davor warnen, am Anschlag keine km mehr ins Ladebuch
  function odoSub(k) {
    if (k.sat) return '⚠ Zähler steht am Maximum (65.535) und zählt nicht weiter – km werden nicht mehr ins Ladebuch übernommen';
    if (k.raw >= 64000) return `⚠ Zähler läuft in ${nf(65535 - k.raw, 0)} km über – danach den Abgleich prüfen · antippen zum Ändern`;
    return k.calibrated ? 'mit Tacho abgeglichen · antippen zum Ändern' : '⚠ noch nicht mit Tacho abgeglichen – antippen';
  }

  function renderDash() {
    let a = D.d1, c = D.d5 || {}, km = D.km, hvac = D.hvac, old = false;
    const r12 = rest12();
    if (!a && !D.d5 && LAST && LAST.d1) { a = LAST.d1; c = LAST.d5 || {}; km = LAST.km; hvac = null; old = true; }   // Auto aus / nicht verbunden
    akkuSoc(a, c, old);
    if (!a && !D.d5) {
      if (D.v12 == null && !r12) return;
      let h = '<div class="obd-tiles">' + (r12 || D.v12 != null ? tile12(r12) : '') + chart12() + '</div>';
      h += `<p class="obd-hint" style="margin-top:.75rem">Auto aus – Akku-Steuergerät schläft. Für Akkuwerte Auto auf „Ready“.</p>`;
      if (D.at) h += `<div class="obd-stamp">Stand: ${D.at.toLocaleTimeString('de-DE')}</div>`;
      $('obdDash').innerHTML = h;
      renderQuick();
      return;
    }
    let h = old ? `<p class="obd-hint obd-warn" style="margin-bottom:.625rem">🕒 Zuletzt gelesen: ${whenText(LAST.at)}</p>` : '';
    h += '<div class="obd-tiles">';
    if (c.socDisplay != null && !photoOn) {
      h += `<div class="obd-tile hero"><div><div class="lbl">Ladestand</div><div class="val">${nf(c.socDisplay)}<small>%</small></div>
            <div class="sub">BMS ${a ? nf(a.socBms) + ' %' : '–'}</div></div>
            <div class="obd-bar"><div style="width:${Math.min(100, c.socDisplay)}%"></div></div></div>`;
    }
    if (a) {
      const p = a.power, charging = p < -0.05;
      const delta = Math.round((a.cellMax - a.cellMin) * 1000);
      if (old) {        // nur, was auch ohne Verbindung aussagekräftig ist (keine Momentanwerte wie Leistung, Spannung, Strom)
        h += tile('Akku-Gesundheit', c.soh != null ? nf(c.soh) : '–', '%', c.sohWorstCell ? `schwächste Zelle Nr. ${c.sohWorstCell}` : '');
        h += tile('Zellen', nf(a.cellMax, 2), 'V', `min ${nf(a.cellMin, 2)} V · Δ ${delta} mV`, delta > 40 ? 'obd-warn' : '');
        h += tile('Isolation', a.iso, 'kΩ', a.iso >= 1000 ? 'bestens' : '');
        if (r12 || D.v12 != null) h += tile12(r12);
      } else {
      h += tile(charging ? 'Ladeleistung' : 'Leistung', nf(Math.abs(p), 2), 'kW', charging ? 'lädt' : (p > 0.05 ? 'Verbrauch' : 'Stand'), charging ? 'obd-pos' : '');
      h += tile('Akku-Gesundheit', c.soh != null ? nf(c.soh) : '–', '%', c.sohWorstCell ? `schwächste Zelle Nr. ${c.sohWorstCell}` : '');
      h += tile('Akkutemperatur', nf(a.tAvg), '°C', `${a.tMin} … ${a.tMax} °C`);
      if (hvac) { h += tile('Innenraum', nf(hvac.inside), '°C', 'Klima-Steuergerät'); h += tile('Außentemperatur', nf(hvac.outside), '°C', ''); }
      h += tile('Spannung', nf(a.volt), 'V', `Strom ${nf(a.amp)} A`);
      h += tile('Zellen', nf(a.cellMax, 2), 'V', `min ${nf(a.cellMin, 2)} V · Δ ${delta} mV`, delta > 40 ? 'obd-warn' : '');
      h += tile('12-V-Batterie', nf(a.aux), 'V', r12 ? `lädt · Ruhe ${nf(r12.v)} V ${rate12(r12.v).ic}` : 'wird gerade geladen');
      h += tile('Max. Laden', nf(a.maxCharge), 'kW', `Max. Entladen ${nf(a.maxDischarge)} kW`);
      h += tile('Isolation', a.iso, 'kΩ', a.iso >= 1000 ? 'bestens' : '');
      }
      h += chart12();
      h += '</div><details class="obd-fold" id="obdLife"' + (lifeOpen ? ' open' : '') + '><summary>Lebenszeit &amp; Kilometer</summary><div class="obd-tiles">';
      h += tile('Geladen', nf(a.kwhCharged, 0), 'kWh', `${nf(a.ahCharged, 0)} Ah`);
      h += tile('Entladen', nf(a.kwhDischarged, 0), 'kWh', `${nf(a.ahDischarged, 0)} Ah`);
      h += tile('Vollzyklen', nf(a.kwhCharged / 28, 0), '', 'geladen ÷ 28 kWh');
      h += tile('Betriebszeit', nf(a.hours, 0), 'h', '');
      // Verbrauch über die Lebenszeit: aus dem Akku entnommene Energie je 100 km. Näherung – Rekuperation (senkt) und Ladeverluste (erhöhen)
      // sind nicht eingerechnet und werden hier als ungefähr ausgleichend angenommen.
      // Nur mit abgeglichenem Tacho-Stand – sonst wäre der Kilometerwert unsicher.
      if (km && km.calibrated && !km.sat && km.km >= 1000 && a.kwhDischarged > 0) {
        h += `<div class="obd-tile" style="grid-column:1/-1"><div class="lbl">Verbrauch (Lebenszeit)</div>
        <div class="val">${nf(a.kwhDischarged / km.km * 100)}<small>kWh / 100 km</small></div>
        <div class="sub">Entladen ÷ Kilometerstand · Näherung: Rekuperation und Ladeverluste sind nicht eingerechnet, gleichen sich grob aus</div></div>`;
      }
      h += tileLb();
      if (km) h += `<div class="obd-tile"${old ? '' : ' id="obdOdoTile" style="grid-column:1/-1;cursor:pointer"'}${old ? ' style="grid-column:1/-1"' : ''}><div class="lbl">Kilometerstand</div>
        <div class="val">${nf(km.km, 0)}<small>km</small></div>
        <div class="sub ${km.sat || km.raw >= 64000 ? 'obd-warn' : ''}">${old ? 'beim letzten Lesen' : odoSub(km)}</div></div>`;
    }
    h += a ? '</div></details>' : '</div>';
    if (a && !old) h += `<details class="obd-fold" id="obdCells"${cellsOpen ? ' open' : ''}><summary>Zellen (96)</summary>
      <div class="obd-row" style="margin-bottom:.625rem"><button type="button" class="obd-btn small" id="obdCellsRead">Zellen lesen</button></div>
      <div id="obdCellsBody">${renderCells()}</div></details>`;
    h += `<div class="obd-stamp">Stand: ${old ? whenText(LAST.at) : D.at.toLocaleTimeString('de-DE')}${live && !old ? ' · live' : ''}</div>`;
    $('obdDash').innerHTML = h;
    const odoT = $('obdOdoTile');
    if (odoT) odoT.onclick = calibrateOdo;
    const life = $('obdLife');
    if (life) life.ontoggle = () => { lifeOpen = life.open; };
    const cd = $('obdCells');
    if (cd) {
      // Beim Aufklappen genau ein Versuch – sonst startet jedes Neuzeichnen (Toggle-Ereignis) den nächsten
      cd.ontoggle = () => {
        cellsOpen = cd.open;
        if (!cd.open) cellsTried = false;
        else if (!D.cells && chan && !cellsTried) { cellsTried = true; $('obdCellsRead').click(); }
      };
      $('obdCellsRead').onclick = async () => {
        const b = $('obdCellsRead'); b.disabled = true; b.textContent = 'Lese…';
        try { await readCells(); } catch (e) { cellsErr = e.message; log('err', '✕ Zellen: ' + e.message); }
        renderDash();
      };
      $('obdCellsBody').onclick = (e) => {
        const c = e.target.closest('[data-cell]'); if (!c) return;
        cellSel = +c.dataset.cell; $('obdCellsBody').innerHTML = renderCells();
      };
    }
    renderQuick();
  }

  // ---------- Ladestand zusammenführen ----------
  // Verbunden, frische Werte und das Auto lädt → der Laderechner zeigt den ECHTEN Ladestand (statt der Schätzung)
  // und die Auto-Karte oben wird zur kompakten Zeile. Sonst: Schätzung wie bisher.
  const FRESH_MS = 180000;
  let calcStopped = false, lastMerged = false, sawCharging = false, autoStart = null;
  const liveCar = () => !!(chan && D.at && D.d1 && D.d5 && Date.now() - D.at.getTime() < FRESH_MS);
  const merged = () => liveCar();   // verbunden + frisch: der Laderechner zeigt den echten Ladestand (lädt oder nicht)
  // Letzter bekannter echter Stand: live aus dem Auto, sonst der zuletzt gespeicherte
  function realSoc() {
    if (D.d5 && D.d5.socDisplay != null && D.at) return { soc: D.d5.socDisplay, at: D.at.getTime(), live: liveCar(), power: D.d1 ? D.d1.power : 0 };
    if (LAST && LAST.d5 && LAST.d5.socDisplay != null) return { soc: LAST.d5.socDisplay, at: LAST.at, live: false, power: LAST.d1 ? LAST.d1.power : 0 };
    return null;
  }
  window.NilsSoc = realSoc;          // für den Reiter „Route“ (strecke.js)
  const hh = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const BADGE = {
    on: ['px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wide bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1.5', 'w-2 h-2 rounded-full bg-amber-400 animate-pulse'],
    idle: ['px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wide bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1.5', 'w-2 h-2 rounded-full bg-slate-600'],
    done: ['px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wide bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5', 'w-2 h-2 rounded-full bg-emerald-400'],
  };
  // Wird am Ende jeder Laderechner-Berechnung (1×/s) aufgerufen (index.html: window.NilsCalcHook)
  window.NilsCalcHook = (ctx) => {
    calcStopped = !!ctx.stopped;
    const m = merged();
    if (m !== lastMerged) { lastMerged = m; renderQuick(); }
    const g = (id) => document.getElementById(id);
    const lbl = g('socLabel');
    // Echter Stand statt Schätzung: verbunden = immer; sonst, wenn der letzte gelesene Stand NEUER ist als der Laderechner-Start
    const r = realSoc();
    // Start-Ladestand automatisch = echter Stand, solange verbunden und in dieser Verbindung noch nicht geladen wurde
    // (während/nach einer Ladung bleibt der Start stehen, sonst wäre „Nachgeladen“ weg)
    if (!r || !r.live) { sawCharging = false; autoStart = null; }
    else if (r.power < -0.3) sawCharging = true;
    else if (!sawCharging && Math.round(r.soc) !== autoStart && !(document.activeElement && document.activeElement.id === 'startSocInput')) {
      autoStart = Math.round(r.soc);
      setTimeout(takeIntoCalculator, 0);
    }
    if (!r || !(r.live || r.at > (ctx.startMs || 0))) { if (lbl) lbl.textContent = 'Geschätzter Ladestand'; return; }
    const soc = r.soc, charging = r.live && r.power < -0.3, kw = -r.power, added = Math.max(0, soc - ctx.startSoc);
    if (lbl) lbl.textContent = r.live ? 'Ladestand · live aus dem Auto' : 'Letzter Ladestand · ' + whenText(r.at);
    g('currentSocDisplay').textContent = nf(soc, 1) + ' %';
    g('barAddedFill').style.width = Math.min(100 - ctx.startSoc, added) + '%';
    g('legendAddedSoc').textContent = '+' + nf(added, 1) + ' %';
    // Kennzahlen-Kacheln passend zum echten Ladestand (sonst widersprechen sie der großen Zahl)
    const kwhOf = (pct) => pct / 100 * ctx.capacity;
    g('currentKwhDisplay').textContent = nf(kwhOf(soc), 2) + ' kWh';
    g('addedKwhDisplay').textContent = '+' + nf(kwhOf(added), 2) + ' kWh';
    g('neededKwhDisplay').textContent = soc >= ctx.targetSoc ? 'Zielmenge erreicht' : 'Offen bis Ziel: ' + nf(kwhOf(ctx.targetSoc - soc), 2) + ' kWh';
    if (charging) {
      g('effectivePowerDisplay').textContent = nf(kw, 2) + ' kW';
      g('powerNoteDisplay').textContent = ctx.mode === 'dc' ? '~' + nf(kw / ctx.capacity * 100 / 60, 1) + ' % / Min' : '~' + nf(kw / ctx.capacity * 100, 1) + ' % / Std';
    } else {
      g('effectivePowerDisplay').textContent = '–';
      g('powerNoteDisplay').textContent = r.live ? 'Auto lädt gerade nicht' : 'ohne Verbindung';
    }
    const reached = soc >= ctx.targetSoc - 0.05 || soc >= 99.9;
    const setBadge = (k, text) => { g('statusBadge').className = BADGE[k][0]; g('statusDot').className = BADGE[k][1]; g('statusText').textContent = text; };
    if (reached) {
      setBadge('done', soc >= 99.9 ? 'Voll (100 %)' : 'Ziel erreicht');
      g('etaTimeDisplay').textContent = 'Fertig';
      g('etaTimeDisplay').className = 'text-xl sm:text-2xl font-bold text-emerald-400 tabular-nums mt-0.5';
      g('remainingTimeDisplay').textContent = 'Restdauer: 00:00 Std';
    } else if (!charging) {
      setBadge('idle', r.live ? 'Lädt nicht' : 'Zuletzt gelesen');
      g('etaTimeDisplay').textContent = r.live ? 'Keine Ladung' : hh(new Date(r.at)) + ' Uhr';
      g('etaTimeDisplay').className = 'text-xl sm:text-2xl font-bold text-slate-300 tabular-nums mt-0.5';
      g('remainingTimeDisplay').textContent = r.live ? 'Das Auto lädt gerade nicht' : 'Stand vom ' + whenText(r.at);
    } else if (ctx.mode !== 'dc') {
      // AC: Leistung ist ~konstant → Restzeit aus echter Leistung und echtem Ladestand
      const min = ((ctx.targetSoc - soc) / 100 * ctx.capacity) / kw * 60;
      const eta = new Date(Date.now() + min * 60000);
      setBadge('on', 'Lädt…');
      g('etaTimeDisplay').textContent = 'ca. ' + hh(eta) + ' Uhr' + (eta.getDate() !== new Date().getDate() ? ' (+1T)' : '');
      g('etaTimeDisplay').className = 'text-xl sm:text-2xl font-bold text-cyan-400 tabular-nums mt-0.5';
      g('remainingTimeDisplay').textContent = 'Restdauer: ' + hh(new Date(2000, 0, 1, 0, Math.round(min))) + ' Std';
    }
  };

  let lifeOpen = false;
  function renderQuick() {
    const el = $('obdQuickBody');
    if (!el) return;
    const connected = !!chan, busy = connecting;
    const a = D.d1, c = D.d5;
    if (!a || !c || !D.at) {
      const r = rest12();
      const v12 = r ? `<br>12 V in Ruhe: <b style="color:#e5e5ea">${nf(r.v)} V</b> ${rate12(r.v).ic} <span style="color:#86868b">(${rest12Text(r)})</span>` : '';
      const lastTxt = LAST && LAST.d5 && LAST.d5.socDisplay != null ? `<br>Zuletzt: Ladestand <b style="color:#e5e5ea">${nf(LAST.d5.socDisplay)} %</b> <span style="color:#86868b">(${whenText(LAST.at)})</span>` : '';
      const mapTxt = POS ? `${lastTxt ? ' · ' : '<br>'}<a href="${mapUrl(POS)}" target="_blank" rel="noopener" style="color:#60a5fa">📍 Auto auf der Karte</a>` : '';
      el.innerHTML = `<div class="lbl">Auto</div>
        <div class="top"><div class="obd-hint">${busy ? 'Verbinde mit dem Adapter…' : connected ? 'Verbunden – Auto auf „Ready“ für Akkuwerte' : 'Nicht verbunden'}${lastTxt}${mapTxt}${v12}</div>
        ${!connected && !busy ? '<button type="button" class="obd-btn small primary" id="obdQConnect">Verbinden</button>' : ''}</div>`;
    } else if (merged() || !liveCar()) {
      // Kompakt ohne große Zahl: während des Ladens zeigt der Laderechner den echten Ladestand,
      // ohne Verbindung steht der letzte Stand nur als Text da
      const p = a.power, charging = p < -0.05, live = liveCar();
      const age = Math.round((Date.now() - D.at.getTime()) / 60000);
      const t = D.at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      el.innerHTML = `<div class="lbl">Auto ${live ? '· verbunden' : connected ? '· verbunden, Werte von ' + t : '· zuletzt ' + t}</div>
        <div class="top"><div class="meta" style="text-align:left">
          ${live ? '' : `Ladestand <b>${nf(c.socDisplay)} %</b> · `}${charging && live ? `<b class="obd-pos">lädt ${nf(-p, 2)} kW</b> · ` : ''}Akku <b>${nf(a.tAvg)} °C</b> · SoH <b>${nf(c.soh)} %</b>${live ? ` · ${age > 0 ? `vor ${age} min` : 'gerade eben'}` : ''}
        </div></div>
        ${((!live || !charging) && document.getElementById('startSocInput')) || (!connected && !busy) ? `<div class="actions">
          ${(!live || !charging) && document.getElementById('startSocInput') ? `<button type="button" class="obd-btn" id="obdTake">⚡ Laderechner: Start ${Math.round(c.socDisplay)} % ab jetzt</button>` : ''}
          ${!connected && !busy ? '<button type="button" class="obd-btn small primary" id="obdQConnect">Verbinden</button>' : ''}
        </div>` : ''}`;
    } else {
      const p = a.power, charging = p < -0.05;
      const age = Math.round((Date.now() - D.at.getTime()) / 60000);
      el.innerHTML = `<div class="lbl">Auto ${connected ? '· verbunden' : '· zuletzt ' + D.at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</div>
        <div class="top">
          <div class="soc">${nf(c.socDisplay)}<small>%</small></div>
          <div class="meta">${charging ? `<b class="obd-pos">lädt ${nf(-p, 2)} kW</b>` : `Leistung <b>${nf(Math.abs(p), 2)} kW</b>`}<br>
            Akku <b>${nf(a.tAvg)} °C</b> · SoH <b>${nf(c.soh)} %</b><br>
            ${age > 0 ? `vor ${age} min` : 'gerade eben'}</div>
        </div>
        <div class="obd-bar"><div style="width:${Math.min(100, c.socDisplay)}%"></div></div>
        <div class="actions">
          ${document.getElementById('startSocInput') ? `<button type="button" class="obd-btn" id="obdTake">⚡ Laderechner: Start ${Math.round(c.socDisplay)} % ab jetzt</button>` : ''}
          ${!connected && !busy ? '<button type="button" class="obd-btn small primary" id="obdQConnect">Verbinden</button>' : ''}
        </div>`;
    }
    const qc = $('obdQConnect'); if (qc) qc.onclick = connect;
    const take = $('obdTake'); if (take) take.onclick = takeIntoCalculator;
    renderHome();
  }

  // ---------- Startseite „Auto“: Anzeige ----------
  const HI = {   // Linien-Symbole (24×24)
    bt: '<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    plus: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    live: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    batt: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M7 10v4M11 10v4"/>',
    fan: '<path d="M14 14a2 2 0 11-4 0 2 2 0 014 0zM12 12V4a3 3 0 013 3M12 12l6.9 4a3 3 0 01-4.9 1M12 12l-6.9 4a3 3 0 004.9 1"/>',
    car: '<path d="M5 16l1.5-5.5A2 2 0 018.4 9h7.2a2 2 0 011.9 1.5L19 16M3 16h18v3H3zM7 19v2M17 19v2"/>',
    book: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11"/>',
    gauge: '<path d="M4 18a8 8 0 1116 0M12 18l4-6"/>',
    route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 000-7H9a3.5 3.5 0 010-7h6.5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
  };
  const hi = (n, cls) => `<svg class="${cls || 'hi'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HI[n]}</svg>`;
  const MODE_NAME = { HOME: 'Zuhause', WORK: 'Arbeit', DC50: 'DC 50 kW', HPC: 'DC HPC' };

  function lastLogbookEntry() {
    let raw = null; try { raw = localStorage.getItem('ioniq_vfl_ladebuch_v1'); } catch (e) {}
    let a = []; try { a = JSON.parse(raw || '[]'); } catch (e) {}
    a = (Array.isArray(a) ? a : []).filter((e) => e && e.date && Number(e.kwh) > 0);
    a.sort((x, y) => (String(x.date) < String(y.date) ? -1 : String(x.date) > String(y.date) ? 1 : (String(x.id || '') < String(y.id || '') ? -1 : 1)));
    return { last: a[a.length - 1] || null, n: a.length };
  }

  function renderHome() {
    if (!homeReady || !pAuto || !home.isConnected) return;
    const lc = liveCar(), connected = !!chan;
    const d1 = D.d1 || (LAST && LAST.d1) || null, d5 = D.d5 || (LAST && LAST.d5) || null;
    const km = (D.km || (LAST && LAST.km)) || null;
    const hvLive = lc && D.hvac ? D.hvac : null;                 // nur bei „Ready“: Innen + Außen
    const hvOld = !hvLive && LAST && LAST.hvac ? LAST.hvac : null;  // sonst: letzte gemessene Außentemperatur
    const at = D.at ? D.at.getTime() : LAST ? LAST.at : 0;
    const charging = lc && d1 && d1.power < -0.05;
    const soc = d5 && d5.socDisplay != null ? d5.socDisplay : null;
    let ph = null; try { ph = localStorage.getItem(PHOTO_KEY); } catch (_) {}
    const pend = load(PENDING_KEY);
    const r12 = rest12();
    const pl = POS ? placeOf(POS) : null;

    const state = charging ? `<b class="g">lädt · ${nf(-d1.power, 1)} kW</b>`
      : connected ? (lc ? 'Verbunden' : connecting ? 'Verbinde…' : 'Verbunden · Auto auf „Ready“ für Livewerte')
      : connecting ? 'Verbinde…' : at ? `Zuletzt gelesen ${whenText(at)}` : 'Noch nicht gelesen';

    let h = `<div class="th-top"><div><div class="th-name">Nils</div><div class="th-car">Ioniq Elektro${km ? ' · ' + nf(km.km, 0) + ' km' : ''}</div></div></div>
      <div class="th-batt"><span class="th-pct">${soc != null ? nf(soc, 0) + '<small> %</small>' : '– <small>%</small>'}</span>
        <div class="obd-bar${charging ? ' chg' : ''}"><div style="width:${soc != null ? Math.min(100, soc) : 0}%"></div></div></div>
      <div class="th-state">${state}</div>
      ${heroMsg ? `<div class="th-state obd-warn">${heroMsg}</div>` : ''}
      <div class="th-photo">${ph ? `<img src="${ph}" alt="Nils">` : ''}<button type="button" class="th-cam${ph ? '' : ' add'}" data-act="photo" aria-label="Foto ${ph ? 'ändern' : 'hinzufügen'}">${ph ? '📷' : '📷 Foto von deinem Auto hinzufügen'}</button></div>
      <div class="th-icons">
        <button type="button" data-act="conn"${connecting ? ' disabled' : ''}${connected ? ' class="on"' : ''}>${hi('bt')}<span>${connected ? 'Trennen' : connecting ? 'Verbinde…' : 'Verbinden'}</span></button>
        ${POS ? `<a href="${mapUrl(POS)}" target="_blank" rel="noopener">${hi('pin')}<span>Standort</span></a>` : `<button type="button" disabled>${hi('pin')}<span>Standort</span></button>`}
        <button type="button" data-act="add">${hi('plus')}<span>Ladung</span></button>
        <button type="button" data-act="live"${connected ? '' : ' disabled'}${live ? ' class="on"' : ''}>${hi('live')}<span>${live ? 'Stopp' : 'Live'}</span></button>
      </div>`;

    // Karte: erkannte Ladung > laufende Ladung > letzte Ladung aus dem Ladebuch
    const lb = lastLogbookEntry();
    if (pend) {
      const cp = chargePlace(pend);
      h += `<div class="th-card"><div class="th-ct">Ladung erkannt</div>
        <div class="th-cv">${Math.round(pend.start.soc)} → ${Math.round(pend.end.soc)} %</div>
        <div class="th-cs">+${nf(pend.kwh, 1)} kWh im Akku · ca. ${fmtDur(pend.hours)} · ${new Date(pend.end.at).toLocaleDateString('de-DE')}${cp ? ' · ' + PLACE_NAME[cp] : ''}</div>
        <div class="th-cb"><button type="button" class="obd-btn primary" data-act="tolog">Ins Ladebuch</button><button type="button" class="obd-btn small" data-act="discard">Verwerfen</button></div></div>`;
    } else if (charging && soc != null) {
      h += `<div class="th-card"><div class="th-ct">Lädt</div><div class="th-cv g">${nf(-d1.power, 1)} kW</div>
        <div class="th-cs">Ladestand ${nf(soc, 0)} % · die Ladung wird beim Abstecken erkannt</div></div>`;
    } else if (lb.last) {
      const e = lb.last, d = new Date(e.date);
      const dt = isNaN(d) ? String(e.date) : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
      const soc2 = e.startSoc !== '' && e.startSoc != null && e.endSoc !== '' && e.endSoc != null ? ` · ${Math.round(e.startSoc)} → ${Math.round(e.endSoc)} %` : '';
      h += `<div class="th-card" data-go="buch"><div class="th-ct">Letzte Ladung</div><div class="th-cv">${nf(Number(e.kwh), 1)} <small>kWh</small></div>
        <div class="th-cs">${dt} · ${MODE_NAME[e.mode] || e.mode || ''}${soc2}</div></div>`;
    } else {
      h += `<div class="th-card" data-go="buch"><div class="th-ct">Ladebuch</div><div class="th-cs">Noch keine Ladung eingetragen. Nach der ersten Ladung schlägt Nils sie hier vor.</div></div>`;
    }

    const row = (ic, t, sub, go) => `<button type="button" class="th-row" data-go="${go}">${hi(ic, 'hi')}<span class="t">${t}</span><span class="s">${sub}</span>${hi('chev', 'ch')}</button>`;
    const cons = typeof lbConsumption === 'function' ? lbConsumption() : null;
    h += '<div class="th-list">';
    h += row('batt', 'Akku', d5 && d5.soh != null ? `Gesundheit ${nf(d5.soh)} %${r12 ? ' · 12 V ' + nf(r12.v) + ' V' : ''}` : (r12 ? '12 V ' + nf(r12.v) + ' V' : 'Werte lesen'), 'akku');
    h += row('fan', 'Klima', hvLive ? `Innen ${nf(hvLive.inside, 0)} °C · Außen ${nf(hvLive.outside, 0)} °C` : hvOld ? `Außen ${nf(hvOld.outside, 0)} °C · ${whenText(hvOld.at || (LAST && LAST.at))}` : 'noch keine Werte', 'akku');
    h += row('pin', 'Standort', POS ? (pl ? 'bei ' + PLACE_NAME[pl] : 'zuletzt ' + whenText(POS.at)) : 'noch nicht bekannt', 'places');
    h += row('car', 'Laden', 'Laderechner', 'laden');
    h += row('route', 'Route', 'Ladestopps planen', 'route');
    h += row('book', 'Ladebuch', lb.n ? lb.n + (lb.n === 1 ? ' Ladung' : ' Ladungen') : 'leer', 'buch');
    h += row('gauge', 'Verbrauch', cons && cons.ok ? nf(cons.per100) + ' kWh / 100 km' : 'aussagekräftig ab 200 km', 'akku');
    h += '</div>';
    home.innerHTML = h;
  }
  home.addEventListener('click', (ev) => {
    const go = ev.target.closest('[data-go]');
    const b = ev.target.closest('[data-act]');
    if (b) {
      const act = b.dataset.act;
      if (act === 'conn') { if (chan) disconnect(); else if (!connecting) connect(); }
      else if (act === 'add') { const n = document.getElementById('lbNewBtn'); if (n) n.click(); }
      else if (act === 'live') { if (chan) { if (live) stopLive(); else startLive(); } }
      else if (act === 'photo') { $('nilsPhotoFile').click(); }
      else if (act === 'tolog') { const p = load(PENDING_KEY); if (p) toLogbook(p); }
      else if (act === 'discard') { finishPending(); log('info', 'Vorschlag verworfen'); }
      renderHome();
    } else if (go && window.NilsTabs) {
      const to = go.dataset.go;
      if (to === 'places') { window.NilsTabs.show('akku'); const el = $('obdPlaces'); if (el) el.scrollIntoView({ block: 'start' }); }
      else window.NilsTabs.show(to);
    }
  });
  homeReady = true;

  // Ladestand aus dem Auto in den Laderechner übernehmen und Ladestart auf jetzt setzen
  function takeIntoCalculator() {
    const soc = D.d5 && D.d5.socDisplay;
    const inp = document.getElementById('startSocInput');
    if (soc == null || !inp) return;
    inp.value = Math.round(soc);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    const now = document.getElementById('btnSetNow');
    if (now) now.click();
    log('info', `Laderechner: Start ${Math.round(soc)} % ab jetzt`);
    const t = $('obdTake');
    if (t) { t.textContent = '✓ Übernommen'; setTimeout(renderQuick, 2000); }
  }

  function hex(n) { return n.toString(16).toUpperCase().padStart(2, '0'); }
  function renderRaw() {
    let out = '';
    for (const k of Object.keys(raw)) {
      out += `=== ${k} (${raw[k].length} Bytes) ===\n`;
      for (let i = 0; i < raw[k].length; i += 8) out += String(i).padStart(3, ' ') + ': ' + raw[k].slice(i, i + 8).map(hex).join(' ') + '\n';
    }
    $('obdRaw').textContent = out || 'Noch keine Daten.';
  }


  // ---------- Ladung erkennen (fürs Ladebuch) ----------
  // Idee: Bei jeder Verbindung merken wir uns einen „Anker“ (Zählerstände + SoC).
  // Ist beim nächsten Lesen der Zähler „geladen“ gestiegen, ohne dass gefahren wurde
  // (Zähler „entladen“ fast unverändert), war dazwischen eine Ladung.
  // Die BMS-Betriebszeit läuft nur, wenn das Auto wach ist – Fahrt oder Laden –
  // und liefert so die Ladedauer, auch wenn das Handy nicht dabei war.
  const ANCHOR_KEY = 'nils-obd-anchor', PENDING_KEY = 'nils-obd-pending', MIXED_KEY = 'nils-obd-mixed';
  const MIN_CHARGE_KWH = 0.5, MAX_DRIVE_KWH = 0.5;

  function snapshot() {
    if (!D.d1 || !D.d5) return null;
    return { at: Date.now(), soc: D.d5.socDisplay, socBms: D.d1.socBms,
             kc: D.d1.kwhCharged, kd: D.d1.kwhDischarged, h: D.d1.hours,
             km: D.km && D.km.calibrated && !D.km.sat ? D.km.km : null, pos: freshPos() };
  }

  function trackCharge() {
    const cur = snapshot();
    if (!cur) return;
    let anchor = load(ANCHOR_KEY);
    if (load(PENDING_KEY)) { renderCharge(); return; }           // Vorschlag wartet noch
    if (!anchor || cur.kc < anchor.kc || cur.kd < anchor.kd) { store(ANCHOR_KEY, cur); renderCharge(); return; }

    const dC = cur.kc - anchor.kc, dD = cur.kd - anchor.kd;
    const charging = D.d1.power < -0.3;
    if (dD > MAX_DRIVE_KWH) {
      // gefahren – falls vorher geladen wurde, lässt sich das nicht sauber trennen
      if (dC >= MIN_CHARGE_KWH && cur.soc > anchor.soc + 2) {
        log('info', 'Ladung + Fahrt seit letzter Verbindung – bitte von Hand eintragen');
        store(MIXED_KEY, { at: Date.now(), from: anchor.at });
      }
      store(ANCHOR_KEY, cur);
    } else if (dC >= MIN_CHARGE_KWH && !charging) {
      store(PENDING_KEY, { start: anchor, end: cur, kwh: dC, hours: Math.max(0, cur.h - anchor.h) });
      log('info', `Ladung erkannt: +${nf(dC, 1)} kWh im Akku`);
    } else if (!charging && dC < MIN_CHARGE_KWH) {
      store(ANCHOR_KEY, cur);                                      // nichts passiert → Anker auffrischen
    }
    renderCharge();
  }

  const fmtDur = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`; };

  // Wo stand das Auto bei dieser Ladung? Position beim Lesen nach der Ladung, sonst vor der Ladung,
  // sonst die zuletzt gemerkte Position (wenn sie nicht älter als die Ladung ist)
  function chargePlace(p) {
    return placeOf(p.end.pos || p.start.pos || (POS && POS.at >= p.end.at - 60000 ? POS : null));
  }

  function renderCharge() {
    const el = $('obdCharge');
    const p = load(PENDING_KEY);
    if (p) {
      const cur = snapshot();
      const moved = !!cur && (cur.kd - p.end.kd > MAX_DRIVE_KWH || cur.kc - p.end.kc >= MIN_CHARGE_KWH);
      el.innerHTML = `
        <div class="obd-tile" style="border-color:#2563eb;margin-bottom:.875rem">
          <div class="lbl">Ladung erkannt</div>
          <div class="val">${Math.round(p.start.soc)} → ${Math.round(p.end.soc)}<small>%</small></div>
          <div class="sub">+${nf(p.kwh, 1)} kWh im Akku · Dauer ca. ${fmtDur(p.hours)} · ${new Date(p.end.at).toLocaleDateString('de-DE')}${chargePlace(p) ? ' · 📍 ' + PLACE_NAME[chargePlace(p)] : ''}</div>
          ${moved ? '<div class="sub obd-warn" style="margin-top:.5rem">⚠ Seit dieser Ladung wurde gefahren oder geladen. Weitere Ladungen bitte von Hand eintragen – sonst gehen sie verloren.</div>' : ''}
          <div class="obd-row" style="margin:.75rem 0 0">
            <button type="button" class="obd-btn primary" id="obdToLog">Ins Ladebuch</button>
            <button type="button" class="obd-btn small" id="obdDiscard">Verwerfen</button>
          </div>
        </div>`;
      if (window.NilsTabs) window.NilsTabs.badge('laden', true);
      $('obdToLog').onclick = () => toLogbook(p);
      $('obdDiscard').onclick = () => { finishPending(); log('info', 'Vorschlag verworfen'); };
      renderHome();
      return;
    }
    if (window.NilsTabs) window.NilsTabs.badge('laden', false);
    const a = load(ANCHOR_KEY), mixed = load(MIXED_KEY);
    let html = '';
    if (mixed) html += `<div class="obd-tile" style="border-color:#d98714;margin-bottom:.875rem"><div class="lbl">Ladung nicht erkannt</div>
        <div class="sub obd-warn">⚠ Seit ${new Date(mixed.from).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} wurde geladen <b>und</b> gefahren. Das lässt sich nicht trennen – bitte die Ladung von Hand im Ladebuch eintragen.</div>
        <div class="obd-row" style="margin:.75rem 0 0"><button type="button" class="obd-btn small" id="obdMixedOk">Verstanden</button></div></div>`;
    if (a && D.d1 && D.d1.power < -0.3 && D.d1.kwhCharged - a.kc >= 0.1)
      html += `<p class="obd-hint" style="margin-bottom:.875rem">🔌 Ladung läuft seit ${Math.round(a.soc)} % · +${nf(D.d1.kwhCharged - a.kc, 1)} kWh im Akku</p>`;
    el.innerHTML = html;
    const ok = $('obdMixedOk'); if (ok) ok.onclick = () => { store(MIXED_KEY, null); renderCharge(); };
    renderHome();
  }

  // Vorschlag erledigt: aktueller Stand wird neuer Anker
  function finishPending() {
    const p = load(PENDING_KEY);
    store(PENDING_KEY, null);
    store(MIXED_KEY, null);
    store(ANCHOR_KEY, snapshot() || (p && p.end));
    renderCharge();
  }

  // Ladeverlust-Faktor (Netz ÷ Akku) aus eigenen Ladungen zu Hause, bei denen die Wallbox-kWh eingetragen
  // und die Akku-kWh per OBD gemessen wurden (Notiz „Akku +x kWh (OBD)“). Nur Ladungen ab 2 kWh.
  const LOSS_DEFAULT = 1.08;
  function lossFactor() {
    let grid = 0, batt = 0, n = 0;
    try {
      const log = JSON.parse(localStorage.getItem('ioniq_vfl_ladebuch_v1') || '[]');
      for (const e of log) {
        if (!e || !/^(home|zuhause)/i.test(String(e.mode || '').trim())) continue;
        const m = /Akku \+(\d+(?:[.,]\d+)?) kWh \(OBD\)/.exec(e.note || '');
        const b = m ? parseFloat(m[1].replace(',', '.')) : 0, g = Number(e.kwh);
        if (b >= 2 && g > 0 && g / b > 0.95 && g / b < 1.4) { grid += g; batt += b; n++; }
      }
    } catch (e) {}
    const factor = n ? Math.min(1.3, Math.max(1, grid / batt)) : LOSS_DEFAULT;
    return { factor, n };
  }

  // Verbrauch laut Ladebuch: Netz-kWh ÷ gefahrene km zwischen zwei Ladungen mit Kilometerstand.
  // Energie = alle kWh der Ladungen NACH der ersten bis einschließlich der letzten (die erste füllt nur auf, was davor gefahren wurde),
  // korrigiert um den Ladestandsunterschied Ende letzte − Ende erste Ladung (× 28 kWh × Ladeverlust). Das ist, was an der Steckdose
  // ankam – Ladeverluste sind drin, die Rekuperation ist schon abgezogen (sie hat weniger Nachladen gebraucht).
  const LB_MIN_KM = 200;
  let lbCache = { raw: null, es: [] };
  function lbEntries() {
    let raw = null; try { raw = localStorage.getItem('ioniq_vfl_ladebuch_v1'); } catch (e) {}
    if (raw === lbCache.raw) return lbCache.es;
    let es = [];
    try {
      const a = JSON.parse(raw || '[]');
      es = (Array.isArray(a) ? a : []).filter((e) => e && e.date && Number(e.kwh) > 0).map((e) => ({
        date: String(e.date), kwh: Number(e.kwh), id: String(e.id || ''),
        odo: Number(e.odo) > 0 ? Number(e.odo) : null,
        end: e.endSoc !== null && e.endSoc !== '' && e.endSoc !== undefined && Number.isFinite(Number(e.endSoc)) ? Number(e.endSoc) : null }));
      es.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : ((x.odo || 0) - (y.odo || 0)) || (x.id < y.id ? -1 : 1)));
    } catch (e) { es = []; }
    lbCache = { raw, es };
    return es;
  }
  // sinceISO: nur Ladungen ab diesem Datum betrachten (z. B. letzte 90 Tage); '' = alle
  function lbConsumption(sinceISO) {
    const w = lbEntries().filter((e) => !sinceISO || e.date >= sinceISO);
    const wo = w.filter((e) => e.odo != null);
    if (wo.length < 2) return { ok: false, n: wo.length, km: 0 };
    const F = wo[0], L = wo[wo.length - 1], km = L.odo - F.odo;
    if (!(km >= LB_MIN_KM)) return { ok: false, n: wo.length, km: Math.max(0, km) };
    const used = w.slice(w.indexOf(F) + 1, w.indexOf(L) + 1);
    let wall = used.reduce((t, e) => t + e.kwh, 0);
    if (F.end != null && L.end != null) wall -= (L.end - F.end) / 100 * 28 * lossFactor().factor;
    if (!(wall > 0)) return { ok: false, n: wo.length, km };
    return { ok: true, per100: wall / km * 100, km, n: used.length, from: F.date };
  }
  const fmtIso = (iso) => { const p = String(iso).split('-'); return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : iso; };
  function tileLb() {
    const all = lbConsumption('');
    const r90 = lbConsumption(new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10));
    let sub;
    if (all.ok) {
      sub = `Netz-kWh ÷ gefahrene km · ${all.n} Ladungen, ${nf(all.km, 0)} km seit ${fmtIso(all.from)}`
        + (r90.ok && r90.from !== all.from ? ` · letzte 90 Tage: ${nf(r90.per100)}` : '')
        + '<br>Wie an der Steckdose gezahlt: inkl. Ladeverluste, Rekuperation schon abgezogen';
    } else {
      sub = (all.n >= 2 ? `Bisher ${nf(all.km, 0)} km zwischen den Ladungen mit Kilometerstand – ` : 'Noch zu wenig Daten – ')
        + `aussagekräftig ab ${LB_MIN_KM} km zwischen zwei Ladungen mit Kilometerstand im Ladebuch`;
    }
    return `<div class="obd-tile" style="grid-column:1/-1"><div class="lbl">Verbrauch laut Ladebuch</div>
        <div class="val">${all.ok ? nf(all.per100) : '–'}<small>kWh / 100 km</small></div><div class="sub">${sub}</div></div>`;
  }

  // Ladebuch-Formular öffnen und mit den gemessenen Werten füllen; kWh von Wallbox/Säule trägst du selbst ein
  function toLogbook(p) {
    const btn = document.getElementById('lbNewBtn');
    if (!btn) return;
    btn.click();                                                   // öffnet das Formular (Werte aus dem Laderechner)
    const set = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } };
    const startAt = new Date(p.end.at - p.hours * 3600e3);
    const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    set('lbDate', iso(startAt));
    set('lbStartSoc', Math.round(p.start.soc));
    set('lbEndSoc', Math.round(p.end.soc));
    set('lbDuration', Math.round(p.hours * 60));
    if (p.end.km != null) set('lbOdo', p.end.km);
    const avgKw = p.hours > 0 ? p.kwh / p.hours : 0;
    const mode = document.getElementById('lbMode');
    const place = chargePlace(p);                                  // Auto stand bei Zuhause/Arbeit → „Art“ vorwählen
    if (mode && place) { mode.value = place; mode.dispatchEvent(new Event('change', { bubbles: true })); }
    if (mode && avgKw > 11 && !/^DC|HPC/.test(mode.value)) { mode.value = 'DC50'; mode.dispatchEvent(new Event('change', { bubbles: true })); }
    const note = document.getElementById('lbNote');
    if (note && !note.value) note.value = `Akku +${nf(p.kwh, 1)} kWh (OBD)`;
    const kwh = document.getElementById('lbKwh');
    if (kwh) {
      kwh.value = '';
      kwh.placeholder = 'Wallbox-kWh';
      kwh.dispatchEvent(new Event('input', { bubbles: true }));
      // Arbeit: keine Anzeige der Säule → Netz-kWh aus Akku-kWh schätzen (Faktor aus eigenen Ladungen zu Hause)
      let auto = '';
      const applyWork = () => {
        if (!mode || !document.getElementById('lbForm') || document.getElementById('lbForm').hidden) return;
        if (mode.value === 'WORK' && (kwh.value === '' || kwh.value === auto)) {
          const f = lossFactor();
          auto = (Math.round(p.kwh * f.factor * 10) / 10).toFixed(1);
          kwh.value = auto;
          if (note) note.value = `Akku +${nf(p.kwh, 1)} kWh (OBD) · Netz geschätzt ×${nf(f.factor, 2)}`;
          kwh.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (mode.value !== 'WORK' && auto && kwh.value === auto) {
          kwh.value = ''; auto = '';
          if (note) note.value = `Akku +${nf(p.kwh, 1)} kWh (OBD)`;
          kwh.dispatchEvent(new Event('input', { bubbles: true }));
        }
      };
      kwh.addEventListener('input', (ev) => {                       // von Hand geändert → keine Schätzung mehr
        if (ev.isTrusted && auto && kwh.value !== auto) { auto = ''; if (note) note.value = note.value.replace(/ · Netz geschätzt ×[\d,]+$/, ''); }
      });
      if (mode) { mode.addEventListener('change', applyWork); setTimeout(applyWork, 0); }
      if (!mode || mode.value !== 'WORK') setTimeout(() => kwh.focus(), 400);
    }
    // Erst beim Speichern als erledigt markieren
    const form = document.getElementById('lbForm');
    if (form) form.addEventListener('submit', () => { if (kwh && kwh.value) { finishPending(); log('info', 'Ladung ins Ladebuch übernommen'); } }, { once: true });
  }

  // ---------- Live ----------
  async function liveLoop() {
    while (live && chan) {
      try { await readAll(); } catch (e) { log('err', '✕ ' + e.message); }
      await sleep(2000);
    }
  }
  function startLive() { live = true; $('obdLive').textContent = '■ Stopp'; $('obdLive').classList.add('live'); liveLoop(); }
  function stopLive() { live = false; $('obdLive').textContent = '▶ Live'; $('obdLive').classList.remove('live'); }

  // ---------- Verbindung ----------
  function onDisconnected() {
    chan = null; initialized = false; cellsTried = false;
    log('info', 'Verbindung getrennt');
    if (!connecting) setStatus('off', 'Nicht verbunden');
  }

  async function connect() {
    connecting = true;
    try {
      setStatus('busy', 'Bluetooth starten…');
      await BLE.initialize();
      device = null;
      try {
        const bonded = await BLE.getBondedDevices();
        device = bonded.find((d) => /ios-vlink|vlink/i.test(d.name || '')) || null;
        if (device) log('info', 'Gekoppelter Adapter: ' + device.name);
      } catch (e) { log('err', '✕ Gekoppelte Geräte: ' + e.message); }
      if (!device) {
        setStatus('busy', 'Suche Adapter…');
        device = await BLE.requestDevice({ optionalServices: CHANNELS.map((c) => c.svc) });
        log('info', 'Gewählt: ' + (device.name || device.deviceId));
      }

      for (let attempt = 1; attempt <= 3 && !chan; attempt++) {
        setStatus('busy', `Verbinde… (${attempt}/3)`);
        try {
          await BLE.connect(device.deviceId, onDisconnected, { timeout: 10000 });
          let services = await BLE.getServices(device.deviceId);
          if (!services.length) {
            log('info', 'Service-Cache leer – frage neu ab…');
            await sleep(500);
            await BLE.discoverServices(device.deviceId);
            services = await BLE.getServices(device.deviceId);
          }
          for (const ch of CHANNELS) {
            if (!services.some((x) => x.uuid.toLowerCase() === ch.svc)) continue;
            try {
              await BLE.startNotifications(device.deviceId, ch.svc, ch.notify, onNotify, { timeout: 8000 });
              chan = ch;
              await send('ATI', 4000);
              log('info', `Kanal ${ch.name} bereit`);
              break;
            } catch (e) {
              log('err', `✕ Kanal ${ch.name}: ${e.message}`);
              try { await BLE.stopNotifications(device.deviceId, ch.svc, ch.notify); } catch (_) {}
              chan = null;
            }
          }
          if (!chan) throw new Error('Kein Kanal nutzbar');
        } catch (e) {
          log('err', '✕ ' + e.message);
          try { await BLE.disconnect(device.deviceId); } catch (_) {}
          if (attempt === 3) throw new Error('Verbindung klappt nicht – siehe Log');
          await sleep(2000);
        }
      }
      connecting = false;
      setStatus('busy', 'Adapter vorbereiten…');
      await initElm();
      setStatus('on', 'Verbunden');
      try { localStorage.setItem('nils-obd-auto', '1'); } catch (_) {}
      await readAll();
    } catch (e) {
      connecting = false;
      log('err', '✕ ' + e.message);
      if (chan) setStatus('on', 'Verbunden (siehe Log)');
      else setStatus('off', /cancel/i.test(e.message) ? 'Abgebrochen' : e.message);
    }
  }

  async function disconnect() {
    stopLive();
    if (device) { try { await BLE.disconnect(device.deviceId); } catch (_) {} }
    onDisconnected();
  }

  // ---------- Start ----------
  $('obdConnect').onclick = connect;
  $('obdDisconnect').onclick = disconnect;
  $('obdLive').onclick = () => (live ? stopLive() : startLive());
  $('obdSend').onclick = async () => {
    const c = $('obdCmd').value.trim().toUpperCase();
    if (!c) return;
    try { if (/^AT/.test(c)) await send(c); else await query(c); }
    catch (e) { log('err', '✕ ' + e.message); }
  };
  $('obdCmd').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('obdSend').click(); });
  $('obdCopy').onclick = async () => {
    const text = $('obdRaw').textContent + '\n--- Log ---\n' + $('obdLog').innerText;
    try { await navigator.clipboard.writeText(text); }
    catch (_) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
      ta.select(); document.execCommand('copy'); ta.remove();
    }
    log('info', 'Rohdaten und Log in die Zwischenablage kopiert');
    const cb = $('obdCopy'); cb.textContent = '✓ Kopiert'; setTimeout(() => { cb.textContent = 'Kopieren'; }, 2000);
  };
  setStatus('off', 'Nicht verbunden');
  renderCharge();
  renderPlaces();

  // Beim Öffnen der App (und beim Zurückkehren) automatisch verbinden, sobald einmal geklappt –
  // so entsteht der Schnappschuss für die Lade-Erkennung, ohne dass du daran denken musst
  let autoBusy = false;
  async function autoConnect() {
    let on = false; try { on = localStorage.getItem('nils-obd-auto') === '1'; } catch (_) {}
    if (!on || !BLE || chan || connecting || autoBusy) return;
    autoBusy = true;
    try { log('info', 'Automatisch verbinden…'); await connect(); } finally { autoBusy = false; }
  }
  // Steht die Verbindung noch, nach dem Zurückkehren neu lesen (Daten älter als 30 s)
  let refreshing = false;
  async function refreshIfStale() {
    if (!chan || connecting || refreshing || live) return;
    if (D.at && Date.now() - D.at.getTime() < 30000) return;
    refreshing = true;
    try { await readAll(); } catch (e) { log('err', '✕ ' + e.message); } finally { refreshing = false; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { autoConnect(); refreshIfStale(); } });

  if (LAST && LAST.d1) renderDash();        // gespeicherten Stand sofort zeigen (auch ohne Verbindung)

  // BLE-Client erst in der App nachladen (die Web-Version braucht ihn nicht)
  const s = document.createElement('script');
  s.src = 'ble-bundle.js';
  s.onload = () => {
    BLE = window.BleClient;
    autoConnect();
  };
  s.onerror = () => { setStatus('off', 'Bluetooth-Modul fehlt'); $('obdConnect').disabled = true; };
  document.head.appendChild(s);
})();
