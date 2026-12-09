// Actualiza precios y puntos del catálogo Mary Kay Argentina desde la página de pedidos.
//
// Corre dentro de ego-browser (usa la sesión de la página de pedidos que ya está abierta allí; la
// contraseña nunca pasa por este script):
//
//   ego-browser nodejs -e "await import('file:///C:/Users/Ezequiel/Documents/App-Mary-Kay-by-mel-para-consultoras/scripts/actualizar-catalogo.mjs')"
//
// Configuración: un archivo FUERA del repo, %USERPROFILE%\.bella\catalogo.json (el runtime de ego no ve
// las variables de entorno de la terminal):
//   { "supabaseUrl": "https://<ref>.supabase.co", "serviceRoleKey": "<clave service_role>" }
// La clave service_role es la única que puede llamar a apply_catalog_update: no la subas a ningún lado.
//
// Modo prueba (lee y valida, guarda lo leído en %USERPROFILE%\.bella\ultimo-catalogo.json y NO escribe
// en la base):
//   ego-browser nodejs -e "globalThis.MK_SOLO_PROBAR = true; await import('file:///C:/Users/Ezequiel/Documents/App-Mary-Kay-by-mel-para-consultoras/scripts/actualizar-catalogo.mjs')"
//
// Qué hace: lee las 4 categorías (como la página), arma la lista completa y la manda a la función
// `apply_catalog_update` de la base, que actualiza precio, puntos, nombre y foto, agrega lo nuevo,
// marca como no activo lo que ya no está y pasa el precio nuevo a los productos de las consultoras
// vinculados al catálogo (el costo de lo que ya tienen no cambia: queda en sus lotes).
// Si la sesión de Mary Kay se cerró o el catálogo llega incompleto, no toca nada y termina con error.

/* global taskSpace -- lo da el runtime de ego-browser */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CARPETA = join(homedir(), '.bella');
const BASE = 'https://order.marykayintouch.com.ar';
const GRID = '/on/demandware.store/Sites-marykayintouch-ar-Site/es_AR/Search-UpdateGrid';
const CATEGORIAS = {
  skincare: 'Cuidado de la Piel',
  makeup: 'Maquillaje',
  'body-sun': 'Cuidado del Cuerpo',
  fragrance: 'Fragancias',
};
/** Con menos que esto, casi seguro la lectura falló: no se actualiza nada. */
const MINIMO_PRODUCTOS = 200;

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}

/** Lee las tarjetas de producto del HTML de una categoría. Corre dentro de la página. */
function leerTarjetas(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const salida = [];
  for (const tile of doc.querySelectorAll('.product-tile')) {
    const texto = (tile.textContent || '').replace(/\s+/g, ' ').trim();
    const gtmEl = tile.matches('[data-gtmdata]') ? tile : tile.querySelector('[data-gtmdata]');
    let gtm = {};
    try {
      gtm = gtmEl ? JSON.parse(gtmEl.getAttribute('data-gtmdata')) : {};
    } catch {
      gtm = {};
    }
    const img = tile.querySelector('img');
    // El nombre del gtmdata trae entidades HTML (&oacute;): se decodifican con el parser de la página.
    const nombre = gtm.name
      ? new DOMParser().parseFromString(gtm.name, 'text/html').documentElement.textContent
      : null;
    salida.push({
      texto,
      nombre,
      precio: typeof gtm.price === 'number' ? gtm.price : null,
      esSet: tile.classList.contains('product-type-bundle'),
      // La foto real está en data-src; src es un marcador mientras carga.
      imagen: (img && (img.getAttribute('data-src') || img.getAttribute('src'))) || null,
    });
  }
  return salida;
}

