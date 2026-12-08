import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDateAr } from '@/core/date/dates';
import {
  AppBadge,
  AppCard,
  AppProgress,
  AppText,
  radius,
  spacing,
  useTheme,
  type IconName,
  type ThemeColors,
} from '@/design-system';

import { CIRCULO_ROSA, CONSULTORA_ESTRELLA, CORTE_VENTAS } from '../domain/programRules';
import {
  miles,
  type Aviso,
  type AvisoTono,
  type CirculoRosa,
  type Corte,
  type Estrella,
} from '../domain/programs';

const diasTexto = (dias: number) =>
  dias === 0 ? 'cierra hoy' : `${dias === 1 ? 'queda 1 día' : `quedan ${dias} días`}`;

const AVISO_LOOK: Record<
  AvisoTono,
  { icon: IconName; background: keyof ThemeColors; color: keyof ThemeColors; label: string }
> = {
  logro: {
    icon: 'emoji-events',
    background: 'primaryContainer',
    color: 'primary',
    label: 'Logro',
  },
  recordatorio: {
    icon: 'notifications-active',
    background: 'warningContainer',
    color: 'warning',
    label: 'Recordatorio',
  },
  meta: { icon: 'flag', background: 'secondaryContainer', color: 'secondary', label: 'Meta' },
};

/** Un logro, recordatorio o meta, con ícono y color según el tipo (el texto también lo dice). */
export function AvisoCard({ aviso }: { aviso: Aviso }) {
  const { colors } = useTheme();
  const look = AVISO_LOOK[aviso.tono];
  return (
    <View
      accessible
      accessibilityLabel={`${look.label}: ${aviso.titulo}. ${aviso.texto}`}
      style={[styles.aviso, { backgroundColor: colors[look.background] }]}
    >
      <MaterialIcons name={look.icon} size={28} color={colors[look.color]} />
      <View style={styles.avisoText}>
        <AppText variant="label" color="onSurfaceVariant">
          {look.label}
        </AppText>
        <AppText variant="bodyStrong">{aviso.titulo}</AppText>
        <AppText variant="body" color="onSurfaceVariant">
          {aviso.texto}
        </AppText>
      </View>
    </View>
  );
}

type ProgramCardProps = {
  icon: IconName;
  title: string;
  badge?: ReactNode;
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel: string;
};

function ProgramCard({
  icon,
  title,
  badge,
  children,
  onPress,
  accessibilityLabel,
}: ProgramCardProps) {
  const { colors } = useTheme();
  const body = (
    <AppCard tone="surface" style={styles.card}>
      <View style={styles.header}>
        <MaterialIcons name={icon} size={22} color={colors.primary} />
        <AppText variant="title" style={styles.flex}>
          {title}
        </AppText>
        {badge}
        {onPress ? (
          <MaterialIcons name="chevron-right" size={24} color={colors.onSurfaceVariant} />
        ) : null}
      </View>
      {children}
    </AppCard>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Abre Mis programas, con el detalle y cómo funciona"
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {body}
    </Pressable>
  );
}

/** Los 12 meses del Círculo Rosa: llenos los que ya cumplió, con regalo los que tienen premio. */
function RachaDots({ racha }: { racha: number }) {
  const { colors } = useTheme();
  const premios = new Set<number>(CIRCULO_ROSA.hitos.map((h) => h.mes));
  return (
    <View style={styles.dots} importantForAccessibility="no-hide-descendants">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((mes) => {
        const hecho = mes <= racha;
        return (
          <View
            key={mes}
            style={[
              styles.dot,
              {
                backgroundColor: hecho ? colors.primary : colors.surface,
                borderColor: premios.has(mes) ? colors.primary : colors.outlineVariant,
              },
            ]}
          >
            {hecho && !premios.has(mes) ? (
              <MaterialIcons name="check" size={16} color={colors.onPrimary} />
            ) : premios.has(mes) ? (
              <MaterialIcons
                name="card-giftcard"
                size={16}
                color={hecho ? colors.onPrimary : colors.primary}
              />
            ) : (
              <AppText variant="label" color={hecho ? 'onPrimary' : 'onSurfaceVariant'}>
                {mes}
              </AppText>
            )}
          </View>
        );
      })}
    </View>
  );
}

