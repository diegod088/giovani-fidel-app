/**
 * ============================================================
 * FIDELUP — CRM Google Apps Script (Multi-Tenant v4)
 * ============================================================
 * UN solo Google Sheet · UN solo Webhook · Infinitos negocios.
 *
 * Las pestañas se crean automáticamente por negocio:
 *   {negocioId}_club      → Clienti di Fiducia
 *   {negocioId}_offerta   → Offerta di Benvenuto
 *   {negocioId}_ruleta    → Ruota della Fortuna
 *   debug_log             → Errores y logs globales
 *   Dashboard             → KPIs globales de todos los negocios
 *
 * Propiedades de script requeridas (PropertiesService):
 *   SHEET_ID          → ID del Google Sheet Maestro
 *   LOOPY_API_KEY     → API Key de Loopy Loyalty
 *   LOOPY_CAMPAIGN_ID → ID de campaña Loopy (opcional)
 *
 * Para cada negocio (opcional — si no existe, usa defaults):
 *   DASHBOARD_KEY_{negocioId} → Password del dashboard (ej: DASHBOARD_KEY_giovani)
 * ============================================================
 */

// ────────────────────────────────────────────────────────────
// CONFIGURACIÓN GLOBAL
// ────────────────────────────────────────────────────────────
const props = PropertiesService.getScriptProperties();

function requireProp(key) {
  const val = props.getProperty(key);
  if (!val) {
    throw new Error(
      `[FidelUp] Propiedad "${key}" no configurada. ` +
      'Ve a Apps Script → Configuración del proyecto → Propiedades del script.'
    );
  }
  return val;
}

const CONFIG = {
  SHEET_ID:          props.getProperty('SHEET_ID') || '12VjraC0gjw9xgpGewKBpo-qpAvO447jETd-rKf1tOcw',
  LOOPY_API_KEY:     props.getProperty('LOOPY_API_KEY') || '',
  LOOPY_CAMPAIGN_ID: props.getProperty('LOOPY_CAMPAIGN_ID') || '',
  LOG_SHEET:         'debug_log',
  DASHBOARD_SHEET:   'Dashboard'
};

// ────────────────────────────────────────────────────────────
// SINGLETON SPREADSHEET
// ────────────────────────────────────────────────────────────
let _ss = null;
function getSpreadsheet() {
  if (!_ss) _ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  return _ss;
}

/**
 * Obtiene o crea la pestaña para un negocio + mecanismo.
 * Ej: getBusinessSheet('giovani', 'ruleta') → pestaña 'giovani_ruleta'
 */
function getBusinessSheet(negocioId, tipo) {
  const ss = getSpreadsheet();
  const name = `${negocioId}_${tipo}`;
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    Logger.log(`[FidelUp] Creata nuova pestaña: ${name}`);
  }
  return sheet;
}

// ────────────────────────────────────────────────────────────
// HELPERS GENERALES
// ────────────────────────────────────────────────────────────
function generateUUID() { return Utilities.getUuid(); }

function logError(action, error, user) {
  logToSheet({ action, status: 'ERROR', message: error.message, stack: error.stack, user: user || 'System' });
}

