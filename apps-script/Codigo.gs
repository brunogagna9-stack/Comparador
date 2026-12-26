/**
 * KyraNoHard — recibe los avisos del botón «¿Precio mal?» de cada ficha y los guarda en una planilla propia.
 *
 * Va pegado en una planilla de Google nueva (Extensiones > Apps Script) y se publica como "Aplicación web"
 * con acceso "Cualquier usuario". La dirección que da Google va en site/data/config.json → "reportes_url".
 *
 * Pestaña que usa (se crea sola si no existe):
 *   Avisos de precio: Fecha | Producto | Tienda | Precio mostrado | Motivo | Comentario | Ficha | Revisado (casilla)
 *
 * Auditoría 18/12: antes los avisos iban a la planilla de SuperBarato. Ahora cada web tiene la suya.
 * Límite de envíos: si llegan más de LIMITE_POR_MINUTO en un minuto, no se guarda y responde {ok:false}.
 */

const LIMITE_POR_MINUTO = 20;

function hoja_() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const enc = ["Fecha", "Producto", "Tienda", "Precio mostrado", "Motivo", "Comentario", "Ficha", "Revisado"];
  let h = libro.getSheetByName("Avisos de precio");
  if (!h) {
    h = libro.insertSheet("Avisos de precio");
    h.appendRow(enc);
    h.setFrozenRows(1);
    h.getRange(1, 1, 1, enc.length).setFontWeight("bold");
  }
  return h;
}

function limpiar_(t, max) {
  // evita fórmulas inyectadas en la planilla y recorta el largo
  t = String(t || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

function demasiados_() {
  const c = CacheService.getScriptCache(), k = "envios-" + Math.floor(Date.now() / 60000), n = Number(c.get(k) || 0) + 1;
  c.put(k, String(n), 120);
  return n > LIMITE_POR_MINUTO;
}

// La web de hoy manda un solo texto: "[Precio mal · KyraNoHard] | Producto: … | Tienda: … | …". Se separa en columnas.
function partes_(texto) {
  const r = {};
  String(texto || "").split(" | ").forEach(function (p) {
    const i = p.indexOf(": ");
    if (i > 0) r[p.slice(0, i).trim()] = p.slice(i + 2).trim();
  });
  return r;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (demasiados_()) return salida_({ ok: false, limite: true });
    const d = JSON.parse((e.postData && e.postData.contents) || "{}");
    const texto = limpiar_(d.texto, 1000);
    if (texto.length < 10) return salida_({ ok: false });
    const p = partes_(texto);
    const h = hoja_();
    h.appendRow([new Date(), limpiar_(p["Producto"] || texto, 300), limpiar_(p["Tienda"], 80), limpiar_(p["Precio que mostramos"], 40),
      limpiar_(p["Motivo"], 120), limpiar_(p["Comentario"], 300), limpiar_(p["Ficha"], 300), false]);
    h.getRange(h.getLastRow(), 8).insertCheckboxes();
    return salida_({ ok: true });
  } catch (er) {
    return salida_({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return salida_({ ok: true });
}

function salida_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
