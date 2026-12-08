import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDateAr, todayIso } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { openWhatsapp, toWhatsappNumber } from '@/core/share/whatsapp';
import { sharePdf } from '@/core/share/sharePdf';
import {
  AppButton,
  AppCard,
  AppListItem,
  AppNotice,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';
import { saleStatus, saleStatusText, totalPorCobrar } from '@/features/sales/domain/sale';

import { useClientAccount } from '../application/useClientAccount';
import { birthdayToDayMonth } from '../domain/client';
import { clientAccountHtml } from '../domain/clientAccountHtml';
import { genericMessage, paymentReminderMessage } from '../domain/clientMessages';

/** Ficha de la clienta: lo que debe, sus ventas (para cobrar) y el acceso a editar sus datos. */
export function ClientDetailScreen({ clientId }: { clientId: string | undefined }) {
  const goBack = useGoBack('/clientas');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useClientAccount(clientId);
  const today = todayIso();
  const account = state.status === 'ready' ? state.data : null;

  const [shareError, setShareError] = useState<string | null>(null);

  async function onWhatsapp() {
    if (!account) return;
    const { client, sales } = account;
    const saldo = totalPorCobrar(sales);
    const owed = sales.filter((sale) => sale.estado === 'activa' && sale.saldoCentavos > 0);
    const nextDue = owed
      .map((sale) => sale.venceEl)
      .filter((date): date is string => date !== null)
      .sort()[0];
    const message =
      saldo > 0
        ? paymentReminderMessage({
            name: client.nombre,
            saldoCentavos: saldo,
            venceEl: nextDue,
            today,
          })
        : genericMessage(client.nombre);
    setShareError(null);
    const result = await openWhatsapp(client.telefono, message);
    if (!result.ok) setShareError(result.message);
  }

  async function onSharePdf() {
    if (!account) return;
    setShareError(null);
    const html = clientAccountHtml(account.client, account.sales, today);
    const result = await sharePdf(html, `Cuenta de ${account.client.nombre}`);
    if (!result.ok) setShareError(result.message);
  }

  // Al volver de cobrar o editar, la ficha se actualiza sin parpadeo.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Clienta" onBack={goBack} />
      {state.status === 'ready' && state.stale ? (
        <AppNotice message="Sin conexión: ves lo último que se guardó en este teléfono." />
      ) : null}

      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
        </View>
      ) : null}

      {state.status === 'error' ? (
        <View style={styles.center}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {state.message}
          </AppText>
          <AppButton label="Reintentar" variant="tonal" onPress={retry} />
          <AppButton label="Volver" variant="text" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && state.data === null ? (
        <View style={styles.center}>
          <AppText variant="title">No encontramos esta clienta</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {account ? (
        <ScrollView contentContainerStyle={styles.content}>
          <AppText variant="title">{account.client.nombre}</AppText>
          {account.client.telefono ? (
            <AppText variant="body" color="onSurfaceVariant">
              Tel. {account.client.telefono}
            </AppText>
          ) : null}
          {account.client.cumpleanos ? (
            <AppText variant="body" color="onSurfaceVariant">
              Cumpleaños: {birthdayToDayMonth(account.client.cumpleanos)}
            </AppText>
          ) : null}
          {account.client.notas ? (
            <AppText variant="body" color="onSurfaceVariant">
              {account.client.notas}
            </AppText>
          ) : null}

          <AppCard tone="primary" style={styles.balance}>
            <AppText variant="label" color="onPrimaryContainer">
              Saldo pendiente
            </AppText>
            <AppText
              variant="numeric"
              color="onPrimaryContainer"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatArs(totalPorCobrar(account.sales))}
            </AppText>
          </AppCard>

          {toWhatsappNumber(account.client.telefono) ? (
            <AppButton
              label={
                totalPorCobrar(account.sales) > 0
                  ? 'Recordar cobro por WhatsApp'
                  : 'Escribir por WhatsApp'
              }
              variant="tonal"
              onPress={() => void onWhatsapp()}
            />
          ) : (
            <AppButton
              label="Agregá su teléfono para escribirle"
              variant="tonal"
              onPress={() => router.push(`/clientas/${account.client.id}/editar`)}
            />
          )}
          <AppButton
            label="Compartir cuenta (PDF)"
            variant="tonal"
            onPress={() => void onSharePdf()}
          />
          {shareError ? <AppNotice message={shareError} /> : null}

          <AppText variant="title">Ventas</AppText>
          {account.sales.length === 0 ? (
            <AppText variant="body" color="onSurfaceVariant">
              Todavía no le registraste ventas.
            </AppText>
          ) : null}
          {account.sales.map((sale) => {
            const kind = saleStatus(sale, today);
            const debe = kind === 'por_cobrar' || kind === 'vencida';
            return (
              <AppListItem
                key={sale.id}
                title={`Venta del ${formatDateAr(sale.vendidaEl)}`}
                supporting={saleStatusText(sale, today)}
                supportingColor={kind === 'vencida' ? 'error' : 'onSurfaceVariant'}
                trailing={formatArs(debe ? sale.saldoCentavos : sale.totalCentavos)}
                trailingColor={kind === 'vencida' ? 'error' : 'onSurface'}
                onPress={() => router.push(`/ventas/${sale.id}`)}
              />
            );
          })}

          <AppButton
            label="Editar datos de la clienta"
            variant="outlined"
            onPress={() => router.push(`/clientas/${account.client.id}/editar`)}
          />
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  balance: { gap: spacing.xs },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
});
