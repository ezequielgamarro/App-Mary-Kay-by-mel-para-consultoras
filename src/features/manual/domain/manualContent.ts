/**
 * Contenido del Manual y de las respuestas de Bella. Sale de los documentos oficiales de la
 * empresa de diciembre de 2026 (Orden de Compra, Lista de Precios, revista Aplausos, tablas y
 * preguntas frecuentes de Consultora Estrella, guía de Cortes de Ventas Personales y del remito).
 * Cuando la empresa cambie una regla, se actualiza acá y en `programs/domain/programRules.ts`.
 */
export const MANUAL_VIGENCIA = 'Información de diciembre de 2026';

export type ManualSection = {
  id: string;
  titulo: string;
  /** Una línea para la lista del Manual. */
  resumen: string;
  /** Párrafos; los que empiezan con «• » se muestran como viñetas. */
  bloques: string[];
};

export const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'como-usar',
    titulo: 'Cómo anotar tus pedidos',
    resumen: 'Qué cargar en la app después de pedir en la página.',
    bloques: [
      'El pedido lo hacés en la página de la empresa, como siempre. En la app solo anotás tres datos, y con eso calcula todo lo demás.',
      '• Los puntos del pedido: aparecen en el resumen del carrito.',
      '• El descuento que te aplicaron: 0, 25, 35, 40 o 45 %.',
      '• La fecha en que lo hiciste.',
      'Andá a Pedidos y tocá «Cargar pedido». Si te olvidaste el descuento, abrí el pedido en el historial y elegilo ahí.',
      'Con esos datos la app arma tu racha del Círculo Rosa, tu avance en Consultora Estrella y en la Corte de Ventas, y te avisa cuando hay algo para festejar o para no olvidarte.',
    ],
  },
  {
    id: 'descuentos',
    titulo: 'Tramos de descuento',
    resumen: 'Cuánto descuento te dan según el total del pedido.',
    bloques: [
      'El descuento depende del total del pedido a precio de catálogo (los productos de la Sección 1). Según la Orden de Compra de diciembre 2026:',
      '• De $215.000 a $369.999: 35 %.',
      '• De $370.000 a $759.999: 40 %.',
      '• Desde $760.000: 45 %.',
      '• De $125.000 a $214.999: 25 %, solo para consultoras nuevas que hacen su pedido con el Kit Básico.',
      'Debajo de $215.000 no hay descuento para el resto. Conviene juntar pedidos de clientas para llegar al tramo siguiente: pasar de 35 % a 40 % es plata que queda para vos.',
      'Los tramos están en la primera página de la Orden de Compra de cada mes. Si cambian, ahí lo vas a ver.',
    ],
  },
  {
    id: 'costos',
    titulo: 'Envío y percepción',
    resumen: 'Lo que se suma al pedido además de los productos.',
    bloques: [
      'Además de los productos con descuento, el pedido suma «gastos de procesamiento y envío». Es el mismo monto en cualquier tramo y depende del correo (diciembre 2026):',
      '• Urbano: $15.500 (no llega a Chubut, Santa Cruz ni Tierra del Fuego).',
      '• OCA: $18.000.',
      '• Andreani: $18.300.',
      '• Cruz del Sur: $22.600, para el sur del país.',
      'También se suma la percepción de Ingresos Brutos. Depende de tu provincia y de cómo estás inscripta. En Tucumán es 3,85 % para contribuyentes locales, Convenio Multilateral y no inscriptas. Si estás en el Régimen Simplificado no se cobra. Si sos monotributista y te la cobran, consultalo con tu contador.',
      'El costo real de cada producto es el precio de catálogo con el descuento, más la percepción, más la parte del envío que le toca.',
    ],
  },
  {
    id: 'circulo-rosa',
    titulo: 'Círculo Rosa',
    resumen: 'El programa de constancia: pedidos con descuento mes a mes.',
    bloques: [
      'El Círculo Rosa premia la constancia. Para entrar tenés que hacer un pedido con descuento por mes durante 3 meses seguidos. Para seguir adentro, hay que mantener un pedido con descuento todos los meses.',
      'Premios por meses seguidos (diciembre 2026):',
      '• Mes 3: regalo de bienvenida.',
      '• Mes 6: un set especial a precio preferencial.',
      '• Mes 8: un accesorio a elección entre tres.',
      '• Mes 10: otro set especial a precio preferencial.',
      '• Mes 12: regalo de aniversario.',
      'Además, cada mes hay promociones según el descuento de tu pedido. Con 35 % o más sos Silver y accedés a productos con descuento extra. Con 40 % o más sos Gold y se suman más productos.',
      'Si un mes no pedís con descuento, la racha vuelve a empezar. La app te avisa antes de que termine el mes.',
      'Los premios y las promociones cambian cada mes: fijate en la revista Aplausos del mes.',
    ],
  },
  {
    id: 'consultora-estrella',
    titulo: 'Consultora Estrella',
    resumen: 'Reconocimiento por los puntos que sumás en el trimestre.',
    bloques: [
      'Se mide por trimestre: enero a marzo, abril a junio, julio a septiembre y octubre a diciembre. Cuenta la suma de los puntos de tus pedidos del trimestre.',
      '• Zafiro: de 3.600 a 4.799 puntos.',
      '• Rubí: de 4.800 a 5.999 puntos.',
      '• Diamante: de 6.000 a 7.199 puntos.',
      '• Esmeralda: 7.200 puntos o más.',
      'Por mes, equivale a unos 1.200 puntos para Zafiro, 1.600 para Rubí, 2.000 para Diamante y 2.400 para Esmeralda.',
      'Cada trimestre que lo lográs ganás un dije, y la primera vez también la pulsera. Cada 4 trimestres sumás un dije con número. Quien lo logra los 4 trimestres del año recibe reconocimiento en el Seminario.',
      'Hay que estar activa. Si sos nueva, necesitás 3.600 puntos desde tu ingreso.',
    ],
  },
  {
    id: 'corte-ventas',
    titulo: 'Corte de Ventas Personales',
    resumen: 'El reconocimiento del Seminario por compras del año.',
    bloques: [
      'La Corte de Ventas reconoce en el Seminario a quienes más compraron en el año.',
      '• Hacen falta 50.000 puntos o más de compra personal en el año de Seminario.',
      '• Para el ranking cuentan como máximo 10.000 puntos por mes.',
      '• Si hay empate, gana quien compró más por encima de esos 10.000.',
      'Hay una Corte de Consultoras y otra de Directoras.',
      'La app cuenta el año de julio a junio, como en años anteriores. Confirmá las fechas de este año con tu directora.',
    ],
  },
  {
    id: 'promociones',
    titulo: 'Promociones del mes',
    resumen: '900 puntos, Pink Sale, reactivación y más.',
    bloques: [
      '• Pedido de 900 puntos: si un solo pedido llega a 900 puntos (no se acumulan entre pedidos), se habilitan promociones extra. En diciembre 2026 fueron mascarillas con 25 % de descuento.',
      '• Silver y Gold: promociones para el Círculo Rosa según el descuento del pedido (35 % o más y 40 % o más).',
      '• Pink Sale: promociones abiertas a todas las consultoras.',
      '• Reactivación: si pasaste de 6 a 12 meses sin pedir y volvés con un pedido de 35 % o más, tenés beneficios de regreso.',
      'Las promociones cambian todos los meses. Están en la revista Aplausos y en la Orden de Compra del mes.',
    ],
  },
  {
    id: 'ganancias',
    titulo: 'Cuánto podés ganar',
    resumen: 'Ganancia estimada según tus puntos por mes.',
    bloques: [
      'La empresa publica una tabla de ganancia estimada para cada nivel de Consultora Estrella. Calcula con un promedio de 35 puntos por producto (tabla de noviembre 2026):',
      '• Zafiro: 1.200 puntos por mes, unos 35 productos, ganancia de unos $467.000 por mes.',
      '• Rubí: 1.600 puntos por mes, unos 46 productos, unos $623.000.',
      '• Diamante: 2.000 puntos por mes, unos 57 productos, unos $780.000.',
      '• Esmeralda: 2.400 puntos por mes, unos 68 productos, unos $940.000.',
      'Son estimaciones: tu ganancia real la ves en Inicio, con lo que vendiste y lo que te costó.',
    ],
  },
  {
    id: 'documentos',
    titulo: 'Dónde encontrar la información',
    resumen: 'Qué documento de la página mirar para cada cosa.',
    bloques: [
      'En la página de la empresa, en la Biblioteca de Documentos, se publican cada mes:',
      '• Orden de Compra: tramos de descuento, envío, percepción y la lista de productos con código, puntos y precio.',
      '• Lista de Precios: el precio de venta al público de cada producto.',
      '• Revista Aplausos: premios del Círculo Rosa, promociones Silver y Gold, reconocimientos.',
      '• Tablas de Consultora Estrella y guía de Cortes: reglas de cada programa.',
      'En el remito que llega con tu pedido, el código VER10 marca productos de promoción, VER06 productos de premio y 06 premios de «Potenciá Tu Negocio».',
    ],
  },
];

