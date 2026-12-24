/**
 * Recetario de la familia: guarda las recetas en una hoja de cálculo y las fotos en Drive.
 *
 * Es el único sitio con acceso a los datos. La página (GitHub Pages) le habla por doPost
 * y toda petición lleva la clave familiar, que vive en la pestaña "Clave" de la hoja.
 * Las funciones que terminan en "_" no se pueden llamar desde fuera.
 */

const PAGINA = 'https://jimenillofu.github.io/Recetario/';
const COLUMNAS = ['Receta', 'De quién', 'Tipo', 'Ingredientes', 'Cómo se hace', 'Historia o truco', 'Fecha', 'Fotos', 'Fotos (no tocar)', 'Código (no tocar)'];
const ANCHOS = [220, 130, 150, 300, 420, 260, 100, 200, 90, 90];
const COL = { titulo: 0, quien: 1, cat: 2, ing: 3, pas: 4, hist: 5, creada: 6, enlaces: 7, fotos: 8, id: 9 };
const MAX_FOTO = 8e6;
const MAX_FOTOS = 100; // por receta o comentario: en la práctica, las que se quieran
const HORAS_CACHE = 6; // lo máximo que permite Google
const COLUMNAS_COM = ['Fecha', 'Receta', 'Quién', 'Comentario', 'Fotos', 'Borrado', 'Fotos (no tocar)', 'Código receta (no tocar)', 'Código (no tocar)'];
const ANCHOS_COM = [100, 220, 130, 420, 200, 100, 90, 90, 90];
const COM = { fecha: 0, titulo: 1, quien: 2, texto: 3, enlaces: 4, borrado: 5, fotos: 6, receta: 7, id: 8 };

/** Se ejecuta a mano desde el editor. Crea lo que falte y muestra la clave. */
function instalar() {
  const c = abrir_();
  // Las primeras claves eran cortas; se cambian por una difícil de adivinar.
  if (/^[a-z]+-[a-z]+-\d{4}$/.test(clave_(c.ss))) c.ss.getSheetByName('Clave').getRange('B1').setValue(claveNueva_());
  Logger.log('Clave familiar: ' + clave_(c.ss));
  Logger.log('Hoja de recetas: ' + c.ss.getUrl());
  Logger.log('Enlace para la familia: ' + PAGINA + '#clave=' + clave_(c.ss));
}

