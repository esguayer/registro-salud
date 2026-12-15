// Registro de presión y glucosa · backend en Google Apps Script.
// Pégalo en una Hoja de cálculo de Google (Extensiones → Apps Script) y publícalo como "Aplicación web".
// Guarda las mediciones en la hoja "Mediciones". Todo pide la clave, que se guarda solo como hash.

const ZONA = 'America/Mexico_City';     // cámbiala si vives en otra zona horaria
const HOJA = 'Mediciones';
const COLS = ['ID', 'Fecha', 'Tipo', 'Sistólica', 'Diastólica', 'Pulso', 'Glucosa (mg/dL)', 'Momento', 'Nota', 'Registrado'];
const MOMENTOS = ['ayunas', 'antes', 'desayuno', 'despues', 'cena', 'dormir', 'otro'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Registro de salud')
    .addItem('Crear o cambiar la clave', 'menuClave')
    .addToUi();
}

function menuClave() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Clave de la app', 'Escribe una clave de al menos 8 caracteres:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const c = r.getResponseText().trim();
  if (c.length < 8) { ui.alert('La clave debe tener al menos 8 caracteres.'); return; }
  guardarClave(c);
  hoja();
  ui.alert('Clave guardada. Úsala para entrar en la app.');
}

function doGet() {
  return ContentService.createTextOutput('Registro de salud: el servicio está funcionando.');
}

function doPost(e) {
  let res;
  try {
    const body = JSON.parse(e.postData.contents);
    res = Object.prototype.hasOwnProperty.call(API, body.fn)
      ? API[body.fn](body.args || {})
      : { ok: false, error: 'desconocida' };
  } catch (err) {
    console.error(err);
    res = { ok: false, error: 'servidor' };
  }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

const API = {
  entrar(a) {
    if (!PropertiesService.getScriptProperties().getProperty('clave_hash')) return { ok: false, error: 'sin_clave' };
    return claveOk(a.p_clave) ? { ok: true } : { ok: false, error: 'clave' };
  },
  listar(a) {
    if (!claveOk(a.p_clave)) return { ok: false, error: 'clave' };
    const h = hoja(), n = h.getLastRow();
    if (n < 2) return { ok: true, filas: [] };
    const filas = h.getRange(2, 1, n - 1, COLS.length).getValues()
      .filter(f => f[0])
      .map(f => ({
        id: String(f[0]), fecha: fechaTxt(f[1]), tipo: f[2] === 'Glucosa' ? 'glucosa' : 'presion',
        sis: num(f[3]), dia: num(f[4]), pulso: num(f[5]), glucosa: num(f[6]),
        momento: String(f[7] || ''), nota: String(f[8] || '').replace(/^'/, '')
      }));
    return { ok: true, filas };
  },
  guardar(a) {
    if (!claveOk(a.p_clave)) return { ok: false, error: 'clave' };
    const m = a.p_med || {};
    const fecha = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(m.fecha) ? m.fecha : null;
    if (!fecha) return { ok: false, error: 'fecha' };
    let fila;
    if (m.tipo === 'presion') {
      const s = entero(m.sis, 50, 260), d = entero(m.dia, 30, 160), p = m.pulso ? entero(m.pulso, 30, 220) : '';
      const mo = m.momento || 'otro';
      if (s === null || d === null || p === null || d >= s || MOMENTOS.indexOf(mo) < 0) return { ok: false, error: 'valores' };
      fila = [fecha, 'Presión', s, d, p, '', mo, texto(m.nota)];
    } else if (m.tipo === 'glucosa') {
      const g = entero(m.glucosa, 20, 600);
      if (g === null || MOMENTOS.indexOf(m.momento) < 0) return { ok: false, error: 'valores' };
      fila = [fecha, 'Glucosa', '', '', '', g, m.momento, texto(m.nota)];
    } else return { ok: false, error: 'valores' };
    return conCandado(() => {
      const h = hoja();
      const ahora = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm');
      const r = m.id ? buscar(h, String(m.id)) : 0;
      if (r) {
        h.getRange(r, 2, 1, fila.length + 1).setValues([fila.concat([ahora])]);
        return { ok: true, id: String(m.id) };
      }
      const id = Utilities.getUuid();
      h.appendRow([id].concat(fila, [ahora]));
      return { ok: true, id };
    });
  },
  borrar(a) {
    if (!claveOk(a.p_clave)) return { ok: false, error: 'clave' };
    return conCandado(() => {
      const h = hoja(), r = buscar(h, String(a.p_id || ''));
      if (r) h.deleteRow(r);
      return { ok: true };
    });
  },
  cambiar_clave(a) {
    if (!claveOk(a.p_clave)) return { ok: false, error: 'clave' };
    const n = String(a.p_nueva || '');
    if (n.length < 8) return { ok: false, error: 'corta' };
    guardarClave(n);
    return { ok: true };
  }
};

// ---------- clave ----------
function guardarClave(c) {
  const sal = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({ clave_sal: sal, clave_hash: hashClave(c, sal) });
}
function hashClave(c, sal) {
  let b = Utilities.newBlob(sal + '|' + c + '|' + sal).getBytes();
  for (let i = 0; i < 100; i++) b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b);
  return Utilities.base64Encode(b);
}
function claveOk(c) {
  const p = PropertiesService.getScriptProperties();
  const sal = p.getProperty('clave_sal'), hash = p.getProperty('clave_hash');
  if (!sal || !hash || typeof c !== 'string' || !c) return false;
  const cache = CacheService.getScriptCache();
  const fallos = Number(cache.get('fallos') || 0);
  if (fallos >= 20) Utilities.sleep(2000);
  const ok = hashClave(c, sal) === hash;
  if (!ok) cache.put('fallos', String(fallos + 1), 600);
  return ok;
}

// ---------- hoja ----------
function libro() {
  const activo = SpreadsheetApp.getActiveSpreadsheet();
  if (activo) return activo;
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('hoja_id');
  if (id) return SpreadsheetApp.openById(id);
  const nuevo = SpreadsheetApp.create('Registro de presión y glucosa');
  p.setProperty('hoja_id', nuevo.getId());
  return nuevo;
}
function hoja() {
  const l = libro();
  let h = l.getSheetByName(HOJA);
  if (!h) {
    h = l.insertSheet(HOJA);
    h.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold').setBackground('#E6261F').setFontColor('#FFFFFF');
    h.setFrozenRows(1);
    h.getRange('B:B').setNumberFormat('@');
    h.hideColumns(1);
  }
  return h;
}
function buscar(h, id) {
  const n = h.getLastRow();
  if (!id || n < 2) return 0;
  const ids = h.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}
function conCandado(fn) {
  const l = LockService.getScriptLock();
  if (!l.tryLock(15000)) return { ok: false, error: 'ocupado' };
  try { return fn(); } finally { l.releaseLock(); }
}

// ---------- utilidades ----------
function entero(v, min, max) { const n = Math.round(Number(v)); return isFinite(n) && n >= min && n <= max ? n : null; }
function num(v) { return v === '' || v === null ? null : Number(v); }
function texto(v) { let t = String(v || '').trim().slice(0, 300); if (/^[=+\-@]/.test(t)) t = "'" + t; return t; }
function fechaTxt(v) { return v instanceof Date ? Utilities.formatDate(v, ZONA, "yyyy-MM-dd'T'HH:mm") : String(v); }
