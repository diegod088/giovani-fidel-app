/**
 * ============================================================
 * FIDELUP — CRM Google Apps Script
 * Gestisce l'ingresso dei dati e formatta il foglio come un CRM
 * ============================================================
 */

// ────────────────────────────────────────────────────────────
// CONFIGURAZIONE GLOBALE (Config)
// ────────────────────────────────────────────────────────────
// ⚠️  CREDENCIALES — Configurar EXCLUSIVAMENTE vía PropertiesService.
//     Instrucciones: Apps Script → Configuración del proyecto → Propiedades del script.
//     NO añadir valores reales aquí: este archivo está versionado en un repo público.
//
//     Propiedades requeridas:
//       SHEET_ID          → ID de la hoja de cálculo de Google Sheets
//       LOOPY_API_KEY     → Clave de API de Loopy Loyalty
//       LOOPY_CAMPAIGN_ID → ID de la campaña de Loopy Loyalty (opcional si no usas Loopy)

const props = PropertiesService.getScriptProperties();

/**
 * Obtiene una propiedad obligatoria. Lanza un error descriptivo si no está definida,
 * en vez de usar silenciosamente un valor hardcodeado inseguro.
 * @param {string} key
 * @returns {string}
 */
function requireProp(key) {
  const val = props.getProperty(key);
  if (!val) {
    throw new Error(
      `[FidelUp] Propiedad de script "${key}" no configurada. ` +
      'Ve a Apps Script → Configuración del proyecto → Propiedades del script y añade la clave.'
    );
  }
  return val;
}

const CONFIG = {
  // Obligatorias — deben estar definidas en PropertiesService antes de desplegar
  SHEET_ID:          requireProp('SHEET_ID'),
  LOOPY_API_KEY:     requireProp('LOOPY_API_KEY'),
  // Opcional: sólo necesaria si se usa Loopy Loyalty
  LOOPY_CAMPAIGN_ID: props.getProperty('LOOPY_CAMPAIGN_ID') || '',
  SHEETS: {
    CLUB: 'ClienteDiFiducia',
    OFFERTA: 'OffertaBenvenuto',
    RULETA: 'RuletaPremios',
    LOG: 'Debug_Log',
    DASHBOARD: 'Dashboard'
  },
  DASHBOARD_AUTH: {
    BUSINESS_KEY: props.getProperty('DASHBOARD_KEY') || 'FIDELUP2024',
    BUSINESS_NAME: 'FidelUp Business'
  }
};

// ────────────────────────────────────────────────────────────
// SINGLETON PATTERN: SPREADSHEET INSTANCE
// ────────────────────────────────────────────────────────────
/** 
 * Mantiene la instancia del Spreadsheet para evitar abrirlo múltiples veces.
 * @type {GoogleAppsScript.Spreadsheet.Spreadsheet} 
 */
let globalSpreadsheet = null;

/**
 * Obtiene la instancia activa del Spreadsheet centralizando llamadas.
 * @returns {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function getSpreadsheet() {
  if (!globalSpreadsheet) {
    globalSpreadsheet = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  }
  return globalSpreadsheet;
}

// ────────────────────────────────────────────────────────────
// UTILIDADES (Helpers, Validaciones, Búsquedas)
// ────────────────────────────────────────────────────────────
/**
 * Genera un UUID v4 para identificación única en el CRM.
 * @returns {string} UUID
 */
function generateUUID() {
  return Utilities.getUuid();
}

/**
 * Loguea de forma robusta los errores capturando el stacktrace.
 */
function logError(action, error, user = 'System') {
  logToSheet({
    action: action,
    status: 'ERROR',
    message: error.message,
    stack: error.stack,
    user: user
  });
}

/**
 * Escribe logs en la hoja Debug_Log. Crea la hoja si no existe.
 */
