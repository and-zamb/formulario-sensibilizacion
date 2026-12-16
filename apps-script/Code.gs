/**
 * Formulario de sensibilización – SNGR (DGIR)
 * Code.gs: servidor de la web app de Apps Script.
 *
 * Lee los límites DPA de la pestaña "dpa_limites" (cascada zona > provincia > cantón > parroquia)
 * y escribe los registros en la pestaña "form_sen" de la matriz.
 * Cada envío genera una fila por categoría (20 filas si se llenan todos los desgloses).
 */

const SPREADSHEET_ID = '13iaPrMJ3sUWTPWZ21k5KeNsurZ6up4225EREecAbJ1s';
/** Logotipo institucional (Gobierno del Ecuador – SNGR), mismo archivo que usa el visor. */
const LOGO_SNGR_ID = '1mr49j7dS_NqdGBin0gotjKAGhodveW8z';
const HOJA_REGISTROS = 'form_sen';
const HOJA_LIMITES = 'dpa_limites';
const ZONA_HORARIA = 'America/Guayaquil';

/** Encabezados de la pestaña form_sen (fila 1). El orden debe coincidir con la hoja. */
const ENCABEZADOS = [
  'id_reg', 'fecha_reg',
  'zona_cod', 'zona',
  'dpa_provin', 'provincia',
  'dpa_canton', 'canton',
  'dpa_parroq', 'parroquia',
  'zona_utm', 'este', 'norte',
  'enc_nombre', 'enc_apell', 'enc_cedula', 'actor', 'tematica',
  'sens_nom', 'sens_apell',
  // Conteos por categoría (una columna por categoría).
  'ninos_as', 'adoles', 'adultos', 'admay',
  'mas', 'fem', 'otro',
  'disc_vis', 'disc_aud', 'disc_fis', 'disc_int', 'disc_len', 'disc_psi', 'disc_mul',
  'etn_mest', 'etn_afro', 'etn_mont', 'etn_indig', 'etn_blanc', 'etn_extr',
  // Totales por desglose.
  'total_edad', 'tot_genero'
];

/** Columnas que deben guardarse como texto para conservar ceros iniciales. */
const COLUMNAS_TEXTO = ['zona_cod', 'dpa_provin', 'dpa_canton', 'dpa_parroq', 'enc_cedula'];

/* Fila 1: nombre legible de cada columna. Fila 2: nombre técnico. Datos desde la fila 3. */
const FILA_ETIQUETAS = 1;
const FILA_ENCABEZADOS = 2;
const PRIMERA_FILA_DATOS = 3;

const ETIQUETAS = {
  id_reg: 'Código de registro', fecha_reg: 'Fecha de registro',
  zona_cod: 'Código de la zona', zona: 'Zona',
  dpa_provin: 'Código DPA provincia', provincia: 'Provincia',
  dpa_canton: 'Código DPA cantón', canton: 'Cantón',
  dpa_parroq: 'Código DPA parroquia', parroquia: 'Parroquia',
  zona_utm: 'Zona UTM', este: 'Este (m)', norte: 'Norte (m)',
  enc_nombre: 'Encargado de sensibilizar: nombre', enc_apell: 'Encargado de sensibilizar: apellido', enc_cedula: 'Encargado de sensibilizar: cédula',
  actor: 'Actor', tematica: 'Temática',
  sens_nom: 'Persona sensibilizada: nombre', sens_apell: 'Persona sensibilizada: apellido',
  ninos_as: 'Niños/Niñas', adoles: 'Adolescentes', adultos: 'Adultos', admay: 'Adulto mayor',
  mas: 'Masculino', fem: 'Femenino', otro: 'Otro género',
  disc_vis: 'Discapacidad visual', disc_aud: 'Discapacidad auditiva', disc_fis: 'Discapacidad física',
  disc_int: 'Discapacidad intelectual', disc_len: 'Discapacidad de lenguaje', disc_psi: 'Discapacidad psicosocial',
  disc_mul: 'Discapacidad múltiple',
  etn_mest: 'Mestizo', etn_afro: 'Afro ecuatoriano', etn_mont: 'Montubio', etn_indig: 'Indígena',
  etn_blanc: 'Blanco', etn_extr: 'Extranjero',
  total_edad: 'Total grupo etario', tot_genero: 'Total género'
};

/** Coordinaciones zonales (de la lista choices del XLSForm original). */
const ZONAS = [
  { cod: 'CZ01', nom: 'COORDINACION ZONAL 01' },
  { cod: 'CZ02', nom: 'COORDINACION ZONAL 02' },
  { cod: 'CZ03', nom: 'COORDINACION ZONAL 03' },
  { cod: 'CZ04', nom: 'COORDINACION ZONAL 04' },
  { cod: 'CZ05', nom: 'COORDINACION ZONAL 05' },
  { cod: 'CZ06', nom: 'COORDINACION ZONAL 06' },
  { cod: 'CZ07', nom: 'COORDINACION ZONAL 07' },
  { cod: 'CZ09', nom: 'COORDINACION ZONAL 09' }
];

/** Provincia (código DPA) > coordinación zonal. Viene de list_prov del XLSForm original. */
const PROVINCIA_ZONA = {
  '01': 'CZ06', '02': 'CZ05', '03': 'CZ06', '04': 'CZ01', '05': 'CZ03', '06': 'CZ03',
  '07': 'CZ07', '08': 'CZ01', '09': 'CZ05', '10': 'CZ01', '11': 'CZ07', '12': 'CZ05',
  '13': 'CZ04', '14': 'CZ06', '15': 'CZ02', '16': 'CZ03', '17': 'CZ09', '18': 'CZ03',
  '19': 'CZ07', '20': 'CZ05', '21': 'CZ01', '22': 'CZ02', '23': 'CZ04', '24': 'CZ05'
};

const ACTORES = [
  { cod: 'JEA', nom: 'Jóvenes en Acción' },
  { cod: 'SNGR', nom: 'SNGR' },
  { cod: 'VPC', nom: 'VPC' },
  { cod: 'GAD_CANTONAL', nom: 'GAD Cantonal' },
  { cod: 'GAD_PROVINCIAL', nom: 'GAD Provincial' },
  { cod: 'GAD_PARROQUIAL', nom: 'GAD Parroquial' },
  { cod: 'CRUZ_ROJA', nom: 'Cruz Roja' },
  { cod: 'ONG', nom: 'ONG' },
  { cod: 'BOMBEROS', nom: 'Bomberos' },
  { cod: 'OTROS', nom: 'OTROS' }
];

