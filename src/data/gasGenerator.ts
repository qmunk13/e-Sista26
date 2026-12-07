import { MASTER_TABLES_137 } from './masterDatabase137';
import { DEFAULT_APP_CONFIG } from './config';

export function generateMergedCodeGs(): string {
  const schemaMap: Record<string, string[]> = {};
  MASTER_TABLES_137.forEach((t) => {
    schemaMap[t.name] = t.headers;
  });

  const schemaJson = JSON.stringify(schemaMap, null, 2);
  const spreadsheetId = DEFAULT_APP_CONFIG.spreadsheetId || '';
  const folderId = DEFAULT_APP_CONFIG.folderId || '';
  const modulFolderId = DEFAULT_APP_CONFIG.folderModulId || '';

  return `/**
 * ============================================================================
 * SISTA ROMBEL — GOOGLE APPS SCRIPT BACKEND (${MASTER_TABLES_137.length} TABEL MASTER)
 * Sinkronisasi Terpadu Google Spreadsheet, Google Drive & Webhook Supabase
 * ============================================================================
 */

var SPREADSHEET_ID = "${spreadsheetId}";
var ROOT_DRIVE_FOLDER_ID = "${folderId}";
var MODUL_DRIVE_FOLDER_ID = "${modulFolderId}";

var OFFICIAL_SCHEMAS = ${schemaJson};

function getSpreadsheet(idOptional) {
  var id = (idOptional && String(idOptional).trim().length >= 20) ? String(idOptional).trim() : SPREADSHEET_ID;
  try {
    if (id) return SpreadsheetApp.openById(id);
  } catch (e) {}
  return SpreadsheetApp.getActiveSpreadsheet();
}

function jsonOutput_(payload, callback) {
  var text = JSON.stringify(payload);
  if (callback) {
    return ContentService.createTextOutput(callback + "(" + text + ")")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(text)
    .setMimeType(ContentService.MimeType.JSON);
}

function initialize137SheetsDatabase() {
  var ss = getSpreadsheet();
  var created = 0;
  Object.keys(OFFICIAL_SCHEMAS).forEach(function(sheetName) {
    var headers = OFFICIAL_SCHEMAS[sheetName] || [];
    var sh = ss.getSheetByName(sheetName);
    if (!sh) {
      sh = ss.insertSheet(sheetName);
      if (headers.length > 0) {
        sh.getRange(1, 1, 1, headers.length).setValues([headers]);
        sh.setFrozenRows(1);
      }
      created++;
    }
  });
  return { success: true, totalTables: Object.keys(OFFICIAL_SCHEMAS).length, created: created };
}

function readSheetObjects_(sheetName, idOptional) {
  var ss = getSpreadsheet(idOptional);
  var sh = ss.getSheetByName(sheetName);
  if (!sh) return [];
  var values = sh.getDataRange().getValues();
  if (!values || values.length < 2) return [];
  var headers = values[0].map(function(h) { return String(h || "").trim(); });
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var obj = {};
    var hasValue = false;
    for (var c = 0; c < headers.length; c++) {
      var key = headers[c];
      if (!key) continue;
      var val = row[c];
      if (val !== "" && val !== null && val !== undefined) hasValue = true;
      obj[key] = (val instanceof Date) ? Utilities.formatDate(val, "Asia/Jakarta", "yyyy-MM-dd") : val;
    }
    if (hasValue) rows.push(obj);
  }
  return rows;
}

function syncSheetObjects_(sheetName, dataRows, appendOnly, idOptional) {
  var ss = getSpreadsheet(idOptional);
  var sh = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  var schemaHeaders = OFFICIAL_SCHEMAS[sheetName] || [];
  var existingRange = sh.getDataRange().getValues();
  var headers = (existingRange.length > 0 && existingRange[0].some(Boolean))
    ? existingRange[0].map(function(h) { return String(h || "").trim(); })
    : schemaHeaders;

  if ((!headers || headers.length === 0) && Array.isArray(dataRows) && dataRows.length > 0) {
    headers = Object.keys(dataRows[0]);
  }
  if (!headers || headers.length === 0) {
    return { success: false, message: "Header kosong untuk sheet " + sheetName };
  }

  var rowsMatrix = (dataRows || []).map(function(item) {
    return headers.map(function(h) {
      return item && item[h] !== undefined && item[h] !== null ? item[h] : "";
    });
  });

  if (!appendOnly) {
    sh.clearContents();
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    if (rowsMatrix.length > 0) {
      sh.getRange(2, 1, rowsMatrix.length, headers.length).setValues(rowsMatrix);
    }
  } else if (rowsMatrix.length > 0) {
    var startRow = Math.max(2, sh.getLastRow() + 1);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      startRow = 2;
    }
    sh.getRange(startRow, 1, rowsMatrix.length, headers.length).setValues(rowsMatrix);
  }

  return { success: true, sheetName: sheetName, count: rowsMatrix.length };
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  var callback = params.callback || "";
  var action = String(params.action || "PING").toUpperCase();
  var sheetName = params.sheetName || params.table || "";
  var ssId = params.spreadsheetId || SPREADSHEET_ID;

  try {
    if (action === "GET_SHEET" && sheetName) {
      return jsonOutput_({ status: "success", success: true, sheetName: sheetName, data: readSheetObjects_(sheetName, ssId) }, callback);
    }
    return jsonOutput_({ status: "success", success: true, message: "SISTA ROMBEL GAS API Active", totalTables: Object.keys(OFFICIAL_SCHEMAS).length }, callback);
  } catch (err) {
    return jsonOutput_({ status: "error", success: false, message: String(err) }, callback);
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var body = JSON.parse(raw);
    var action = String(body.action || "").toUpperCase();
    var sheetName = body.sheetName || body.table || "";
    var ssId = body.spreadsheetId || SPREADSHEET_ID;

    if (action === "GET_SHEET" && sheetName) {
      return jsonOutput_({ status: "success", success: true, sheetName: sheetName, data: readSheetObjects_(sheetName, ssId) });
    }
    if (action === "SYNC_SHEET" && sheetName) {
      return jsonOutput_(syncSheetObjects_(sheetName, body.data || [], Boolean(body.append), ssId));
    }
    if (action === "INIT_SHEETS") {
      return jsonOutput_(initialize137SheetsDatabase());
    }
    return jsonOutput_({ status: "success", success: true, message: "OK" });
  } catch (err) {
    return jsonOutput_({ status: "error", success: false, message: String(err) });
  }
}
`;
}