export function CirculoRosaCard({ data, onPress }: { data: CirculoRosa; onPress?: () => void }) {
  const estado = data.enCirculo
    ? `Estás en el Círculo Rosa: ${data.racha} meses seguidos`
    : `${data.racha} de ${CIRCULO_ROSA.mesesParaEntrar} meses para entrar`;
  const esteMes = data.cumplidoEsteMes
    ? 'Este mes ya cuenta.'
    : `Pedí con descuento antes del ${formatDateAr(data.limite)} para sumar el mes ${data.racha + 1}.`;
  const proximo = data.proximoHito
    ? `Mes ${data.proximoHito.mes}: ${data.proximoHito.premio}.`
    : '¡Completaste los 12 meses!';
  return (
    <ProgramCard
      icon="favorite"
      title="Círculo Rosa"
      onPress={onPress}
      accessibilityLabel={`Círculo Rosa. ${estado}. ${esteMes} Próximo premio: ${proximo}`}
      badge={data.nivelMes ? <AppBadge label={data.nivelMes} tone="primary" /> : null}
    >
      <AppText variant="bodyStrong">{estado}</AppText>
      <RachaDots racha={data.racha} />
      <AppText variant="body" color={data.cumplidoEsteMes ? 'success' : 'onSurfaceVariant'}>
        {esteMes}
      </AppText>
      <AppText variant="body" color="onSurfaceVariant">
        Próximo premio · {proximo}
      </AppText>
    </ProgramCard>
  );
}

export function EstrellaCard({ data, onPress }: { data: Estrella; onPress?: () => void }) {
  const meta = data.siguiente
    ? `Te faltan ${miles(data.siguiente.faltan)} puntos para ${data.siguiente.nombre}`
    : 'Llegaste al nivel más alto';
  return (
    <ProgramCard
      icon="star"
      title="Consultora Estrella"
      onPress={onPress}
      accessibilityLabel={`Consultora Estrella. ${miles(data.puntos)} puntos en el trimestre. ${meta}.`}
      badge={
        data.nivel ? (
          <AppBadge label={data.nivel} tone="success" />
        ) : (
          <AppBadge label="En camino" tone="neutral" />
        )
      }
    >
      <AppText variant="numeric" color="primary">
        {miles(data.puntos)} pts
      </AppText>
      <AppProgress value={data.pct} />
      <AppText variant="body">{meta}</AppText>
      <AppText variant="label" color="onSurfaceVariant">
        Trimestre de {data.trimestre} · {diasTexto(data.diasRestantes)}
      </AppText>
    </ProgramCard>
  );
}

export function CorteCard({ data, onPress }: { data: Corte; onPress?: () => void }) {
  const ritmo =
    data.faltan === 0
      ? '¡Llegaste a la meta de la Corte!'
      : data.alcanzable
        ? `Con unos ${miles(data.porMes)} puntos por mes llegás.`
        : 'Este año ya no da para la Corte, pero cada punto suma: el año que viene vas por ella.';
  return (
    <ProgramCard
      icon="workspace-premium"
      title="Corte de Ventas"
      onPress={onPress}
      accessibilityLabel={`Corte de Ventas. ${miles(data.puntos)} de ${miles(data.meta)} puntos. ${ritmo}`}
    >
      <AppText variant="bodyStrong">
        {miles(data.puntos)} de {miles(data.meta)} puntos
      </AppText>
      <AppProgress value={data.pct} />
      <AppText variant="body">{ritmo}</AppText>
      <AppText variant="label" color="onSurfaceVariant">
        Año de Seminario: {data.anio} · cuenta hasta {miles(CORTE_VENTAS.topePorMes)} por mes
      </AppText>
    </ProgramCard>
  );
}

/** Escalera de niveles de Consultora Estrella con el alcanzado marcado. */
export function EstrellaLadder({ puntos }: { puntos: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.ladder}>
      {CONSULTORA_ESTRELLA.niveles.map((nivel) => {
        const logrado = puntos >= nivel.desde;
        return (
          <View
            key={nivel.nombre}
            style={styles.ladderRow}
            accessible
            accessibilityLabel={`${nivel.nombre}: desde ${miles(nivel.desde)} puntos${logrado ? ', logrado' : ''}`}
          >
            <MaterialIcons
              name={logrado ? 'check-circle' : 'radio-button-unchecked'}
              size={22}
              color={logrado ? colors.success : colors.outline}
            />
            <AppText variant="bodyStrong" style={styles.flex}>
              {nivel.nombre}
            </AppText>
            <AppText variant="body" color="onSurfaceVariant">
              desde {miles(nivel.desde)}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  aviso: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    alignItems: 'flex-start',
  },
  avisoText: { flex: 1, gap: spacing.xs },
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ladder: { gap: spacing.sm },
  ladderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
