/** Ejecuta google/Code.js de verdad sobre un Google de mentira, en memoria. */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';

const iterador = (lista) => {
  let i = 0;
  return { hasNext: () => i < lista.length, next: () => lista[i++] };
};

export function crearGoogle() {
  const props = {};
  const archivos = new Map();
  const registro = [];
  const cache = new Map();
  let hoja;
  let n = 0;
  const nuevoId = () => `archivo_falso_${++n}`;

  const archivo = ({ nombre = 'foto.jpg', tipo = 'image/jpeg', base64 = '', carpeta }) => {
    const id = nuevoId();
    const blob = { getContentType: () => tipo, getBytes: () => base64 };
    const f = {
      getId: () => id, getName: () => nombre, getMimeType: () => tipo, getSize: () => base64.length,
      getBlob: () => blob, getThumbnail: () => blob, getParents: () => iterador([carpeta]), moveTo() {},
    };
    archivos.set(id, f);
    return f;
  };
  const carpeta = (nombre, madre) => {
    const id = nuevoId();
    const c = {
      getId: () => id, getParents: () => iterador([madre]), createFolder: (x) => carpeta(x, c),
      createFile: (b) => archivo({ nombre: b.nombre, tipo: b.tipo, base64: b.bytes, carpeta: c }),
      getFiles: () => iterador([...archivos.values()].filter((f) => f.getParents?.().next() === c && f.getMimeType)),
    };
    archivos.set(id, c);
    return c;
  };
  // Como en una hoja real: "=" es fórmula y el apóstrofo inicial marca texto.
  const celda = (x) => {
    const t = String(x);
    if (t.startsWith('=')) return '#FORMULA';
    return t.startsWith("'") ? t.slice(1) : t;
  };
  const pestana = (nombre) => {
    const d = [];
    const p = {
      nombre, datos: d,
      setName: (x) => { p.nombre = x; return p; }, setFrozenRows() {}, setColumnWidth() {},
      getLastRow: () => d.length, appendRow: (f) => d.push(f.map(celda)), deleteRow: (i) => d.splice(i - 1, 1),
      getRange(f, c, nf = 1, nc = 1) {
        if (typeof f === 'string') { c = f.charCodeAt(0) - 64; f = Number(f[1]); }
        const r = {
          setValues(v) {
            v.forEach((fila, i) => fila.forEach((x, j) => { (d[f - 1 + i] ??= [])[c - 1 + j] = celda(x); }));
            return r;
          },
          setValue: (v) => r.setValues([[v]]),
          getDisplayValue: () => d[f - 1]?.[c - 1] ?? '',
          getDisplayValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (__, j) => d[f - 1 + i]?.[c - 1 + j] ?? '')),
          setFontWeight: () => r, setBackground: () => r, setFontColor: () => r,
        };
        return r;
      },
    };
    return p;
  };

  const contexto = vm.createContext({
    console: { error: (e) => registro.push(String(e)) },
    Logger: { log: (x) => registro.push(x) },
    DriveApp: {
      createFolder: (x) => carpeta(x),
      getFolderById: (id) => archivos.get(id),
      getFileById: (id) => { if (!archivos.has(id)) throw new Error('No existe'); return archivos.get(id); },
    },
    SpreadsheetApp: {
      flush() {},
      create() {
        const pestanas = [pestana('Hoja 1')];
        const id = nuevoId();
        hoja = {
          getId: () => id, getUrl: () => 'https://hoja', getSheets: () => pestanas,
          insertSheet: (x) => { const p = pestana(x); pestanas.push(p); return p; },
          getSheetByName: (x) => pestanas.find((p) => p.nombre === x),
        };
        archivos.set(id, { moveTo() {} });
        return hoja;
      },
      openById: () => hoja,
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, setProperties: (o) => Object.assign(props, o),
      }),
    },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => { cache.set(k, v); } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      sleep() {}, getUuid: randomUUID, formatDate: (d) => d.toISOString().slice(0, 10),
      base64Decode: (x) => x, base64Encode: (x) => x, newBlob: (bytes, tipo, nombre) => ({ bytes, tipo, nombre }),
    },
    Session: { getScriptTimeZone: () => 'Europe/Madrid' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }) },
  });
  vm.runInContext(readFileSync(new URL('../google/Code.js', import.meta.url), 'utf8'), contexto);
  contexto.instalar();

  return {
    contexto, registro, archivo,
    pestana: (x) => hoja.getSheetByName(x).datos,
    get clave() { return hoja.getSheetByName('Clave').datos[0][1]; },
    atender: (cuerpo) => contexto.doPost({ postData: { contents: cuerpo } }).texto,
    pedir(accion, datos, clave = this.clave) {
      return JSON.parse(this.atender(JSON.stringify({ accion, clave, datos })));
    },
  };
}