function logToSheet(logData) {
  try {
    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName(CONFIG.SHEETS.LOG);
    if (!sheet) {
      sheet = ss.insertSheet(CONFIG.SHEETS.LOG);
      sheet.appendRow(['Timestamp', 'User', 'Action', 'Status', 'Message', 'Duration(ms)', 'Stack Trace']);
      sheet.getRange("A1:G1").setFontWeight("bold").setBackground("#1a1a2e").setFontColor("#D4AF37");
      sheet.setFrozenRows(1);
      sheet.setColumnWidth(5, 300);
      sheet.setColumnWidth(7, 400);
    }
    
    const timestamp = new Date().toLocaleString('it-IT');
    sheet.appendRow([
      timestamp,
      logData.user || 'System',
      logData.action || 'Unknown',
      logData.status || 'INFO',
      logData.message || (typeof logData === 'string' ? logData : ''),
      logData.duration || 0,
      logData.stack || ''
    ]);
  } catch(e) {
    Logger.log("Failed to write to log sheet: " + e.message);
  }
}

// ────────────────────────────────────────────────────────────
// MENÚ PROFESIONAL Y TRIGGERS UI
// ────────────────────────────────────────────────────────────
/**
 * Se ejecuta automáticamente cuando un usuario abre la hoja de cálculo.
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('⭐ FidelUp CRM')
      .addItem('📊 Actualizar Dashboard', 'updateDashboard')
      .addSeparator()
      .addItem('🔧 Configurar Hojas Base', 'setupInitialSheets')
      .addToUi();
}

/**
 * Configura la estructura base del CRM si es la primera vez.
 */
function setupInitialSheets() {
  const ss = getSpreadsheet();
  Object.values(CONFIG.SHEETS).forEach(name => {
    if (!ss.getSheetByName(name)) ss.insertSheet(name);
  });
  updateDashboard();
  SpreadsheetApp.getUi().alert('✅ Estructura base configurada exitosamente.');
}

// ────────────────────────────────────────────────────────────
// ENDPOINTS DE LA API WEBHOOK
// ────────────────────────────────────────────────────────────
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || '';
  if (!action) {
    return ContentService.createTextOutput('✅ FidelUp CRM v3 — Dashboard Ready').setMimeType(ContentService.MimeType.TEXT);
  }
  // La validación de seguridad (dashboardKey) se realiza ahora
  // de forma descentralizada en el frontend (dashboard.html)
  // por negocio.
  try {
    switch(action) {
      case 'login':
        return jsonResponse({ success: true, business: CONFIG.DASHBOARD_AUTH.BUSINESS_NAME });
      case 'stats':
        if (e.parameter.key !== CONFIG.DASHBOARD_AUTH.BUSINESS_KEY) return jsonResponse({ success: false, error: 'Accesso negato.' });
        return jsonResponse(getDashboardStats());
      case 'clients':
        if (e.parameter.key !== CONFIG.DASHBOARD_AUTH.BUSINESS_KEY) return jsonResponse({ success: false, error: 'Accesso negato.' });
        return jsonResponse(getDashboardClients(parseInt(e.parameter.limit) || 30));
      case 'redeem':
        if (e.parameter.key !== CONFIG.DASHBOARD_AUTH.BUSINESS_KEY) return jsonResponse({ success: false, error: 'Accesso negato.' });
        return jsonResponse(redeemCoupon(e.parameter.code || ''));
      default:
        return jsonResponse({ success: false, error: 'Azione non riconosciuta.' });
    }
  } catch(err) {
    logError('Dashboard_' + action, err);
    return jsonResponse({ success: false, error: err.message });
  }
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function getDashboardStats() {
  const ss = getSpreadsheet();
  const today = new Date().toLocaleDateString('it-IT');
  let totalClients = 0, todayClients = 0, redeemed = 0, pending = 0;

  [CONFIG.SHEETS.CLUB, CONFIG.SHEETS.OFFERTA, CONFIG.SHEETS.RULETA].forEach(name => {
    const sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() <= 1) return;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
    totalClients += data.length;
    data.forEach(row => { if (String(row[0]).includes(today)) todayClients++; });
    const riscIdx = headers.findIndex(h => String(h).toLowerCase().includes('riscattato'));
    if (riscIdx >= 0) {
      data.forEach(row => { String(row[riscIdx]).includes('✅') ? redeemed++ : pending++; });
    }
  });
  return { success: true, stats: { totalClients, todayClients, redeemed, pending } };
}

