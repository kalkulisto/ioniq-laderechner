/**
 * Nils – Ladebuch: Google-Sheet-Anbindung für die Ioniq-Lade-App
 *
 * Einrichtung:
 * 1. Neue Google-Tabelle anlegen, z. B. "Nils Ladebuch".
 * 2. Erweiterungen → Apps Script, den Inhalt dieser Datei einfügen, speichern.
 * 3. Unten bei TOKEN ein eigenes Passwort eintragen (beliebiger Text).
 * 4. Oben die Funktion "setup" auswählen → Ausführen → Berechtigungen erlauben.
 *    Das legt die Blätter "Ladebuch" und "Monate" an.
 * 5. Bereitstellen → Neue Bereitstellung → Typ "Web-App"
 *    - Ausführen als: Ich
 *    - Zugriff: Jeder
 *    → Bereitstellen, die Web-App-URL (…/exec) kopieren.
 * 6. In der App unter Ladebuch → Google-Sheet-Verbindung URL + Token eintragen.
 */

const TOKEN = 'HIER-EIGENES-PASSWORT-EINTRAGEN';
const SHEET = 'Ladebuch';
const HEADER = ['ID', 'Datum', 'Art', 'Start %', 'Ende %', 'kWh', '€/kWh', 'Kosten €', 'Dauer (Min)', 'Notiz'];
const LABEL = { HOME: 'Zuhause', WORK: 'Arbeit', DC50: 'DC 50', HPC: 'HPC', AC: 'Zuhause' };

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = getSheet_();
  sh.setFrozenRows(1);
  sh.getRange('B:B').setNumberFormat('dd.MM.yyyy');
  sh.getRange('F:F').setNumberFormat('0.00');
  sh.getRange('G:G').setNumberFormat('0.00 €');
  sh.getRange('H:H').setNumberFormat('0.00 €');
  sh.setColumnWidth(1, 110);
  sh.setColumnWidth(10, 220);

  let mon = ss.getSheetByName('Monate');
  if (!mon) mon = ss.insertSheet('Monate');
  mon.clear();
  mon.getRange('A1').setFormula(
    '=QUERY(Ladebuch!A2:J,' +
    '"select year(B), month(B)+1, count(A), sum(F), sum(H) where B is not null ' +
    'group by year(B), month(B)+1 order by year(B) desc, month(B)+1 desc ' +
    "label year(B) 'Jahr', month(B)+1 'Monat', count(A) 'Ladungen', sum(F) 'kWh', sum(H) 'Kosten €'\",0)"
  );
  mon.getRange('D:D').setNumberFormat('0.0');
  mon.getRange('E:E').setNumberFormat('0.00 €');
  mon.getRange('G1').setValue('Ø ct/kWh gesamt');
  mon.getRange('G2').setFormula('=IFERROR(SUM(Ladebuch!H2:H)/SUM(Ladebuch!F2:F)*100,0)');
  mon.getRange('G2').setNumberFormat('0.0');
  mon.setFrozenRows(1);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.token !== TOKEN) return json_({ ok: false, error: 'Token falsch' });
  const sh = getSheet_();
  const last = sh.getLastRow();
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, HEADER.length).getValues() : [];
  const tz = Session.getScriptTimeZone();
  const entries = rows.filter(r => r[0] !== '' && r[1] !== '').map(r => ({
    id: String(r[0]),
    date: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1]),
    mode: String(r[2]),
    startSoc: r[3], endSoc: r[4], kwh: r[5], price: r[6], duration: r[8], note: String(r[9] || '')
  }));
  return json_({ ok: true, entries: entries });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return json_({ ok: false, error: 'Token falsch' });
    const sh = getSheet_();
    if (d.action === 'add') addEntry_(sh, d.entry);
    else if (d.action === 'bulk') (d.entries || []).forEach(x => addEntry_(sh, x));
    else if (d.action === 'delete') {
      const r = findRow_(sh, d.id);
      if (r) sh.deleteRow(r);
    }
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function addEntry_(sh, x) {
  if (!x || !x.id || findRow_(sh, x.id)) return; // Duplikate überspringen
  const r = sh.getLastRow() + 1;
  const [y, m, d] = String(x.date).split('-').map(Number);
  sh.getRange(r, 1, 1, HEADER.length).setValues([[
    "'" + x.id, new Date(y, m - 1, d), LABEL[x.mode] || x.mode,
    x.startSoc == null ? '' : x.startSoc, x.endSoc == null ? '' : x.endSoc,
    Number(x.kwh) || 0, Number(x.price) || 0, '=F' + r + '*G' + r,
    x.duration == null ? '' : x.duration, x.note || ''
  ]]);
}

function findRow_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) sh = ss.insertSheet(SHEET, 0);
  if (sh.getLastRow() === 0) sh.appendRow(HEADER);
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