/** Acepta un código de ACTORES o "OTROS: texto" (actor no listado, especificado por la persona). */
function resolverActor_(valor) {
  const v = txt_(valor);
  if (v.indexOf('OTROS:') === 0) {
    const texto = v.slice(6).trim();
    return texto ? { cod: 'OTROS', nom: ('OTROS: ' + texto).slice(0, 120) } : null;
  }
  return ACTORES.find(a => a.cod === v) || null;
}

const TEMATICAS = [
  { cod: 'PFE', nom: 'Plan Familiar de Emergencias' },
  { cod: 'MPM', nom: 'Medidas de Prevención Multiamenazas' },
  { cod: 'MPSI', nom: 'Medidas de Prevención ante Sismo' },
  { cod: 'MPT', nom: 'Medidas de Prevención ante Tsunami' },
  { cod: 'MPAO', nom: 'Medidas de Prevención ante Aguaje y Oleaje' },
  { cod: 'MPEV', nom: 'Medidas de Prevención ante Erupción Volcánica' },
  { cod: 'MPIF', nom: 'Medidas de Prevención ante Incendio Forestal' },
  { cod: 'MPSE', nom: 'Medidas de Prevención ante Sequía' },
  { cod: 'MPI', nom: 'Medidas de Prevención ante Inundación' },
  { cod: 'MPD', nom: 'Medidas de Prevención ante Deslizamiento' },
  { cod: 'MPP', nom: 'Medidas de Prevención no a la Pirotecnia' },
  { cod: 'MPEF', nom: 'Medidas de Prevención ante efectos del Fenómeno El Niño' },
  { cod: 'ME', nom: 'Mochila de Emergencia' },
  { cod: 'SAT', nom: 'Sistema de Alerta Temprana' }
];

/**
 * Desgloses numéricos. Cada uno se escribe como filas separadas en la hoja.
 * total: true muestra un total en el formulario.
 */
const DESGLOSES = [
  {
    payload: 'edad', etiqueta: 'GRUPO ETARIO', total: true,
    titulo: 'Número de personas sensibilizadas por grupo etario',
    campos: [
      { key: 'ninos_as', nom: 'Niños/Niñas' },
      { key: 'adoles', nom: 'Adolescentes' },
      { key: 'adultos', nom: 'Adultos' },
      { key: 'admay', nom: 'Adulto Mayor' }
    ]
  },
  {
    payload: 'genero', etiqueta: 'GENERO', total: true,
    titulo: 'Número de personas sensibilizadas por género',
    campos: [
      { key: 'mas', nom: 'Masculino' },
      { key: 'fem', nom: 'Femenino' },
      { key: 'otro', nom: 'Otro' }
    ]
  },
  {
    payload: 'discapacidad', etiqueta: 'DISCAPACIDAD', total: false,
    titulo: 'Número de personas con discapacidad sensibilizadas',
    campos: [
      { key: 'disc_vis', nom: 'Visual' },
      { key: 'disc_aud', nom: 'Auditiva' },
      { key: 'disc_fis', nom: 'Física' },
      { key: 'disc_int', nom: 'Intelectual' },
      { key: 'disc_len', nom: 'Lenguaje' },
      { key: 'disc_psi', nom: 'Psicosocial' },
      { key: 'disc_mul', nom: 'Múltiple' }
    ]
  },
  {
    payload: 'etnia', etiqueta: 'AUTOIDENTIFICACION ETNICA', total: false,
    titulo: 'Número de personas sensibilizadas por autoidentificación étnica',
    campos: [
      { key: 'etn_mest', nom: 'Mestizo' },
      { key: 'etn_afro', nom: 'Afro ecuatoriano' },
      { key: 'etn_mont', nom: 'Montubio' },
      { key: 'etn_indig', nom: 'Indígena' },
      { key: 'etn_blanc', nom: 'Blanco' },
      { key: 'etn_extr', nom: 'Extranjero' }
    ]
  }
];

/* ------------------------------------------------------------------ */
/* Web app                                                             */
/* ------------------------------------------------------------------ */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.accion) {
    return responderJsonp_(p, manejarAccion_(p));
  }
  const t = HtmlService.createTemplateFromFile('Index');
  t.catalogos = obtenerCatalogos();
  t.logoUri = obtenerLogoInstitucional_();
  return t.evaluate()
    .setTitle('Formulario de sensibilización – SNGR')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Logotipo como Data URI, con caché para no leer Drive en cada carga.
 */
function obtenerLogoInstitucional_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('logo_sngr_data_uri');
  if (cached) return cached;
  const blob = DriveApp.getFileById(LOGO_SNGR_ID).getBlob();
  const uri = 'data:' + (blob.getContentType() || 'image/png') + ';base64,' +
    Utilities.base64Encode(blob.getBytes());
  if (uri.length < 95000) {
    try { cache.put('logo_sngr_data_uri', uri, 21600); } catch (_) {}
  }
  return uri;
}

/** Catálogos que la interfaz recibe al cargar la página. */
function obtenerCatalogos() {
  return {
    cascada: obtenerCascada_(),
    actores: ACTORES,
    tematicas: TEMATICAS,
    desgloses: DESGLOSES
  };
}

/**
 * Guarda un registro. Lanza un Error con los mensajes de validación si los datos no cumplen.
 * @param {Object} d  Datos enviados desde el formulario.
 * @return {{id: string, filas: number}}
 */
