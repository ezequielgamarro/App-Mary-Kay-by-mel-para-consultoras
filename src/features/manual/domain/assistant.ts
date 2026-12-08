import { MANUAL_FAQ, type ManualFaq } from './manualContent';

export type AssistantAnswer = {
  texto: string;
  /** Sección del Manual para leer más, si la respuesta salió de una. */
  seccionId: string | null;
  /** Preguntas relacionadas para tocar y seguir. */
  sugerencias: string[];
};

/** Preguntas que se ofrecen al abrir el chat y cuando Bella no entiende. */
export const PREGUNTAS_INICIALES = [
  '¿Qué es el Círculo Rosa?',
  '¿Qué descuento me dan según el pedido?',
  '¿Qué es Consultora Estrella?',
  '¿Cómo llego a la Corte de Ventas?',
];

export const SALUDO =
  '¡Hola! Soy Bella. Te respondo dudas sobre descuentos, envío, Círculo Rosa, Consultora Estrella, la Corte de Ventas y las promociones. ¿Qué querés saber?';

const NO_SE =
  'Esa no la sé todavía. Te respondo sobre descuentos, envío, percepción, Círculo Rosa, Consultora Estrella, Corte de Ventas y promociones. Para otras dudas, consultá a tu directora.';

/**
 * Puntaje mínimo para animarse a responder: más o menos una palabra clave o una frase.
 * Debajo, Bella dice que no sabe.
 */
const UMBRAL = 3;

const VACIAS = new Set(
  (
    'a al algo como con cual cuales cuando de del el ella en es esa ese eso esta este hay la las le ' +
    'lo los me mi mis no o para pero por que se si sin sobre su sus te tengo tu un una uno unos y ya yo ' +
    'hace hacer puedo quiero saber sabes decime dime explicame cuanto cuanta cuantos cuantas donde ' +
    'cual cuando quien'
  ).split(' '),
);

/** Minúsculas, sin tildes ni signos: «¿Qué es el Círculo?» → «que es el circulo». */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9.,\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(text: string): string[] {
  return normalize(text)
    .split(' ')
    .map((t) => t.replace(/[.,]+$/g, ''))
    .filter((t) => t.length > 1 && !VACIAS.has(t));
}

/** Coincidencia flexible de palabras: «premios» con «premio», «descuentos» con «descuento». */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [corta, larga] = a.length <= b.length ? [a, b] : [b, a];
  return corta.length >= 4 && larga.startsWith(corta) && larga.length - corta.length <= 2;
}

type Indexed = { faq: ManualFaq; palabras: string[]; frases: string[]; pregunta: string[] };

function index(faq: ManualFaq): Indexed {
  const claves = faq.claves.map(normalize);
  return {
    faq,
    palabras: claves.filter((c) => !c.includes(' ')),
    frases: claves.filter((c) => c.includes(' ')),
    pregunta: tokens(faq.pregunta).filter((t) => t.length >= 4),
  };
}

/** 2 si la palabra es una clave de la pregunta frecuente, 1 si aparece en su texto, 0 si no. */
function peso(item: Indexed, palabra: string): number {
  if (item.palabras.some((c) => sameWord(c, palabra))) return 2;
  return item.pregunta.some((p) => sameWord(p, palabra)) ? 1 : 0;
}

/**
 * Puntaje de cada pregunta frecuente. Una palabra pesa más cuanto menos preguntas la usan
 * (como en un buscador): «zafiro» define más que «llego».
 */
function rank(query: string, queryTokens: string[], faqs: ManualFaq[]) {
  const items = faqs.map(index);
  const rareza = new Map(
    queryTokens.map((t) => {
      const usos = items.filter((item) => peso(item, t) > 0).length;
      return [t, usos === 0 ? 0 : Math.log(1 + items.length / usos)];
    }),
  );
  return items
    .map((item) => {
      const frases = item.frases.filter((f) => ` ${query} `.includes(` ${f} `)).length;
      let puntos = frases * 3;
      let claves = 0;
      let palabras = 0;
      for (const t of new Set(queryTokens)) {
        const p = peso(item, t);
        if (p === 0) continue;
        palabras += 1;
        if (p === 2) claves += 1;
        puntos += p * (rareza.get(t) ?? 0);
      }
      // Seguro solo con una frase o una palabra clave, o con dos palabras distintas que coinciden:
      // una sola palabra suelta del texto de la pregunta no alcanza.
      const seguro = frases > 0 || claves > 0 || palabras >= 2;
      return { faq: item.faq, puntos, seguro };
    })
    .filter((r) => r.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos);
}

/** Responde una duda con el contenido del Manual. Es pura y no usa internet. */
export function answer(question: string, faqs: ManualFaq[] = MANUAL_FAQ): AssistantAnswer {
  const query = normalize(question);
  const queryTokens = tokens(question);

  if (
    /^(hola|buen dia|buenas|buenos dias|buenas tardes|buenas noches)\b/.test(query) &&
    queryTokens.length <= 2
  ) {
    return { texto: SALUDO, seccionId: null, sugerencias: PREGUNTAS_INICIALES };
  }

  const ranked = rank(query, queryTokens, faqs).filter((r) => r.seguro);

  const best = ranked[0];
  // «gracias» solo se contesta así si no venía con otra duda adentro.
  if ((!best || best.puntos < UMBRAL) && /\bgracias\b/.test(query)) {
    return {
      texto: '¡De nada! Si te surge otra duda, preguntame cuando quieras.',
      seccionId: null,
      sugerencias: [],
    };
  }
  if (!best || best.puntos < UMBRAL) {
    return { texto: NO_SE, seccionId: null, sugerencias: PREGUNTAS_INICIALES };
  }
  return {
    texto: best.faq.respuesta,
    seccionId: best.faq.seccionId,
    sugerencias: ranked
      .slice(1)
      .filter((r) => r.puntos >= UMBRAL)
      .slice(0, 3)
      .map((r) => r.faq.pregunta),
  };
}
