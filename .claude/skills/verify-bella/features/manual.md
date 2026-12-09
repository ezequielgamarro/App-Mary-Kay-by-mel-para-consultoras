# Manual y Bella

Manual is a static reference of the company's rules (discounts, shipping, programs, promotions, earnings) in nine topics, written from December 2026 documents. `Preguntale a Bella` is a chat that answers questions by matching them against the Manual's FAQ. It runs entirely on the phone, with no internet and no AI call; a question it cannot match gets the answer `Esa no la sé todavía...` and a set of suggested questions.

## Sub-features

- `manual-index` lists the topics under the top bar `Manual`.
- `manual-section` opens a topic with paragraphs and bullets.
- `bella-greeting` opens the chat with the greeting and four suggested questions.
- `bella-answer` answers an in-scope question and links to the related topic (`Leer más: <tema> ›`).
- `bella-unknown` answers an off-topic question with the `no la sé` text and the suggestions again.
- `bella-suggestions` sends a tapped suggestion as a question.

## How to get to it (user POV)

- Choose `Manual y dudas` in the `Más` tab, or deep link to `manual`.
- Tap the floating robot (content-desc `Preguntale a Bella`, bubble `¿Te ayudo?`) at the bottom right of the tabs `Inicio`, `Mis ventas` and `Más` (not on `Clientas`, which has its own FAB). Or choose the card `Preguntale a Bella` on the Manual, `¿Dudas? Preguntale a Bella` on the home block, or `¿Te quedó una duda? Preguntale a Bella` inside a topic, or deep link to `manual/asistente`.
- Choose a topic row (for example `Círculo Rosa`) to open `manual/<id>`; ids are `como-usar`, `descuentos`, `costos`, `circulo-rosa`, `consultora-estrella`, `corte-ventas`, `promociones`, `ganancias`, `documentos`.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in. No data is created or changed; chat messages live only in memory.
- Type ASCII questions only (accents cannot be typed), e.g. `que es el circulo rosa`: the matcher ignores accents and punctuation.

- **Open index.** Run `bash .claude/skills/verify-bella/bin/drive.sh open manual` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Preguntale a Bella"`. Rows: `Cómo anotar tus pedidos`, `Tramos de descuento`, `Envío y percepción`, `Círculo Rosa`, `Consultora Estrella`, `Corte de Ventas Personales`, `Promociones del mes`, `Cuánto podés ganar`, `Dónde encontrar la información`. The footer says `Información de diciembre de 2026`.
- **Open topic.** Tap `Tramos de descuento`, `bash .claude/skills/verify-bella/bin/drive.sh wait-text "¿Te quedó una duda? Preguntale a Bella"`. The top bar shows the topic title.
- **Open chat.** Run `bash .claude/skills/verify-bella/bin/drive.sh open manual/asistente` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Tu pregunta"`. Bella's first bubble starts `¡Hola! Soy Bella.`; the chips are `¿Qué es el Círculo Rosa?`, `¿Qué descuento me dan según el pedido?`, `¿Qué es Consultora Estrella?`, `¿Cómo llego a la Corte de Ventas?`.
- **Ask in scope.** Tap `Tu pregunta`, `bash .claude/skills/verify-bella/bin/drive.sh type "que es el circulo rosa"`, `bash .claude/skills/verify-bella/bin/drive.sh hide-kb`, tap the button `Enviar pregunta`. Your bubble appears, then Bella's answer plus `Leer más: <tema> ›`; tap that link to land on the topic.
- **Ask off topic.** Ask `quien gano el partido`. Bella answers `Esa no la sé todavía. Te respondo sobre descuentos, envío, percepción, Círculo Rosa, Consultora Estrella, Corte de Ventas y promociones. Para otras dudas, consultá a tu directora.` and the four suggested chips return. No `Leer más` link appears.
- **Suggestion.** Tap a chip (for example `¿Qué es Consultora Estrella?`): it is sent as a question with an answer from the Manual and, if present, up to three related question chips.
- **Courtesy.** `hola` returns the greeting; `gracias` alone returns `¡De nada! Si te surge otra duda, preguntame cuando quieras.`.
- **Proof.** `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/manual-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/manual-<step>.xml`.

## Gotchas

- `Enviar pregunta` is disabled while the field is empty or blank; there is no keyboard `ENTER` need, but `key ENTER` also sends (`onSubmitEditing`).
- `Preguntale a Bella` appears as the floating robot's content-desc, the Manual card and the chat's top bar title; use `Tu pregunta` to detect the chat. The robot floats and blinks (Animated, native driver); with Android «Remove animations» on it stays still. Two screenshots a second apart should differ in its vertical position.
- The answer is chosen by keyword scoring (`UMBRAL = 3` in `manual/domain/assistant.ts`); a single loose word can yield the `no la sé` answer, so use full questions that mirror the chips.
- The chat history is not persisted: leaving the screen resets it to the greeting.
- Questions are cut to 300 characters.
- Back from the Manual goes to `Más`; back from the chat goes to the Manual.
- Not confirmed in code: the full answer texts (they live in `manual/domain/manualContent.ts`, only the section titles were read) and the exact set of related chips after each answer.