/** Quien abra la dirección antigua encuentra la nueva. */
function doGet() {
  return HtmlService.createHtmlOutput(
    '<p style="font:22px sans-serif;padding:24px">El recetario se ha mudado: <a target="_top" href="' + PAGINA + '">abrir el recetario</a></p>'
  ).setTitle('Recetario de la familia').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Entrada: { accion, clave, datos }. Salida: { ok: true, datos } o { ok: false, error }. */
function doPost(e) {
  let salida;
  try {
    const p = JSON.parse(e.postData.contents);
    const acciones = {
      listar: listar_, guardar: guardar_, borrar: borrar_,
      comentar: comentar_, borrarComentario: borrarComentario_, subirFoto: subirFoto_, verFotos: verFotos_, cambiarPortada: cambiarPortada_,
    };
    if (!Object.prototype.hasOwnProperty.call(acciones, p.accion)) throw fallo_('DATOS');
    salida = { ok: true, datos: acciones[p.accion](entrar_(p.clave), p.datos || {}) };
  } catch (err) {
    if (!err.codigo) console.error(err);
    salida = { ok: false, error: err.codigo || 'SERVIDOR' };
  }
  return ContentService.createTextOutput(JSON.stringify(salida)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Acciones ----------

function listar_(c) {
  const h = c.ss.getSheetByName('Recetas');
  const sinId = (f) => f[COL.titulo].trim() && !f[COL.id];
  let filas = filas_(h);
  if (filas.some(sinId)) {
    // Recetas escritas a mano en la hoja: se les pone código.
    conCerrojo_(() => {
      filas = filas_(h);
      filas.forEach((f, i) => {
        if (!sinId(f)) return;
        f[COL.id] = 'r' + Utilities.getUuid().replace(/-/g, '');
        h.getRange(i + 2, COL.id + 1).setValue(f[COL.id]);
      });
    });
  }
  const comentarios = comentarios_(c);
  return {
    maxFotos: MAX_FOTOS,
    comentarios: true, // le dice a la página que este servicio ya admite comentarios
    portada: portada_(c),
    recetas: filas.filter((f) => f[COL.titulo].trim()).reverse().map((f) => ({
      id: f[COL.id], titulo: f[COL.titulo], quien: f[COL.quien].trim(), cat: f[COL.cat], ing: f[COL.ing],
      pas: f[COL.pas], hist: f[COL.hist], creada: f[COL.creada], fotos: fotosDe_(f),
      comentarios: comentarios[f[COL.id]] || [],
    })),
  };
}

function guardar_(c, d) {
  const id = String(d.id);
  const t = recorta_;
  const titulo = t(d.titulo, 120);
  if (!/^r[a-z0-9]{6,40}$/.test(id) || !titulo) throw fallo_('DATOS');
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).slice(0, MAX_FOTOS).map(String);
  // Las que ya tenía la receta se comprobaron al añadirlas; con muchas fotos se ahorra bastante tiempo.
  const anterior = filas_(c.ss.getSheetByName('Recetas')).find((f) => f[COL.id] === id);
  const conocidas = anterior ? fotosDe_(anterior) : [];
  fotos.filter((f) => !conocidas.includes(f)).forEach((f) => partes_(f).forEach((x) => archivo_(c, x)));
  conCerrojo_(() => {
    const h = c.ss.getSheetByName('Recetas');
    const filas = filas_(h);
    const i = filas.findIndex((f) => f[COL.id] === id);
    const fila = [
      titulo, t(d.quien, 60), t(d.cat, 40), t(d.ing, 6000), t(d.pas, 12000), t(d.hist, 4000),
      (i >= 0 && filas[i][COL.creada]) || hoy_(),
      enlazar_(fotos),
      fotos.join(' '), id,
    ];
    h.getRange(i < 0 ? h.getLastRow() + 1 : i + 2, 1, 1, COLUMNAS.length).setValues([fila.map(texto_)]);
    SpreadsheetApp.flush();
  });
  return null;
}

/** No destruye nada: la receta pasa a la pestaña "Papelera". */
function borrar_(c, d) {
  conCerrojo_(() => {
    const h = c.ss.getSheetByName('Recetas');
    const filas = filas_(h);
    const i = filas.findIndex((f) => f[COL.id] === String(d.id));
    if (i < 0) return;
    c.ss.getSheetByName('Papelera').appendRow(filas[i].map(texto_));
    h.deleteRow(i + 2);
  });
  return null;
}

/** Comentarios sin borrar, agrupados por código de receta y del más antiguo al más nuevo. */
function comentarios_(c) {
  const h = c.ss.getSheetByName('Comentarios');
  const grupos = {};
  if (!h) return grupos;
  filas_(h, COLUMNAS_COM.length).forEach((f) => {
    if (!f[COM.id] || f[COM.borrado]) return;
    (grupos[f[COM.receta]] = grupos[f[COM.receta]] || []).push({
      id: f[COM.id], quien: f[COM.quien], texto: f[COM.texto], fecha: f[COM.fecha],
      fotos: f[COM.fotos].split(/\s+/).filter(Boolean),
    });
  });
  return grupos;
}

function comentar_(c, d) {
  const id = String(d.id);
  const quien = recorta_(d.quien, 60);
  const texto = recorta_(d.texto, 2000);
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).slice(0, MAX_FOTOS).map(String);
  if (!/^c[a-z0-9]{6,40}$/.test(id) || (!texto && !fotos.length)) throw fallo_('DATOS');
  fotos.forEach((f) => partes_(f).forEach((x) => archivo_(c, x)));
  conCerrojo_(() => {
    const receta = filas_(c.ss.getSheetByName('Recetas')).find((f) => f[COL.id] && f[COL.id] === String(d.receta));
    if (!receta) throw fallo_('DATOS');
    const h = c.ss.getSheetByName('Comentarios') || pestana_(c.ss.insertSheet('Comentarios'), COLUMNAS_COM, ANCHOS_COM);
    if (filas_(h, COLUMNAS_COM.length).some((f) => f[COM.id] === id)) return; // reintento de uno que sí llegó
    h.getRange(h.getLastRow() + 1, 1, 1, COLUMNAS_COM.length)
      .setValues([[hoy_(), receta[COL.titulo], quien, texto, enlazar_(fotos), '', fotos.join(' '), receta[COL.id], id].map(texto_)]);
    SpreadsheetApp.flush();
  });
  return null;
}

/** El comentario sigue en la hoja, con la fecha en la columna "Borrado". Vaciar esa casilla lo recupera. */
function borrarComentario_(c, d) {
  conCerrojo_(() => {
    const h = c.ss.getSheetByName('Comentarios');
    const i = h ? filas_(h, COLUMNAS_COM.length).findIndex((f) => f[COM.id] && f[COM.id] === String(d.id)) : -1;
    if (i >= 0) h.getRange(i + 2, COM.borrado + 1).setValue(texto_(hoy_()));
  });
  return null;
}

function subirFoto_(c, d) {
  const n = Date.now();
  const crear = (base64, nombre) => {
    const b = String(base64);
    if (b.length > MAX_FOTO || b.slice(0, 4) !== '/9j/') throw fallo_('DATOS'); // solo JPEG
    return c.fotos.createFile(Utilities.newBlob(Utilities.base64Decode(b), 'image/jpeg', nombre)).getId();
  };
  return crear(d.grande, 'foto-' + n + '.jpg') + '.' + crear(d.mini, 'foto-' + n + '-mini.jpg');
}

/** Las pequeñas quedan unas horas en la memoria de Google, que responde mucho antes que Drive. */
function verFotos_(c, d) {
  const cache = CacheService.getScriptCache();
  return (Array.isArray(d.fotos) ? d.fotos : []).slice(0, 12).map((x) => {
    try {
      const p = partes_(x.foto);
      const guardada = x.mini ? cache.get('mini-' + p[1]) : null;
      if (guardada) return JSON.parse(guardada);
      const f = archivo_(c, p[x.mini ? 1 : 0]);
      const subida = p[0] !== p[1]; // las enlazadas a mano no tienen versión pequeña propia
      const vale = /^image\/(jpeg|png|webp|gif)$/.test(f.getMimeType()) && f.getSize() < MAX_FOTO;
      const b = subida || (!x.mini && vale) ? f.getBlob() : f.getThumbnail();
      if (!b) return null;
      const foto = { tipo: b.getContentType(), base64: Utilities.base64Encode(b.getBytes()) };
      const texto = JSON.stringify(foto);
      if (x.mini && texto.length < 1e5) cache.put('mini-' + p[1], texto, HORAS_CACHE * 3600); // no caben más de 100 KB
      return foto;
    } catch (err) {
      return null;
    }
  });
}

function cambiarPortada_(c, d) {
  partes_(d.foto).forEach((x) => archivo_(c, x));
  PropertiesService.getScriptProperties().setProperty('PORTADA', String(d.foto));
  return null;
}

// ---------- Acceso ----------

function entrar_(clave) {
  const c = abrir_();
  const buena = clave_(c.ss);
  if (buena && limpia_(clave) === buena) return c;
  Utilities.sleep(1000); // frena a quien pruebe claves
  throw fallo_('CLAVE');
}

function limpia_(x) { return String(x || '').trim().toLowerCase(); }

function clave_(ss) { return limpia_(ss.getSheetByName('Clave').getRange('B1').getDisplayValue()); }

function claveNueva_() {
  const palabras = ['pimiento', 'cardo', 'vino', 'chorizo', 'bodega', 'parra', 'sarmiento', 'cazuela', 'uva', 'barrica', 'alubia', 'laurel', 'ajo', 'patata', 'borraja', 'pan'];
  const azar = Utilities.getUuid().replace(/-/g, '');
  return palabras[parseInt(azar[0], 16)] + '-' + palabras[parseInt(azar[1], 16)] + '-' + azar.slice(20, 30);
}

function fallo_(codigo) { return Object.assign(new Error(codigo), { codigo: codigo }); }

// ---------- Hoja y Drive ----------

function abrir_() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('HOJA')) conCerrojo_(() => { if (!p.getProperty('HOJA')) crearTodo_(p); });
  return {
    ss: SpreadsheetApp.openById(p.getProperty('HOJA')),
    fotos: DriveApp.getFolderById(p.getProperty('FOTOS')),
  };
}

