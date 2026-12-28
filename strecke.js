/*
 * Nils – Reiter „Route“: Ladestopps entlang einer Strecke.
 * Der Inhalt ist ein fertiger Baustein aus dem Repo kalkulisto/ladestopp (Ordner route/, dort nicht von Hand ändern).
 * Er läuft in einem eigenen Rahmen, damit sich die Styles nicht in die Quere kommen.
 * Hier wird er beim ersten Öffnen geladen und mit dem Ladestand aus dem Auto versorgt.
 */
(() => {
  'use strict';
  const panel = document.getElementById('panel-route');
  if (!panel) return;
  let frame = null;

  // Ladestand aus obd.js (nur App): live oder der zuletzt gelesene, jeweils mit Zeitpunkt
  function sendSoc() {
    const r = frame && typeof window.NilsSoc === 'function' ? window.NilsSoc() : null;
    if (r && r.soc != null) frame.contentWindow.postMessage({ type: 'nils-soc', soc: r.soc, at: r.at, live: !!r.live }, location.origin);
  }

  function open() {
    if (frame) return sendSoc();
    frame = document.createElement('iframe');
    frame.title = 'Ladestopps entlang der Route';
    frame.allow = 'geolocation';
    frame.src = 'route/index.html';
    panel.appendChild(frame);
  }

  window.addEventListener('message', (e) => {
    if (frame && e.source === frame.contentWindow && e.origin === location.origin && e.data && e.data.type === 'nils-route-ready') sendSoc();
  });
  document.addEventListener('nils-obd', sendSoc);
  document.addEventListener('nils-tab', (e) => { if (e.detail === 'route') open(); });
  if (!panel.hidden) open();
})();