function getDashboardClients(limit) {
  const ss = getSpreadsheet();
  const clients = [];
  const sources = [
    { name: CONFIG.SHEETS.CLUB, tipo: 'Club' },
    { name: CONFIG.SHEETS.OFFERTA, tipo: 'Offerta' },
    { name: CONFIG.SHEETS.RULETA, tipo: 'Ruleta' }
  ];
  sources.forEach(src => {
    const sheet = ss.getSheetByName(src.name);
    if (!sheet || sheet.getLastRow() <= 1) return;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
    const idx = (col) => headers.findIndex(h => String(h).toLowerCase().includes(col.toLowerCase()));
    data.forEach(row => {
      clients.push({
        timestamp: String(row[0] || ''),
        nome: row[idx('Nome') >= 0 ? idx('Nome') : 1] || '',
        cognome: row[idx('Cognome') >= 0 ? idx('Cognome') : 2] || '',
        email: row[idx('Email') >= 0 ? idx('Email') : 3] || '',
        tipo: src.tipo,
        premio: row[idx('Premio') >= 0 ? idx('Premio') : -1] || '',
        codice: row[idx('Codice') >= 0 ? idx('Codice') : -1] || row[idx('coupon') >= 0 ? idx('coupon') : -1] || '',
        riscattato: row[idx('Riscattato') >= 0 ? idx('Riscattato') : -1] || ''
      });
    });
  });
  clients.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return { success: true, clients: clients.slice(0, limit) };
}

function redeemCoupon(code) {
  if (!code || code.length < 3) return { success: false, error: 'Codice troppo corto.' };
  const ss = getSpreadsheet();
  const sheetsToSearch = [CONFIG.SHEETS.OFFERTA, CONFIG.SHEETS.RULETA];
  for (const sheetName of sheetsToSearch) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() <= 1) continue;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const codeIdx = headers.findIndex(h => String(h).toLowerCase().includes('codice'));
    const riscIdx = headers.findIndex(h => String(h).toLowerCase().includes('riscattato'));
    if (codeIdx < 0 || riscIdx < 0) continue;
    const found = sheet.createTextFinder(code).matchEntireCell(true).findNext();
    if (found && found.getColumn() === codeIdx + 1) {
      const row = found.getRow();
      const current = String(sheet.getRange(row, riscIdx + 1).getValue());
      if (current.includes('✅')) return { success: false, error: 'Questo premio è già stato riscattato.', alreadyRedeemed: true };
      sheet.getRange(row, riscIdx + 1).setValue('✅ Sì');
      const nomeIdx = headers.findIndex(h => h === 'Nome');
      const premioIdx = headers.findIndex(h => String(h).toLowerCase().includes('premio'));
      const nome = nomeIdx >= 0 ? sheet.getRange(row, nomeIdx + 1).getValue() : '';
      const premio = premioIdx >= 0 ? sheet.getRange(row, premioIdx + 1).getValue() : '';
      const modIdx = headers.findIndex(h => String(h).toLowerCase().includes('ultima modifica'));
      if (modIdx >= 0) sheet.getRange(row, modIdx + 1).setValue(new Date().toLocaleString('it-IT'));
      return { success: true, message: `Premio riscattato per ${nome}!`, cliente: nome, premio: premio };
    }
  }
  return { success: false, error: 'Codice non trovato nel sistema.' };
}

