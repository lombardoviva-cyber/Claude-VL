/**
 * Voz Ejecutiva: lista de espera.
 * Guarda cada inscripción en esta planilla y manda los 2 regalos por Gmail.
 *
 * Primera vez: elegir la función "instalar" arriba y tocar Ejecutar.
 */

const REGALOS = ['guia-de-hooks.pdf', 'checklist-perfil.pdf'];
const REMITENTE = 'Vero Lombardo';
const HOJA_LISTA = 'Lista de espera';
const HOJA_NEWS = 'Newsletter';
const COLUMNAS = {
  [HOJA_LISTA]: ['Fecha', 'Nombre', 'Email', 'Cargo', 'Objetivo', 'Aceptó recibir mails', 'Regalos'],
  [HOJA_NEWS]: ['Fecha', 'Nombre', 'Email']
};
const COL_REGALOS = 7;
const ENVIADO = 'Enviados';
const PENDIENTE = 'Pendiente';

/** Prepara las hojas, ubica los PDF en tu Drive y programa los reintentos. */
function instalar() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('LIBRO', libro.getId());

  Object.keys(COLUMNAS).forEach(function (nombre) {
    const hoja = libro.getSheetByName(nombre) || libro.insertSheet(nombre);
    if (hoja.getLastRow() === 0) {
      hoja.appendRow(COLUMNAS[nombre]);
      hoja.setFrozenRows(1);
    }
  });

  const ids = REGALOS.map(function (nombre) {
    const archivos = DriveApp.searchFiles(
      "title = '" + nombre + "' and mimeType = 'application/pdf' and 'me' in owners and trashed = false");
    if (!archivos.hasNext()) throw new Error('Falta subir a tu Drive el archivo ' + nombre + ' (con ese nombre exacto).');
    return archivos.next().getId();
  });
  props.setProperty('REGALOS', ids.join(','));

  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'reenviarPendientes') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('reenviarPendientes').timeBased().everyHours(1).create();

  console.log('Listo. Ya podés implementar la aplicación web.');
}

/** Te manda a vos el mail de los regalos, para ver cómo queda. */
function probarMail() {
  enviarRegalos_(Session.getEffectiveUser().getEmail(), 'Vero');
}

/** Muestra el formulario. */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Formulario')
    .setTitle('Voz Ejecutiva: lista de espera')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Recibe los datos cuando el formulario vive en otra página (la landing). */
function doPost(e) {
  const respuesta = inscribir((e && e.parameter) || {});
  return ContentService.createTextOutput(JSON.stringify(respuesta))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Valida, guarda y manda los regalos. Devuelve {ok, mail} o {ok:false, error}. */
function inscribir(datos) {
  try {
    if (datos.web) return { ok: true, mail: true }; // campo trampa: solo lo completan los robots

    const nombre = limpiar_(datos.nombre, 80);
    const email = limpiar_(datos.email, 254).toLowerCase();
    const esNews = datos.tipo === 'newsletter';
    const cargo = limpiar_(datos.cargo, 120);
    const objetivo = limpiar_(datos.objetivo, 160);

    if (!nombre || !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(email)) {
      return { ok: false, error: 'Completá tu nombre y un email válido.' };
    }
    if (!esNews && (!cargo || !objetivo || datos.acepto !== 'si')) {
      return { ok: false, error: 'Completá cargo y objetivo, y aceptá recibir los mails.' };
    }

    const candado = LockService.getScriptLock();
    candado.waitLock(20000);
    try {
      const hoja = hoja_(esNews ? HOJA_NEWS : HOJA_LISTA);
      const filaPrevia = buscarEmail_(hoja, email);

      if (esNews) {
        if (!filaPrevia) hoja.appendRow([new Date(), texto_(nombre), texto_(email)]);
        return { ok: true, mail: false };
      }
      if (filaPrevia) {
        return { ok: true, mail: hoja.getRange(filaPrevia, COL_REGALOS).getValue() === ENVIADO };
      }

      hoja.appendRow([new Date(), texto_(nombre), texto_(email), texto_(cargo), texto_(objetivo), 'Sí', PENDIENTE]);
      const fila = hoja.getLastRow();
      SpreadsheetApp.flush(); // primero queda guardada la persona; el mail viene después
      return { ok: true, mail: intentarEnvio_(hoja, fila, email, nombre) };
    } finally {
      candado.releaseLock();
    }
  } catch (err) {
    console.error(err);
    return { ok: false, error: 'No pudimos guardar tus datos. Probá de nuevo en un rato.' };
  }
}

/** Corre sola cada hora: manda los regalos que no salieron en el momento. */
function reenviarPendientes() {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(20000)) return;
  try {
    const hoja = hoja_(HOJA_LISTA);
    const filas = hoja.getDataRange().getValues();
    for (let i = 1; i < filas.length; i++) {
      if (filas[i][COL_REGALOS - 1] !== PENDIENTE) continue;
      if (MailApp.getRemainingDailyQuota() < 1) return;
      intentarEnvio_(hoja, i + 1, String(filas[i][2]), String(filas[i][1]));
    }
  } finally {
    candado.releaseLock();
  }
}