function logToSheet(logData) {
  try {
    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName(CONFIG.LOG_SHEET);
    if (!sheet) {
      sheet = ss.insertSheet(CONFIG.LOG_SHEET);
      sheet.appendRow(['Timestamp', 'User', 'Action', 'Status', 'Message', 'Stack']);
      sheet.getRange('A1:F1').setFontWeight('bold').setBackground('#1a1a2e').setFontColor('#D4AF37');
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([
      new Date().toLocaleString('it-IT'),
      logData.user || 'System',
      logData.action || 'Unknown',
      logData.status || 'INFO',
      logData.message || '',
      logData.stack || ''
    ]);
  } catch(e) { Logger.log('Log failed: ' + e.message); }
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// ────────────────────────────────────────────────────────────
// SETUP DE HOJA: CABECERAS + ESTILOS PROFESIONALES
// ────────────────────────────────────────────────────────────
function ensureHeaders(sheet, specificHeaders) {
  if (sheet.getLastRow() === 0) {
    const crmHeaders = ['ID_UUID', 'Creato', 'Modificato', 'Stato CRM', 'Note'];
    const all = [...specificHeaders, ...crmHeaders];
    sheet.appendRow(all);
    const r = sheet.getRange(1, 1, 1, all.length);
    r.setFontWeight('bold').setBackground('#1a1a2e').setFontColor('#D4AF37')
     .setHorizontalAlignment('center').setFrozenRows(1);
    sheet.setRowHeight(1, 40);
    if (!sheet.getFilter()) sheet.getRange(1, 1, sheet.getMaxRows(), all.length).createFilter();
    // Anchos de columna automáticos
    all.forEach((h, i) => {
      const low = h.toLowerCase();
      if (low.includes('uuid') || low.includes('id_')) sheet.setColumnWidth(i+1, 80).hideColumns(i+1);
      else if (low.includes('email')) sheet.setColumnWidth(i+1, 200);
      else if (low.includes('nome') || low.includes('cognome')) sheet.setColumnWidth(i+1, 130);
      else if (low.includes('codice')) sheet.setColumnWidth(i+1, 140);
      else if (low.includes('riscattato') || low.includes('stato')) sheet.setColumnWidth(i+1, 120);
      else sheet.setColumnWidth(i+1, 140);
    });
    return all;
  }
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
}

function insertRecord(sheet, specificHeaders, rowData, dropdownConfigs = []) {
  const all = ensureHeaders(sheet, specificHeaders);
  const uuid = generateUUID();
  const now = new Date().toLocaleString('it-IT');
  const full = [...rowData, uuid, now, now, 'Nuovo', ''];
  sheet.appendRow(full);
  const lastRow = sheet.getLastRow();
  // Estilos de fila
  sheet.getRange(lastRow, 1, 1, full.length)
       .setFontSize(11).setVerticalAlignment('middle')
       .setBorder(true,true,true,true,true,true, '#e0e0e0', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(lastRow, 38);
  // Dropdowns
  dropdownConfigs.forEach(({colIndex, options}) => {
    sheet.getRange(lastRow, colIndex)
         .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(options, true).build());
  });
  // Dropdown estado CRM (última columna - 1)
  const statoCol = full.length - 1;
  sheet.getRange(lastRow, statoCol)
       .setDataValidation(SpreadsheetApp.newDataValidation()
         .requireValueInList(['Nuovo','In Contatto','Convertito','Perso'], true).build());
  return lastRow;
}

// ────────────────────────────────────────────────────────────
// ANTI-DUPLICADOS (por negocio y mecanismo)
// ────────────────────────────────────────────────────────────
function isDuplicateEmail(negocioId, tipo, email) {
  if (!email) return false;
  const sheet = getSpreadsheet().getSheetByName(`${negocioId}_${tipo}`);
  if (!sheet || sheet.getLastRow() < 2) return false;
  return sheet.createTextFinder(email).matchEntireCell(true).findNext() !== null;
}

// ────────────────────────────────────────────────────────────
// ENDPOINTS — doGet (Dashboard por negocio)
// ────────────────────────────────────────────────────────────
function doGet(e) {
  const p = (e && e.parameter) || {};
  const action = p.action || '';
  const negocioId = (p.negocio || 'generic').toLowerCase().replace(/[^a-z0-9]/g, '');

  // Sin acción: ping de salud (usado por el botón de Test del panel admin)
  if (!action) {
    return ContentService.createTextOutput('✅ FidelUp CRM v4 Multi-Tenant — Online').setMimeType(ContentService.MimeType.TEXT);
  }

  try {
    // Verificar la clave del dashboard: busca primero por negocio, luego default
    const dashKey = props.getProperty(`DASHBOARD_KEY_${negocioId}`) || props.getProperty('DASHBOARD_KEY') || 'FIDELUP2024';

    switch (action) {
      case 'ping':
        return jsonResponse({ success: true, negocio: negocioId });

      case 'stats':
        if (p.key !== dashKey) return jsonResponse({ success: false, error: 'Accesso negato.' });
        return jsonResponse(getStats(negocioId));

      case 'clients':
        if (p.key !== dashKey) return jsonResponse({ success: false, error: 'Accesso negato.' });
        return jsonResponse(getClients(negocioId, parseInt(p.limit) || 30));

      case 'redeem':
        if (p.key !== dashKey) return jsonResponse({ success: false, error: 'Accesso negato.' });
        return jsonResponse(redeemCoupon(negocioId, p.code || ''));

      default:
        return jsonResponse({ success: false, error: 'Azione non riconosciuta.' });
    }
  } catch(err) {
    logError('doGet_' + action, err, negocioId);
    return jsonResponse({ success: false, error: err.message });
  }
}

// ────────────────────────────────────────────────────────────
// ENDPOINTS — doPost (Registro de clientes)
// ────────────────────────────────────────────────────────────
function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return jsonResponse({ success: false, error: 'Sistema ocupado. Riprova tra qualche secondo.' });
  }
  try {
    const data = JSON.parse(e.postData.contents);
    // negocio viene SIEMPRE del frontend (campo oculto inyectado por fidelup-shared.js)
    const negocioId = (data.negocio || 'generic').toLowerCase().replace(/[^a-z0-9]/g, '');
    const tipo = data.meccanismo || 'generic';

    if (tipo === 'cliente_di_fiducia')   writeClub(negocioId, data);
    else if (tipo === 'offerta_di_benvenuto') writeOfferta(negocioId, data);
    else if (tipo === 'ruleta_premios')  writeRuleta(negocioId, data);
    else {
      // Fallback: guarda todo en una pestaña genérica del negocio
      const sheet = getBusinessSheet(negocioId, 'generic');
      sheet.appendRow([new Date().toLocaleString('it-IT'), JSON.stringify(data)]);
    }

    updateDashboard();
    logToSheet({ action: `doPost:${tipo}`, status: 'SUCCESS', message: `negocio=${negocioId} email=${data.email}` });
    return jsonResponse({ success: true });

  } catch(err) {
    logError('doPost', err);
    return jsonResponse({ success: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

// ────────────────────────────────────────────────────────────
// MECANISMOS DE ESCRITURA (Multi-Tenant)
// ────────────────────────────────────────────────────────────
function writeClub(negocioId, data) {
  if (isDuplicateEmail(negocioId, 'club', data.email)) {
    throw new Error(`L'email ${data.email} è già registrata in questo club.`);
  }
  const headers = ['Timestamp','Nome','Cognome','Email','Telefono','Data Nascita','Numero Membro','Business'];
  const row = [
    new Date().toLocaleString('it-IT'),
    data.nome||'', data.cognome||'', data.email||'', data.telefono||'',
    data.data_nascita||'', data.numero_membro||'', negocioId
  ];
  insertRecord(getBusinessSheet(negocioId, 'club'), headers, row);
  const loopyUrl = enrollInLoopyLoyalty(data);
  sendConfirmationEmail({ tipo:'club', nome:data.nome, cognome:data.cognome, email:data.email, business:negocioId, numero_membro:data.numero_membro, loopyUrl });
}

function writeOfferta(negocioId, data) {
  if (isDuplicateEmail(negocioId, 'offerta', data.email)) {
    throw new Error(`L'email ${data.email} ha già richiesto l'offerta.`);
  }
  const headers = ['Timestamp','Nome','Cognome','Email','Telefono','Data Nascita','Premio','Codice','Riscattato','Business'];
  const row = [
    new Date().toLocaleString('it-IT'),
    data.nome||'', data.cognome||'', data.email||'', data.telefono||'',
    data.data_nascita||'', data.premio||'', data.codice||'', '❌ No', negocioId
  ];
  // Riscattato está en la columna 9 (índice 1-based)
  insertRecord(getBusinessSheet(negocioId, 'offerta'), headers, row, [{ colIndex: 9, options: ['❌ No','✅ Sì','⚠️ Scaduto'] }]);
  const loopyUrl = enrollInLoopyLoyalty(data);
  sendConfirmationEmail({ tipo:'offerta', nome:data.nome, cognome:data.cognome, email:data.email, business:negocioId, premio:data.premio, codice:data.codice, loopyUrl });
}

function writeRuleta(negocioId, data) {
  if (isDuplicateEmail(negocioId, 'ruleta', data.email)) {
    throw new Error(`L'email ${data.email} ha già giocato alla ruota.`);
  }
  const headers = ['Timestamp','Nome','Cognome','Data Nascita','Email','Telefono','Premio Vinto','Codice Coupon','Riscattato','Business'];
  const row = [
    new Date().toLocaleString('it-IT'),
    data.nome||'', data.cognome||'', data.data_nascita||'', data.email||'',
    data.telefono||'', data.premio||'', data.codice||'', '❌ No', negocioId
  ];
  // Riscattato está en columna 9
  insertRecord(getBusinessSheet(negocioId, 'ruleta'), headers, row, [{ colIndex: 9, options: ['❌ No','✅ Sì','⚠️ Scaduto'] }]);
  const loopyUrl = enrollInLoopyLoyalty(data);
  sendConfirmationEmail({ tipo:'ruleta', nome:data.nome, cognome:data.cognome, email:data.email, business:negocioId, premio:data.premio, codice:data.codice, loopyUrl });
}

// ────────────────────────────────────────────────────────────
// DASHBOARD (Stats + Clientes por negocio)
// ────────────────────────────────────────────────────────────
function getStats(negocioId) {
  const ss = getSpreadsheet();
  const today = new Date().toLocaleDateString('it-IT');
  let totalClients = 0, todayClients = 0, redeemed = 0, pending = 0;

  ['club', 'offerta', 'ruleta'].forEach(tipo => {
    const sheet = ss.getSheetByName(`${negocioId}_${tipo}`);
    if (!sheet || sheet.getLastRow() < 2) return;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const data = sheet.getRange(2, 1, sheet.getLastRow()-1, sheet.getLastColumn()).getValues();
    totalClients += data.length;
    data.forEach(row => { if (String(row[0]).includes(today)) todayClients++; });
    const rIdx = headers.findIndex(h => String(h).toLowerCase().includes('riscattato'));
    if (rIdx >= 0) data.forEach(row => { String(row[rIdx]).includes('✅') ? redeemed++ : pending++; });
  });

  return { success: true, stats: { totalClients, todayClients, redeemed, pending } };
}

function getClients(negocioId, limit) {
  const ss = getSpreadsheet();
  const clients = [];
  const sources = [
    { tipo: 'club',    label: 'Club' },
    { tipo: 'offerta', label: 'Offerta' },
    { tipo: 'ruleta',  label: 'Ruleta' }
  ];
  sources.forEach(src => {
    const sheet = ss.getSheetByName(`${negocioId}_${src.tipo}`);
    if (!sheet || sheet.getLastRow() < 2) return;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const data = sheet.getRange(2, 1, sheet.getLastRow()-1, sheet.getLastColumn()).getValues();
    const idx = col => headers.findIndex(h => String(h).toLowerCase().includes(col.toLowerCase()));
    data.forEach(row => {
      clients.push({
        timestamp:  String(row[0] || ''),
        nome:       row[idx('Nome')]       || '',
        cognome:    row[idx('Cognome')]    || '',
        email:      row[idx('Email')]      || '',
        tipo:       src.label,
        premio:     row[idx('Premio')]     || '',
        codice:     row[idx('Codice')]     || '',
        riscattato: row[idx('Riscattato')] || ''
      });
    });
  });
  clients.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return { success: true, clients: clients.slice(0, limit) };
}

function redeemCoupon(negocioId, code) {
  if (!code || code.length < 3) return { success: false, error: 'Codice troppo corto.' };
  const ss = getSpreadsheet();
  for (const tipo of ['offerta', 'ruleta']) {
    const sheet = ss.getSheetByName(`${negocioId}_${tipo}`);
    if (!sheet || sheet.getLastRow() < 2) continue;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const codeIdx = headers.findIndex(h => String(h).toLowerCase().includes('codice'));
    const riscIdx = headers.findIndex(h => String(h).toLowerCase().includes('riscattato'));
    if (codeIdx < 0 || riscIdx < 0) continue;
    const found = sheet.createTextFinder(code).matchEntireCell(true).findNext();
    if (found && found.getColumn() === codeIdx + 1) {
      const row = found.getRow();
      if (String(sheet.getRange(row, riscIdx+1).getValue()).includes('✅')) {
        return { success: false, error: 'Questo premio è già stato riscattato.', alreadyRedeemed: true };
      }
      sheet.getRange(row, riscIdx+1).setValue('✅ Sì');
      const nomeIdx = headers.findIndex(h => h === 'Nome');
      const premioIdx = headers.findIndex(h => String(h).toLowerCase().includes('premio'));
      const nome  = nomeIdx  >= 0 ? sheet.getRange(row, nomeIdx+1).getValue()  : '';
      const premio = premioIdx >= 0 ? sheet.getRange(row, premioIdx+1).getValue() : '';
      return { success: true, message: `Premio riscattato per ${nome}!`, cliente: nome, premio };
    }
  }
  return { success: false, error: 'Codice non trovato nel sistema.' };
}

// ────────────────────────────────────────────────────────────
// DASHBOARD GLOBAL (KPIs de todos los negocios)
// ────────────────────────────────────────────────────────────
function updateDashboard() {
  try {
    const ss = getSpreadsheet();
    let dash = ss.getSheetByName(CONFIG.DASHBOARD_SHEET);
    if (!dash) {
      dash = ss.insertSheet(CONFIG.DASHBOARD_SHEET, 0);
      dash.setHiddenGridlines(true);
    }

    // Recoger todos los negocioIds únicos a partir de las pestañas existentes
    const sheetNames = ss.getSheets().map(s => s.getName());
    const negocioIds = [...new Set(
      sheetNames
        .filter(n => /^[a-z0-9]+_(club|offerta|ruleta)$/.test(n))
        .map(n => n.split('_')[0])
    )];

    // Cabecera
    dash.clearContents();
    dash.getRange('A1:E1').merge().setValue('FIDELUP — MASTER DASHBOARD')
        .setFontSize(16).setFontWeight('bold').setBackground('#1a1a2e')
        .setFontColor('#D4AF37').setHorizontalAlignment('center');
    dash.setRowHeight(1, 55);
    dash.setColumnWidth(1, 160);
    dash.setColumnWidth(2, 100);
    dash.setColumnWidth(3, 100);
    dash.setColumnWidth(4, 100);
    dash.setColumnWidth(5, 180);

    dash.getRange(2, 1, 1, 5).setValues([['Negocio', 'Club', 'Offerta', 'Ruleta', 'Aggiornato']])
        .setFontWeight('bold').setBackground('#D4AF37').setFontColor('#1a1a2e');

    const now = new Date().toLocaleString('it-IT');
    const rows = negocioIds.map(id => {
      const count = tipo => {
        const s = ss.getSheetByName(`${id}_${tipo}`);
        return s ? Math.max(0, s.getLastRow() - 1) : 0;
      };
      return [id, count('club'), count('offerta'), count('ruleta'), now];
    });

    if (rows.length > 0) {
      dash.getRange(3, 1, rows.length, 5).setValues(rows)
          .setVerticalAlignment('middle').setHorizontalAlignment('center');
    }
  } catch(e) { Logger.log('Dashboard error: ' + e.message); }
}

// ────────────────────────────────────────────────────────────
// MENU (Google Sheets UI)
// ────────────────────────────────────────────────────────────
function onOpen() {
  SpreadsheetApp.getUi().createMenu('⭐ FidelUp CRM')
    .addItem('📊 Aggiorna Dashboard Globale', 'updateDashboard')
    .addToUi();
}

// ────────────────────────────────────────────────────────────
// EMAILS
// ────────────────────────────────────────────────────────────
function sendConfirmationEmail(d) {
  if (!d.email) return;
  let subject, body;
  const walletBtn = d.loopyUrl
    ? `<div style="margin:16px 0;"><a href="${d.loopyUrl}" style="background:#D4AF37;color:#1a1a2e;padding:12px 24px;border-radius:8px;font-weight:bold;text-decoration:none;">📱 Aggiungi al Wallet</a></div>`
    : '';

  if (d.tipo === 'ruleta' || d.tipo === 'offerta') {
    subject = `🎁 Il tuo premio da ${d.business}!`;
    body = `<div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;background:#1a1a2e;border-radius:16px;padding:32px;color:white;text-align:center;">
  <h1 style="color:#D4AF37;">🎉 Complimenti, ${d.nome}!</h1>
  <p>Hai vinto un premio da <strong>${d.business}</strong>:</p>
  <div style="background:#D4AF37;color:#1a1a2e;border-radius:12px;padding:16px;font-size:22px;font-weight:bold;margin:16px 0;">🏆 ${d.premio}</div>
  <p>Il tuo codice unico:</p>
  <div style="background:#fff;color:#1a1a2e;border-radius:8px;padding:12px;font-size:28px;font-weight:bold;letter-spacing:4px;">${d.codice}</div>
  ${walletBtn}
  <p style="margin-top:24px;font-size:13px;opacity:0.7;">Mostra questa email al titolare per ritirare il tuo premio.</p>
</div>`;
  } else if (d.tipo === 'club') {
    subject = `⭐ Benvenuto nel club di ${d.business}!`;
    body = `<div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;background:#1a1a2e;border-radius:16px;padding:32px;color:white;text-align:center;">
  <h1 style="color:#D4AF37;">⭐ Benvenuto, ${d.nome}!</h1>
  <p>Sei registrato come <strong>Cliente di Fiducia</strong> da ${d.business}.</p>
  <div style="background:#D4AF37;color:#1a1a2e;border-radius:12px;padding:16px;font-size:20px;font-weight:bold;margin:16px 0;">Membro: ${d.numero_membro}</div>
  ${walletBtn}
  <p style="font-size:13px;opacity:0.7;">Presenta questa email alla tua prossima visita per usufruire dei tuoi benefici.</p>
</div>`;
  }

  let retries = 3;
  while (retries > 0) {
    try {
      MailApp.sendEmail({ to: d.email, subject, htmlBody: body });
      logToSheet({ action: 'Email', message: `✅ Inviato a: ${d.email}`, user: d.email });
      break;
    } catch(err) {
      retries--;
      if (retries === 0) logError('Email_Failure', err, d.email);
      else Utilities.sleep(2000);
    }
  }
}

// ────────────────────────────────────────────────────────────
// LOOPY LOYALTY
// ────────────────────────────────────────────────────────────
function enrollInLoopyLoyalty(data) {
  if (!data.email || !CONFIG.LOOPY_API_KEY || !CONFIG.LOOPY_CAMPAIGN_ID) return null;
  const payload = {
    customerData: {
      'Name': `${data.nome || ''} ${data.cognome || ''}`.trim() || 'Cliente FidelUp',
      'Email address': data.email,
      'Contact Number': data.telefono || ''
    }
  };
  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: CONFIG.LOOPY_API_KEY },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  const url = `https://api.loopyloyalty.com/v1/enrol/${CONFIG.LOOPY_CAMPAIGN_ID}`;
  let retries = 3;
  while (retries > 0) {
    try {
      const res = UrlFetchApp.fetch(url, options);
      const code = res.getResponseCode();
      if (code === 200 || code === 201) {
        try {
          const p = JSON.parse(res.getContentText());
          return p.url || p.passUrl || (p.id ? `https://loopyloyalty.com/p/${p.id}` : null);
        } catch(e) { return null; }
      }
      retries--;
      if (retries > 0) Utilities.sleep(2000);
    } catch(err) {
      retries--;
      if (retries === 0) logError('Loopy_Exception', err, data.email);
      else Utilities.sleep(2000);
    }
  }
  return null;
}

// ────────────────────────────────────────────────────────────
// UTILITÀ: Pre-crea le schede per un negocio
// Esegui questa funzione una volta dal menu Run di Apps Script
// dopo aver creato un nuovo negocio nel pannello admin.
// ────────────────────────────────────────────────────────────
function initBusinessSheets() {
  // ← Lista dei negozioId da inizializzare
  const negocios = ['pepejesi'];

  const ruletaHeaders  = ['Timestamp','Nome','Cognome','Email','Telefono','Premio','Codice Coupon','Business'];
  const offertaHeaders = ['Timestamp','Nome','Cognome','Email','Telefono','Codice Regalo','Business'];
  const clubHeaders    = ['Timestamp','Nome','Cognome','Email','Telefono','Data Nascita','Numero Membro','Business'];

  negocios.forEach(id => {
    // Ruleta
    const sr = getBusinessSheet(id, 'ruleta');
    ensureHeaders(sr, ruletaHeaders);

    // Offerta
    const so = getBusinessSheet(id, 'offerta');
    ensureHeaders(so, offertaHeaders);

    // Club
    const sc = getBusinessSheet(id, 'club');
    ensureHeaders(sc, clubHeaders);

    Logger.log(`[FidelUp] Schede inizializzate per: ${id}`);
  });

  SpreadsheetApp.flush();
  Logger.log('[FidelUp] initBusinessSheets completato.');
}