function doPost(e) {
  // USO DE LOCKSERVICE para evitar Condiciones de Carrera
  const lock = LockService.getScriptLock();
  const success = lock.tryLock(10000); // 10s timeout
  
  if (!success) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Sistema ocupado o en alta demanda. Intenta de nuevo.' })).setMimeType(ContentService.MimeType.JSON);
  }
  
  const startTime = Date.now();
  let actionName = 'Unknown Webhook';
  
  try {
    const data = JSON.parse(e.postData.contents);
    actionName = data.meccanismo || 'generic';
    
    // SANITIZACIÓN BÁSICA DE ENTRADAS
    Object.keys(data).forEach(key => {
      if (typeof data[key] === 'string') {
        data[key] = data[key].trim();
      }
    });

    // ROUTING
    if (actionName === 'cliente_di_fiducia') writeClub(data);
    else if (actionName === 'offerta_di_benvenuto') writeOfferta(data);
    else if (actionName === 'ruleta_premios') writeRuleta(data);
    else writeGeneric(data);

    logToSheet({ 
      action: `doPost: ${actionName}`, 
      status: 'SUCCESS', 
      message: 'Webhook procesado correctamente.', 
      duration: Date.now() - startTime 
    });
    
    // Auto-actualizar dashboard asincronamente
    updateDashboard(); 
    
    return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    logError(`doPost: ${actionName}`, err);
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.message })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

// ────────────────────────────────────────────────────────────
// CRM CORE - ARQUITECTURA DE DATOS
// ────────────────────────────────────────────────────────────
/**
 * @returns {Array<string>} Nombres de columnas obligatorias de gestión del CRM
 */
function getStandardCRMHeaders() {
  return ['ID Interno (UUID)', 'Data Creazione', 'Ultima Modifica', 'Operatore', 'Stato CRM', 'Note', 'Tags', 'Storico'];
}

/**
 * Da formato profesional al CRM, congela paneles y activa filtros
 */