function intentarEnvio_(hoja, fila, email, nombre) {
  try {
    enviarRegalos_(email, nombre);
  } catch (err) {
    console.error('No salió el mail de la fila ' + fila + ': ' + err);
    return false;
  }
  hoja.getRange(fila, COL_REGALOS).setValue(ENVIADO);
  return true;
}

function enviarRegalos_(email, nombre) {
  const ids = PropertiesService.getScriptProperties().getProperty('REGALOS');
  if (!ids) throw new Error('Falta ejecutar "instalar".');
  const adjuntos = ids.split(',').map(function (id) { return DriveApp.getFileById(id).getBlob(); });

  const parrafos = [
    'Hola, ' + nombre + ':',
    'Ya estás en la lista de espera de Voz Ejecutiva. Te dejo adjuntos los 2 regalos:',
    '1. Guía de hooks para ejecutivos: para que tus posts se lean desde la primera línea.',
    '2. Checklist de perfil: los 3 segundos. Es lo que tarda alguien en decidir si te sigue.',
    'Empezá por el checklist: abrí tu perfil al lado y revisalo punto por punto.',
    'Agendá el 27 de enero: es la masterclass gratuita en vivo. Antes te mando el link por este mail.',
    'Si tenés una pregunta, respondeme acá.',
    'Vero Lombardo'
  ];
  const pie = 'Te escribo porque te anotaste en la lista de espera de Voz Ejecutiva. Si no querés recibir más mails, respondé BAJA.';

  MailApp.sendEmail({
    to: email,
    subject: 'Tus 2 regalos de Voz Ejecutiva',
    name: REMITENTE,
    body: parrafos.join('\n\n') + '\n\n--\n' + pie,
    htmlBody: '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#1E1E1E;max-width:560px">' +
      parrafos.map(function (p) { return '<p style="margin:0 0 16px">' + escapar_(p) + '</p>'; }).join('') +
      '<p style="margin:28px 0 0;padding-top:14px;border-top:1px solid #C9C9C9;font-size:13px;color:#5E5E5E">' + pie + '</p></div>',
    attachments: adjuntos
  });
}

function hoja_(nombre) {
  const id = PropertiesService.getScriptProperties().getProperty('LIBRO');
  if (!id) throw new Error('Falta ejecutar "instalar".');
  return SpreadsheetApp.openById(id).getSheetByName(nombre);
}

function buscarEmail_(hoja, email) {
  const filas = hoja.getDataRange().getValues();
  for (let i = 1; i < filas.length; i++) {
    if (String(filas[i][2]).toLowerCase() === email) return i + 1;
  }
  return 0;
}

function limpiar_(valor, largo) {
  return String(valor || '').replace(/\s+/g, ' ').trim().slice(0, largo);
}

/** Evita que un texto que empieza con =, +, - o @ se ejecute como fórmula en la planilla. */
function texto_(valor) {
  return /^[=+\-@']/.test(valor) ? "'" + valor : valor;
}

function escapar_(valor) {
  return valor.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