export type ManualFaq = {
  id: string;
  pregunta: string;
  respuesta: string;
  /** Palabras o frases (sin tildes, en minúscula) que suelen aparecer en esta duda. */
  claves: string[];
  seccionId: string;
};

export const MANUAL_FAQ: ManualFaq[] = [
  {
    id: 'que-anotar',
    pregunta: '¿Qué tengo que anotar de cada pedido?',
    respuesta:
      'Solo los puntos, el descuento que te aplicaron y la fecha. Lo cargás en Pedidos → «Cargar pedido». Con eso la app calcula tu Círculo Rosa, Consultora Estrella y la Corte.',
    claves: ['anotar', 'cargar', 'registrar', 'que pongo', 'como uso'],
    seccionId: 'como-usar',
  },
  {
    id: 'olvide-descuento',
    pregunta: '¿Y si me olvidé de anotar el descuento?',
    respuesta:
      'Abrí el pedido en Pedidos, elegí el descuento con los botones y tocá «Guardar cambios». Mientras no lo anotes, ese mes no cuenta para tu racha del Círculo Rosa.',
    claves: [
      'olvide',
      'olvidé',
      'me olvide',
      'corregir',
      'cambiar descuento',
      'editar',
      'sin descuento anotado',
    ],
    seccionId: 'como-usar',
  },
  {
    id: 'tramos',
    pregunta: '¿Qué descuento me dan según el pedido?',
    respuesta:
      'Según el total a precio de catálogo: desde $215.000 tenés 35 %, desde $370.000 tenés 40 % y desde $760.000 tenés 45 %. Las nuevas con Kit Básico tienen 25 % desde $125.000. Debajo de $215.000 no hay descuento.',
    claves: [
      'descuento',
      'tramo',
      'tramos',
      'porcentaje',
      'cuanto descuento',
      '35',
      '40',
      '45',
      '25',
      'minimo',
    ],
    seccionId: 'descuentos',
  },
  {
    id: 'llegar-tramo',
    pregunta: '¿Cómo llego al tramo siguiente?',
    respuesta:
      'Sumá pedidos de tus clientas en un mismo pedido hasta pasar el monto del tramo: $370.000 para el 40 % o $760.000 para el 45 %, a precio de catálogo. Subir de tramo baja el costo de todo el pedido.',
    claves: [
      'tramo siguiente',
      'proximo tramo',
      'llegar',
      'subir',
      'siguiente tramo',
      'mas descuento',
      'juntar',
      'me falta',
    ],
    seccionId: 'descuentos',
  },
  {
    id: 'envio',
    pregunta: '¿Cuánto cuesta el envío?',
    respuesta:
      'Es igual en cualquier tramo y depende del correo: Urbano $15.500, OCA $18.000, Andreani $18.300 y Cruz del Sur $22.600 para el sur (diciembre 2026).',
    claves: [
      'envio',
      'correo',
      'urbano',
      'oca',
      'andreani',
      'cruz del sur',
      'flete',
      'procesamiento',
    ],
    seccionId: 'costos',
  },
  {
    id: 'percepcion',
    pregunta: '¿Qué es la percepción que me cobran?',
    respuesta:
      'Es la percepción de Ingresos Brutos. Depende de tu provincia y de cómo estás inscripta: en Tucumán es 3,85 %, y en el Régimen Simplificado no se cobra. Si sos monotributista y te la cobran, consultalo con tu contador.',
    claves: [
      'percepcion',
      'ingresos brutos',
      'iibb',
      'impuesto',
      'monotributo',
      'afip',
      'arca',
      '3, 85',
      'contador',
    ],
    seccionId: 'costos',
  },
  {
    id: 'costo-real',
    pregunta: '¿Cuánto me cuesta de verdad cada producto?',
    respuesta:
      'El precio de catálogo con tu descuento, más la percepción, más la parte del envío. Por ejemplo, con 35 % de descuento un producto de $10.000 te sale unos $6.500 más percepción y envío.',
    claves: ['costo', 'costo real', 'ganancia por producto', 'precio de costo'],
    seccionId: 'costos',
  },
  {
    id: 'circulo-que-es',
    pregunta: '¿Qué es el Círculo Rosa?',
    respuesta:
      'Es el programa de constancia. Entrás con un pedido con descuento por mes durante 3 meses seguidos, y te quedás si seguís pidiendo con descuento todos los meses. Hay premios en los meses 3, 6, 8, 10 y 12.',
    claves: ['circulo rosa', 'circulo', 'constancia', 'racha', 'meses seguidos', 'entrar'],
    seccionId: 'circulo-rosa',
  },
  {
    id: 'circulo-premios',
    pregunta: '¿Qué premios da el Círculo Rosa?',
    respuesta:
      'Mes 3: regalo de bienvenida. Mes 6: un set a precio preferencial. Mes 8: un accesorio a elección. Mes 10: otro set a precio preferencial. Mes 12: regalo de aniversario. Los detalles cambian: mirá la revista Aplausos del mes.',
    claves: [
      'premios del circulo',
      'premio del circulo',
      'premio',
      'premios',
      'regalo',
      'mes 3',
      'mes 6',
      'mes 8',
      'mes 10',
      'mes 12',
      'aniversario',
      'bienvenida',
    ],
    seccionId: 'circulo-rosa',
  },
  {
    id: 'circulo-corte',
    pregunta: '¿Qué pasa si un mes no pido?',
    respuesta:
      'Si un mes no hacés un pedido con descuento, la racha del Círculo Rosa vuelve a empezar. Por eso la app te avisa antes de fin de mes.',
    claves: [
      'no pido',
      'no pedi',
      'pierdo',
      'perder',
      'se corta',
      'cortar',
      'saltear',
      'un mes sin',
    ],
    seccionId: 'circulo-rosa',
  },
  {
    id: 'silver-gold',
    pregunta: '¿Qué es Silver y Gold?',
    respuesta:
      'Son las promociones mensuales del Círculo Rosa. Con un pedido de 35 % o más sos Silver; con 40 % o más, Gold, que suma más productos con descuento. Cuáles son cambia cada mes.',
    claves: ['silver', 'gold', 'oro', 'promocion circulo'],
    seccionId: 'circulo-rosa',
  },
  {
    id: 'estrella-que-es',
    pregunta: '¿Qué es Consultora Estrella?',
    respuesta:
      'Es un reconocimiento por los puntos que sumás en el trimestre: Zafiro desde 3.600, Rubí desde 4.800, Diamante desde 6.000 y Esmeralda desde 7.200. Cada trimestre logrado te da un dije.',
    claves: [
      'estrella',
      'consultora estrella',
      'zafiro',
      'rubi',
      'diamante',
      'esmeralda',
      'dije',
      'pulsera',
      'trimestre',
      'nivel',
    ],
    seccionId: 'consultora-estrella',
  },
  {
    id: 'estrella-por-mes',
    pregunta: '¿Cuántos puntos por mes necesito para ser Estrella?',
    respuesta:
      'Unos 1.200 por mes para Zafiro, 1.600 para Rubí, 2.000 para Diamante y 2.400 para Esmeralda. Lo que cuenta es la suma del trimestre, así que podés compensar un mes flojo con otro.',
    claves: ['puntos por mes', 'cuantos puntos', 'mensual'],
    seccionId: 'consultora-estrella',
  },
  {
    id: 'corte',
    pregunta: '¿Cómo llego a la Corte de Ventas?',
    respuesta:
      'Necesitás 50.000 puntos o más de compra personal en el año de Seminario, contando como máximo 10.000 por mes. La app lo calcula de julio a junio; confirmá las fechas con tu directora.',
    claves: [
      'corte',
      'corte de ventas',
      'seminario',
      '50000',
      '50.000',
      'reconocimiento anual',
      'escenario',
    ],
    seccionId: 'corte-ventas',
  },
  {
    id: 'promo-900',
    pregunta: '¿Qué pasa si mi pedido llega a 900 puntos?',
    respuesta:
      'Si un solo pedido llega a 900 puntos se habilitan promociones extra ese mes (en diciembre 2026, mascarillas con 25 %). Los puntos no se suman entre pedidos distintos.',
    claves: ['900', 'novecientos', 'mascarilla', 'mascarillas', 'promo extra'],
    seccionId: 'promociones',
  },
  {
    id: 'reactivacion',
    pregunta: 'Hace mucho que no pido, ¿tengo algún beneficio?',
    respuesta:
      'Sí: si pasaste de 6 a 12 meses sin pedir y volvés con un pedido de 35 % o más, hay beneficios de reactivación. Consultá los de este mes en la revista Aplausos.',
    claves: ['reactivar', 'reactivacion', 'hace mucho', 'inactiva', 'p3'],
    seccionId: 'promociones',
  },
  {
    id: 'pink-sale',
    pregunta: '¿Qué es la Pink Sale?',
    respuesta:
      'Son promociones abiertas a todas las consultoras. Las del mes están en la revista Aplausos.',
    claves: ['pink sale', 'pink'],
    seccionId: 'promociones',
  },
  {
    id: 'ganancia',
    pregunta: '¿Cuánto puedo ganar por mes?',
    respuesta:
      'Según la tabla de la empresa (noviembre 2026): con 1.200 puntos por mes, unos $467.000; con 1.600, unos $623.000; con 2.000, unos $780.000; con 2.400, unos $940.000. Tu ganancia real la ves en Inicio.',
    claves: ['ganar', 'ganancia', 'cuanto gano', 'sueldo', 'ingreso'],
    seccionId: 'ganancias',
  },
  {
    id: 'documentos',
    pregunta: '¿Dónde busco los precios y las promociones del mes?',
    respuesta:
      'En la Biblioteca de Documentos de la página: la Orden de Compra trae tramos, envío y la lista de productos con puntos; la Lista de Precios, los precios al público; y la revista Aplausos, premios y promociones.',
    claves: [
      'documento',
      'biblioteca',
      'orden de compra',
      'lista de precios',
      'aplausos',
      'revista',
    ],
    seccionId: 'documentos',
  },
  {
    id: 'remito',
    pregunta: '¿Qué significan los códigos del remito?',
    respuesta:
      'VER10 marca productos de promoción, VER06 productos de premio y 06 premios de «Potenciá Tu Negocio».',
    claves: ['remito', 'ver10', 'ver06', 'codigos', 'factura'],
    seccionId: 'documentos',
  },
];