function crearTodo_(p) {
  const casa = DriveApp.createFolder('Recetario de la familia');
  const fotos = casa.createFolder('Fotos');
  const ss = SpreadsheetApp.create('Recetas de la familia');
  DriveApp.getFileById(ss.getId()).moveTo(casa);
  [ss.getSheets()[0].setName('Recetas'), ss.insertSheet('Papelera')].forEach((h) => pestana_(h, COLUMNAS, ANCHOS));
  const k = ss.insertSheet('Clave');
  k.getRange('A1:B1').setValues([['Clave familiar', claveNueva_()]]);
  k.getRange('A3').setValue('Si cambias la clave de la casilla B1, la familia tendrá que entrar con la nueva.');
  p.setProperties({ FOTOS: fotos.getId(), HOJA: ss.getId() });
}

function pestana_(h, columnas, anchos) {
  h.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold').setBackground('#b02a18').setFontColor('#ffffff');
  h.setFrozenRows(1);
  anchos.forEach((w, i) => h.setColumnWidth(i + 1, w));
  return h;
}

function conCerrojo_(f) {
  const l = LockService.getScriptLock();
  l.waitLock(25000);
  try { return f(); } finally { l.releaseLock(); }
}

function filas_(h, columnas) {
  const n = h.getLastRow() - 1;
  return n > 0 ? h.getRange(2, 1, n, columnas || COLUMNAS.length).getDisplayValues() : [];
}

