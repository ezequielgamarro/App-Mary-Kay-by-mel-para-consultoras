import { useCallback, useRef, useState } from 'react';

import { answer, PREGUNTAS_INICIALES, SALUDO, type AssistantAnswer } from '../domain/assistant';

export type ChatMessage = {
  id: string;
  autor: 'yo' | 'bella';
  texto: string;
  /** Solo en respuestas de Bella: sección del Manual para leer más. */
  seccionId?: string | null;
};

const MAX_LARGO = 300;

/** Conversación con Bella: guarda los mensajes y responde con el Manual (sin internet). */
export function useAssistant(responder: (q: string) => AssistantAnswer = answer) {
  const nextId = useRef(1);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'saludo', autor: 'bella', texto: SALUDO },
  ]);
  const [sugerencias, setSugerencias] = useState<string[]>(PREGUNTAS_INICIALES);

  const ask = useCallback(
    (text: string) => {
      const pregunta = text.trim().slice(0, MAX_LARGO);
      if (pregunta === '') return;
      const respuesta = responder(pregunta);
      const id = nextId.current;
      nextId.current += 2;
      setMessages((prev) => [
        ...prev,
        { id: `m${id}`, autor: 'yo', texto: pregunta },
        {
          id: `m${id + 1}`,
          autor: 'bella',
          texto: respuesta.texto,
          seccionId: respuesta.seccionId,
        },
      ]);
      setSugerencias(respuesta.sugerencias);
    },
    [responder],
  );

  return { messages, sugerencias, ask };
}
