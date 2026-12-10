import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatArs } from '@/core/money/formatArs';
import { pickImage, type ImageSource } from '@/core/media/pickImage';
import { useGoBack } from '@/core/navigation/useGoBack';
import { openWhatsapp } from '@/core/share/whatsapp';
import {
  AppButton,
  AppCard,
  AppChipGroup,
  AppKeyboardAvoider,
  AppNotice,
  AppText,
  AppTextField,
  AppTopBar,
  radius,
  spacing,
  useTheme,
} from '@/design-system';

import { useMyPlan, usePaySettings, usePlanActions } from '../application/usePlans';
import {
  hasTransferData,
  parsePaidPlan,
  parsePayPeriod,
  SUPPORT_WHATSAPP,
  priceFor,
  transferRequestMessage,
  type PaidPlan,
  type PayPeriod,
  type PaySettings,
} from '../domain/plan';

const PLAN_OPTIONS = [
  { value: 'pro', label: 'Pro' },
  { value: 'pro_lider', label: 'Pro Líder' },
] as const;
const PERIOD_OPTIONS = [
  { value: 'mes', label: 'Por mes' },
  { value: 'anio', label: 'Por año' },
] as const;
const NOTE_MAX = 300;

/** Elegir plan, ver los datos para transferir y avisar «Ya transferí». */
export function PayScreen() {
  const goBack = useGoBack('/plan');
  const { colors } = useTheme();
  const plan = useMyPlan();
  const settings = usePaySettings();
  const params = useLocalSearchParams<{ plan?: string | string[]; periodo?: string | string[] }>();
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

  const failed =
    plan.state.status === 'error'
      ? plan.state
      : settings.state.status === 'error'
        ? settings.state
        : null;
  const loading = plan.state.status === 'loading' || settings.state.status === 'loading';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Pasate a Pro" onBack={goBack} />

      {loading && !failed ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
        </View>
      ) : null}

      {failed ? (
        <View style={styles.center}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {failed.message}
          </AppText>
          <AppButton
            label="Reintentar"
            variant="tonal"
            onPress={() => {
              plan.retry();
              settings.retry();
            }}
          />
        </View>
      ) : null}

      {plan.state.status === 'ready' && settings.state.status === 'ready' ? (
        <PayForm
          settings={settings.state.data}
          reference={plan.state.data.referencia}
          initialPlan={parsePaidPlan(first(params.plan)) ?? 'pro'}
          initialPeriod={parsePayPeriod(first(params.periodo)) ?? 'mes'}
          onDone={goBack}
        />
      ) : null}
    </SafeAreaView>
  );
}

type FormProps = {
  settings: PaySettings;
  reference: string;
  initialPlan: PaidPlan;
  initialPeriod: PayPeriod;
  onDone: () => void;
};

function PayForm({ settings, reference, initialPlan, initialPeriod, onDone }: FormProps) {
  const { colors } = useTheme();
  const { submit } = usePlanActions();
  const [plan, setPlan] = useState<PaidPlan>(initialPlan);
  const [periodo, setPeriodo] = useState<PayPeriod>(initialPeriod);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canTransfer = hasTransferData(settings);

  async function onPick(source: ImageSource) {
    setError(null);
    const picked = await pickImage(source);
    if (picked.ok) setReceiptUri(picked.uri);
    else if (picked.reason !== 'cancelled') setError(picked.message);
  }

  async function onAskWhatsapp(message: string) {
    setError(null);
    const result = await openWhatsapp(SUPPORT_WHATSAPP, message);
    if (!result.ok) setError(result.message);
  }

  async function onSubmit() {
    if (busy || !canTransfer) return;
    setBusy(true);
    setError(null);
    const result = await submit({ plan, periodo, receiptUri, nota });
    if (result.ok) {
      onDone();
      return;
    }
    setError(result.message);
    setBusy(false);
  }

  return (
    <AppKeyboardAvoider>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppChipGroup
          label="Plan"
          showLabel
          options={PLAN_OPTIONS}
          value={plan}
          onChange={setPlan}
          disabled={busy}
        />
        <AppChipGroup
          label="Período"
          showLabel
          options={PERIOD_OPTIONS}
          value={periodo}
          onChange={setPeriodo}
          disabled={busy}
        />
        <AppCard tone="primary" style={styles.card}>
          <AppText variant="label" color="onPrimaryContainer">
            Precio
          </AppText>
          <AppText variant="headline" color="onPrimaryContainer">
            {formatArs(priceFor(settings, plan, periodo))}
          </AppText>
        </AppCard>

        {canTransfer ? (
          <AppCard tone="tonal" style={styles.card}>
            <AppText variant="title">Datos para transferir</AppText>
            <TransferLine label="Alias" value={settings.alias} />
            <TransferLine label="CBU / CVU" value={settings.cbu} />
            <TransferLine label="Titular" value={settings.titular} />
            <AppText variant="body">Poné este código en el concepto de la transferencia:</AppText>
            <AppText variant="headline" selectable accessibilityLabel={`Código ${reference}`}>
              {reference}
            </AppText>
          </AppCard>
        ) : (
          <>
            <AppNotice message="Todavía no cargamos los datos para transferir. Escribinos por WhatsApp y te los pasamos." />
            <AppButton
              label="Pedir datos por WhatsApp"
              variant="tonal"
              onPress={() => onAskWhatsapp(transferRequestMessage(plan, periodo, reference))}
            />
          </>
        )}

        <View style={styles.receipt}>
          <AppText variant="bodyStrong">Comprobante (opcional)</AppText>
          {receiptUri ? (
            <View style={styles.preview}>
              <Image
                source={{ uri: receiptUri }}
                style={[styles.image, { backgroundColor: colors.surfaceVariant }]}
                accessibilityLabel="Foto del comprobante"
              />
              <AppButton label="Quitar" variant="text" onPress={() => setReceiptUri(null)} />
            </View>
          ) : (
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppButton label="Elegir foto" variant="tonal" onPress={() => onPick('gallery')} />
              </View>
              <View style={styles.flex}>
                <AppButton label="Sacar foto" variant="tonal" onPress={() => onPick('camera')} />
              </View>
            </View>
          )}
        </View>

        <AppTextField
          label="Nota (opcional)"
          value={nota}
          onChangeText={setNota}
          multiline
          maxLength={NOTE_MAX}
        />

        {error ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}

        <AppButton
          label={busy ? 'Enviando…' : 'Ya transferí'}
          onPress={onSubmit}
          disabled={busy || !canTransfer}
        />
        <AppButton
          label="¿Dudas? Escribinos por WhatsApp"
          variant="text"
          onPress={() => onAskWhatsapp(transferRequestMessage(plan, periodo, reference))}
        />
      </ScrollView>
    </AppKeyboardAvoider>
  );
}

function TransferLine({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null;
  return (
    <View style={styles.line}>
      <AppText variant="label" color="onSurfaceVariant">
        {label}
      </AppText>
      <AppText variant="bodyStrong" selectable>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  card: { gap: spacing.xs },
  line: { gap: 2 },
  receipt: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  preview: { alignItems: 'flex-start', gap: spacing.xs },
  image: { width: 120, height: 120, borderRadius: radius.md },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
