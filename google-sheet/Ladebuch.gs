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
 *
 * Neu: Blatt "12V" (12-V-Ruhespannungen aus der Nils-App). Es wird beim ersten Senden von selbst angelegt.
 * Nach dem Einfügen dieser Version: Bereitstellen → Bereitstellungen verwalten → Stift → Version
 * "Neue Version" → Bereitstellen. Die URL bleibt gleich.
 */

const TOKEN = 'HIER-EIGENES-PASSWORT-EINTRAGEN';
const SHEET = 'Ladebuch';
const HEADER = ['ID', 'Datum', 'Art', 'Start %', 'Ende %', 'kWh', '€/kWh', 'Kosten €', 'Dauer (Min)', 'Notiz', 'km-Stand'];
const SHEET_V12 = '12V';
const HEADER_V12 = ['ID (ms)', 'Zeit', 'Spannung V', 'Standzeit h'];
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
  // Monatsübersicht ohne QUERY (robust bei deutscher Gebietsschema-Einstellung)
  const RNG = 'Ladebuch!B2:B';
  const inMonth = RNG + ',">="&A2:A,' + RNG + ',"<="&EOMONTH(A2:A,0)';
  mon.getRange('A1:E1').setValues([['Monat', 'Ladungen', 'kWh', 'Kosten €', 'ct/kWh']]).setFontWeight('bold');
  mon.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER(DATE(YEAR(' + RNG + '),MONTH(' + RNG + '),1),' + RNG + '<>"")),1,FALSE),"")');
  mon.getRange('B2').setFormula('=ARRAYFORMULA(IF(A2:A="",,COUNTIFS(' + inMonth + ')))');
  mon.getRange('C2').setFormula('=ARRAYFORMULA(IF(A2:A="",,SUMIFS(Ladebuch!F2:F,' + inMonth + ')))');
  mon.getRange('D2').setFormula('=ARRAYFORMULA(IF(A2:A="",,SUMIFS(Ladebuch!H2:H,' + inMonth + ')))');
  mon.getRange('E2').setFormula('=ARRAYFORMULA(IF(A2:A="",,IFERROR(D2:D/C2:C*100,0)))');
  mon.getRange('A:A').setNumberFormat('mmmm yyyy');
  mon.getRange('C:C').setNumberFormat('0.0');
  mon.getRange('D:D').setNumberFormat('0.00 €');
  mon.getRange('E:E').setNumberFormat('0.0');
  mon.getRange('G1').setValue('Gesamt').setFontWeight('bold');
  mon.getRange('G2:H5').setValues([['Ladungen', ''], ['kWh', ''], ['Kosten €', ''], ['Ø ct/kWh', '']]);
  mon.getRange('H2').setFormula('=COUNTA(Ladebuch!A2:A)');
  mon.getRange('H3').setFormula('=SUM(Ladebuch!F2:F)');
  mon.getRange('H4').setFormula('=SUM(Ladebuch!H2:H)');
  mon.getRange('H5').setFormula('=IFERROR(H4/H3*100,0)');
  mon.getRange('H3').setNumberFormat('0.0');
  mon.getRange('H4').setNumberFormat('0.00 €');
  mon.getRange('H5').setNumberFormat('0.0');
  mon.setFrozenRows(1);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.token !== TOKEN) return json_({ ok: false, error: 'Token falsch' });
  if (p.action === 'v12') return json_({ ok: true, v12: listV12_() });
  const sh = getSheet_();
  const last = sh.getLastRow();
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, HEADER.length).getValues() : [];
  const tz = Session.getScriptTimeZone();
  const entries = rows.filter(r => r[0] !== '' && r[1] !== '').map(r => ({
    id: String(r[0]),
    date: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1]),
    mode: String(r[2]),
    startSoc: r[3], endSoc: r[4], kwh: r[5], price: r[6], duration: r[8], note: String(r[9] || ''), odo: r[10]
  }));
  return json_({ ok: true, entries: entries, sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return json_({ ok: false, error: 'Token falsch' });
    if (d.action === 'v12') { addV12_(d.entries || []); return json_({ ok: true }); }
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
    x.duration == null ? '' : x.duration, x.note || '',
    x.odo == null ? '' : x.odo
  ]]);
}

// ---- 12-V-Ruhespannungen (Blatt "12V") ----
function getV12Sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_V12);
  if (!sh) {
    sh = ss.insertSheet(SHEET_V12);
    sh.getRange(1, 1, 1, HEADER_V12.length).setValues([HEADER_V12]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('0');
    sh.getRange('B:B').setNumberFormat('dd.MM.yyyy HH:mm');
    sh.getRange('C:C').setNumberFormat('0.0');
    sh.setColumnWidth(1, 130); sh.setColumnWidth(2, 130);
  }
  return sh;
}

function listV12_() {
  const sh = getV12Sheet_();
  const last = sh.getLastRow();
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, HEADER_V12.length).getValues() : [];
  return rows.filter(r => r[0] !== '' && r[2] !== '').map(r => ({ at: Number(r[0]), v: Number(r[2]), restH: r[3] === '' ? null : Number(r[3]) }));
}

function addV12_(entries) {
  const sh = getV12Sheet_();
  const last = sh.getLastRow();
  const have = new Set(last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(r => String(Number(r[0]))) : []);
  const rows = entries.filter(x => x && Number(x.at) && x.v != null && !have.has(String(Number(x.at))))
    .sort((a, b) => a.at - b.at)
    .map(x => [Number(x.at), new Date(Number(x.at)), Number(x.v), x.restH == null ? '' : Number(x.restH)]);
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEADER_V12.length).setValues(rows);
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
  else if (sh.getRange(1, HEADER.length).getValue() === '') sh.getRange(1, 1, 1, HEADER.length).setValues([HEADER]); // neue Spalten nachrüsten
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