function guardarRegistro(d) {
  const cas = obtenerCascada_();
  const errores = validarDatos_(d, cas);
  if (errores.length) {
    throw new Error(errores.join(' '));
  }

  const zona = ZONAS.find(z => z.cod === txt_(d.zona));
  const prov = cas.provincias.find(p => p.cod === txt_(d.provincia));
  const cant = cas.cantones.find(c => c.cod === txt_(d.canton));
  const parr = cas.parroquias.find(p => p.cod === txt_(d.parroquia));
  const actor = resolverActor_(d.actor);
  const tematica = TEMATICAS.find(t => t.cod === d.tematica);

  const idCliente = txt_(d.id_cliente);
  if (idCliente && !/^[0-9a-f-]{36}$/i.test(idCliente)) throw new Error('Identificador de registro no válido.');
  const id = idCliente || Utilities.getUuid();
  const fecha = Utilities.formatDate(new Date(), ZONA_HORARIA, 'yyyy-MM-dd HH:mm:ss');

  const utm = latLonToUtm_(Number(d.latitud), Number(d.longitud));
  const base = {
    id_reg: id,
    fecha_reg: fecha,
    zona_cod: zona.cod, zona: zona.nom,
    dpa_provin: prov.cod, provincia: prov.nom,
    dpa_canton: cant.cod, canton: cant.nom,
    dpa_parroq: parr.cod, parroquia: parr.nom,
    zona_utm: utm.zona, este: utm.este, norte: utm.norte,
    enc_nombre: txt_(d.enc_nombre), enc_apell: txt_(d.enc_apell),
    enc_cedula: txt_(d.enc_cedula),
    actor: actor.nom, tematica: tematica.nom,
    sens_nom: txt_(d.sens_nom), sens_apell: txt_(d.sens_apell)
  };

  // Una sola fila por registro: cada categoría es una columna.
  const conteos = {};
  DESGLOSES.forEach(g => {
    g.campos.forEach(campo => {
      conteos[campo.key] = Number((d[g.payload] || {})[campo.key] || 0);
    });
  });
  DESGLOSES.filter(g => g.total).forEach(g => {
    conteos['total_' + g.payload] = sumaBloque_(d[g.payload]);
  });
  const fila = ENCABEZADOS.map(h => (h in base) ? base[h] : conteos[h]);
  const filas = [fila];

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = hojaRegistros_();
    const ultima = sh.getLastRow();
    // Si el registro ya fue guardado (reintento tras corte de red), no se duplica.
    if (idCliente && ultima >= PRIMERA_FILA_DATOS &&
        sh.getRange(PRIMERA_FILA_DATOS, 1, ultima - PRIMERA_FILA_DATOS + 1, 1).getValues().some(r => String(r[0]) === id)) {
      return { id: id, filas: 0, duplicado: true };
    }
    // Misma persona encargada (cédula), misma temática y mismo día: no se guarda de nuevo.
    if (ultima >= PRIMERA_FILA_DATOS) {
      const idx = {};
      ['id_reg', 'fecha_reg', 'enc_cedula', 'tematica'].forEach(h => idx[h] = ENCABEZADOS.indexOf(h));
      const datos = sh.getRange(PRIMERA_FILA_DATOS, 1, ultima - PRIMERA_FILA_DATOS + 1, ENCABEZADOS.length).getValues();
      const repetido = datos.some(r =>
        String(r[idx.id_reg]) !== id &&
        txt_(r[idx.enc_cedula]) === base.enc_cedula &&
        String(r[idx.tematica]) === base.tematica &&
        diaDe_(r[idx.fecha_reg]) === diaDe_(fecha)
      );
      if (repetido) {
        throw new Error('Ya existe un registro de esta persona encargada con la misma temática hoy.');
      }
    }
    const inicio = Math.max(sh.getLastRow() + 1, PRIMERA_FILA_DATOS);
    COLUMNAS_TEXTO.forEach(nombre => {
      sh.getRange(inicio, ENCABEZADOS.indexOf(nombre) + 1, filas.length, 1).setNumberFormat('@');
    });
    sh.getRange(inicio, 1, filas.length, ENCABEZADOS.length).setValues(filas);
  } finally {
    lock.releaseLock();
  }

  return { id: id, filas: filas.length };
}

/* ------------------------------------------------------------------ */
/* Utilidades de hoja y cascada                                        */
/* ------------------------------------------------------------------ */

/**
 * Prepara la pestaña form_sen: escribe encabezados si la fila 1 está vacía
 * y marca como texto las columnas de códigos y cédula. Ejecutar una vez.
 */
function inicializarEncabezados() {
  const sh = hojaRegistros_();
  if (sh.getRange(FILA_ETIQUETAS, 1).getValue() === '') {
    sh.getRange(FILA_ETIQUETAS, 1, 1, ENCABEZADOS.length)
      .setValues([ENCABEZADOS.map(h => ETIQUETAS[h] || h)])
      .setFontWeight('bold').setWrap(true);
    sh.getRange(FILA_ENCABEZADOS, 1, 1, ENCABEZADOS.length)
      .setValues([ENCABEZADOS]).setFontWeight('bold').setFontColor('#6b7280');
    sh.setFrozenRows(FILA_ENCABEZADOS);
  }
  COLUMNAS_TEXTO.forEach(nombre => {
    sh.getRange(PRIMERA_FILA_DATOS, ENCABEZADOS.indexOf(nombre) + 1, sh.getMaxRows() - PRIMERA_FILA_DATOS + 1, 1).setNumberFormat('@');
  });
}

function hojaRegistros_() {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(HOJA_REGISTROS);
  if (!sh) throw new Error('No existe la pestaña ' + HOJA_REGISTROS + '.');
  return sh;
}

/**
 * Construye la cascada desde dpa_limites. Los códigos se rellenan con ceros a la izquierda
 * por si la hoja los devuelve como número.
 */
function obtenerCascada_() {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(HOJA_LIMITES);
  if (!sh) throw new Error('No existe la pestaña ' + HOJA_LIMITES + '.');
  const datos = sh.getDataRange().getValues();
  const enc = datos[0].map(v => String(v).trim());
  const col = nombre => enc.indexOf(nombre);
  const iParr = col('DPA_PARROQ'), iDesPar = col('DPA_DESPAR');
  const iCant = col('DPA_CANTON'), iDesCan = col('DPA_DESCAN');
  const iProv = col('DPA_PROVIN'), iDesPro = col('DPA_DESPRO');
  if ([iParr, iDesPar, iCant, iDesCan, iProv, iDesPro].some(i => i < 0)) {
    throw new Error('Los encabezados de ' + HOJA_LIMITES + ' no son los esperados.');
  }

  const provs = new Map(), cants = new Map(), parrs = new Map();
  for (let i = 1; i < datos.length; i++) {
    const r = datos[i];
    if (r[iParr] === '') continue;
    const prov = pad_(r[iProv], 2);
    const cant = pad_(r[iCant], 4);
    const parr = pad_(r[iParr], 6);
    if (!provs.has(prov)) {
      provs.set(prov, { cod: prov, nom: txt_(r[iDesPro]), zona: PROVINCIA_ZONA[prov] || '' });
    }
    if (!cants.has(cant)) {
      cants.set(cant, { cod: cant, nom: txt_(r[iDesCan]), prov: prov });
    }
    parrs.set(parr, { cod: parr, nom: txt_(r[iDesPar]), cant: cant });
  }

  return {
    zonas: ZONAS,
    provincias: Array.from(provs.values()),
    cantones: Array.from(cants.values()),
    parroquias: Array.from(parrs.values())
  };
}

/* ------------------------------------------------------------------ */
/* Validación del lado del servidor                                    */
/* ------------------------------------------------------------------ */