function setupProfessionalSheet(sheet, specificHeaders) {
  if (sheet.getLastRow() === 0) {
    const allHeaders = [...specificHeaders, ...getStandardCRMHeaders()];
    sheet.appendRow(allHeaders);
    
    const numCols = allHeaders.length;
    const headerRange = sheet.getRange(1, 1, 1, numCols);
    
    // Stile Intestazione Premium
    headerRange
      .setFontWeight('bold')
      .setFontFamily('Montserrat')
      .setBackground('#1a1a2e')
      .setFontColor('#D4AF37')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setBorder(true, true, true, true, true, true, '#D4AF37', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
      
    // Congelar fila 1 y columnas 1-3 (hasta Cognome)
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(3);
    sheet.setRowHeight(1, 45);
    
    // Auto-filtros
    if (sheet.getFilter() == null) {
      sheet.getRange(1, 1, sheet.getMaxRows(), numCols).createFilter();
    }
    
    // Formattazione larghezza colonne inteligente por nombre
    allHeaders.forEach((colName, index) => {
      const i = index + 1;
      const lower = colName.toLowerCase();
      if (lower.includes('uuid') || lower.includes('id interno')) { sheet.setColumnWidth(i, 80); sheet.hideColumns(i); }
      else if (lower.includes('timestamp') || lower.includes('creazione') || lower.includes('modifica')) sheet.setColumnWidth(i, 140);
      else if (lower.includes('nome') || lower.includes('cognome')) sheet.setColumnWidth(i, 130);
      else if (lower.includes('email')) sheet.setColumnWidth(i, 200);
      else if (lower.includes('telefono')) sheet.setColumnWidth(i, 120);
      else if (lower.includes('premio') || lower.includes('business')) sheet.setColumnWidth(i, 180);
      else if (lower.includes('codice')) sheet.setColumnWidth(i, 130);
      else if (lower.includes('riscattato') || lower.includes('stato')) sheet.setColumnWidth(i, 120);
      else if (lower.includes('note') || lower.includes('storico')) sheet.setColumnWidth(i, 250);
      else sheet.setColumnWidth(i, 140);
    });
    
    return allHeaders;
  }
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
}

/**
 * Helper: Formatta la singola riga appena inserita y sanitiza visualmente los datos
 */
function styleNewRow(sheet, rowIndex, numCols) {
  const rowRange = sheet.getRange(rowIndex, 1, 1, numCols);
  rowRange
    .setFontFamily('Inter')
    .setFontSize(11)
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e0e0e0', SpreadsheetApp.BorderStyle.SOLID);
  
  // Wrap de texto para notas largas
  rowRange.setWrap(true);
  sheet.setRowHeight(rowIndex, 42);

  // Alinear celdas y formatear texto estéticamente
  const headers = sheet.getRange(1, 1, 1, numCols).getValues()[0];
  headers.forEach((header, index) => {
    const i = index + 1;
    const lower = header.toLowerCase();
    const cell = sheet.getRange(rowIndex, i);
    
    // Capitalizar Nombres
    if (lower === 'nome' || lower === 'cognome') {
      const val = cell.getValue();
      if (typeof val === 'string' && val.trim().length > 0) {
        cell.setValue(val.charAt(0).toUpperCase() + val.slice(1).toLowerCase());
      }
      cell.setFontWeight('bold');
    }
    // Formato Emails
    else if (lower.includes('email')) {
      const val = cell.getValue();
      if (typeof val === 'string') cell.setValue(val.toLowerCase());
      cell.setFontColor('#0b5394');
    }
    // Formato Códigos
    else if (lower.includes('codice')) {
      cell.setFontFamily('Courier New').setFontWeight('bold').setHorizontalAlignment('center');
      cell.setBackground('#f3f3f3');
    } 
    // Alineación central para métricas
    else if (lower.includes('timestamp') || lower.includes('data') || lower.includes('telefono')) {
      cell.setHorizontalAlignment('center');
    } 
    else {
      cell.setHorizontalAlignment('left');
    }
  });
}

/**
 * Helper: Crea un Menu a tendina (Dropdown) in una cella
 */
function addDropdownToCell(sheet, rowIndex, colIndex, options) {
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(options, true).build();
  sheet.getRange(rowIndex, colIndex)
    .setDataValidation(rule)
    .setHorizontalAlignment('center')
    .setFontSize(11);
}

/**
 * Búsqueda ultra-rápida (TextFinder) para evitar duplicados masivos sin consumir memoria RAM
 */
function checkDuplicateEmail(sheetName, email) {
  if (!email) return false;
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return false;
  
  // Match exacto en toda la hoja para ese email
  const found = sheet.createTextFinder(email).matchEntireCell(true).findNext();
  return found !== null;
}

/**
 * Factory pattern: Centraliza la inserción de datos garantizando que cada registro 
 * tenga UUID, fechas, operador y metadatos de CRM.
 */
function insertCRMRecord(sheetName, specificHeaders, recordDataArray, dropdownConfigs = []) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  
  setupProfessionalSheet(sheet, specificHeaders);
  
  const uuid = generateUUID();
  const timestamp = new Date().toLocaleString('it-IT');
  
  // Standard CRM Data
  const crmData = [
    uuid, 
    timestamp, // Creación
    timestamp, // Modificación
    'Webhook API', // Operador
    'Nuovo', // Estado
    '', // Notas
    '', // Tags
    `[${timestamp}] Creato da Webhook` // Historial
  ];
  
  const fullRow = [...recordDataArray, ...crmData];
  
  // Operación Batch: Insertar fila entera
  sheet.appendRow(fullRow);
  
  const lastRow = sheet.getLastRow();
  const numCols = fullRow.length;
  
  styleNewRow(sheet, lastRow, numCols);
  
  // Aplicar dropdowns dinámicamente (Riscattato, etc)
  dropdownConfigs.forEach(conf => {
    addDropdownToCell(sheet, lastRow, conf.colIndex, conf.options);
  });
  
  // Aplicar dropdown automático de Estado CRM (posición 5 relativa al bloque CRM)
  const statoColIndex = specificHeaders.length + 5; 
  addDropdownToCell(sheet, lastRow, statoColIndex, ['Nuovo', 'In Contatto', 'Convertito', 'Perso']);
  
  return lastRow;
}

