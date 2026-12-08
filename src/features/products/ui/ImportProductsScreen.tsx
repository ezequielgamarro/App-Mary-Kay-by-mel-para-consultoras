import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FileTooLargeError, pickCsvFile, type PickTextFile } from '@/core/files/pickTextFile';
import { AppButton, AppCard, AppText, AppTopBar, spacing, useTheme } from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useProductImport, useProductList } from '../application/useProducts';
import { parseProductsCsv, splitDuplicates, type ProductCsvResult } from '../domain/productCsv';

type Props = { pickFile?: PickTextFile };

type Outcome = { kind: 'done'; count: number } | { kind: 'error'; message: string };

const MAX_SHOWN_ERRORS = 20;

export function ImportProductsScreen({ pickFile = pickCsvFile }: Props) {
  const goBack = useGoBack('/productos');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useProductList();
  const importRows = useProductImport();
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ProductCsvResult | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [busy, setBusy] = useState(false);
  const importing = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  // Sin la lista al día (y sin conexión no hay forma de saber qué está repetido) no se importa.
  const listReady = state.status === 'ready' && !state.stale;
  const listFailed = state.status === 'error' || (state.status === 'ready' && state.stale);
  const readyData = state.status === 'ready' ? state.data : null;

  const split = useMemo(
    () => (parsed && readyData ? splitDuplicates(parsed.rows, readyData) : null),
    [parsed, readyData],
  );

  const toImport = split ? (skipDuplicates ? split.toImport : parsed!.rows) : [];

  const choose = async () => {
    if (!listReady || busy) return;
    setProblem(null);
    setOutcome(null);
    try {
      const file = await pickFile();
      if (!file) return;
      setFileName(file.name);
      const result = parseProductsCsv(file.text);
      setParsed(result.fatal ? null : result);
      setProblem(result.fatal);
    } catch (error) {
      console.warn('[products] no se pudo leer el archivo', error);
      setParsed(null);
      setProblem(
        error instanceof FileTooLargeError
          ? error.message
          : 'No pudimos leer el archivo. Probá guardarlo de nuevo como CSV.',
      );
    }
  };

  const confirm = async () => {
    if (importing.current || toImport.length === 0) return;
    importing.current = true;
    setBusy(true);
    try {
      const result = await importRows(toImport.map((item) => item.fields));
      if (result.ok) {
        setParsed(null);
        setFileName(null);
        setOutcome({ kind: 'done', count: result.data });
        refresh();
      } else setOutcome({ kind: 'error', message: result.message });
    } catch (error) {
      console.warn('[products] no se pudo importar', error);
      setOutcome({ kind: 'error', message: 'No pudimos importar los productos. Probá de nuevo.' });
    } finally {
      importing.current = false;
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Importar productos" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="body" color="onSurfaceVariant">
          Preparalo en Excel o Google Sheets y guardalo como CSV. Columnas: nombre, costo, precio,
          stock y stock mínimo (separadas por punto y coma o coma; los importes pueden ir como
          1.234,50).
        </AppText>

        {state.status === 'loading' ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando productos" />
        ) : null}
        {listFailed ? (
          <View style={styles.preview}>
            <AppText variant="body" color="error" accessibilityLiveRegion="polite">
              No pudimos comprobar los productos repetidos
            </AppText>
            <AppButton label="Reintentar" variant="tonal" onPress={retry} />
          </View>
        ) : null}

        <AppButton
          label={fileName ? 'Elegir otro archivo' : 'Elegir archivo'}
          variant="tonal"
          onPress={choose}
          disabled={busy || !listReady}
        />

        {problem ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {problem}
          </AppText>
        ) : null}

        {outcome?.kind === 'done' ? (
          <AppCard tone="tonal" accessibilityLiveRegion="polite" style={styles.summary}>
            <AppText variant="title">
              {outcome.count === 1
                ? 'Se importó 1 producto'
                : `Se importaron ${outcome.count} productos`}
            </AppText>
            <AppButton label="Ver productos" onPress={() => router.back()} />
          </AppCard>
        ) : null}
        {outcome?.kind === 'error' ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {outcome.message}
          </AppText>
        ) : null}

        {parsed && split ? (
          <View style={styles.preview}>
            <AppText variant="label" color="onSurfaceVariant">
              {fileName}
            </AppText>
            <AppCard tone="tonal" style={styles.summary}>
              <AppText variant="body">Productos listos: {toImport.length}</AppText>
              <AppText variant="body">Ya cargados: {split.duplicates.length}</AppText>
              <AppText variant="body">Filas con errores: {parsed.errors.length}</AppText>
            </AppCard>

            {split.duplicates.length > 0 ? (
              <View style={styles.switchRow}>
                <View style={styles.switchText}>
                  <AppText variant="body">Saltear repetidas</AppText>
                  <AppText variant="label" color="onSurfaceVariant">
                    Repetida = mismo nombre o código que uno ya cargado
                  </AppText>
                </View>
                <Switch
                  value={skipDuplicates}
                  onValueChange={setSkipDuplicates}
                  disabled={busy}
                  accessibilityRole="switch"
                  accessibilityLabel="Saltear repetidas"
                />
              </View>
            ) : null}

            {parsed.errors.slice(0, MAX_SHOWN_ERRORS).map((error) => (
              <AppText key={error.row} variant="body" color="error">
                Fila {error.row}: {error.message}
              </AppText>
            ))}
            {parsed.errors.length > MAX_SHOWN_ERRORS ? (
              <AppText variant="label" color="onSurfaceVariant">
                Y {parsed.errors.length - MAX_SHOWN_ERRORS} errores más.
              </AppText>
            ) : null}

            {busy ? (
              <ActivityIndicator color={colors.primary} accessibilityLabel="Importando" />
            ) : null}
            <AppButton
              label={
                toImport.length === 0
                  ? 'No hay productos para importar'
                  : toImport.length === 1
                    ? 'Importar 1 producto'
                    : `Importar ${toImport.length} productos`
              }
              onPress={confirm}
              disabled={busy || toImport.length === 0}
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  preview: { gap: spacing.sm },
  summary: { gap: spacing.xs },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchText: { flex: 1, gap: spacing.xs },
});