function validarDatos_(d, cas) {
  const e = [];

  // Cascada: cada nivel debe pertenecer al anterior.
  const zona = ZONAS.find(z => z.cod === txt_(d.zona));
  const prov = cas.provincias.find(p => p.cod === txt_(d.provincia));
  const cant = cas.cantones.find(c => c.cod === txt_(d.canton));
  const parr = cas.parroquias.find(p => p.cod === txt_(d.parroquia));
  if (!zona) e.push('Coordinación zonal no válida.');
  if (!prov) e.push('Provincia no válida.');
  if (!cant || !prov || cant.prov !== prov.cod) e.push('El cantón no corresponde a la provincia.');
  if (!parr || !cant || parr.cant !== cant.cod) e.push('La parroquia no corresponde al cantón.');

  // Ubicación: número válido dentro de Ecuador (incluye Galápagos).
  if (!/^-?\d+(\.\d+)?$/.test(txt_(d.latitud)) || !/^-?\d+(\.\d+)?$/.test(txt_(d.longitud)) ||
      !coordenadasValidas_(Number(d.latitud), Number(d.longitud))) {
    e.push('Punto no válido: seleccione el punto en el mapa o ingrese coordenadas dentro de Ecuador.');
  } else if (!enTierra_(Number(d.latitud), Number(d.longitud))) {
    e.push('El punto está en el mar. Seleccione un punto en tierra firme.');
  }

  // Personas.
  if (!txt_(d.enc_nombre)) e.push('Falta el nombre de la persona encargada.');
  if (!txt_(d.enc_apell)) e.push('Falta el apellido de la persona encargada.');
  if (!/^\d{10}$/.test(txt_(d.enc_cedula))) e.push('La cédula debe tener 10 dígitos.');
  if (!resolverActor_(d.actor)) e.push('Actor no válido.');
  if (!TEMATICAS.some(t => t.cod === d.tematica)) e.push('Temática no válida.');
  if (!txt_(d.sens_nom)) e.push('Falta el nombre de la persona sensibilizada.');
  if (!txt_(d.sens_apell)) e.push('Falta el apellido de la persona sensibilizada.');

  // Desgloses: enteros mayores o iguales a 0.
  DESGLOSES.forEach(g => {
    const bloque = d[g.payload] || {};
    g.campos.forEach(c => {
      const v = bloque[c.key];
      if (!Number.isInteger(v) || v < 0) e.push('Valor no válido en ' + c.nom + '.');
    });
  });
  if (e.length) return e;

  // Totales: género y etnia deben sumar lo mismo que grupo etario.
  const total = sumaBloque_(d.edad);
  if (sumaBloque_(d.genero) !== total) {
    e.push('El total por género debe ser igual al total por grupo etario (' + total + ').');
  }
  if (sumaBloque_(d.etnia) !== total) {
    e.push('El total por autoidentificación étnica debe ser igual al total por grupo etario (' + total + ').');
  }
  return e;
}

function sumaBloque_(bloque) {
  return Object.values(bloque || {}).reduce((a, b) => a + Number(b || 0), 0);
}

/* ------------------------------------------------------------------ */
/* Acciones para la PWA (JSONP, con token)                             */
/* ------------------------------------------------------------------ */

/**
 * Acciones: accion=logo | accion=guardar&datos=<json>. Cada una exige el token.
 * El token se guarda en Propiedades del script con la clave TOKEN_FORMULARIO.
 */
