import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppText, spacing } from '@/design-system';

import type { Programas } from '../domain/programs';
import { AvisoCard, CirculoRosaCard, EstrellaCard } from './ProgramCards';

/** En el inicio va solo el aviso más urgente, para no tapar lo operativo; el resto, en «Mis programas». */
const AVISOS_EN_INICIO = 1;

/**
 * Bloque del inicio: los avisos más importantes y el avance del Círculo Rosa y de Consultora
 * Estrella. Cada tarjeta lleva al detalle.
 */
export function ProgramsSection({ data }: { data: Programas }) {
  const router = useRouter();
  const open = () => router.push('/programas');
  // Primero lo que hay que hacer (recordatorios), después los logros. Las metas ya se ven en las
  // tarjetas, así que acá no se repiten.
  const avisos = data.avisos
    .filter((aviso) => aviso.tono !== 'meta')
    .sort((a, b) => Number(b.tono === 'recordatorio') - Number(a.tono === 'recordatorio'))
    .slice(0, AVISOS_EN_INICIO);

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <AppText variant="title">Tus programas</AppText>
        <AppButton label="Ver todo" variant="text" onPress={open} />
      </View>
      {avisos.map((aviso) => (
        <AvisoCard key={aviso.id} aviso={aviso} />
      ))}
      <CirculoRosaCard data={data.circulo} onPress={open} />
      <EstrellaCard data={data.estrella} onPress={open} />
      <AppButton
        label="¿Dudas? Preguntale a Bella"
        variant="text"
        onPress={() => router.push('/manual/asistente')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