/** Convierte una tarjeta en una fila de catálogo, o null si le falta algo indispensable. */
function aFila(tarjeta, categoria) {
  const sku = (tarjeta.texto.match(/SKU:\s*(\d{4,20})/) || [])[1];
  const puntos = (tarjeta.texto.match(/Puntos:\s*([\d.]+)/) || [])[1];
  const precioTexto = (tarjeta.texto.match(/\$\s*([\d.]+),(\d{2})/) || []).slice(1);
  const precio =
    tarjeta.precio ??
    (precioTexto.length === 2
      ? Number(precioTexto[0].replace(/\./g, '')) + Number(precioTexto[1]) / 100
      : null);
  const nombre = tarjeta.nombre?.replace(/\s+/g, ' ').trim();
  if (!sku || !nombre || precio === null || !(precio > 0)) return null;

  // El tono es lo que aparece entre el nombre y «SKU:» (por ejemplo «Medium 4»).
  const despuesDelNombre = tarjeta.texto.split(nombre)[1] ?? '';
  const tono = despuesDelNombre.split('SKU:')[0].trim() || null;

  let imagen = tarjeta.imagen;
  if (imagen && imagen.startsWith('/')) imagen = BASE + imagen;
  if (imagen && !imagen.startsWith(`${BASE}/`)) imagen = null;
  if (imagen && /defaultbackgroundimage|noimage/.test(imagen)) imagen = null;
  if (imagen) imagen = `${imagen.replace(/\?.*$/, '')}?sw=400&sh=400&sm=fit`;

  return {
    sku,
    nombre: nombre.slice(0, 160),
    tono: tono ? tono.slice(0, 80) : null,
    categoria,
    precio_centavos: Math.round(precio * 100),
    puntos: puntos ? Number(puntos.replace(/\./g, '')) : null,
    imagen_url: imagen && imagen.length <= 500 ? imagen : null,
    es_set: tarjeta.esSet,
    nuevo: /¡Nuevo!/.test(tarjeta.texto),
  };
}

async function leerCatalogo(page) {
  const porSku = new Map();
  for (const [cgid, categoria] of Object.entries(CATEGORIAS)) {
    const respuesta = await page.fetch(`${GRID}?cgid=${cgid}&start=0&sz=2000`);
    if (!respuesta.ok || /Login/i.test(respuesta.url)) {
      throw new Error(
        'La sesión de la página de pedidos de Mary Kay se cerró. Abrí ego-browser, entrá a ' +
          `${BASE} con tu usuario y volvé a correr este script.`,
      );
    }
    const tarjetas = await page.evaluate(leerTarjetas, respuesta.body);
    let validas = 0;
    for (const tarjeta of tarjetas) {
      const fila = aFila(tarjeta, categoria);
      if (!fila) continue;
      validas += 1;
      if (!porSku.has(fila.sku)) porSku.set(fila.sku, fila);
    }
    log(`${categoria}: ${tarjetas.length} tarjetas, ${validas} válidas`);
  }
  return [...porSku.values()];
}

async function aplicar(filas) {
  let config;
  try {
    config = JSON.parse(readFileSync(join(CARPETA, 'catalogo.json'), 'utf8'));
  } catch {
    throw new Error(
      `Falta la configuración en ${join(CARPETA, 'catalogo.json')} (supabaseUrl y serviceRoleKey).`,
    );
  }
  const url = config.supabaseUrl;
  const clave = config.serviceRoleKey;
  if (!url || !clave) throw new Error('catalogo.json necesita supabaseUrl y serviceRoleKey.');
  const respuesta = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/apply_catalog_update`, {
    method: 'POST',
    headers: {
      apikey: clave,
      Authorization: `Bearer ${clave}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_items: filas }),
  });
  const cuerpo = await respuesta.text();
  if (!respuesta.ok)
    throw new Error(`La base rechazó la actualización (${respuesta.status}): ${cuerpo}`);
  return JSON.parse(cuerpo);
}

const task = await taskSpace('actualizar catálogo Mary Kay');
const page = task.page('p1');
try {
  await page.goto(`${BASE}/`, { timeout: 60000 });
  const filas = await leerCatalogo(page);
  const conPuntos = filas.filter((f) => f.puntos !== null).length;
  log(`Catálogo leído: ${filas.length} productos (${conPuntos} con puntos).`);
  if (filas.length < MINIMO_PRODUCTOS) {
    throw new Error(
      `Llegaron solo ${filas.length} productos (mínimo ${MINIMO_PRODUCTOS}): no se actualiza nada.`,
    );
  }
  if (globalThis.MK_SOLO_PROBAR === true) {
    mkdirSync(CARPETA, { recursive: true });
    writeFileSync(join(CARPETA, 'ultimo-catalogo.json'), JSON.stringify(filas, null, 1));
    log(
      `Modo prueba: no se escribió nada en la base. Lo leído quedó en ${join(CARPETA, 'ultimo-catalogo.json')}.`,
    );
  } else {
    const resultado = await aplicar(filas);
    log('Listo:', JSON.stringify(resultado));
  }
} catch (error) {
  log('ERROR:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await task.finish({ keep: [] });
}