function manejarAccion_(p) {
  if (!tokenValido_(p.token)) return { ok: false, error: 'Acceso no autorizado.' };
  if (p.accion === 'logo') {
    return { ok: true, logo: obtenerLogoInstitucional_() };
  }
  if (p.accion === 'guardar') {
    let datos;
    try { datos = JSON.parse(p.datos || ''); } catch (_) { return { ok: false, error: 'Datos no válidos.' }; }
    try {
      return Object.assign({ ok: true }, guardarRegistro(datos));
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
  return { ok: false, error: 'Acción no reconocida.' };
}

function tokenValido_(token) {
  const esperado = PropertiesService.getScriptProperties().getProperty('TOKEN_FORMULARIO');
  return !!esperado && String(token || '') === esperado;
}

/** Respuesta JSONP (evita CORS desde GitHub Pages). */
function responderJsonp_(p, obj) {
  const json = JSON.stringify(obj);
  const cb = String(p.callback || '').replace(/[^\w$.]/g, '');
  if (cb) {
    return ContentService.createTextOutput(cb + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ */
/* Ubicación: límites y conversión a UTM WGS84                         */
/* ------------------------------------------------------------------ */

const LIMITES_ECUADOR = { latMin: -5.1, latMax: 1.8, lonMin: -92.5, lonMax: -75.1 };

/** Contorno de tierra firme de Ecuador (continente y Galápagos), simplificado. Natural Earth 10m. */
const TIERRA_ECUADOR = [[[-78.8282,1.4342],[-78.7706,1.3936],[-78.749,1.3649],[-78.7202,1.3413],[-78.6842,1.2822],[-78.6662,1.267],[-78.641,1.2602],[-78.6122,1.267],[-78.6014,1.2636],[-78.5978,1.2349],[-78.569,1.1961],[-78.5546,1.2045],[-78.5402,1.2045],[-78.4862,1.1927],[-78.3746,1.0745],[-78.3314,1.0458],[-78.2486,1.0205],[-78.119,0.9208],[-78.0794,0.9006],[-78.0074,0.8989],[-77.939,0.8719],[-77.9174,0.8752],[-77.903,0.8313],[-77.849,0.8094],[-77.8094,0.8128],[-77.7266,0.8432],[-77.705,0.8432],[-77.6726,0.8195],[-77.6654,0.7469],[-77.6438,0.7165],[-77.579,0.6709],[-77.543,0.6557],[-77.5106,0.6608],[-77.4674,0.6507],[-77.453,0.6017],[-77.4494,0.497],[-77.435,0.4345],[-77.4242,0.4075],[-77.399,0.3872],[-77.255,0.3535],[-77.2082,0.3349],[-77.1866,0.3349],[-77.1362,0.3552],[-77.0822,0.3484],[-77.0462,0.3062],[-77.0138,0.2961],[-76.9454,0.2876],[-76.8986,0.2454],[-76.8842,0.2403],[-76.7978,0.2505],[-76.751,0.2319],[-76.733,0.2336],[-76.7366,0.2724],[-76.7258,0.2775],[-76.6286,0.2589],[-76.5854,0.2218],[-76.5638,0.2167],[-76.5242,0.2319],[-76.427,0.242],[-76.409,0.2538],[-76.4198,0.3214],[-76.4162,0.4024],[-76.3838,0.4007],[-76.3658,0.4075],[-76.3406,0.4362],[-76.301,0.4615],[-76.2614,0.4278],[-76.2254,0.4075],[-76.1354,0.3974],[-76.121,0.3518],[-76.0526,0.3636],[-75.9734,0.2522],[-75.9518,0.2032],[-75.8654,0.1441],[-75.8582,0.1306],[-75.8186,0.1002],[-75.7538,0.0732],[-75.707,0.0732],[-75.6458,0.085],[-75.6278,0.0782],[-75.599,0.0512],[-75.5702,0.0377],[-75.5234,-0.0045],[-75.4658,-0.04],[-75.4226,-0.0619],[-75.365,-0.0721],[-75.2822,-0.1075],[-75.329,-0.1447],[-75.3434,-0.1497],[-75.3938,-0.1447],[-75.4298,-0.1632],[-75.455,-0.1615],[-75.5378,-0.1193],[-75.5882,-0.1193],[-75.6242,-0.1058],[-75.6386,-0.1109],[-75.6422,-0.1295],[-75.6386,-0.1514],[-75.6206,-0.1801],[-75.5774,-0.1835],[-75.545,-0.2105],[-75.4946,-0.2325],[-75.4838,-0.2477],[-75.4514,-0.3608],[-75.4334,-0.403],[-75.4046,-0.4419],[-75.3758,-0.4672],[-75.347,-0.4706],[-75.3002,-0.5111],[-75.2966,-0.5229],[-75.2858,-0.5297],[-75.2714,-0.5263],[-75.2606,-0.5432],[-75.257,-0.6327],[-75.2894,-0.6563],[-75.2894,-0.7171],[-75.2966,-0.7475],[-75.2534,-0.8978],[-75.2534,-0.9332],[-75.2282,-0.9704],[-75.347,-0.9754],[-75.4082,-0.9147],[-75.5594,-1.5023],[-75.5738,-1.5377],[-75.5954,-1.5664],[-75.653,-1.6171],[-76.0922,-2.1287],[-76.1498,-2.1743],[-76.625,-2.5374],[-76.6682,-2.5644],[-77.867,-2.9899],[-77.9426,-3.0541],[-78.0434,-3.1892],[-78.1046,-3.2449],[-78.1478,-3.3226],[-78.1982,-3.3631],[-78.1982,-3.385],[-78.155,-3.4289],[-78.1622,-3.4779],[-78.1982,-3.488],[-78.227,-3.5066],[-78.2558,-3.4104],[-78.3134,-3.3867],[-78.3494,-3.3901],[-78.3602,-3.4087],[-78.353,-3.434],[-78.3638,-3.488],[-78.3746,-3.5286],[-78.4034,-3.5944],[-78.3998,-3.6805],[-78.425,-3.689],[-78.4142,-3.7717],[-78.4214,-3.7903],[-78.443,-3.8156],[-78.4718,-3.8308],[-78.4862,-3.868],[-78.497,-3.949],[-78.515,-3.9608],[-78.551,-3.9693],[-78.5618,-3.9794],[-78.5654,-4.0554],[-78.5762,-4.0993],[-78.6374,-4.2276],[-78.6554,-4.2901],[-78.6734,-4.3053],[-78.6842,-4.3273],[-78.6734,-4.4016],[-78.6626,-4.4201],[-78.6374,-4.4353],[-78.641,-4.4505],[-78.6698,-4.4927],[-78.6698,-4.5316],[-78.6806,-4.567],[-78.7202,-4.5924],[-78.8534,-4.6515],[-78.9002,-4.6937],[-78.929,-4.7477],[-78.929,-4.7747],[-78.9038,-4.8203],[-78.9002,-4.844],[-78.911,-4.8642],[-78.9794,-4.8744],[-78.9902,-4.8896],[-79.0082,-4.9605],[-79.0622,-5.0111],[-79.1054,-4.9807],[-79.1414,-4.9824],[-79.1918,-4.9672],[-79.2818,-4.9672],[-79.3034,-4.9605],[-79.3394,-4.9048],[-79.379,-4.8845],[-79.397,-4.8473],[-79.451,-4.8102],[-79.4618,-4.7697],[-79.487,-4.7207],[-79.4978,-4.6599],[-79.5266,-4.6177],[-79.5266,-4.5958],[-79.5014,-4.5417],[-79.5266,-4.5198],[-79.5518,-4.5198],[-79.5806,-4.5029],[-79.631,-4.4522],[-79.6562,-4.4387],[-79.6958,-4.4438],[-79.7282,-4.464],[-79.7966,-4.4843],[-79.8326,-4.4792],[-79.9046,-4.3982],[-79.9838,-4.3881],[-80.0306,-4.3593],[-80.081,-4.3087],[-80.135,-4.2935],[-80.1386,-4.2834],[-80.1854,-4.2901],[-80.2142,-4.3053],[-80.2394,-4.3695],[-80.2538,-4.3864],[-80.3834,-4.4759],[-80.4086,-4.4775],[-80.4266,-4.4708],[-80.4842,-4.4336],[-80.4914,-4.4134],[-80.4878,-4.3965],[-80.3546,-4.2209],[-80.3438,-4.1989],[-80.3906,-4.204],[-80.4338,-4.2175],[-80.4698,-4.2124],[-80.4914,-4.1685],[-80.4914,-4.1179],[-80.513,-4.0841],[-80.513,-4.0638],[-80.4914,-4.0149],[-80.4662,-3.9879],[-80.4266,-3.9811],[-80.387,-3.9896],[-80.3258,-4.0149],[-80.3042,-4.0047],[-80.2574,-3.944],[-80.1818,-3.9085],[-80.1638,-3.8899],[-80.1638,-3.8798],[-80.189,-3.8578],[-80.1998,-3.8021],[-80.2214,-3.77],[-80.225,-3.7413],[-80.2178,-3.7177],[-80.225,-3.6991],[-80.225,-3.6721],[-80.2142,-3.6417],[-80.225,-3.591],[-80.2502,-3.5775],[-80.2394,-3.5134],[-80.2502,-3.4982],[-80.2718,-3.4864],[-80.2754,-3.4644],[-80.2646,-3.4256],[-80.3402,-3.3935],[-80.3402,-3.3682],[-80.3294,-3.3597],[-80.3078,-3.3209],[-80.3222,-3.3563],[-80.315,-3.3766],[-80.3006,-3.3665],[-80.297,-3.3361],[-80.2862,-3.3209],[-80.2574,-3.3479],[-80.1746,-3.3276],[-80.135,-3.3276],[-80.1098,-3.2972],[-80.0594,-3.2044],[-80.0378,-3.2077],[-80.0342,-3.2314],[-80.0414,-3.2803],[-80.009,-3.2415],[-79.9514,-3.1976],[-79.937,-3.1537],[-79.9334,-3.1149],[-79.8758,-3.0051],[-79.8866,-2.9882],[-79.883,-2.9646],[-79.8362,-2.8075],[-79.8002,-2.7417],[-79.775,-2.659],[-79.7354,-2.6117],[-79.7282,-2.5931],[-79.7246,-2.5695],[-79.7318,-2.5256],[-79.7462,-2.4901],[-79.7498,-2.485],[-79.7894,-2.4817],[-79.8398,-2.377],[-79.8398,-2.3044],[-79.847,-2.2588],[-79.8398,-2.2098],[-79.8686,-2.1608],[-79.8542,-2.1203],[-79.8614,-2.1085],[-79.847,-2.0916],[-79.8182,-2.0798],[-79.8074,-2.046],[-79.7714,-2.0274],[-79.7642,-2.0055],[-79.8326,-2.0443],[-79.8362,-2.0696],[-79.8758,-2.0747],[-79.883,-2.0831],[-79.901,-2.1558],[-79.8974,-2.2132],[-79.865,-2.2672],[-79.8614,-2.2976],[-79.8794,-2.4918],[-79.8974,-2.5441],[-79.9226,-2.5745],[-79.9982,-2.6083],[-80.009,-2.6032],[-80.0126,-2.5897],[-80.045,-2.5897],[-80.063,-2.5779],[-80.0702,-2.561],[-80.027,-2.5256],[-80.0126,-2.4884],[-80.0018,-2.48],[-79.9766,-2.4766],[-79.955,-2.4968],[-79.9442,-2.4985],[-79.9298,-2.4833],[-79.937,-2.4631],[-79.9406,-2.4833],[-79.955,-2.48],[-79.9766,-2.4563],[-80.0342,-2.4732],[-80.0414,-2.4597],[-80.0162,-2.3955],[-80.009,-2.3584],[-79.9766,-2.3483],[-79.9514,-2.3077],[-79.9838,-2.3263],[-80.0126,-2.3263],[-80.0342,-2.3466],[-80.0774,-2.458],[-80.1746,-2.5863],[-80.207,-2.6015],[-80.2214,-2.6235],[-80.2322,-2.6286],[-80.243,-2.6286],[-80.2538,-2.6117],[-80.2718,-2.6049],[-80.279,-2.6134],[-80.279,-2.6488],[-80.2502,-2.6792],[-80.243,-2.6995],[-80.2538,-2.7299],[-80.3222,-2.7113],[-80.3978,-2.6488],[-80.4302,-2.6421],[-80.4662,-2.6184],[-80.5742,-2.4935],[-80.657,-2.4158],[-80.7182,-2.3905],[-80.7506,-2.3922],[-80.8046,-2.3753],[-80.8226,-2.3668],[-80.8622,-2.3297],[-80.9126,-2.3195],[-80.9342,-2.2604],[-80.9522,-2.2368],[-81.0026,-2.1929],[-81.0134,-2.1676],[-81.0026,-2.1642],[-80.9918,-2.176],[-80.9486,-2.1862],[-80.945,-2.203],[-80.9306,-2.2165],[-80.9054,-2.2165],[-80.8694,-2.203],[-80.819,-2.1625],[-80.7794,-2.1422],[-80.7434,-2.1034],[-80.7362,-2.0443],[-80.7614,-1.9734],[-80.7578,-1.9633],[-80.7326,-1.9531],[-80.7326,-1.9042],[-80.783,-1.737],[-80.855,-1.6036],[-80.8514,-1.5766],[-80.8154,-1.5529],[-80.819,-1.5006],[-80.801,-1.4803],[-80.7722,-1.4786],[-80.765,-1.4651],[-80.765,-1.3908],[-80.7614,-1.3773],[-80.7434,-1.3689],[-80.7434,-1.3436],[-80.8334,-1.2304],[-80.8838,-1.146],[-80.9162,-1.0649],[-80.909,-1.0447],[-80.8694,-1.0075],[-80.8262,-0.9501],[-80.7866,-0.9501],[-80.7614,-0.9366],[-80.747,-0.94],[-80.7218,-0.9315],[-80.7254,-0.94],[-80.6894,-0.9501],[-80.6534,-0.9231],[-80.6426,-0.9366],[-80.6174,-0.9417],[-80.5922,-0.9315],[-80.5706,-0.913],[-80.549,-0.8893],[-80.5166,-0.7424],[-80.4986,-0.6918],[-80.459,-0.6124],[-80.423,-0.5989],[-80.4194,-0.6259],[-80.405,-0.6462],[-80.3798,-0.658],[-80.3006,-0.6631],[-80.3006,-0.6495],[-80.3762,-0.636],[-80.3906,-0.6259],[-80.4158,-0.5736],[-80.4302,-0.5685],[-80.4374,-0.5584],[-80.4374,-0.533],[-80.4518,-0.4773],[-80.4662,-0.4452],[-80.4842,-0.4233],[-80.495,-0.3811],[-80.4842,-0.3676],[-80.4662,-0.3659],[-80.4338,-0.3388],[-80.3906,-0.2747],[-80.3726,-0.2223],[-80.351,-0.2156],[-80.3222,-0.1734],[-80.3042,-0.1886],[-80.2826,-0.1784],[-80.2322,-0.1396],[-80.171,-0.0754],[-80.1062,0.0073],[-80.099,0.0394],[-80.0666,0.0529],[-80.0414,0.1238],[-80.0378,0.1998],[-80.0486,0.318],[-80.0378,0.3568],[-80.0198,0.3467],[-80.0126,0.3248],[-80.0054,0.3248],[-79.991,0.3653],[-79.9982,0.3872],[-80.0126,0.4007],[-80.045,0.4582],[-80.045,0.5004],[-80.027,0.5223],[-80.0162,0.5595],[-80.0378,0.6253],[-80.045,0.6372],[-80.0918,0.6523],[-80.1062,0.6794],[-80.1098,0.7385],[-80.099,0.7807],[-80.0774,0.8161],[-80.045,0.8398],[-80.0162,0.8296],[-79.9802,0.833],[-79.9658,0.8364],[-79.9478,0.855],[-79.8614,0.8769],[-79.8218,0.8972],[-79.7642,0.9546],[-79.6814,0.985],[-79.6562,1.0036],[-79.649,0.985],[-79.6706,0.9208],[-79.667,0.9073],[-79.6346,0.8803],[-79.6166,0.8448],[-79.631,0.8904],[-79.649,0.9073],[-79.6418,0.9225],[-79.6418,0.9715],[-79.6166,0.9968],[-79.5734,0.9833],[-79.523,1.0103],[-79.4582,1.0728],[-79.4366,1.0779],[-79.3646,1.0728],[-79.325,1.0863],[-79.2818,1.0863],[-79.271,1.0931],[-79.2494,1.0796],[-79.1666,1.0998],[-79.1486,1.11],[-79.073,1.2096],[-79.0586,1.218],[-79.0334,1.2096],[-79.0118,1.1927],[-79.001,1.1724],[-78.9902,1.1201],[-78.9722,1.1302],[-78.9614,1.1454],[-78.9542,1.2079],[-78.929,1.2433],[-78.9182,1.2298],[-78.9002,1.2366],[-78.893,1.245],[-78.8894,1.2704],[-78.8714,1.2889],[-78.8534,1.2923],[-78.8138,1.2771],[-78.821,1.2923],[-78.8606,1.2991],[-78.875,1.3058],[-78.8822,1.3193],[-78.8714,1.3447],[-78.8318,1.3818],[-78.8282,1.4342]],[[-80.0594,-2.6623],[-80.0162,-2.664],[-79.9442,-2.7062],[-79.9046,-2.7181],[-79.9046,-2.7248],[-79.9154,-2.7451],[-79.9766,-2.7755],[-79.9946,-2.7974],[-80.0666,-2.9241],[-80.0954,-2.946],[-80.0954,-2.9697],[-80.1314,-3.0203],[-80.1674,-3.0169],[-80.2034,-3.0338],[-80.2286,-3.0321],[-80.2646,-3.0186],[-80.2718,-2.9967],[-80.2646,-2.9612],[-80.261,-2.8413],[-80.2106,-2.7248],[-80.0594,-2.6623]],[[-89.6607,-1.3402],[-89.6355,-1.3486],[-89.6139,-1.3706],[-89.6139,-1.3925],[-89.6427,-1.401],[-89.6751,-1.3976],[-89.7579,-1.3604],[-89.7363,-1.3402],[-89.6607,-1.3402]],[[-90.4167,-1.2304],[-90.3699,-1.2642],[-90.3663,-1.2794],[-90.3771,-1.2929],[-90.3951,-1.298],[-90.3915,-1.3148],[-90.3987,-1.3267],[-90.4311,-1.3452],[-90.4743,-1.3419],[-90.5247,-1.3064],[-90.4995,-1.2676],[-90.4851,-1.222],[-90.4707,-1.2169],[-90.4635,-1.2304],[-90.4419,-1.2254],[-90.4167,-1.2304]],[[-89.3187,-0.6799],[-89.2971,-0.6934],[-89.2827,-0.6934],[-89.2575,-0.6816],[-89.2539,-0.7188],[-89.2719,-0.7593],[-89.3007,-0.7965],[-89.3331,-0.8201],[-89.3691,-0.8302],[-89.3871,-0.8741],[-89.4195,-0.9197],[-89.4519,-0.9349],[-89.4987,-0.9349],[-89.5455,-0.9569],[-89.5851,-0.9349],[-89.6283,-0.9265],[-89.6319,-0.9163],[-89.6139,-0.891],[-89.5527,-0.8539],[-89.5419,-0.8201],[-89.4879,-0.8083],[-89.4627,-0.7644],[-89.4123,-0.7137],[-89.3763,-0.7002],[-89.3655,-0.6901],[-89.3187,-0.6799]],[[-90.1935,-0.5381],[-90.1791,-0.5482],[-90.1971,-0.6141],[-90.1899,-0.6411],[-90.2007,-0.6766],[-90.1971,-0.6816],[-90.2151,-0.6884],[-90.2583,-0.7441],[-90.3123,-0.7441],[-90.3195,-0.7475],[-90.3231,-0.7661],[-90.3375,-0.7762],[-90.3735,-0.7779],[-90.4275,-0.7627],[-90.4455,-0.7509],[-90.4815,-0.7019],[-90.5175,-0.7002],[-90.5463,-0.6816],[-90.5463,-0.6208],[-90.5283,-0.5702],[-90.4959,-0.5313],[-90.4599,-0.5145],[-90.4383,-0.5111],[-90.4095,-0.5178],[-90.3807,-0.5043],[-90.2871,-0.4942],[-90.2655,-0.4824],[-90.2439,-0.4976],[-90.2403,-0.528],[-90.1935,-0.5381]],[[-91.3995,-0.4537],[-91.4787,-0.4858],[-91.5075,-0.4908],[-91.5399,-0.4722],[-91.5903,-0.4554],[-91.6083,-0.457],[-91.6119,-0.4419],[-91.6443,-0.403],[-91.6587,-0.3355],[-91.6731,-0.2983],[-91.6695,-0.2848],[-91.5795,-0.2865],[-91.5435,-0.2679],[-91.4679,-0.251],[-91.3995,-0.3085],[-91.3995,-0.4537]],[[-90.5643,-0.2848],[-90.5499,-0.2933],[-90.5571,-0.3101],[-90.5859,-0.3642],[-90.6039,-0.3692],[-90.6291,-0.3676],[-90.6687,-0.354],[-90.7407,-0.354],[-90.7947,-0.3304],[-90.8199,-0.3388],[-90.8487,-0.2764],[-90.8739,-0.2713],[-90.8307,-0.2122],[-90.8343,-0.1818],[-90.8271,-0.1649],[-90.8091,-0.1514],[-90.7911,-0.148],[-90.7803,-0.1531],[-90.7767,-0.148],[-90.7587,-0.1615],[-90.6327,-0.2021],[-90.5787,-0.2595],[-90.5535,-0.2781],[-90.5643,-0.2848]],[[-90.8127,-0.7306],[-90.7911,-0.739],[-90.7911,-0.7542],[-90.8307,-0.7745],[-90.8595,-0.8724],[-90.8595,-0.9147],[-90.8811,-0.9096],[-90.9279,-0.9704],[-90.9639,-0.9602],[-91.0143,-0.9687],[-91.0467,-0.9923],[-91.1583,-1.0295],[-91.2879,-1.0177],[-91.3995,-1.0177],[-91.4211,-1.0126],[-91.4355,-0.9974],[-91.4463,-0.9417],[-91.4787,-0.9349],[-91.5039,-0.8961],[-91.4931,-0.8505],[-91.4643,-0.8083],[-91.4355,-0.7779],[-91.3203,-0.7019],[-91.3095,-0.6833],[-91.2339,-0.6614],[-91.2123,-0.6647],[-91.1799,-0.6816],[-91.1583,-0.6783],[-91.1367,-0.6546],[-91.1295,-0.6242],[-91.1151,-0.6073],[-91.1007,-0.6141],[-91.0863,-0.5972],[-91.0863,-0.582],[-91.1187,-0.5516],[-91.1619,-0.5381],[-91.2087,-0.4841],[-91.2375,-0.4148],[-91.2375,-0.376],[-91.2771,-0.3608],[-91.2915,-0.3388],[-91.3527,-0.3068],[-91.3743,-0.2814],[-91.3743,-0.2494],[-91.3923,-0.2375],[-91.4067,-0.2156],[-91.4031,-0.1953],[-91.3815,-0.1886],[-91.4067,-0.148],[-91.4139,-0.0619],[-91.4247,-0.0281],[-91.4463,-0.0113],[-91.4751,-0.0113],[-91.5615,-0.0518],[-91.5831,-0.0417],[-91.6047,-0.0146],[-91.6047,0.0022],[-91.5219,0.0461],[-91.5039,0.0664],[-91.4967,0.1069],[-91.4715,0.0985],[-91.4535,0.1036],[-91.3995,0.1221],[-91.3815,0.1475],[-91.3671,0.1508],[-91.3383,0.1542],[-91.3239,0.139],[-91.3095,0.085],[-91.2951,0.0765],[-91.2843,0.0326],[-91.2483,-0.0045],[-91.2087,-0.0113],[-91.2015,-0.0281],[-91.2015,-0.0991],[-91.1835,-0.2105],[-91.1727,-0.2291],[-91.1259,-0.2764],[-91.1259,-0.3],[-91.0035,-0.3726],[-90.9891,-0.4013],[-90.9711,-0.4182],[-90.9567,-0.4216],[-90.9639,-0.4419],[-90.9495,-0.5212],[-90.9567,-0.5398],[-90.9819,-0.5634],[-90.9891,-0.5786],[-90.9675,-0.5651],[-90.9603,-0.5736],[-90.9567,-0.6073],[-90.9135,-0.6141],[-90.8919,-0.6259],[-90.8955,-0.6479],[-90.8703,-0.6546],[-90.8595,-0.6647],[-90.8523,-0.6766],[-90.8595,-0.6901],[-90.8451,-0.6951],[-90.8127,-0.7306]],[[-90.4995,0.2809],[-90.5247,0.2876],[-90.5463,0.3113],[-90.5427,0.3332],[-90.5247,0.3501],[-90.4815,0.3653],[-90.4347,0.3467],[-90.4167,0.3315],[-90.4095,0.3113],[-90.4131,0.2961],[-90.4563,0.2674],[-90.4743,0.2623],[-90.4887,0.2674],[-90.4995,0.2809]],[[-90.7983,0.654],[-90.7587,0.6304],[-90.7443,0.5848],[-90.7623,0.5544],[-90.8055,0.5713],[-90.7983,0.5932],[-90.8055,0.6355],[-90.7983,0.654]],[[-78.9002,1.3734],[-78.893,1.3126],[-78.911,1.245],[-78.9362,1.2569],[-78.9578,1.2366],[-78.9938,1.2687],[-78.9938,1.2873],[-78.9794,1.3075],[-78.9002,1.3734]],[[-79.8182,-2.4867],[-79.8074,-2.512],[-79.7858,-2.5205],[-79.7714,-2.5424],[-79.793,-2.5745],[-79.829,-2.5914],[-79.8326,-2.6353],[-79.8578,-2.6505],[-79.8758,-2.6505],[-79.883,-2.6269],[-79.847,-2.534],[-79.8182,-2.4867]]];

function dentroAnillo_(x, y, ring) {
  let dentro = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) dentro = !dentro;
  }
  return dentro;
}

function distanciaSegmento_(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  let t = l2 ? ((x - x1) * dx + (y - y1) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x1 + t * dx - x, y1 + t * dy - y);
}

function distanciaAnillo_(x, y, ring) {
  let m = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    m = Math.min(m, distanciaSegmento_(x, y, ring[j][0], ring[j][1], ring[i][0], ring[i][1]));
  }
  return m;
}

/** Tierra firme: dentro del contorno o a menos de ~1 km de la costa. */
function enTierra_(lat, lon) {
  if (TIERRA_ECUADOR.some(r => dentroAnillo_(lon, lat, r))) return true;
  return TIERRA_ECUADOR.some(r => distanciaAnillo_(lon, lat, r) < 0.009);
}

function coordenadasValidas_(lat, lon) {
  return !isNaN(lat) && !isNaN(lon) &&
    lat >= LIMITES_ECUADOR.latMin && lat <= LIMITES_ECUADOR.latMax &&
    lon >= LIMITES_ECUADOR.lonMin && lon <= LIMITES_ECUADOR.lonMax;
}

/** Zona UTM según la convención del proyecto: 17 (continente), 16 y 15 (Galápagos). */
function zonaUtm_(lon) {
  if (lon < -84) return lon < -90 ? 15 : 16;
  return 17;
}

/**
 * Convierte lat/lon WGS84 a UTM (elipsoide WGS84, factor de escala 0,9996).
 * Devuelve la zona con hemisferio (p. ej. "17S"), el este y el norte en metros.
 */
function latLonToUtm_(lat, lon) {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996;
  const e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const zona = zonaUtm_(lon);
  const rad = Math.PI / 180;
  const phi = lat * rad, lam = lon * rad, lam0 = ((zona - 1) * 6 - 180 + 3) * rad;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) * Math.sin(phi));
  const T = Math.tan(phi) * Math.tan(phi);
  const C = ep2 * Math.cos(phi) * Math.cos(phi);
  const A = Math.cos(phi) * (lam - lam0);
  const M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * Math.pow(e2, 3) / 256) * phi
    - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(2 * phi)
    + (15 * e2 * e2 / 256 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(4 * phi)
    - (35 * Math.pow(e2, 3) / 3072) * Math.sin(6 * phi));
  let este = k0 * N * (A + (1 - T + C) * Math.pow(A, 3) / 6
    + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5) / 120) + 500000;
  let norte = k0 * (M + N * Math.tan(phi) * (A * A / 2
    + (5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4) / 24
    + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6) / 720));
  const hemisferio = lat >= 0 ? 'N' : 'S';
  if (lat < 0) norte += 10000000;
  return {
    zona: zona + hemisferio,
    este: Math.round(este * 100) / 100,
    norte: Math.round(norte * 100) / 100
  };
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Devuelve la fecha (yyyy-MM-dd) de un valor de la hoja, sea texto o fecha. */
function diaDe_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, ZONA_HORARIA, 'yyyy-MM-dd');
  return String(v).substring(0, 10);
}

function txt_(v) {
  return (v === undefined || v === null) ? '' : String(v).trim();
}

function pad_(v, n) {
  return txt_(v).padStart(n, '0');
}
