import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGoBack } from '@/core/navigation/useGoBack';
import {
  AppIconButton,
  AppText,
  AppTextField,
  AppTopBar,
  radius,
  spacing,
  useTheme,
  AppKeyboardAvoider,
} from '@/design-system';

import { useAssistant, type ChatMessage } from '../application/useAssistant';
import { MANUAL_SECTIONS } from '../domain/manualContent';
import { BellaRobot } from './BellaRobot';

function Bubble({ message }: { message: ChatMessage }) {
  const { colors } = useTheme();
  const router = useRouter();
  const mine = message.autor === 'yo';
  const seccion = message.seccionId
    ? MANUAL_SECTIONS.find((s) => s.id === message.seccionId)
    : undefined;

  return (
    <View
      style={[
        styles.bubble,
        mine ? styles.mine : styles.theirs,
        { backgroundColor: mine ? colors.primary : colors.surfaceVariant },
      ]}
    >
      <AppText
        variant="body"
        color={mine ? 'onPrimary' : 'onSurface'}
        // Las respuestas nuevas de Bella se anuncian solas en el lector de pantalla.
        accessibilityLiveRegion={mine ? undefined : 'polite'}
      >
        {message.texto}
      </AppText>
      {seccion ? (
        <Pressable
          onPress={() => router.push(`/manual/${seccion.id}`)}
          accessibilityRole="link"
          accessibilityLabel={`Leer más en el Manual: ${seccion.titulo}`}
          hitSlop={8}
        >
          <AppText variant="label" color="primary">
            Leer más: {seccion.titulo} ›
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Chat con Bella: responde dudas con el contenido del Manual, sin internet. */
export function AssistantScreen() {
  const goBack = useGoBack('/manual');
  const { colors } = useTheme();
  const { messages, sugerencias, ask } = useAssistant();
  const [text, setText] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  function send(question: string) {
    if (question.trim() === '') return;
    ask(question);
    // Una sugerencia tocada no borra lo que estaba escribiendo.
    if (question === text) setText('');
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Preguntale a Bella" onBack={goBack} />
      <AppKeyboardAvoider>
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          <View style={styles.hello}>
            <BellaRobot size={56} still />
          </View>
          {messages.map((message) => (
            <Bubble key={message.id} message={message} />
          ))}
          {sugerencias.length > 0 ? (
            <View style={styles.suggestions}>
              {sugerencias.map((q) => (
                <Pressable
                  key={q}
                  onPress={() => send(q)}
                  accessibilityRole="button"
                  accessibilityLabel={`Preguntar: ${q}`}
                  style={[styles.suggestion, { borderColor: colors.primary }]}
                >
                  <AppText variant="label" color="primary">
                    {q}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
        <View style={[styles.composer, { borderTopColor: colors.outlineVariant }]}>
          <View style={styles.flex}>
            <AppTextField
              label="Tu pregunta"
              value={text}
              onChangeText={setText}
              placeholder="Ej.: ¿qué premios da el Círculo Rosa?"
              returnKeyType="send"
              maxLength={300}
              onSubmitEditing={() => send(text)}
            />
          </View>
          <AppIconButton
            icon="send"
            variant="tonal"
            accessibilityLabel="Enviar pregunta"
            disabled={text.trim() === ''}
            onPress={() => send(text)}
          />
        </View>
      </AppKeyboardAvoider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  messages: { padding: spacing.md, gap: spacing.sm },
  bubble: { maxWidth: '85%', padding: spacing.md, borderRadius: radius.md, gap: spacing.xs },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: spacing.xs },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: spacing.xs },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  suggestion: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 40,
    justifyContent: 'center',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hello: { alignItems: 'center', paddingVertical: spacing.sm },
});