// ────────────────────────────────────────────────────────────
// MECANISMOS DE FIDELIZACIÓN (Lógica de Negocio)
// ────────────────────────────────────────────────────────────

function writeClub(data) {
  // Validación anti-abuso de duplicados en backend
  if (checkDuplicateEmail(CONFIG.SHEETS.CLUB, data.email)) {
    throw new Error(`L'email ${data.email} è già registrata in questo club.`);
  }

  const specificHeaders = ['Timestamp', 'Nome', 'Cognome', 'Email', 'Telefono', 'Data Nascita', 'Numero Membro', 'Zapier_Status', 'Business'];
  
  const recordData = [
    new Date().toLocaleString('it-IT'),
    data.nome || '', data.cognome || '', data.email || '', data.telefono || '', 
    data.data_nascita || '', data.numero_membro || '', data.zapier_status || 'Sconosciuto', data.business || ''
  ];
  
  insertCRMRecord(CONFIG.SHEETS.CLUB, specificHeaders, recordData);

  // Generamos la tarjeta ANTES de enviar el email
  const loopyUrl = enrollInLoopyLoyalty(data);

  sendConfirmationEmail({
    tipo: 'club',
    nome: data.nome, cognome: data.cognome, email: data.email, business: data.business, numero_membro: data.numero_membro,
    loopyUrl: loopyUrl
  });
}

function writeOfferta(data) {
  // Validación anti-abuso
  if (checkDuplicateEmail(CONFIG.SHEETS.OFFERTA, data.email)) {
    throw new Error(`L'email ${data.email} ha già richiesto l'offerta.`);
  }

  const specificHeaders = ['Timestamp', 'Nome', 'Cognome', 'Email', 'Telefono', 'Data Nascita', 'Premio', 'Codice', 'Riscattato', 'Zapier_Status', 'Business'];
  
  const recordData = [
    new Date().toLocaleString('it-IT'),
    data.nome || '', data.cognome || '', data.email || '', data.telefono || '', 
    data.data_nascita || '', data.premio || '', data.codice || '', '❌ No', data.zapier_status || 'Sconosciuto', data.business || ''
  ];
  
  insertCRMRecord(CONFIG.SHEETS.OFFERTA, specificHeaders, recordData, [
    { colIndex: 9, options: ['❌ No', '✅ Sì', '⚠️ Scaduto'] } 
  ]);

  // Generamos la tarjeta ANTES de enviar el email
  const loopyUrl = enrollInLoopyLoyalty(data);

  sendConfirmationEmail({
    tipo: 'offerta',
    nome: data.nome, cognome: data.cognome, email: data.email, business: data.business, premio: data.premio, codice: data.codice,
    loopyUrl: loopyUrl
  });
}

function writeRuleta(data) {
  // Validación anti-abuso
  if (checkDuplicateEmail(CONFIG.SHEETS.RULETA, data.email)) {
    throw new Error(`L'email ${data.email} ha già giocato alla ruota.`);
  }

  const specificHeaders = ['Timestamp', 'Nome', 'Cognome', 'Data Nascita', 'Email', 'Telefono', 'Premio Vinto', 'Codice Coupon', 'Riscattato', 'Zapier_Status', 'Business'];
  
  const recordData = [
    new Date().toLocaleString('it-IT'),
    data.nome || '', data.cognome || '', data.data_nascita || '', data.email || '', 
    data.telefono || '', data.premio || '', data.codice || '', '❌ No', data.zapier_status || 'Sconosciuto', data.business || ''
  ];
  
  insertCRMRecord(CONFIG.SHEETS.RULETA, specificHeaders, recordData, [
    { colIndex: 9, options: ['❌ No', '✅ Sì', '⚠️ Scaduto'] } 
  ]);

  // Generamos la tarjeta ANTES de enviar el email
  const loopyUrl = enrollInLoopyLoyalty(data);

  sendConfirmationEmail({
    tipo: 'ruleta',
    nome: data.nome, cognome: data.cognome, email: data.email, business: data.business, premio: data.premio, codice: data.codice,
    loopyUrl: loopyUrl
  });
}

