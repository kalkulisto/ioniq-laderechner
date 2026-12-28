/*
 * Nils – Reiter-Layout: verteilt die vorhandenen Bereiche auf Reiter,
 * ohne die eigentliche App-Logik anzufassen.
 *   🚗 Auto     – (nur App) Startseite im Stil der Tesla-App, Inhalt kommt aus obd.js
 *   ⚡ Laden    – (App: Kurzübersicht Auto) · Ladestatus · Ladedaten
 *   🧭 Route    – Ladestopps entlang einer Strecke, Inhalt kommt aus strecke.js
 *   🔋 Akku     – Akku-Bereich (nur in der Android-App)
 *   📒 Ladebuch – Ladebuch, Statistik, Sheet-Verbindung
 */
(() => {
  'use strict';
  const isApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const q = (sel) => document.querySelector(sel);
  const status = q('section[aria-label="Aktueller Ladestatus"]');
  const input = q('section[aria-label="Ladedaten eingeben"]');
  const book = q('section[aria-label="Ladebuch"]');
  const akku = document.getElementById('obdSection');
  if (!status || !input || !book) return;
  const host = status.parentElement;

  const mk = (id) => { const d = document.createElement('div'); d.id = id; d.className = 'nils-panel'; return d; };
  const pAuto = mk('panel-auto'), pLaden = mk('panel-laden'), pRoute = mk('panel-route'), pAkku = mk('panel-akku'), pBuch = mk('panel-buch');
  host.insertBefore(pLaden, status);
  host.insertBefore(pRoute, pLaden.nextSibling);
  host.insertBefore(pAkku, pRoute.nextSibling);
  host.insertBefore(pBuch, pAkku.nextSibling);
  pLaden.append(status, input);
  if (akku) pAkku.append(akku);
  pBuch.append(book);
  input.classList.add('mb-6');

  // Ladebuch: die Ladungsliste steht gleich unter dem Kopf, die Statistik danach
  const lbList = document.getElementById('lbListDetails'), lbStats = document.getElementById('lbStats');
  if (lbList && lbStats) lbStats.parentElement.insertBefore(lbList, document.getElementById('lbEmpty') || lbStats);
  // Uhrzeit-/Status-Karte nur im Laden-Reiter
  const clockBox = document.getElementById('liveClock') ? document.getElementById('liveClock').parentElement.parentElement : null;

  if (isApp) host.insertBefore(pAuto, pLaden);
  const pageHead = q('div.max-w-3xl > header');   // „Nils – Lademonitor“: auf der Startseite „Auto“ steht der Name schon dort
  const tabs = [
    ...(isApp ? [{ id: 'auto', ic: '🚗', label: 'Auto', panel: pAuto }] : []),
    { id: 'laden', ic: '⚡', label: 'Laden', panel: pLaden },
    { id: 'route', ic: '🧭', label: 'Route', panel: pRoute },
    ...(isApp ? [{ id: 'akku', ic: '🔋', label: 'Akku', panel: pAkku }] : []),
    { id: 'buch', ic: '📒', label: 'Ladebuch', panel: pBuch },
  ];
  if (!isApp) pAkku.hidden = true;

  const bar = document.createElement('nav');
  bar.className = 'nils-tabbar';
  bar.innerHTML = '<div class="inner">' + tabs.map((t) =>
    `<button type="button" data-tab="${t.id}"><span class="ic">${t.ic}</span><span>${t.label}<span class="badge" hidden></span></span></button>`).join('') + '</div>';
  document.body.appendChild(bar);
  document.body.classList.add('has-tabs');

  function show(id, scroll = true) {
    if (!tabs.some((t) => t.id === id)) id = 'laden';
    tabs.forEach((t) => { t.panel.hidden = t.id !== id; });
    if (pageHead) pageHead.classList.toggle('nils-hide', id === 'auto' || id === 'route');
    if (clockBox) clockBox.classList.toggle('nils-hide', id !== 'laden');
    bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
    try { localStorage.setItem('nils-tab', id); } catch (_) {}
    if (scroll) window.scrollTo({ top: 0 });
    document.dispatchEvent(new CustomEvent('nils-tab', { detail: id }));
  }
  bar.addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) show(b.dataset.tab); });

  // Andere Teile der App können einen Reiter öffnen bzw. markieren
  window.NilsTabs = {
    show,
    badge(id, on) { const b = bar.querySelector(`button[data-tab="${id}"] .badge`); if (b) b.hidden = !on; },
  };
  // „＋ Ladung eintragen“ öffnet das Formular – dann den Ladebuch-Reiter zeigen
  const newBtn = document.getElementById('lbNewBtn');
  if (newBtn) newBtn.addEventListener('click', () => show('buch', false), true);

  // In der App ist die Startseite „Auto“ der Einstieg, im Browser bleibt es beim zuletzt offenen Reiter
  let last = isApp ? 'auto' : 'laden';
  if (!isApp) { try { last = localStorage.getItem('nils-tab') || 'laden'; } catch (_) {} }
  show(last, false);
})();
