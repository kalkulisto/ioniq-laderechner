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
    <div id="obdDash"><p class="obd-hint">Auto auf „Ready“, dann „Verbinden“. Car Scanner und nRF Connect müssen geschlossen sein.</p></div>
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
      cellMax: b[25] / 50, cellMin: b[27] / 50,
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

  async function readAll() {
    try { D.d1 = decode2101(await query('2101')); } catch (e) { log('err', '✕ ' + e.message); }
    try { D.d5 = decode2105(await query('2105')); } catch (e) { log('err', '✕ ' + e.message); }
    D.at = new Date();
    renderDash();
    document.dispatchEvent(new CustomEvent('nils-obd', { detail: { ...D } }));
  }

  // ---------- Anzeige ----------
  const nf = (v, d = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  const tile = (lbl, val, unit, sub = '', cls = '') =>
    `<div class="obd-tile"><div class="lbl">${lbl}</div><div class="val ${cls}">${val}<small>${unit}</small></div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;

  function renderDash() {
    const a = D.d1, c = D.d5 || {};
    if (!a && !D.d5) return;
    let h = '<div class="obd-tiles">';
    if (c.socDisplay != null) {
      h += `<div class="obd-tile hero"><div><div class="lbl">Ladestand</div><div class="val">${nf(c.socDisplay)}<small>%</small></div>
            <div class="sub">BMS ${a ? nf(a.socBms) + ' %' : '–'}</div></div>
            <div class="obd-bar"><div style="width:${Math.min(100, c.socDisplay)}%"></div></div></div>`;
    }
    if (a) {
      const p = a.power, charging = p < -0.05;
      h += tile(charging ? 'Ladeleistung' : 'Leistung', nf(Math.abs(p), 2), 'kW', charging ? 'lädt' : (p > 0.05 ? 'Verbrauch' : 'Stand'), charging ? 'obd-pos' : '');
      h += tile('Akku-Gesundheit', c.soh != null ? nf(c.soh) : '–', '%', c.sohWorstCell ? `schwächste Zelle Nr. ${c.sohWorstCell}` : '');
      h += tile('Akkutemperatur', nf(a.tAvg), '°C', `${a.tMin} … ${a.tMax} °C`);
      h += tile('Spannung', nf(a.volt), 'V', `Strom ${nf(a.amp)} A`);
      const delta = Math.round((a.cellMax - a.cellMin) * 1000);
      h += tile('Zellen', nf(a.cellMax, 2), 'V', `min ${nf(a.cellMin, 2)} V · Δ ${delta} mV`, delta > 40 ? 'obd-warn' : '');
      h += tile('12-V-Batterie', nf(a.aux), 'V', 'wird gerade geladen');
      h += tile('Max. Laden', nf(a.maxCharge), 'kW', `Max. Entladen ${nf(a.maxDischarge)} kW`);
      h += tile('Isolation', a.iso, 'kΩ', a.iso >= 1000 ? 'bestens' : '');
      h += '</div><div class="obd-h3">Lebenszeit</div><div class="obd-tiles">';
      h += tile('Geladen', nf(a.kwhCharged, 0), 'kWh', `${nf(a.ahCharged, 0)} Ah`);
      h += tile('Entladen', nf(a.kwhDischarged, 0), 'kWh', `${nf(a.ahDischarged, 0)} Ah`);
      h += tile('Vollzyklen', nf(a.kwhCharged / 28, 0), '', 'geladen ÷ 28 kWh');
      h += tile('Betriebszeit', nf(a.hours, 0), 'h', '');
    }
    h += '</div>';
    if (c.socDisplay != null && document.getElementById('startSocInput')) {
      h += `<button type="button" class="obd-btn obd-take" id="obdTake" style="width:100%">⚡ Ladung jetzt starten · Start ${Math.round(c.socDisplay)} %</button>`;
    }
    h += `<div class="obd-stamp">Stand: ${D.at.toLocaleTimeString('de-DE')}${live ? ' · live' : ''}</div>`;
    $('obdDash').innerHTML = h;
    const take = $('obdTake');
    if (take) take.onclick = takeIntoCalculator;
  }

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
    inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    chan = null; initialized = false;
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
    alert('Kopiert – jetzt im Claude-Chat einfügen.');
  };
  setStatus('off', 'Nicht verbunden');

  // BLE-Client erst in der App nachladen (die Web-Version braucht ihn nicht)
  const s = document.createElement('script');
  s.src = 'ble-bundle.js';
  s.onload = () => { BLE = window.BleClient; };
  s.onerror = () => { setStatus('off', 'Bluetooth-Modul fehlt'); $('obdConnect').disabled = true; };
  document.head.appendChild(s);
})();