// Fallback generico
function writeGeneric(data) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheets()[0];
  sheet.appendRow([new Date().toLocaleString('it-IT'), JSON.stringify(data)]);
}

// ────────────────────────────────────────────────────────────
// DASHBOARD (Generación y KPIs Automáticos)
// ────────────────────────────────────────────────────────────
/**
 * Crea o actualiza una hoja Dashboard con los principales KPIs
 */
function updateDashboard() {
  try {
    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName(CONFIG.SHEETS.DASHBOARD);
    
    if (!sheet) {
      sheet = ss.insertSheet(CONFIG.SHEETS.DASHBOARD, 0);
      sheet.getRange("A1:D1").merge().setValue("FIDELUP - DASHBOARD CRM")
           .setFontSize(16).setFontWeight("bold").setBackground("#1a1a2e").setFontColor("#D4AF37")
           .setHorizontalAlignment("center").setVerticalAlignment("middle");
      sheet.setRowHeight(1, 60);
      sheet.setColumnWidth(1, 250);
      sheet.setColumnWidth(2, 150);
      sheet.setColumnWidth(3, 50);
      sheet.setColumnWidth(4, 200);
      // Ocultar gridlines
      sheet.setHiddenGridlines(true);
    }
    
    const timestamp = new Date().toLocaleString('it-IT');
    
    // Uso de Fórmulas Nativas de Google Sheets en lugar de bucles JS
    // Esto garantiza un rendimiento instantáneo sin importar si hay 100 o 100.000 registros
    const c1 = CONFIG.SHEETS.CLUB;
    const o1 = CONFIG.SHEETS.OFFERTA;
    const r1 = CONFIG.SHEETS.RULETA;

    const data = [
      ["METRICAS PRINCIPALES", "VALOR", "", "INFO"],
      ["Clienti Totali", `=COUNTA('${c1}'!A2:A)+COUNTA('${o1}'!A2:A)+COUNTA('${r1}'!A2:A)`, "", `Ultimo aggiornamento: ${timestamp}`],
      ["Clienti di Fiducia (Club)", `=COUNTA('${c1}'!A2:A)`, "", ""],
      ["Offerte di Benvenuto", `=COUNTA('${o1}'!A2:A)`, "", "Totali premi riscattati:"],
      ["Premi Ruota della Fortuna", `=COUNTA('${r1}'!A2:A)`, "", `=COUNTIF('${o1}'!I2:I, "✅ Sì") + COUNTIF('${r1}'!I2:I, "✅ Sì")`]
    ];
    
    const range = sheet.getRange(3, 1, data.length, 4);
    range.setValues(data);
    
    // Estilos del cuadro de datos
    range.setVerticalAlignment("middle").setFontFamily('Inter');
    sheet.getRange(3, 1, 1, 4).setFontWeight("bold").setBackground("#D4AF37").setFontColor("#1a1a2e");
    
  } catch (err) {
    Logger.log("Error updating dashboard: " + err.message);
  }
}

// ────────────────────────────────────────────────────────────
// COMUNICACIONES Y EXTERNOS (Emails / Loopy)
// ────────────────────────────────────────────────────────────

/**
 * Envia email nativo con manejo de reintentos (Resilience)
 */