/** El apóstrofo hace que la hoja lo trate como texto, nunca como fórmula o fecha. */
function texto_(x) { return x ? "'" + x : ''; }

function recorta_(x, n) { return String(x == null ? '' : x).trim().slice(0, n); }

function hoy_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }

/** Enlaces de Drive, para abrir las fotos desde la propia hoja. */
function enlazar_(fotos) { return fotos.map((f) => 'https://drive.google.com/file/d/' + partes_(f)[0] + '/view').join('\n'); }

function partes_(foto) {
  const m = /^([\w-]{10,100})\.([\w-]{10,100})$/.exec(String(foto));
  if (!m) throw fallo_('DATOS');
  return [m[1], m[2]];
}

function casa_(c) { return c.fotos.getParents().next(); }

/** Solo abre imágenes de la carpeta del recetario o enlazadas en la columna "Fotos". */
function archivo_(c, id) {
  let f;
  try { f = DriveApp.getFileById(id); } catch (err) { throw fallo_('DATOS'); }
  if (!/^image\//.test(f.getMimeType())) throw fallo_('DATOS');
  const permitidas = c.permitidas = c.permitidas || [c.fotos.getId(), casa_(c).getId()];
  const p = f.getParents();
  while (p.hasNext()) if (permitidas.includes(p.next().getId())) return f;
  if (filas_(c.ss.getSheetByName('Recetas')).some((r) => enlaces_(r[COL.enlaces]).includes(id))) return f;
  throw fallo_('DATOS');
}

function enlaces_(t) {
  return (String(t).match(/https:\/\/drive\.google\.com\/\S+/g) || [])
    .map((u) => (/(?:\/d\/|[?&]id=)([\w-]{10,100})/.exec(u) || [])[1]).filter(Boolean);
}

function fotosDe_(f) {
  const subidas = f[COL.fotos].split(/\s+/).filter(Boolean);
  return enlaces_(f[COL.enlaces]).slice(0, MAX_FOTOS).map((id) => subidas.find((x) => x.split('.')[0] === id) || id + '.' + id);
}

/** Vale la elegida en la página o una imagen llamada "portada" en la carpeta del recetario. */
function portada_(c) {
  const v = PropertiesService.getScriptProperties().getProperty('PORTADA');
  if (v) return v;
  const l = casa_(c).getFiles();
  while (l.hasNext()) {
    const f = l.next();
    if (/^portada/i.test(f.getName()) && /^image\//.test(f.getMimeType())) return f.getId() + '.' + f.getId();
  }
  return '';
}