function sendConfirmationEmail(d) {
  if (!d.email) return;

  let subject, body;
  
  let walletButtonHTML = '';

  if (d.tipo === 'ruleta' || d.tipo === 'offerta') {
    subject = `🎁 Il tuo premio da ${d.business}!`;
    body = `<div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;background:#1a1a2e;border-radius:16px;padding:32px;color:white;text-align:center;">
  <h1 style="color:#D4AF37;">🎉 Complimenti, ${d.nome}!</h1>
  <p style="font-size:16px;">Hai vinto un premio da <strong>${d.business}</strong>:</p>
  <div style="background:#D4AF37;color:#1a1a2e;border-radius:12px;padding:16px;font-size:22px;font-weight:bold;margin:16px 0;">
    🏆 ${d.premio}
  </div>
  <p>Il tuo codice unico:</p>
  <div style="background:#fff;color:#1a1a2e;border-radius:8px;padding:12px;font-size:28px;font-weight:bold;letter-spacing:4px;">
    ${d.codice}
  </div>
  ${walletButtonHTML}
  <p style="margin-top:24px;font-size:13px;opacity:0.7;">Mostra questa email al titolare per ritirare il tuo premio.</p>
</div>`;
  } else if (d.tipo === 'club') {
    subject = `⭐ Benvenuto nel club di ${d.business}!`;
    body = `<div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;background:#1a1a2e;border-radius:16px;padding:32px;color:white;text-align:center;">
  <h1 style="color:#D4AF37;">⭐ Benvenuto, ${d.nome}!</h1>
  <p>Sei registrato come <strong>Cliente di Fiducia</strong> da ${d.business}.</p>
  <div style="background:#D4AF37;color:#1a1a2e;border-radius:12px;padding:16px;font-size:20px;font-weight:bold;margin:16px 0;">
    Membro: ${d.numero_membro}
  </div>
  ${walletButtonHTML}
  <p style="font-size:13px;opacity:0.7;">Presenta questa email alla tua prossima visita per usufruire dei tuoi benefici.</p>
</div>`;
  }

  // Patrón Retry: Reintenta hasta 3 veces si Google MailApp falla (ej: por cuotas de tiempo limitadas)
  let retries = 3;
  while (retries > 0) {
    try {
      MailApp.sendEmail({
        to: d.email,
        subject: subject,
        htmlBody: body
      });
      logToSheet({ action: 'Email', message: '✅ Enviado a: ' + d.email, user: d.email });
      break; 
    } catch(err) {
      retries--;
      if (retries === 0) {
        logError('Email_Failure', err, d.email);
      } else {
        Utilities.sleep(2000); // Backoff de 2 segundos
      }
    }
  }
}

/**
 * Emite tarjeta en Wallet con manejo de errores y reintentos.
 * Devuelve la passUrl si tiene éxito, o null si falla.
 */
function enrollInLoopyLoyalty(data) {
  if (!data.email) return null;

  const payload = {
    customerData: {
      "Name": (data.nome + ' ' + (data.cognome || '')).trim() || 'Cliente FidelUp',
      "Email address": data.email,
      "Contact Number": data.telefono || ''
    }
  };

  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'Authorization': CONFIG.LOOPY_API_KEY },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  const url = `https://api.loopyloyalty.com/v1/enrol/${CONFIG.LOOPY_CAMPAIGN_ID}`;
  
  let retries = 3;
  while (retries > 0) {
    try {
      const response = UrlFetchApp.fetch(url, options);
      const code = response.getResponseCode();
      const body = response.getContentText();

      if (code === 200 || code === 201) {
        logToSheet({ action: 'LoopyLoyalty', message: '✅ Loopy OK: ' + data.email, user: data.email });
        try {
          const parsed = JSON.parse(body);
          if (parsed.url) return parsed.url;
          if (parsed.passUrl) return parsed.passUrl;
          if (parsed.id) return `https://loopyloyalty.com/p/${parsed.id}`;
        } catch(e) {}
        return null;
      } else {
        retries--;
        if (retries === 0) {
          logToSheet({ action: 'LoopyLoyalty', status: 'ERROR', message: `HTTP ${code}: ${body}`, user: data.email });
        } else {
          Utilities.sleep(2000);
        }
      }
    } catch(err) {
      retries--;
      if (retries === 0) {
        logError('LoopyLoyalty_Exception', err, data.email);
      } else {
        Utilities.sleep(2000);
      }
    }
  }
  return null;
}
